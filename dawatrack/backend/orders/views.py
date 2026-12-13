from datetime import timedelta
from decimal import Decimal

from django.db.models import Count, F, Sum
from django.db.models.functions import Coalesce, TruncDate
from django.utils import timezone
from django.db.models import Q
from rest_framework import mixins, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import Pharmacy
from core.permissions import IsCustomer, IsAdminRole, IsPharmacyRole
from payments.mpesa import MpesaError, normalize_phone
from payments.serializers import payment_payload
from payments.services import initiate_stk_push

from . import services
from .models import Order, OrderItem
from .serializers import CheckoutSerializer, OrderSerializer, StatusSerializer


class OrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = OrderSerializer

    def get_queryset(self):
        qs = Order.objects.prefetch_related("items")
        user = self.request.user
        if user.role == "customer":
            qs = qs.filter(customer=user)
        elif user.role == "pharmacy":
            qs = qs.filter(pharmacy__user=user)
        p = self.request.query_params
        if p.get("status"):
            qs = qs.filter(status=p["status"])
        q = p.get("q", "").strip()
        if q:
            qs = qs.filter(Q(reference__icontains=q) | Q(customer_name__icontains=q) | Q(pharmacy_name__icontains=q))
        return qs

    def get_permissions(self):
        if self.action == "checkout" or self.action == "cancel":
            return [IsCustomer()]
        if self.action == "set_status":
            return [(IsPharmacyRole | IsAdminRole)()]
        return super().get_permissions()

    @action(detail=False, methods=["post"])
    def checkout(self, request):
        s = CheckoutSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        phone = None
        if d["paymentMethod"] == "mpesa":
            try:
                phone = normalize_phone(d.get("phone") or request.user.phone)
            except MpesaError as exc:
                return Response({"phone": [str(exc)]}, status=400)

        orders = services.place_orders(request.user, d["items"], d["paymentMethod"])

        payment, payment_error = None, None
        if d["paymentMethod"] == "mpesa":
            try:
                payment = initiate_stk_push(request.user, orders, phone)
            except MpesaError as exc:
                payment_error = str(exc)

        orders = Order.objects.filter(pk__in=[o.pk for o in orders]).prefetch_related("items")
        return Response(
            {
                "orders": OrderSerializer(orders, many=True).data,
                "payment": payment_payload(payment) if payment else None,
                "paymentError": payment_error,
            },
            status=201,
        )

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        order = self.get_object()  # restricts to the customer's own orders
        services.cancel_order(order.pk, "customer")
        return Response(OrderSerializer(self.get_queryset().get(pk=order.pk)).data)

    @action(detail=True, methods=["post"], url_path="status")
    def set_status(self, request, pk=None):
        order = self.get_object()  # pharmacies only see their own orders
        s = StatusSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        services.change_status(order.pk, s.validated_data["status"], request.user.role)
        return Response(OrderSerializer(self.get_queryset().get(pk=order.pk)).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def pharmacy_sales_report(request):
    pharmacy = Pharmacy.objects.filter(user=request.user).first()
    if not pharmacy:
        return Response({"detail": "Pharmacy profile not found."}, status=404)

    period = request.query_params.get("period", "weekly")
    days = {"daily": 1, "weekly": 7, "monthly": 30}.get(period, 7)

    now = timezone.now()
    start_date = now - timedelta(days=days)

    paid_orders = (
        Order.objects.filter(
            pharmacy=pharmacy,
            payment_status__in=["PAID", "COMPLETED", "paid", "completed"],
        )
        .annotate(sale_timestamp=Coalesce("paid_at", "created_at"))
        .filter(sale_timestamp__gte=start_date, sale_timestamp__lte=now)
    )

    summary = paid_orders.aggregate(
        total_revenue=Sum("total"),
        total_orders=Count("id"),
    )

    total_revenue = summary["total_revenue"] or Decimal("0.00")
    total_orders = summary["total_orders"] or 0
    avg_order_value = (total_revenue / total_orders) if total_orders > 0 else Decimal("0.00")

    daily_breakdown = (
        paid_orders.annotate(date=TruncDate("sale_timestamp"))
        .values("date")
        .annotate(orders=Count("id"), revenue=Sum("total"))
        .order_by("date")
    )

    top_medicines = list(
        OrderItem.objects.filter(order__in=paid_orders)
        .values("medicine_name", "strength", "form")
        .annotate(
            units_sold=Sum("quantity"),
            line_revenue=Sum(F("quantity") * F("unit_price")),
        )
        .order_by("-units_sold")[:10]
    )

    recent_sales = list(
        paid_orders.order_by("-sale_timestamp")[:20].values(
            "id",
            "reference",
            "customer_name",
            "total",
            "payment_method",
            "payment_status",
            "paid_at",
            "created_at",
        )
    )

    return Response({
        "pharmacy": {
            "id": pharmacy.id,
            "name": pharmacy.name,
            "registration_id": pharmacy.registration_id,
        },
        "period": period,
        "generated_at": now.isoformat(),
        "summary": {
            "total_revenue": float(total_revenue),
            "total_orders": total_orders,
            "average_order_value": round(float(avg_order_value), 2),
        },
        "daily_breakdown": [
            {
                "date": str(row["date"]),
                "orders": row["orders"],
                "revenue": float(row["revenue"] or 0),
            }
            for row in daily_breakdown
        ],
        "top_medicines": [
            {
                "medicine_name": row["medicine_name"],
                "strength": row["strength"],
                "form": row["form"],
                "units_sold": row["units_sold"] or 0,
                "line_revenue": float(row["line_revenue"] or 0),
            }
            for row in top_medicines
        ],
        "recent_sales": recent_sales,
    })
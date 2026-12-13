


from datetime import date

from django.db import IntegrityError, OperationalError, ProgrammingError
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Pharmacy, User
from catalog.models import Medicine, Offer, PharmacyMedicine
from orders.models import Order

from .models import StockAlert

LOW_STOCK = 10


def _last_months(n=6):
    today = timezone.localdate()
    y, m = today.year, today.month
    months = []
    for _ in range(n):
        months.append(date(y, m, 1))
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    return list(reversed(months))


def _monthly(qs, field="created_at"):
    months = _last_months()
    counts = {
        (r["m"].year, r["m"].month): r["c"]
        for r in qs.filter(**{f"{field}__date__gte": months[0]})
        .annotate(m=TruncMonth(field))
        .values("m")
        .annotate(c=Count("id"))
    }
    return [{"month": d.strftime("%b"), "value": counts.get((d.year, d.month), 0)} for d in months]


def _active_offers():
    today = timezone.localdate()
    return Offer.objects.filter(is_active=True, start_date__lte=today, end_date__gte=today)


def _reservation_statuses(qs):
    agg = qs.aggregate(
        paid=Count(
            "id",
            filter=Q(payment_status__iexact="paid") & ~Q(status__iexact="cancelled") & ~Q(status__iexact="completed"),
        ),
        pending=Count(
            "id",
            filter=Q(status__iexact="pending") & ~Q(payment_status__iexact="paid"),
        ),
        completed=Count("id", filter=Q(status__iexact="completed")),
        cancelled=Count("id", filter=Q(status__iexact="cancelled") | Q(status__iexact="canceled")),
    )
    return {
        "paid": int(agg["paid"] or 0),
        "pending": int(agg["pending"] or 0),
        "completed": int(agg["completed"] or 0),
        "cancelled": int(agg["cancelled"] or 0),
    }


def _inventory_levels(lines_qs, limit=10):
    lines = lines_qs.select_related("medicine").order_by("-stock", "medicine__name")[:limit]
    return [
        {
            "name": line.medicine.name,
            "stock": int(line.stock or 0),
        }
        for line in lines
    ]


def build_customer_restock_alerts(user):
    try:
        alerts = list(
            StockAlert.objects.filter(customer=user)
            .select_related("medicine", "pharmacy")
            .order_by("-created_at")
        )
    except (OperationalError, ProgrammingError):
        return []

    items = []
    for alert in alerts:
        try:
            qs = PharmacyMedicine.objects.filter(
                medicine=alert.medicine,
                stock__gt=0,
                pharmacy__user__status="approved",
            )
            if alert.pharmacy_id:
                qs = qs.filter(pharmacy_id=alert.pharmacy_id)

            available_pharmacies = qs.count()
            total_stock_units = qs.aggregate(total=Sum("stock"))["total"] or 0
            in_stock = available_pharmacies > 0

            if in_stock and not alert.notified_at:
                alert.notified_at = timezone.now()
                alert.save(update_fields=["notified_at"])

            first_listing = qs.select_related("pharmacy").first()
            items.append(
                {
                    "id": alert.id,
                    "medicineId": alert.medicine_id,
                    "medicineName": alert.medicine.name,
                    "medicineStrength": getattr(alert.medicine, "strength", ""),
                    "pharmacyId": alert.pharmacy_id,
                    "pharmacyName": (
                        first_listing.pharmacy.name
                        if first_listing and first_listing.pharmacy
                        else (alert.pharmacy.name if alert.pharmacy else "Partner pharmacies")
                    ),
                    "inStock": in_stock,
                    "availablePharmacies": available_pharmacies,
                    "totalStockUnits": int(total_stock_units),
                    "notifiedAt": alert.notified_at.isoformat() if alert.notified_at else None,
                }
            )
        except Exception:
            items.append(
                {
                    "id": alert.id,
                    "medicineId": alert.medicine_id,
                    "medicineName": getattr(alert.medicine, "name", "Medicine"),
                    "medicineStrength": getattr(alert.medicine, "strength", ""),
                    "pharmacyId": alert.pharmacy_id,
                    "pharmacyName": "Partner pharmacies",
                    "inStock": False,
                    "availablePharmacies": 0,
                    "totalStockUnits": 0,
                    "notifiedAt": alert.notified_at.isoformat() if alert.notified_at else None,
                }
            )
    return items


class DashboardStatsView(APIView):
    """Role-aware numbers for the three dashboards (replaces the hard-coded sample figures)."""

    def get(self, request):
        user = request.user
        approved = Pharmacy.objects.filter(user__status="approved")

        if user.role == "customer":
            cust_orders = Order.objects.filter(customer=user)
            return Response(
                {
                    "pharmacies": approved.count(),
                    "medicines": PharmacyMedicine.objects.filter(pharmacy__in=approved).values("medicine").distinct().count(),
                    "activeOffers": _active_offers().filter(pharmacy__in=approved).count(),
                    "myReservations": cust_orders.count(),
                    "reservationStatuses": _reservation_statuses(cust_orders),
                    "restockAlerts": build_customer_restock_alerts(user),
                }
            )

        if user.role == "pharmacy":
            ph = user.pharmacy
            lines = PharmacyMedicine.objects.filter(pharmacy=ph)
            ph_orders = Order.objects.filter(pharmacy=ph)
            total = lines.count()
            out = lines.filter(stock=0).count()
            low = lines.filter(stock__gt=0, stock__lte=LOW_STOCK).count()
            pct = lambda n: round(n * 100 / total) if total else 0
            return Response(
                {
                    "listedMedicines": total,
                    "stockUnits": lines.aggregate(s=Sum("stock"))["s"] or 0,
                    "reservations": ph_orders.count(),
                    "activeOffers": _active_offers().filter(pharmacy=ph).count(),
                    "inventoryHealth": {
                        "inStock": pct(total - out - low),
                        "lowStock": pct(low),
                        "outOfStock": pct(out),
                    },
                    "inventoryLevels": _inventory_levels(lines),
                    "reservationStatuses": _reservation_statuses(ph_orders),
                    "monthly": _monthly(ph_orders),
                    "revenue": float(
                        ph_orders.filter(payment_status="paid").aggregate(s=Sum("total"))["s"] or 0
                    ),
                }
            )

        # administrator
        all_orders = Order.objects.all()
        paid = all_orders.filter(payment_status="paid")
        return Response(
            {
                "customers": User.objects.filter(role="customer").count(),
                "pharmacies": Pharmacy.objects.count(),
                "pendingApprovals": Pharmacy.objects.filter(user__status="pending").count(),
                "listings": PharmacyMedicine.objects.count(),
                "activeOffers": _active_offers().count(),
                "orders": all_orders.count(),
                "revenue": float(paid.aggregate(s=Sum("total"))["s"] or 0),
                "reservationStatuses": _reservation_statuses(all_orders),
                "monthly": _monthly(all_orders),
            }
        )


class CustomerStockAlertListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response({"restockAlerts": build_customer_restock_alerts(request.user)})

    def post(self, request):
        medicine_id = request.data.get("medicineId") or request.data.get("medicine_id")
        pharmacy_id = request.data.get("pharmacyId") or request.data.get("pharmacy_id")

        if not medicine_id:
            return Response(
                {"detail": "medicineId is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            medicine = Medicine.objects.get(pk=medicine_id)
        except Medicine.DoesNotExist:
            return Response(
                {"detail": "Medicine not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        pharmacy = None
        if pharmacy_id:
            try:
                pharmacy = Pharmacy.objects.get(pk=pharmacy_id)
            except Pharmacy.DoesNotExist:
                return Response(
                    {"detail": "Pharmacy not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

        try:
            alert, created = StockAlert.objects.get_or_create(
                customer=request.user,
                medicine=medicine,
                pharmacy=pharmacy,
            )
        except IntegrityError:
            alert = StockAlert.objects.filter(
                customer=request.user,
                medicine=medicine,
                pharmacy=pharmacy,
            ).first()
            created = False

        alerts = build_customer_restock_alerts(request.user)
        current_item = next((a for a in alerts if a["id"] == alert.id), None)
        return Response(
            {"id": alert.id, "created": created, "alert": current_item, "restockAlerts": alerts},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class CustomerStockAlertDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, pk):
        deleted_count, _ = StockAlert.objects.filter(pk=pk, customer=request.user).delete()
        if deleted_count == 0:
            return Response(
                {"detail": "Stock alert not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(
            {"deleted": True, "id": pk, "restockAlerts": build_customer_restock_alerts(request.user)},
            status=status.HTTP_200_OK,
        )
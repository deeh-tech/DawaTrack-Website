import hmac
import json
import logging

from django.conf import settings
from django.http import Http404
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core.permissions import IsAdminRole, IsCustomer
from orders.models import Order

from . import services
from .mpesa import MpesaError, normalize_phone, parse_callback
from .models import Payment
from .serializers import payment_payload

logger = logging.getLogger("payments")

ACK = {"ResultCode": 0, "ResultDesc": "Accepted"}


def _client_ip(request):
    if settings.MPESA_TRUST_X_FORWARDED_FOR:
        fwd = request.META.get("HTTP_X_FORWARDED_FOR", "")
        if fwd:
            return fwd.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR", "")


class StkPushView(APIView):
    """(Re)start an M-Pesa payment for existing unpaid orders, e.g. after the customer dismissed the prompt."""

    permission_classes = [IsCustomer]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "payment"

    def post(self, request):
        ids = request.data.get("orderIds")
        if not isinstance(ids, list) or not ids or not all(isinstance(i, int) for i in ids):
            return Response({"orderIds": ["Provide a list of order ids."]}, status=400)
        orders = list(Order.objects.filter(pk__in=ids, customer=request.user))
        if len(orders) != len(set(ids)):
            return Response({"detail": "Order not found."}, status=404)
        try:
            phone = normalize_phone(request.data.get("phone") or request.user.phone)
            payment = services.initiate_stk_push(request.user, orders, phone)
        except MpesaError as exc:
            return Response({"detail": str(exc)}, status=400)
        return Response(payment_payload(payment), status=201)


class PaymentStatusView(APIView):
    """Polled by the checkout page every few seconds until the payment is final."""

    def get(self, request, pk):
        qs = Payment.objects.prefetch_related("orders")
        if request.user.role != "admin":
            qs = qs.filter(user=request.user)
        try:
            payment = qs.get(pk=pk)
        except Payment.DoesNotExist:
            raise Http404
        payment = services.refresh_from_daraja(payment)
        return Response(payment_payload(payment, admin=request.user.role == "admin"))


class PaymentListView(APIView):
    """Admins see every payment (reconciliation); customers see their own."""

    def get(self, request):
        qs = Payment.objects.select_related("user").prefetch_related("orders")
        if request.user.role == "customer":
            qs = qs.filter(user=request.user)
        elif request.user.role != "admin":
            return Response({"detail": "Not allowed."}, status=403)
        st = request.query_params.get("status")
        if st:
            qs = qs.filter(status=st)
        q = request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(mpesa_receipt__icontains=q) | qs.filter(orders__reference__icontains=q)
        is_admin = request.user.role == "admin"
        return Response([payment_payload(p, admin=is_admin) for p in qs.distinct()[:300]])


class ReconcileView(APIView):
    """Admin: force a Daraja status query for a payment stuck in pending."""

    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        try:
            payment = Payment.objects.select_related("user").prefetch_related("orders").get(pk=pk)
        except Payment.DoesNotExist:
            raise Http404
        payment = services.refresh_from_daraja(payment, force=True)
        return Response(payment_payload(payment, admin=True))


class CallbackView(APIView):
    """Safaricom posts the STK result here. Public by necessity, so it is protected by:
    - a secret path segment,
    - an optional source-IP allow-list,
    - lookup by the CheckoutRequestID we created (unknown ids are ignored),
    - an amount check and idempotent processing (see services.apply_result).
    Always answers 200 so Safaricom does not keep retrying.
    """

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request, secret):
        expected = settings.MPESA_CALLBACK_SECRET
        if not expected or not hmac.compare_digest(secret.encode(), expected.encode()):
            raise Http404
        allowed = settings.MPESA_CALLBACK_ALLOWED_IPS
        if allowed and _client_ip(request) not in allowed:
            logger.warning("Callback from non-allowed IP %s", _client_ip(request))
            raise Http404

        try:
            body = request.data if isinstance(request.data, dict) else json.loads(request.body or b"{}")
            parsed = parse_callback(body)
        except ValueError:
            logger.warning("Malformed callback ignored")
            return Response(ACK)

        try:
            payment = Payment.objects.get(checkout_request_id=parsed["checkout_request_id"])
        except Payment.DoesNotExist:
            logger.warning("Callback for unknown CheckoutRequestID %s", parsed["checkout_request_id"])
            return Response(ACK)

        services.apply_result(
            payment.pk,
            parsed["result_code"],
            parsed["result_desc"],
            receipt=parsed["receipt"],
            amount=parsed["amount"],
            phone=parsed["phone"],
            transaction_date=parsed["transaction_date"],
            raw=body,
        )
        return Response(ACK)

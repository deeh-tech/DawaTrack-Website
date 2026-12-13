import logging
import math
from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from orders.models import Order

from .mpesa import (
    RESULT_CANCELLED,
    RESULT_SUCCESS,
    RESULT_TIMEOUT,
    MpesaClient,
    MpesaError,
)
from .models import Payment

logger = logging.getLogger("payments")

QUERY_AFTER = timedelta(seconds=20)      # don't poll Daraja before the customer had time to act
QUERY_EVERY = timedelta(seconds=10)      # throttle polling per payment
MAX_AGE_PENDING = timedelta(minutes=5)   # a prompt older than this that Daraja can't confirm is abandoned


def initiate_stk_push(user, orders, phone):
    """Create a Payment for `orders` and trigger the STK prompt. `phone` must already be normalised.

    Raises MpesaError if Daraja refuses/unreachable (the Payment is then stored as failed and the
    orders stay reserved so the customer can retry).
    """
    orders = list(orders)
    if not orders:
        raise MpesaError("Nothing to pay for.")
    for o in orders:
        if o.customer_id != user.id:
            raise MpesaError("You can only pay for your own orders.")
        if o.payment_method != "mpesa" or o.status != "pending":
            raise MpesaError(f"Order {o.reference} cannot be paid with M-Pesa.")
        if o.payment_status not in ("unpaid", "failed"):
            raise MpesaError(f"Order {o.reference} is already paid or awaiting payment confirmation.")

    # block double-taps while an earlier prompt is still alive
    live = Payment.objects.filter(
        orders__in=orders, status__in=["initiated", "pending"], created_at__gte=timezone.now() - MAX_AGE_PENDING
    ).exists()
    if live:
        raise MpesaError("A payment prompt was just sent to your phone. Please complete or wait for it to expire.")

    amount = max(1, math.ceil(sum(o.total for o in orders)))
    payment = Payment.objects.create(user=user, phone=phone, amount=amount)
    payment.orders.set(orders)

    reference = orders[0].reference if len(orders) == 1 else "DAWATRACK"
    try:
        data = MpesaClient().stk_push(phone, amount, reference, "DawaTrack")
    except MpesaError as exc:
        payment.status = "failed"
        payment.result_desc = str(exc)[:255]
        payment.save(update_fields=["status", "result_desc", "updated_at"])
        raise

    payment.merchant_request_id = data.get("MerchantRequestID", "")
    payment.checkout_request_id = data.get("CheckoutRequestID")
    payment.status = "pending"
    payment.save(update_fields=["merchant_request_id", "checkout_request_id", "status", "updated_at"])
    Order.objects.filter(pk__in=[o.pk for o in orders]).update(payment_status="pending")
    return payment


@transaction.atomic
def apply_result(payment_id, result_code, result_desc="", receipt=None, amount=None, phone=None,
                 transaction_date=None, raw=None):
    """Record the outcome of an STK attempt. Idempotent: callbacks can arrive twice, or after a poll."""
    payment = Payment.objects.select_for_update().get(pk=payment_id)
    if raw is not None and payment.raw_callback is None:
        payment.raw_callback = raw

    # Money must never be lost: a late *success* may overturn a failed/timeout/cancelled guess
    # (e.g. our poller gave up, then the real callback arrived). Any other final state is kept.
    overturn = result_code == RESULT_SUCCESS and payment.status in ("failed", "timeout", "cancelled")
    if payment.status in Payment.FINAL and not overturn:
        # A later callback may still add the receipt to a payment first confirmed via polling.
        if payment.status == "success" and receipt and not payment.mpesa_receipt:
            payment.mpesa_receipt = receipt
            payment.transaction_date = transaction_date or payment.transaction_date
        payment.save()
        return payment

    payment.result_code = result_code
    payment.result_desc = (result_desc or "")[:255]

    if result_code == RESULT_SUCCESS:
        if amount is not None and int(round(amount)) != payment.amount:
            logger.error("Payment %s amount mismatch: expected %s got %s", payment.pk, payment.amount, amount)
            payment.status = "review"
            payment.mpesa_receipt = receipt
            payment.save()
            return payment
        if receipt and Payment.objects.filter(mpesa_receipt=receipt).exclude(pk=payment.pk).exists():
            logger.error("Duplicate M-Pesa receipt %s on payment %s", receipt, payment.pk)
            payment.status = "review"
            payment.save()
            return payment
        payment.status = "success"
        payment.mpesa_receipt = receipt
        payment.transaction_date = transaction_date
        payment.save()
        now = timezone.now()
        for order in payment.orders.select_for_update():
            if order.status == "cancelled":
                order.payment_status = "refund_due"  # paid just after cancellation
                order.save(update_fields=["payment_status", "updated_at"])
            else:
                order.payment_status = "paid"
                order.paid_at = now
                order.save(update_fields=["payment_status", "paid_at", "updated_at"])
        return payment

    payment.status = {RESULT_CANCELLED: "cancelled", RESULT_TIMEOUT: "timeout"}.get(result_code, "failed")
    payment.save()
    payment.orders.filter(payment_status="pending").update(payment_status="failed")
    return payment


def refresh_from_daraja(payment, force=False):
    """Refresh a pending payment without treating temporary Daraja errors as customer failures."""

    if payment.status != "pending" or not payment.checkout_request_id:
        return payment

    now = timezone.now()

    # Give the customer time to receive and respond to the prompt.
    if not force:
        if now - payment.created_at < QUERY_AFTER:
            return payment

        if (
            payment.last_queried_at
            and now - payment.last_queried_at < QUERY_EVERY
        ):
            return payment

    Payment.objects.filter(pk=payment.pk).update(
        last_queried_at=now
    )

    try:
        result = MpesaClient().stk_query(
            payment.checkout_request_id
        )

    except MpesaError as exc:
        logger.warning(
            "STK query failed for payment %s: %s",
            payment.pk,
            exc
        )
        return payment

    # A temporary Daraja error is NOT a failed customer transaction.
    if result is None:
        logger.warning(
            "Payment %s remains pending; Daraja returned no final result.",
            payment.pk
        )
        payment.refresh_from_db()
        return payment

    result_code = result["result_code"]
    result_desc = result["result_desc"]


    if result["result_code"] == RESULT_SUCCESS:
       logger.info(
        "STK Query reports success for payment %s; "
        "waiting for callback verification.",
        payment.pk
       )
       payment.refresh_from_db()
       return payment

    # Only process an explicit result from Daraja.
    apply_result(
        payment.pk,
        result_code,
        result_desc
    )

    payment.refresh_from_db()
    return payment



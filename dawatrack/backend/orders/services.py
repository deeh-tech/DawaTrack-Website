from collections import defaultdict
from decimal import Decimal

from django.db import connection, transaction
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from catalog.models import PharmacyMedicine
from catalog.utils import active_offer_map, apply_discount

from .models import Order, OrderItem

# status transitions a pharmacy/admin may perform
TRANSITIONS = {
    "pending": {"ready", "cancelled"},
    "ready": {"collected", "cancelled"},
    "collected": set(),
    "cancelled": set(),
}


@transaction.atomic
def place_orders(user, items, payment_method):
    """Validate the cart server-side, reserve stock and create one Order per pharmacy.

    Prices are ALWAYS recomputed here from the database (including any live offer);
    whatever price the browser stored in its cart is ignored.
    """
    merged = defaultdict(int)
    for it in items:
        merged[(it["medicineId"], it["pharmacyId"])] += it["quantity"]

    keys = sorted(merged)  # consistent lock order avoids deadlocks
    listings = {}
        # "FOR UPDATE OF" is not supported on MariaDB (XAMPP) or SQLite
    lock = {"of": ("self",)} if connection.features.has_select_for_update_of else {}
    qs = (
        PharmacyMedicine.objects.select_for_update(**lock)

        .select_related("pharmacy__user", "medicine")
        .filter(medicine_id__in={k[0] for k in keys}, pharmacy_id__in={k[1] for k in keys})
        .order_by("pk")
    )
    for l in qs:
        listings[(l.medicine_id, l.pharmacy_id)] = l

    offers = active_offer_map()
    by_pharmacy = defaultdict(list)
    for key in keys:
        qty = merged[key]
        l = listings.get(key)
        if l is None or not l.medicine.is_active or l.pharmacy.user.status != "approved":
            raise ValidationError({"items": "One of the medicines in your cart is no longer available."})
        if l.stock < qty:
            raise ValidationError(
                {"items": f"Only {l.stock} unit(s) of {l.medicine.name} are available at {l.pharmacy.name}."}
            )
        unit = apply_discount(l.price, offers.get((l.pharmacy_id, l.medicine_id), 0))
        by_pharmacy[l.pharmacy_id].append((l, qty, unit))

    orders = []
    for _, lines in by_pharmacy.items():
        pharmacy = lines[0][0].pharmacy
        order = Order.objects.create(
            customer=user,
            customer_name=user.full_name or user.email,
            customer_phone=user.phone,
            pharmacy=pharmacy,
            pharmacy_name=pharmacy.name,
            payment_method=payment_method,
            total=Decimal("0.00"),
        )
        total = Decimal("0.00")
        for l, qty, unit in lines:
            OrderItem.objects.create(
                order=order,
                medicine=l.medicine,
                medicine_name=l.medicine.name,
                strength=l.medicine.strength,
                form=l.medicine.form,
                unit_price=unit,
                quantity=qty,
            )
            PharmacyMedicine.objects.filter(pk=l.pk).update(stock=F("stock") - qty)
            total += unit * qty
        order.total = total
        order.save(update_fields=["total"])
        orders.append(order)
    return orders


@transaction.atomic
def cancel_order(order_id, by_role):
    """Cancel an order and return its stock to the shelf. Customers cannot cancel
    paid orders or orders with an M-Pesa prompt in flight; staff can (a refund is flagged)."""
    order = Order.objects.select_for_update().get(pk=order_id)
    if order.status == "cancelled":
        return order
    if order.status not in ("pending", "ready"):
        raise ValidationError({"detail": "This order can no longer be cancelled."})
    if by_role == "customer":
        if order.status != "pending":
            raise ValidationError({"detail": "Only pending orders can be cancelled."})
        if order.payment_status in ("paid", "pending"):
            raise ValidationError(
                {"detail": "This order is paid or awaiting payment confirmation. Contact the pharmacy to cancel."}
            )
    for item in order.items.select_related("medicine"):
        if item.medicine_id and order.pharmacy_id:
            PharmacyMedicine.objects.filter(medicine_id=item.medicine_id, pharmacy_id=order.pharmacy_id).update(
                stock=F("stock") + item.quantity
            )
    order.status = "cancelled"
    if order.payment_status == "paid":
        order.payment_status = "refund_due"
    elif order.payment_status in ("failed",):
        pass
    order.save(update_fields=["status", "payment_status", "updated_at"])
    return order


@transaction.atomic
def change_status(order_id, new_status, by_role):
    order = Order.objects.select_for_update().get(pk=order_id)
    if new_status == "cancelled":
        return cancel_order(order_id, by_role)
    if new_status not in TRANSITIONS.get(order.status, set()):
        raise ValidationError({"detail": f"Cannot change an order from '{order.status}' to '{new_status}'."})
    if order.payment_method == "mpesa" and order.payment_status != "paid":
        raise ValidationError({"detail": "This M-Pesa order has not been paid yet."})
    order.status = new_status
    fields = ["status", "updated_at"]
    if new_status == "collected" and order.payment_status != "paid":
        # pay-at-collection: pharmacy took payment over the counter
        order.payment_status = "paid"
        order.paid_at = timezone.now()
        fields += ["payment_status", "paid_at"]
    order.save(update_fields=fields)
    return order

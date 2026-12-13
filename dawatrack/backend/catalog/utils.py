from decimal import ROUND_HALF_UP, Decimal

from django.utils import timezone

from .models import Offer


def active_offer_map():
    """{(pharmacy_id, medicine_id): best current discount %}. Offers expire automatically by date."""
    today = timezone.localdate()
    out = {}
    qs = Offer.objects.filter(is_active=True, start_date__lte=today, end_date__gte=today).values_list(
        "pharmacy_id", "medicine_id", "discount_percent"
    )
    for pharmacy_id, medicine_id, pct in qs:
        key = (pharmacy_id, medicine_id)
        out[key] = max(out.get(key, 0), pct)
    return out


def apply_discount(price, pct):
    price = Decimal(price)
    if not pct:
        return price
    return (price * (Decimal(100) - Decimal(pct)) / Decimal(100)).quantize(Decimal("0.01"), ROUND_HALF_UP)

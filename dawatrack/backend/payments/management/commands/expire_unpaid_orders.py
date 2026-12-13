from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from orders.models import Order
from orders.services import cancel_order
from payments.models import Payment
from payments.services import MAX_AGE_PENDING, refresh_from_daraja


class Command(BaseCommand):
    help = (
        "Housekeeping for M-Pesa orders: confirm stale pending prompts with Daraja, then cancel "
        "unpaid M-Pesa orders older than --minutes so their reserved stock returns to the shelf. "
        "Run every few minutes from cron / systemd timer."
    )

    def add_arguments(self, parser):
        parser.add_argument("--minutes", type=int, default=30)

    def handle(self, *args, **opts):
        stale = Payment.objects.filter(status="pending", created_at__lt=timezone.now() - MAX_AGE_PENDING)
        for p in stale:
            refresh_from_daraja(p, force=True)

        cutoff = timezone.now() - timedelta(minutes=opts["minutes"])
        orders = Order.objects.filter(
            payment_method="mpesa", status="pending", payment_status__in=["unpaid", "failed"], created_at__lt=cutoff
        )
        n = 0
        for o in orders:
            cancel_order(o.pk, "admin")
            n += 1
        self.stdout.write(self.style.SUCCESS(f"Cancelled {n} unpaid M-Pesa order(s)."))

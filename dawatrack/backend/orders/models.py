from decimal import Decimal

from django.db import models


class Order(models.Model):
    """One customer reservation at ONE pharmacy. A cart spanning several pharmacies makes several orders."""

    STATUS = [("pending", "Pending"), ("ready", "Ready for collection"), ("collected", "Collected"), ("cancelled", "Cancelled")]
    METHOD = [("mpesa", "M-Pesa"), ("paylater", "Pay at collection")]
    PAYMENT = [
        ("unpaid", "Unpaid"),
        ("pending", "Awaiting M-Pesa confirmation"),
        ("paid", "Paid"),
        ("failed", "Payment failed"),
        ("refund_due", "Refund due"),
    ]

    reference = models.CharField(max_length=20, unique=True, null=True, blank=True)
    customer = models.ForeignKey("accounts.User", null=True, on_delete=models.SET_NULL, related_name="orders")
    customer_name = models.CharField(max_length=150, blank=True)
    customer_phone = models.CharField(max_length=20, blank=True)
    pharmacy = models.ForeignKey("accounts.Pharmacy", null=True, on_delete=models.SET_NULL, related_name="orders")
    pharmacy_name = models.CharField(max_length=200)
    status = models.CharField(max_length=12, choices=STATUS, default="pending", db_index=True)
    payment_method = models.CharField(max_length=10, choices=METHOD)
    payment_status = models.CharField(max_length=12, choices=PAYMENT, default="unpaid", db_index=True)
    total = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if not self.reference:
            self.reference = f"DT-{1000 + self.pk}"
            super().save(update_fields=["reference"])

    def __str__(self):
        return self.reference


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    medicine = models.ForeignKey("catalog.Medicine", null=True, on_delete=models.SET_NULL)
    medicine_name = models.CharField(max_length=200)
    strength = models.CharField(max_length=60, blank=True)
    form = models.CharField(max_length=60, blank=True)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField()

    @property
    def line_total(self):
        return self.unit_price * self.quantity

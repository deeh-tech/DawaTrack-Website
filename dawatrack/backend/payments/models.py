from django.db import models


class Payment(models.Model):
    """One M-Pesa STK Push attempt. It may cover several orders (one per pharmacy in the cart)."""

    STATUS = [
        ("initiated", "Initiated"),   # created locally, Daraja not confirmed yet
        ("pending", "Awaiting customer PIN"),
        ("success", "Successful"),
        ("failed", "Failed"),
        ("cancelled", "Cancelled by customer"),
        ("timeout", "Timed out"),
        ("review", "Needs review"),   # e.g. amount in callback differs from what we requested
    ]
    FINAL = {"success", "failed", "cancelled", "timeout", "review"}

    user = models.ForeignKey("accounts.User", null=True, on_delete=models.SET_NULL, related_name="payments")
    orders = models.ManyToManyField("orders.Order", related_name="payments")
    phone = models.CharField(max_length=15)
    amount = models.PositiveIntegerField(help_text="Whole KES sent to M-Pesa.")
    status = models.CharField(max_length=10, choices=STATUS, default="initiated", db_index=True)

    merchant_request_id = models.CharField(max_length=64, blank=True)
    checkout_request_id = models.CharField(max_length=64, unique=True, null=True, blank=True)
    mpesa_receipt = models.CharField(max_length=30, unique=True, null=True, blank=True)
    result_code = models.IntegerField(null=True, blank=True)
    result_desc = models.CharField(max_length=255, blank=True)
    transaction_date = models.DateTimeField(null=True, blank=True)
    raw_callback = models.JSONField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    last_queried_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Payment #{self.pk} KSh {self.amount} {self.status}"

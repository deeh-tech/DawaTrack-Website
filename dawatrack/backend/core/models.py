from django.conf import settings
from django.db import models


class StockAlert(models.Model):
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="stock_alerts",
    )
    medicine = models.ForeignKey(
        "catalog.Medicine",
        on_delete=models.CASCADE,
        related_name="stock_alerts",
    )
    pharmacy = models.ForeignKey(
        "accounts.Pharmacy",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="stock_alerts",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    notified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        unique_together = ("customer", "medicine", "pharmacy")

    def __str__(self):
        target = self.pharmacy.name if self.pharmacy else "Any pharmacy"
        return f"{self.customer} -> {self.medicine} ({target})"
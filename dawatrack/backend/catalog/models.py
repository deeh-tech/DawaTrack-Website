from decimal import Decimal

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class Medicine(models.Model):
    name = models.CharField(max_length=200, db_index=True)
    generic = models.CharField(max_length=255, blank=True)
    strength = models.CharField(max_length=60, blank=True)
    form = models.CharField(max_length=60, blank=True)
    category = models.CharField(max_length=100, blank=True, db_index=True)
    description = models.TextField(blank=True)
    prescription_required = models.BooleanField(default=False)
    image_url = models.CharField(
        max_length=800, blank=True,
        help_text="Full https:// URL, or a path such as /images/medicine-1.jpg (file in frontend/public/images).",
    )
    icon = models.CharField(max_length=25, default="💊", help_text="Emoji shown when there is no image.")
    is_active = models.BooleanField(default=True, help_text="Untick to hide from the public catalogue.")
    created_by = models.ForeignKey("accounts.User", null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name", "strength"]
        constraints = [models.UniqueConstraint(fields=["name", "strength", "form"], name="uniq_medicine_variant")]

    def __str__(self):
        return f"{self.name} {self.strength}".strip()


class PharmacyMedicine(models.Model):
    """A pharmacy's stock line for one medicine (price + quantity)."""

    pharmacy = models.ForeignKey("accounts.Pharmacy", on_delete=models.CASCADE, related_name="listings")
    medicine = models.ForeignKey(Medicine, on_delete=models.CASCADE, related_name="listings")
    price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))])
    stock = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["medicine__name"]
        constraints = [models.UniqueConstraint(fields=["pharmacy", "medicine"], name="uniq_pharmacy_medicine")]

    def __str__(self):
        return f"{self.pharmacy} - {self.medicine}"


class Offer(models.Model):
    pharmacy = models.ForeignKey("accounts.Pharmacy", on_delete=models.CASCADE, related_name="offers")
    medicine = models.ForeignKey(Medicine, on_delete=models.CASCADE, related_name="offers")
    title = models.CharField(max_length=120)
    discount_percent = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(90)]
    )
    start_date = models.DateField()
    end_date = models.DateField()
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-end_date"]

    def __str__(self):
        return f"{self.title} ({self.discount_percent}%)"

    @property
    def is_current(self):
        today = timezone.localdate()
        return self.is_active and self.start_date <= today <= self.end_date


from django.contrib import admin

from .models import Medicine, Offer, PharmacyMedicine


@admin.register(Medicine)
class MedicineAdmin(admin.ModelAdmin):
    list_display = ("name", "generic", "strength", "form", "category", "prescription_required", "is_active")
    list_filter = ("category", "prescription_required", "is_active", "form")
    search_fields = ("name", "generic", "category")
    list_editable = ("prescription_required", "is_active")


@admin.register(PharmacyMedicine)
class ListingAdmin(admin.ModelAdmin):
    list_display = ("pharmacy", "medicine", "price", "stock", "updated_at")
    search_fields = ("pharmacy__name", "medicine__name")


@admin.register(Offer)
class OfferAdmin(admin.ModelAdmin):
    list_display = ("title", "pharmacy", "medicine", "discount_percent", "start_date", "end_date", "is_active")

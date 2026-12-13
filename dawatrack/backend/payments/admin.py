from django.contrib import admin

from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "amount", "phone", "status", "mpesa_receipt", "created_at")
    list_filter = ("status",)
    search_fields = ("mpesa_receipt", "checkout_request_id", "phone", "user__email")
    readonly_fields = [f.name for f in Payment._meta.fields]

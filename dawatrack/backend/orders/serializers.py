from django.utils import timezone
from rest_framework import serializers

from .models import Order, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):
    medicineId = serializers.IntegerField(source="medicine_id", read_only=True)
    name = serializers.CharField(source="medicine_name")
    unitPrice = serializers.DecimalField(source="unit_price", max_digits=10, decimal_places=2)
    lineTotal = serializers.DecimalField(source="line_total", max_digits=12, decimal_places=2)

    class Meta:
        model = OrderItem
        fields = ["medicineId", "name", "strength", "form", "unitPrice", "quantity", "lineTotal"]


class OrderSerializer(serializers.ModelSerializer):
    customer = serializers.CharField(source="customer_name")
    customerPhone = serializers.CharField(source="customer_phone")
    pharmacy = serializers.CharField(source="pharmacy_name")
    pharmacyId = serializers.IntegerField(source="pharmacy_id")
    status = serializers.CharField()
    statusLabel = serializers.CharField(source="get_status_display")
    paymentMethod = serializers.CharField(source="payment_method")
    paymentStatus = serializers.CharField(source="payment_status")
    paymentStatusLabel = serializers.CharField(source="get_payment_status_display")
    summary = serializers.SerializerMethodField()
    date = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at")
    items = OrderItemSerializer(many=True)

    class Meta:
        model = Order
        fields = [
            "id", "reference", "customer", "customerPhone", "pharmacy", "pharmacyId", "status", "statusLabel",
            "paymentMethod", "paymentStatus", "paymentStatusLabel", "total", "summary", "date", "createdAt", "items",
        ]

    def get_summary(self, obj):
        items = list(obj.items.all())
        if not items:
            return ""
        first = f"{items[0].medicine_name} {items[0].strength}".strip()
        return first if len(items) == 1 else f"{first} +{len(items) - 1} more"

    def get_date(self, obj):
        return timezone.localtime(obj.created_at).strftime("%d %b %Y")


class CheckoutItemSerializer(serializers.Serializer):
    medicineId = serializers.IntegerField(min_value=1)
    pharmacyId = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=1, max_value=50)


class CheckoutSerializer(serializers.Serializer):
    items = CheckoutItemSerializer(many=True, allow_empty=False, max_length=50)
    paymentMethod = serializers.ChoiceField(choices=["mpesa", "paylater"])
    phone = serializers.CharField(required=False, allow_blank=True, max_length=20)


class StatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["ready", "collected", "cancelled"])

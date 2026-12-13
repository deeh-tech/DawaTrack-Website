

from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import OrderViewSet, pharmacy_sales_report

router = DefaultRouter()
router.register(r"orders", OrderViewSet, basename="order")

urlpatterns = [
    path("pharmacy/reports/sales/", pharmacy_sales_report, name="pharmacy-sales-report"),
] + router.urls
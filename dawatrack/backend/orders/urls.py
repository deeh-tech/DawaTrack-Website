from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import OrderViewSet, admin_platform_activity, pharmacy_sales_report

router = DefaultRouter()
router.register(r"orders", OrderViewSet, basename="order")

urlpatterns = [
    path("pharmacy/reports/sales/", pharmacy_sales_report, name="pharmacy-sales-report"),
    path("admin/platform-activity/", admin_platform_activity, name="admin-platform-activity"),
] + router.urls
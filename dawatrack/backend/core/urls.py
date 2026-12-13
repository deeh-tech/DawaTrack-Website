from django.urls import path

from .views import DashboardStatsView

from .views import CustomerStockAlertDetailView, CustomerStockAlertListCreateView


urlpatterns =[
    path("dashboard/stats/", DashboardStatsView.as_view()),


    path("customer/stock-alerts/", CustomerStockAlertListCreateView.as_view(), name="customer-stock-alerts"),
    path("customer/stock-alerts/<int:pk>/", CustomerStockAlertDetailView.as_view(), name="customer-stock-alert-detail")
]
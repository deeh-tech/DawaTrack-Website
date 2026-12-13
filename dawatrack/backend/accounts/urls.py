from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from . import views

urlpatterns = [
    path("auth/register/", views.RegisterView.as_view()),
    path("auth/login/", views.LoginView.as_view()),
    path("auth/refresh/", TokenRefreshView.as_view()),
    path("auth/logout/", views.LogoutView.as_view()),
    path("auth/me/", views.MeView.as_view()),
    path("auth/password-reset/", views.PasswordResetRequestView.as_view()),
    path("auth/password-reset/confirm/", views.PasswordResetConfirmView.as_view()),
    path("pharmacies/", views.PharmacyListView.as_view()),
    path("pharmacies/<int:pk>/", views.PharmacyDetailView.as_view()),
    path("admin/pharmacies/", views.AdminPharmacyListView.as_view()),
    path("admin/pharmacies/<int:pk>/status/", views.AdminPharmacyStatusView.as_view()),
    path("admin/customers/", views.AdminCustomerListView.as_view()),
    path("admin/customers/<int:pk>/status/", views.AdminCustomerStatusView.as_view()),
]

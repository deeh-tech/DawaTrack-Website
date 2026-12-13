from django.urls import path

from . import views

urlpatterns = [
    path("payments/", views.PaymentListView.as_view()),
    path("payments/mpesa/stk-push/", views.StkPushView.as_view()),
    path("payments/<int:pk>/status/", views.PaymentStatusView.as_view()),
    path("payments/<int:pk>/reconcile/", views.ReconcileView.as_view()),
    # Daraja callback. Kept free of words like "mpesa"/"safaricom", which Daraja can reject in URLs.
    path("payments/callback/<str:secret>/", views.CallbackView.as_view()),
]

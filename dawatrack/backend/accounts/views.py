from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.db.models import Q
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from core.permissions import IsAdminRole

from .models import Pharmacy, User
from .payloads import pharmacy_payload, user_payload
from .serializers import (
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    _validate_pw,
)

RESTRICTED_MSG = "Your account is currently restricted. Please contact the administrator."


def _tokens_for(user):
    refresh = RefreshToken.for_user(user)
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


class _AuthThrottled(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"


class RegisterView(_AuthThrottled):
    def post(self, request):
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = s.save()
        return Response({**_tokens_for(user), "user": user_payload(user, request=request)}, status=status.HTTP_201_CREATED)


class LoginView(_AuthThrottled):
    def post(self, request):
        s = LoginSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        user = authenticate(request, email=d["email"].strip().lower(), password=d["password"])
        if user is None or user.role != d["role"]:
            return Response({"detail": "Invalid email, password or account type."}, status=401)
        if user.is_restricted:
            return Response({"detail": RESTRICTED_MSG}, status=403)
        return Response({**_tokens_for(user), "user": user_payload(user, request=request)})


class LogoutView(APIView):
    def post(self, request):
        try:
            RefreshToken(request.data.get("refresh", "")).blacklist()
        except TokenError:
            pass
        return Response(status=204)


class MeView(APIView):
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        return Response(user_payload(request.user, request=request))

    def patch(self, request):
        s = ProfileUpdateSerializer(data=request.data, context={"request": request}, partial=True)
        s.is_valid(raise_exception=True)
        user = s.save(request.user)
        return Response(user_payload(user, request=request))

    def delete(self, request):
        """Permanently delete the account. Requires the current password."""
        if request.user.role == "admin":
            return Response({"detail": "Administrator accounts cannot be deleted here."}, status=403)
        if not request.user.check_password(request.data.get("password", "")):
            return Response({"detail": "Incorrect password."}, status=400)
        request.user.delete()
        return Response(status=204)


class PasswordResetRequestView(_AuthThrottled):
    def post(self, request):
        s = PasswordResetRequestSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = User.objects.filter(email__iexact=s.validated_data["email"], is_active=True).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
            send_mail(
                "Reset your DawaTrack password",
                f"Use this link to choose a new password:\n\n{link}\n\n"
                "If you did not request this, you can ignore this email.",
                settings.DEFAULT_FROM_EMAIL,
                [user.email],
                fail_silently=True,
            )
        # Same answer whether or not the account exists (prevents account enumeration).
        return Response({"detail": "If that email is registered, reset instructions have been sent."})


class PasswordResetConfirmView(_AuthThrottled):
    def post(self, request):
        s = PasswordResetConfirmSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(d["uid"])))
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            user = None
        if user is None or not default_token_generator.check_token(user, d["token"]):
            return Response({"detail": "This reset link is invalid or has expired."}, status=400)
        try:
            _validate_pw(d["password"], user)
        except Exception as exc:
            return Response({"password": getattr(exc, "detail", [str(exc)])}, status=400)
        user.set_password(d["password"])
        user.save(update_fields=["password"])
        return Response({"detail": "Password updated. You can now sign in."})


# ---------------- public pharmacy directory ----------------
class PharmacyListView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        qs = Pharmacy.objects.select_related("user").filter(user__status="approved")
        q = request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(location__icontains=q) | Q(address__icontains=q))
        return Response([pharmacy_payload(p, request=request) for p in qs])


class PharmacyDetailView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request, pk):
        p = Pharmacy.objects.select_related("user").filter(pk=pk, user__status="approved").first()
        if not p:
            return Response({"detail": "Pharmacy not found."}, status=404)
        return Response(pharmacy_payload(p, request=request))


# ---------------- administrator ----------------
PHARMACY_STATUSES = {"pending", "approved", "rejected", "suspended"}
CUSTOMER_STATUSES = {"active", "suspended"}


class AdminPharmacyListView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        qs = Pharmacy.objects.select_related("user").order_by("-created_at")
        st = request.query_params.get("status")
        if st in PHARMACY_STATUSES:
            qs = qs.filter(user__status=st)
        return Response([pharmacy_payload(p, include_private=True, request=request) for p in qs])


class AdminPharmacyStatusView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        new = request.data.get("status")
        if new not in PHARMACY_STATUSES:
            return Response({"detail": f"status must be one of {sorted(PHARMACY_STATUSES)}"}, status=400)
        try:
            p = Pharmacy.objects.select_related("user").get(pk=pk)
        except Pharmacy.DoesNotExist:
            return Response({"detail": "Pharmacy not found."}, status=404)
        p.user.status = new
        p.user.save(update_fields=["status"])
        if new in ("approved", "rejected"):
            send_mail(
                f"Your DawaTrack pharmacy registration was {new}",
                f"Hello {p.name},\n\nYour registration has been {new} by the DawaTrack administrator.",
                settings.DEFAULT_FROM_EMAIL,
                [p.user.email],
                fail_silently=True,
            )
        return Response(pharmacy_payload(p, include_private=True, request=request))


class AdminCustomerListView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        qs = User.objects.filter(role="customer").order_by("-date_joined")
        q = request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(Q(email__icontains=q) | Q(full_name__icontains=q) | Q(phone__icontains=q))
        return Response(
            [
                {
                    "id": u.id,
                    "fullName": u.full_name,
                    "email": u.email,
                    "phone": u.phone,
                    "location": u.location,
                    "status": u.status,
                    "joined": u.date_joined.isoformat(),
                }
                for u in qs
            ]
        )


class AdminCustomerStatusView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        new = request.data.get("status")
        if new not in CUSTOMER_STATUSES:
            return Response({"detail": f"status must be one of {sorted(CUSTOMER_STATUSES)}"}, status=400)
        updated = User.objects.filter(pk=pk, role="customer").update(status=new)
        if not updated:
            return Response({"detail": "Customer not found."}, status=404)
        return Response({"id": pk, "status": new})
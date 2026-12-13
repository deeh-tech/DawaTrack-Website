from django.contrib.auth import password_validation
from django.db import transaction
from rest_framework import serializers

from .models import Pharmacy, User


def _validate_pw(password, user=None):
    try:
        password_validation.validate_password(password, user=user)
    except Exception as exc:  # django ValidationError
        raise serializers.ValidationError(list(getattr(exc, "messages", [str(exc)])))


class RegisterSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=["customer", "pharmacy"])
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    confirmPassword = serializers.CharField(write_only=True, trim_whitespace=False)
    fullName = serializers.CharField(required=False, allow_blank=True, max_length=150)
    phone = serializers.CharField(required=False, allow_blank=True, max_length=20)
    location = serializers.CharField(required=False, allow_blank=True, max_length=200)
    pharmacyName = serializers.CharField(required=False, allow_blank=True, max_length=200)
    registrationId = serializers.CharField(required=False, allow_blank=True, max_length=100)
    contact = serializers.CharField(required=False, allow_blank=True, max_length=20)

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate(self, attrs):
        if attrs["password"] != attrs["confirmPassword"]:
            raise serializers.ValidationError({"confirmPassword": "Your passwords do not match."})

        required = (
            ["fullName", "phone", "location"]
            if attrs["role"] == "customer"
            else ["pharmacyName", "registrationId", "contact", "location"]
        )
        missing = {f: "This field is required." for f in required if not str(attrs.get(f, "")).strip()}
        if missing:
            raise serializers.ValidationError(missing)

        if attrs["role"] == "pharmacy" and Pharmacy.objects.filter(
            registration_id__iexact=attrs["registrationId"].strip()
        ).exists():
            raise serializers.ValidationError(
                {"registrationId": "A pharmacy with this registration ID is already registered."}
            )

        try:
            _validate_pw(attrs["password"], User(email=attrs["email"], full_name=attrs.get("fullName", "")))
        except serializers.ValidationError as exc:
            raise serializers.ValidationError({"password": exc.detail})
        return attrs

    @transaction.atomic
    def create(self, data):
        role = data["role"]
        user = User.objects.create_user(
            email=data["email"],
            password=data["password"],
            role=role,
            status="active" if role == "customer" else "pending",
            full_name=data.get("fullName", "").strip(),
            phone=(data.get("phone") or data.get("contact") or "").strip(),
            location=data.get("location", "").strip(),
        )
        if role == "pharmacy":
            Pharmacy.objects.create(
                user=user,
                name=data["pharmacyName"].strip(),
                registration_id=data["registrationId"].strip(),
                contact=data["contact"].strip(),
                location=data["location"].strip(),
                email=user.email,
            )
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(trim_whitespace=False)
    role = serializers.ChoiceField(choices=["customer", "pharmacy", "admin"])


class ProfileUpdateSerializer(serializers.Serializer):
    fullName = serializers.CharField(required=False, max_length=150)
    phone = serializers.CharField(required=False, allow_blank=True, max_length=20)
    location = serializers.CharField(required=False, max_length=200)
    email = serializers.EmailField(required=False)
    # pharmacy only (registration ID is deliberately NOT editable: it is verified by an admin)
    pharmacyName = serializers.CharField(required=False, max_length=200)
    contact = serializers.CharField(required=False, max_length=20)
    address = serializers.CharField(required=False, allow_blank=True, max_length=255)
    hours = serializers.CharField(required=False, allow_blank=True, max_length=120)
    logo = serializers.ImageField(required=False, allow_null=True)
    image = serializers.ImageField(required=False, allow_null=True)

    def validate_email(self, value):
        value = value.strip().lower()
        user = self.context["request"].user
        if User.objects.filter(email__iexact=value).exclude(pk=user.pk).exists():
            raise serializers.ValidationError("This email is already in use.")
        return value

    @transaction.atomic
    def save(self, user):
        d = self.validated_data
        for src, dst in (("fullName", "full_name"), ("phone", "phone"), ("location", "location"), ("email", "email")):
            if src in d:
                setattr(user, dst, d[src])
        user.save()
        pharmacy = getattr(user, "pharmacy", None)
        if pharmacy is not None:
            for src, dst in (
                ("pharmacyName", "name"),
                ("contact", "contact"),
                ("address", "address"),
                ("hours", "hours"),
                ("location", "location"),
            ):
                if src in d:
                    setattr(pharmacy, dst, d[src])
            if "email" in d:
                pharmacy.email = d["email"]
            for media_field in ("logo", "image"):
                if media_field in d and hasattr(pharmacy, media_field):
                    setattr(pharmacy, media_field, d[media_field])
            pharmacy.save()
        return user


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False)
    confirmPassword = serializers.CharField(trim_whitespace=False)

    def validate(self, attrs):
        if attrs["password"] != attrs["confirmPassword"]:
            raise serializers.ValidationError({"confirmPassword": "Your passwords do not match."})
        return attrs
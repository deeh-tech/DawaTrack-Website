from decimal import Decimal, InvalidOperation

from django.core.exceptions import ObjectDoesNotExist
from django.db import IntegrityError, transaction
from django.db.models import Prefetch, Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from core.permissions import IsAdminRole, IsApprovedPharmacy, IsPharmacyRole

from .models import Medicine, Offer, PharmacyMedicine
from .serializers import ListingSerializer, MedicineSerializer, OfferSerializer
from .utils import active_offer_map


class MedicineViewSet(viewsets.ModelViewSet):
    serializer_class = MedicineSerializer

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        if self.action == "create":
            return [(IsApprovedPharmacy | IsAdminRole)()]
        return [IsAdminRole()]  # update / delete: administrator moderation

    def _is_admin(self):
        u = self.request.user
        return bool(u and u.is_authenticated and u.role == "admin")

    def get_queryset(self):
        admin = self._is_admin()
        listings = PharmacyMedicine.objects.select_related("pharmacy")
        if not admin:
            listings = listings.filter(pharmacy__user__status="approved")
        qs = Medicine.objects.all() if admin else Medicine.objects.filter(is_active=True)
        qs = qs.prefetch_related(Prefetch("listings", queryset=listings, to_attr="visible_listings"))
        p = self.request.query_params
        q = (p.get("q") or p.get("search") or "").strip()
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(generic__icontains=q) | Q(category__icontains=q))
        if p.get("category"):
            qs = qs.filter(category__iexact=p["category"])
        return qs

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["offer_map"] = active_offer_map()
        return ctx

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    def perform_destroy(self, instance):
        instance.is_active = False  # soft delete keeps order history intact
        instance.save(update_fields=["is_active"])


class ListingViewSet(viewsets.ModelViewSet):
    """A pharmacy's own inventory. Admins can read all listings."""

    serializer_class = ListingSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [(IsPharmacyRole | IsAdminRole)()]
        return [IsApprovedPharmacy()]

    def get_queryset(self):
        qs = PharmacyMedicine.objects.select_related("medicine", "pharmacy")
        user = self.request.user
        if user.role == "pharmacy":
            qs = qs.filter(pharmacy__user=user)
        elif self.request.query_params.get("pharmacy"):
            qs = qs.filter(pharmacy_id=self.request.query_params["pharmacy"])
        q = self.request.query_params.get("q", "").strip()
        if q:
            qs = qs.filter(Q(medicine__name__icontains=q) | Q(medicine__generic__icontains=q))
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        try:
            pharmacy = request.user.pharmacy
        except ObjectDoesNotExist:
            return Response(
                {"detail": "No pharmacy profile is associated with this account."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        data = request.data
        raw_med_id = data.get("medicineId") if "medicineId" in data else data.get("medicine_id")
        is_new_flag = str(raw_med_id).strip().lower() in ("new", "", "none", "null")

        if raw_med_id is not None and not is_new_flag:
            try:
                med_pk = int(raw_med_id)
            except (ValueError, TypeError):
                return Response(
                    {"detail": "Invalid medicine ID."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            medicine = Medicine.objects.filter(pk=med_pk, is_active=True).first()
            if not medicine:
                return Response(
                    {"detail": "Selected medicine was not found or is inactive."},
                    status=status.HTTP_404_NOT_FOUND,
                )
        else:
            name = (data.get("name") or "").strip()
            generic = (data.get("generic") or "").strip()
            strength = (data.get("strength") or "").strip()
            form = (data.get("form") or "").strip()
            category = (data.get("category") or "Other").strip()
            description = (data.get("description") or "").strip()
            icon = (data.get("image") or "💊").strip()[:25] or "💊"
            prescription_required = bool(
                data.get("prescriptionRequired", data.get("prescription_required", False))
            )

            if not name or not form:
                return Response(
                    {"detail": "Medicine name and form are required to create a new medicine."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            medicine = Medicine.objects.filter(
                name__iexact=name,
                strength__iexact=strength,
                form__iexact=form,
            ).first()

            if medicine and not medicine.is_active:
                return Response(
                    {"detail": "This medicine has been disabled by the administrator."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not medicine:
                try:
                    medicine = Medicine.objects.create(
                        name=name,
                        generic=generic or name,
                        strength=strength,
                        form=form,
                        category=category or "Other",
                        description=description,
                        icon=icon,
                        prescription_required=prescription_required,
                        is_active=True,
                        created_by=request.user,
                    )
                except IntegrityError:
                    medicine = Medicine.objects.filter(
                        name__iexact=name,
                        strength__iexact=strength,
                        form__iexact=form,
                    ).first()
                    if not medicine:
                        return Response(
                            {"detail": "Could not save medicine due to a duplicate record conflict."},
                            status=status.HTTP_400_BAD_REQUEST,
                        )

        raw_price = data.get("price")
        raw_stock = data.get("stock")
        if raw_price in (None, "") or raw_stock in (None, "") or isinstance(raw_stock, bool):
            return Response(
                {"detail": "Both price and stock are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            price = Decimal(str(raw_price))
            stock_dec = Decimal(str(raw_stock))
            if stock_dec != stock_dec.to_integral_value():
                raise InvalidOperation()
            stock = int(stock_dec)
        except (InvalidOperation, ValueError, TypeError):
            return Response(
                {"detail": "Price must be a valid number and stock must be a whole number."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if price.is_nan() or price.is_infinite() or price < Decimal("0.01") or stock < 0:
            return Response(
                {"detail": "Price must be at least 0.01 and stock cannot be negative."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        listing, _ = PharmacyMedicine.objects.update_or_create(
            pharmacy=pharmacy,
            medicine=medicine,
            defaults={
                "price": price,
                "stock": stock,
            },
        )

        serializer = self.get_serializer(listing)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class OfferViewSet(viewsets.ModelViewSet):
    serializer_class = OfferSerializer
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsApprovedPharmacy()]

    def get_queryset(self):
        qs = Offer.objects.select_related("pharmacy", "medicine")
        user = self.request.user
        mine = self.request.query_params.get("mine")
        if user.is_authenticated and user.role == "admin":
            return qs
        if user.is_authenticated and user.role == "pharmacy" and (mine or self.action not in ("list", "retrieve")):
            return qs.filter(pharmacy__user=user)
        today = timezone.localdate()
        return qs.filter(
            is_active=True, start_date__lte=today, end_date__gte=today, pharmacy__user__status="approved"
        )

    def perform_create(self, serializer):
        try:
            pharmacy = self.request.user.pharmacy
        except ObjectDoesNotExist:
            raise ValidationError("No pharmacy profile is associated with this account.")
        serializer.save(pharmacy=pharmacy)
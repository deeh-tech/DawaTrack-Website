from django.core.exceptions import ObjectDoesNotExist
from rest_framework import serializers

from .models import Medicine, Offer, PharmacyMedicine
from .utils import apply_discount


class MedicineSerializer(serializers.ModelSerializer):
    """Public shape mirrors the frontend mock: {id, name, generic, ..., image, prices:[{pharmacyId, price, stock}]}"""

    image = serializers.CharField(source="icon", required=False, max_length=25)
    imageUrl = serializers.CharField(source="image_url", required=False, allow_blank=True, max_length=800)
    prescriptionRequired = serializers.BooleanField(source="prescription_required", required=False)
    isActive = serializers.BooleanField(source="is_active", required=False)
    prices = serializers.SerializerMethodField()

    class Meta:
        model = Medicine
        fields = [
            "id", "name", "generic", "strength", "form", "category", "description",
            "prescriptionRequired", "image", "imageUrl", "isActive", "prices",
        ]
        validators = []

    def get_prices(self, obj):
        offers = self.context.get("offer_map", {})
        listings = getattr(obj, "visible_listings", None)
        if listings is None:
            listings = obj.listings.select_related("pharmacy").all()
        rows = []
        for listing in listings:
            pct = offers.get((listing.pharmacy_id, obj.id), 0)
            rows.append(
                {
                    "pharmacyId": listing.pharmacy_id,
                    "pharmacyName": listing.pharmacy.name,
                    "location": listing.pharmacy.location,
                    "price": float(listing.price),
                    "stock": listing.stock,
                    "discount": pct,
                    "offerPrice": float(apply_discount(listing.price, pct)) if pct else None,
                    "updatedAt": listing.updated_at.isoformat(),
                }
            )
        return rows

    def validate(self, attrs):
        name = attrs.get("name", getattr(self.instance, "name", "")).strip()
        strength = attrs.get("strength", getattr(self.instance, "strength", "")).strip()
        form = attrs.get("form", getattr(self.instance, "form", "")).strip()
        qs = Medicine.objects.filter(name__iexact=name, strength__iexact=strength, form__iexact=form)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("This medicine (name, strength and form) already exists.")
        return attrs


class MedicineBriefSerializer(serializers.ModelSerializer):
    image = serializers.CharField(source="icon")
    imageUrl = serializers.CharField(source="image_url")
    prescriptionRequired = serializers.BooleanField(source="prescription_required")

    class Meta:
        model = Medicine
        fields = [
            "id", "name", "generic", "strength", "form", "category", "description",
            "prescriptionRequired", "image", "imageUrl",
        ]


class ListingSerializer(serializers.ModelSerializer):
    """Pharmacy inventory line. To list a brand-new medicine, omit medicineId and send
    name/strength/form (generic, category, image optional) - it is created or matched."""

    medicineId = serializers.PrimaryKeyRelatedField(
        source="medicine", queryset=Medicine.objects.all(), required=False
    )
    medicine = MedicineBriefSerializer(read_only=True)
    pharmacyId = serializers.IntegerField(source="pharmacy_id", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)
    # write-only fields for creating a new catalogue entry
    name = serializers.CharField(write_only=True, required=False, max_length=200)
    generic = serializers.CharField(write_only=True, required=False, allow_blank=True, max_length=255)
    strength = serializers.CharField(write_only=True, required=False, allow_blank=True, max_length=60)
    form = serializers.CharField(write_only=True, required=False, allow_blank=True, max_length=60)
    category = serializers.CharField(write_only=True, required=False, allow_blank=True, max_length=100)
    description = serializers.CharField(write_only=True, required=False, allow_blank=True)
    prescriptionRequired = serializers.BooleanField(write_only=True, required=False)
    image = serializers.CharField(write_only=True, required=False, max_length=25)

    class Meta:
        model = PharmacyMedicine
        fields = [
            "id", "medicineId", "medicine", "pharmacyId", "price", "stock", "updatedAt",
            "name", "generic", "strength", "form", "category", "description", "prescriptionRequired", "image",
        ]
        validators = []

    NEW_FIELDS = ("name", "generic", "strength", "form", "category", "description", "prescriptionRequired", "image")

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if "medicineId" in self.fields:
            self.fields["medicineId"].queryset = Medicine.objects.filter(is_active=True)

    def validate(self, attrs):
        if self.instance is None:
            if "medicine" not in attrs and not (attrs.get("name") and attrs.get("form")):
                raise serializers.ValidationError("Choose an existing medicine or provide name and form.")
        else:
            # updates may only change price and stock
            for f in self.NEW_FIELDS + ("medicine",):
                attrs.pop(f, None)
        return attrs

    def create(self, validated):
        user = self.context["request"].user
        try:
            pharmacy = user.pharmacy
        except ObjectDoesNotExist:
            raise serializers.ValidationError("No pharmacy profile is associated with this account.")

        new_data = {f: validated.pop(f) for f in self.NEW_FIELDS if f in validated}
        medicine = validated.pop("medicine", None)

        if medicine is None:
            clean_name = new_data["name"].strip()
            clean_strength = new_data.get("strength", "").strip()
            clean_form = new_data.get("form", "").strip()

            medicine = Medicine.objects.filter(
                name__iexact=clean_name,
                strength__iexact=clean_strength,
                form__iexact=clean_form,
            ).first()

            if medicine is None:
                medicine = Medicine.objects.create(
                    name=clean_name,
                    generic=new_data.get("generic", "").strip() or clean_name,
                    strength=clean_strength,
                    form=clean_form,
                    category=new_data.get("category", "").strip() or "Other",
                    description=new_data.get("description", "").strip(),
                    prescription_required=new_data.get("prescriptionRequired", False),
                    icon=(new_data.get("image") or "💊").strip() or "💊",
                    created_by=user,
                )
            elif not medicine.is_active:
                raise serializers.ValidationError("This medicine has been disabled by the administrator.")

        listing, _ = PharmacyMedicine.objects.update_or_create(
            pharmacy=pharmacy,
            medicine=medicine,
            defaults={
                "price": validated["price"],
                "stock": validated["stock"],
            },
        )
        return listing


class OfferSerializer(serializers.ModelSerializer):
    medicineId = serializers.PrimaryKeyRelatedField(
        source="medicine", queryset=Medicine.objects.all()
    )
    pharmacyId = serializers.IntegerField(source="pharmacy_id", read_only=True)
    discount = serializers.IntegerField(source="discount_percent", min_value=1, max_value=90)
    start = serializers.DateField(source="start_date")
    end = serializers.DateField(source="end_date")
    active = serializers.BooleanField(source="is_active", required=False)
    isCurrent = serializers.BooleanField(source="is_current", read_only=True)
    medicine = MedicineBriefSerializer(read_only=True)
    pharmacy = serializers.SerializerMethodField()
    price = serializers.SerializerMethodField()
    offerPrice = serializers.SerializerMethodField()
    stock = serializers.SerializerMethodField()

    class Meta:
        model = Offer
        fields = [
            "id", "title", "medicineId", "pharmacyId", "discount", "start", "end", "active",
            "isCurrent", "medicine", "pharmacy", "price", "offerPrice", "stock",
        ]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if "medicineId" in self.fields:
            self.fields["medicineId"].queryset = Medicine.objects.filter(is_active=True)

    def _listing(self, obj):
        cache = self.context.setdefault("_listing_cache", {})
        key = (obj.pharmacy_id, obj.medicine_id)
        if key not in cache:
            cache[key] = PharmacyMedicine.objects.filter(
                pharmacy_id=obj.pharmacy_id, medicine_id=obj.medicine_id
            ).first()
        return cache[key]

    def get_pharmacy(self, obj):
        return {"id": obj.pharmacy_id, "name": obj.pharmacy.name, "location": obj.pharmacy.location}

    def get_price(self, obj):
        listing = self._listing(obj)
        return float(listing.price) if listing else None

    def get_offerPrice(self, obj):
        listing = self._listing(obj)
        return float(apply_discount(listing.price, obj.discount_percent)) if listing else None

    def get_stock(self, obj):
        listing = self._listing(obj)
        return listing.stock if listing else 0

    def validate(self, attrs):
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end < start:
            raise serializers.ValidationError({"end": "The end date cannot be before the start date."})
        request = self.context["request"]
        try:
            pharmacy = request.user.pharmacy
        except ObjectDoesNotExist:
            raise serializers.ValidationError("No pharmacy profile is associated with this account.")

        medicine = attrs.get("medicine", getattr(self.instance, "medicine", None))
        if self.instance is None or "medicine" in attrs:
            if not PharmacyMedicine.objects.filter(pharmacy=pharmacy, medicine=medicine).exists():
                raise serializers.ValidationError(
                    {"medicineId": "Add this medicine to your inventory with a price before creating an offer."}
                )
        return attrs
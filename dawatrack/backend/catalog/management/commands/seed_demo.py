from datetime import timedelta

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from accounts.models import Pharmacy, User
from catalog.models import Medicine, Offer, PharmacyMedicine

PHARMACIES = [
    ("greenlife@dawatrack.test", "GreenLife Pharmacy", "PPB-DEMO-001", "+254700111222", "Eldoret CBD", "Uganda Road, Eldoret", "Mon–Sat, 8:00 AM–9:00 PM", "approved", "4.8"),
    ("carepoint@dawatrack.test", "CarePoint Chemist", "PPB-DEMO-002", "+254711222333", "Kesses", "Kesses Centre, Uasin Gishu", "Daily, 8:00 AM–8:00 PM", "approved", "4.6"),
    ("wellness@dawatrack.test", "Wellness Plus Pharmacy", "PPB-DEMO-003", "+254722333444", "Pioneer", "Pioneer Estate, Eldoret", "Mon–Sun, 9:00 AM–10:00 PM", "approved", "4.7"),
    ("townmed@dawatrack.test", "TownMed Pharmacy", "PPB-DEMO-004", "+254733444555", "Eldoret CBD", "Oloo Street, Eldoret", "Mon–Sat, 8:00 AM–7:00 PM", "pending", "0"),
]
# name, generic, strength, form, category, icon, {pharmacy index: (price, stock)}
MEDICINES = [
    ("Paracetamol", "Paracetamol", "500 mg", "Tablets", "Pain relief", "💊", {0: (120, 80), 1: (100, 42), 2: (130, 25)}),
    ("Cetirizine", "Cetirizine hydrochloride", "10 mg", "Tablets", "Allergy", "🩺", {0: (180, 35), 1: (160, 0), 2: (175, 18)}),
    ("Vitamin C", "Ascorbic acid", "500 mg", "Tablets", "Vitamins", "🍊", {0: (250, 40), 1: (230, 28)}),
    ("Antacid suspension", "Aluminium hydroxide + magnesium hydroxide", "200 ml", "Suspension", "Digestive health", "🧴", {0: (320, 14), 2: (300, 9)}),
]
# (pharmacy idx, medicine idx, title, discount, start offset days, end offset days)
OFFERS = [(1, 2, "Wellness week", 15, -3, 11), (0, 0, "Everyday relief", 10, -3, 16)]


class Command(BaseCommand):
    help = "Load demo data (the same sample pharmacies/medicines as the frontend mock) and an admin user. Development only."

    def add_arguments(self, parser):
        parser.add_argument("--password", default="Demo12345!", help="Password for all demo accounts")
        parser.add_argument("--admin-email", default="admin@dawatrack.test")
        parser.add_argument("--force", action="store_true", help="Allow when DEBUG is False")

    @transaction.atomic
    def handle(self, *args, **o):
        if not settings.DEBUG and not o["force"]:
            raise CommandError("Refusing to create well-known demo accounts when DEBUG is False (use --force).")
        pw = o["password"]

        admin, created = User.objects.get_or_create(
            email=o["admin_email"], defaults=dict(role="admin", status="active", is_staff=True, is_superuser=True, full_name="System Administrator")
        )
        if created:
            admin.set_password(pw)
            admin.save()

        pharmacies = []
        for email, name, reg, phone, loc, addr, hours, status, rating in PHARMACIES:
            user, c = User.objects.get_or_create(
                email=email, defaults=dict(role="pharmacy", status=status, phone=phone, location=loc, full_name=name)
            )
            if c:
                user.set_password(pw)
                user.save()
            ph, _ = Pharmacy.objects.get_or_create(
                user=user,
                defaults=dict(name=name, registration_id=reg, contact=phone, location=loc, address=addr, hours=hours, rating=rating, email=email),
            )
            pharmacies.append(ph)

        meds = []
        for name, generic, strength, form, cat, icon, prices in MEDICINES:
            med, _ = Medicine.objects.get_or_create(
                name=name, strength=strength, form=form, defaults=dict(generic=generic, category=cat, icon=icon)
            )
            meds.append(med)
            for idx, (price, stock) in prices.items():
                PharmacyMedicine.objects.get_or_create(pharmacy=pharmacies[idx], medicine=med, defaults=dict(price=price, stock=stock))

        today = timezone.localdate()
        for ph_i, med_i, title, pct, s, e in OFFERS:
            Offer.objects.get_or_create(
                pharmacy=pharmacies[ph_i], medicine=meds[med_i], title=title,
                defaults=dict(discount_percent=pct, start_date=today + timedelta(days=s), end_date=today + timedelta(days=e)),
            )

        cust, c = User.objects.get_or_create(
            email="customer@dawatrack.test",
            defaults=dict(role="customer", status="active", full_name="Jane Wanjiku", phone="0712345678", location="Eldoret"),
        )
        if c:
            cust.set_password(pw)
            cust.save()

        self.stdout.write(self.style.SUCCESS("Demo data loaded."))
        self.stdout.write(f"  admin     {o['admin_email']} / {pw}")
        self.stdout.write(f"  customer  customer@dawatrack.test / {pw}")
        self.stdout.write(f"  pharmacy  greenlife@dawatrack.test / {pw}  (approved; also carepoint@, wellness@; townmed@ is pending)")

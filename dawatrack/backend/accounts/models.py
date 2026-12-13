from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create(self, email, password, **extra):
        if not email:
            raise ValueError("An email address is required.")
        user = self.model(email=self.normalize_email(email).lower(), **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("role", "customer")
        extra.setdefault("status", "active")
        return self._create(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.update(role="admin", status="active", is_staff=True, is_superuser=True)
        return self._create(email, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    ROLE_CHOICES = [("customer", "Customer"), ("pharmacy", "Pharmacy"), ("admin", "Administrator")]
    # customers: active | suspended.  pharmacies: pending | approved | rejected | suspended.
    STATUS_CHOICES = [
        ("active", "Active"),
        ("pending", "Pending approval"),
        ("approved", "Approved"),
        ("rejected", "Rejected"),
        ("suspended", "Suspended"),
    ]

    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    location = models.CharField(max_length=200, blank=True)
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default="customer", db_index=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="active", db_index=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()
    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    def __str__(self):
        return f"{self.email} ({self.role})"

    @property
    def is_restricted(self):
        return self.status in ("rejected", "suspended")


class Pharmacy(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="pharmacy")
    name = models.CharField(max_length=200)
    registration_id = models.CharField(max_length=100, unique=True)
    contact = models.CharField(max_length=20)
    location = models.CharField(max_length=200)
    address = models.CharField(max_length=255, blank=True)
    email = models.EmailField(blank=True, help_text="Public contact email (defaults to account email).")
    hours = models.CharField(max_length=120, blank=True)
    logo = models.ImageField(upload_to="pharmacies/logos/", blank=True, null=True)
    image = models.ImageField(upload_to="pharmacies/images/", blank=True, null=True)
    rating = models.DecimalField(max_digits=2, decimal_places=1, default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = "pharmacies"
        ordering = ["name"]

    def __str__(self):
        return self.name

    @property
    def status(self):
        return self.user.status

    @property
    def is_approved(self):
        return self.user.status == "approved"
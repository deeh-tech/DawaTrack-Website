from rest_framework.test import APITestCase

from accounts.models import Pharmacy, User


class AuthTests(APITestCase):
    reg = {
        "role": "customer", "email": "New@Test.com", "password": "Str0ng-Pass!", "confirmPassword": "Str0ng-Pass!",
        "fullName": "New User", "phone": "0712345678", "location": "Eldoret",
    }

    def test_register_login_me(self):
        res = self.client.post("/api/auth/register/", self.reg, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["user"]["email"], "new@test.com")
        res = self.client.post("/api/auth/login/", {"email": "new@test.com", "password": "Str0ng-Pass!", "role": "customer"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + res.data["access"])
        self.assertEqual(self.client.get("/api/auth/me/").data["role"], "customer")

    def test_wrong_role_or_password_is_401(self):
        self.client.post("/api/auth/register/", self.reg, format="json")
        bad = self.client.post("/api/auth/login/", {"email": "new@test.com", "password": "Str0ng-Pass!", "role": "pharmacy"}, format="json")
        self.assertEqual(bad.status_code, 401)

    def test_cannot_register_as_admin(self):
        res = self.client.post("/api/auth/register/", {**self.reg, "role": "admin"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_weak_password_rejected(self):
        res = self.client.post("/api/auth/register/", {**self.reg, "password": "12345678", "confirmPassword": "12345678"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_pharmacy_registers_pending_and_admin_approves(self):
        res = self.client.post(
            "/api/auth/register/",
            {"role": "pharmacy", "email": "ph@test.com", "password": "Str0ng-Pass!", "confirmPassword": "Str0ng-Pass!",
             "pharmacyName": "Test Pharmacy", "registrationId": "PPB-1", "contact": "0700000000", "location": "Eldoret"},
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data["user"]["status"], "pending")
        self.assertEqual(self.client.get("/api/pharmacies/").data, [])  # not public yet

        admin = User.objects.create_superuser("admin@test.com", "Adm1n-Pass!")
        self.client.credentials()
        self.client.force_authenticate(admin)
        pid = Pharmacy.objects.get().id
        res = self.client.post(f"/api/admin/pharmacies/{pid}/status/", {"status": "approved"}, format="json")
        self.assertEqual(res.status_code, 200)
        self.client.force_authenticate(None)
        self.assertEqual(len(self.client.get("/api/pharmacies/").data), 1)

    def test_suspended_user_cannot_login(self):
        u = User.objects.create_user("s@test.com", "Str0ng-Pass!", status="suspended")
        res = self.client.post("/api/auth/login/", {"email": u.email, "password": "Str0ng-Pass!", "role": "customer"}, format="json")
        self.assertEqual(res.status_code, 403)

    def test_non_admin_cannot_use_admin_endpoints(self):
        u = User.objects.create_user("c@test.com", "Str0ng-Pass!")
        self.client.force_authenticate(u)
        self.assertEqual(self.client.get("/api/admin/pharmacies/").status_code, 403)
        self.assertEqual(self.client.get("/api/payments/?status=success").status_code, 200)  # own payments only

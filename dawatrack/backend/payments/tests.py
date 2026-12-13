"""End-to-end tests of checkout + M-Pesa flow with Daraja mocked out.  Run:  python manage.py test"""
import itertools
from unittest.mock import patch

from django.test import override_settings
from rest_framework.test import APITestCase

from accounts.models import Pharmacy, User
from catalog.models import Medicine, PharmacyMedicine
from orders.models import Order
from payments.models import Payment

SECRET = "test-callback-secret-123"
_ids = itertools.count(1)


def fake_stk_push(*args, **kwargs):
    n = next(_ids)
    return {"MerchantRequestID": f"m{n}", "CheckoutRequestID": f"ws_CO_{n}", "ResponseCode": "0"}


def callback_body(checkout_id, code=0, amount=200, receipt="QGH7XYZ123"):
    cb = {"MerchantRequestID": "m", "CheckoutRequestID": checkout_id, "ResultCode": code, "ResultDesc": "desc"}
    if code == 0:
        cb["CallbackMetadata"] = {
            "Item": [
                {"Name": "Amount", "Value": amount},
                {"Name": "MpesaReceiptNumber", "Value": receipt},
                {"Name": "TransactionDate", "Value": 20261204203015},
                {"Name": "PhoneNumber", "Value": 254712345678},
            ]
        }
    return {"Body": {"stkCallback": cb}}


@override_settings(MPESA_CALLBACK_SECRET=SECRET, MPESA_CALLBACK_ALLOWED_IPS=[])
class CheckoutAndMpesaTests(APITestCase):
    def setUp(self):
        self.customer = User.objects.create_user("c@test.com", "Str0ng-Pass!", full_name="Jane", phone="0712345678")
        self.ph_user = User.objects.create_user("p@test.com", "Str0ng-Pass!", role="pharmacy", status="approved")
        self.pharmacy = Pharmacy.objects.create(
            user=self.ph_user, name="GreenLife", registration_id="R1", contact="0700000000", location="Eldoret"
        )
        self.med = Medicine.objects.create(name="Paracetamol", strength="500 mg", form="Tablets")
        self.listing = PharmacyMedicine.objects.create(pharmacy=self.pharmacy, medicine=self.med, price="100.00", stock=5)

    # helpers
    def checkout(self, qty=2, method="mpesa", **extra):
        self.client.force_authenticate(self.customer)
        body = {
            "items": [{"medicineId": self.med.id, "pharmacyId": self.pharmacy.id, "quantity": qty}],
            "paymentMethod": method,
            **extra,
        }
        return self.client.post("/api/orders/checkout/", body, format="json")

    def post_callback(self, body, secret=SECRET):
        self.client.force_authenticate(None)
        return self.client.post(f"/api/payments/callback/{secret}/", body, format="json")

    @patch("payments.services.MpesaClient")
    def start_payment(self, MockClient, qty=2):
        MockClient.return_value.stk_push.side_effect = fake_stk_push
        res = self.checkout(qty=qty, phone="0712345678")
        self.assertEqual(res.status_code, 201, res.data)
        return res

    # tests
    def test_checkout_reserves_stock_and_sends_stk_prompt(self):
        res = self.start_payment()
        self.listing.refresh_from_db()
        self.assertEqual(self.listing.stock, 3)
        payment = Payment.objects.get()
        self.assertEqual(payment.status, "pending")
        self.assertEqual(payment.amount, 200)
        self.assertEqual(payment.phone, "254712345678")
        self.assertEqual(Order.objects.get().payment_status, "pending")
        self.assertEqual(res.data["payment"]["status"], "pending")

    def test_server_recomputes_price_and_ignores_client_price(self):
        self.client.force_authenticate(self.customer)
        res = self.client.post(
            "/api/orders/checkout/",
            {"items": [{"medicineId": self.med.id, "pharmacyId": self.pharmacy.id, "quantity": 2, "price": 1}],
             "paymentMethod": "paylater"},
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(float(Order.objects.get().total), 200.0)

    def test_insufficient_stock_is_rejected_and_nothing_changes(self):
        res = self.checkout(qty=6, method="paylater")
        self.assertEqual(res.status_code, 400)
        self.listing.refresh_from_db()
        self.assertEqual(self.listing.stock, 5)
        self.assertEqual(Order.objects.count(), 0)

    def test_callback_success_marks_paid_and_is_idempotent(self):
        self.start_payment()
        payment = Payment.objects.get()
        for _ in range(2):  # Safaricom may deliver twice
            res = self.post_callback(callback_body(payment.checkout_request_id))
            self.assertEqual(res.status_code, 200)
            self.assertEqual(res.data["ResultCode"], 0)
        payment.refresh_from_db()
        order = Order.objects.get()
        self.assertEqual(payment.status, "success")
        self.assertEqual(payment.mpesa_receipt, "QGH7XYZ123")
        self.assertEqual(order.payment_status, "paid")
        self.assertIsNotNone(order.paid_at)

    def test_callback_with_wrong_secret_is_404_and_changes_nothing(self):
        self.start_payment()
        payment = Payment.objects.get()
        res = self.post_callback(callback_body(payment.checkout_request_id), secret="wrong")
        self.assertEqual(res.status_code, 404)
        payment.refresh_from_db()
        self.assertEqual(payment.status, "pending")

    def test_callback_for_unknown_checkout_id_is_ignored(self):
        res = self.post_callback(callback_body("ws_CO_does_not_exist"))
        self.assertEqual(res.status_code, 200)

    def test_amount_mismatch_goes_to_review_not_paid(self):
        self.start_payment()
        payment = Payment.objects.get()
        self.post_callback(callback_body(payment.checkout_request_id, amount=1))
        payment.refresh_from_db()
        self.assertEqual(payment.status, "review")
        self.assertEqual(Order.objects.get().payment_status, "pending")

    @patch("payments.services.MpesaClient")
    def test_cancelled_prompt_can_be_retried(self, MockClient):
        MockClient.return_value.stk_push.side_effect = fake_stk_push
        self.start_payment()
        first = Payment.objects.get()
        self.post_callback(callback_body(first.checkout_request_id, code=1032))
        first.refresh_from_db()
        order = Order.objects.get()
        self.assertEqual(first.status, "cancelled")
        self.assertEqual(order.payment_status, "failed")

        self.client.force_authenticate(self.customer)
        res = self.client.post("/api/payments/mpesa/stk-push/", {"orderIds": [order.id], "phone": "0712345678"}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(Payment.objects.count(), 2)

    def test_late_success_overturns_a_timeout(self):
        self.start_payment()
        payment = Payment.objects.get()
        self.post_callback(callback_body(payment.checkout_request_id, code=1037))
        payment.refresh_from_db()
        self.assertEqual(payment.status, "timeout")
        self.post_callback(callback_body(payment.checkout_request_id))
        payment.refresh_from_db()
        self.assertEqual(payment.status, "success")
        self.assertEqual(Order.objects.get().payment_status, "paid")

    def test_customer_cancel_restores_stock_but_not_while_payment_pending(self):
        self.start_payment()
        order = Order.objects.get()
        res = self.client.post(f"/api/orders/{order.id}/cancel/")
        self.assertEqual(res.status_code, 400)  # prompt in flight

        payment = Payment.objects.get()
        self.post_callback(callback_body(payment.checkout_request_id, code=1032))
        self.client.force_authenticate(self.customer)
        res = self.client.post(f"/api/orders/{order.id}/cancel/")
        self.assertEqual(res.status_code, 200, res.data)
        self.listing.refresh_from_db()
        self.assertEqual(self.listing.stock, 5)

    def test_pay_later_flow_collected_marks_paid(self):
        self.checkout(qty=1, method="paylater")
        order = Order.objects.get()
        self.assertEqual(order.payment_status, "unpaid")
        self.client.force_authenticate(self.ph_user)
        self.assertEqual(self.client.post(f"/api/orders/{order.id}/status/", {"status": "ready"}).status_code, 200)
        self.assertEqual(self.client.post(f"/api/orders/{order.id}/status/", {"status": "collected"}).status_code, 200)
        order.refresh_from_db()
        self.assertEqual((order.status, order.payment_status), ("collected", "paid"))

    def test_unpaid_mpesa_order_cannot_be_marked_ready(self):
        self.start_payment()
        order = Order.objects.get()
        self.client.force_authenticate(self.ph_user)
        res = self.client.post(f"/api/orders/{order.id}/status/", {"status": "ready"})
        self.assertEqual(res.status_code, 400)

    def test_customers_cannot_see_other_customers_orders(self):
        self.checkout(qty=1, method="paylater")
        other = User.objects.create_user("o@test.com", "Str0ng-Pass!")
        self.client.force_authenticate(other)
        self.assertEqual(self.client.get("/api/orders/").data["results"], [])

    def test_pending_pharmacy_cannot_publish_inventory(self):
        self.ph_user.status = "pending"
        self.ph_user.save()
        self.client.force_authenticate(self.ph_user)
        res = self.client.post("/api/listings/", {"medicineId": self.med.id, "price": "50", "stock": 1}, format="json")
        self.assertEqual(res.status_code, 403)

    def test_pending_pharmacy_stock_hidden_from_public_catalogue(self):
        self.ph_user.status = "pending"
        self.ph_user.save()
        self.client.force_authenticate(None)
        res = self.client.get("/api/medicines/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["results"][0]["prices"], [])

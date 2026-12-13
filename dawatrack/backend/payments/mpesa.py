"""Thin client for Safaricom Daraja: OAuth token, STK Push (Lipa Na M-Pesa Online) and STK Query."""
import base64
import logging
import re
from datetime import datetime
from zoneinfo import ZoneInfo

import requests
from django.conf import settings
from django.core.cache import cache

logger = logging.getLogger("payments")

BASE_URLS = {
    "sandbox": "https://sandbox.safaricom.co.ke",
    "production": "https://api.safaricom.co.ke",
}
TOKEN_CACHE_KEY = "mpesa:access_token"
TIMEOUT = (30,60)  # connect, read seconds

# Result codes Safaricom sends in the STK callback.
RESULT_SUCCESS = 0
RESULT_CANCELLED = 1032  # customer dismissed the prompt
RESULT_TIMEOUT = 1037  # prompt expired / unreachable phone


class MpesaError(Exception):
    """Raised for configuration, validation or Daraja failures. str(exc) is safe to show to users."""


def normalize_phone(raw):
    """Return the phone as 2547XXXXXXXX / 2541XXXXXXXX, which is the format Daraja requires."""
    digits = re.sub(r"[\s\-()]", "", str(raw or ""))
    if digits.startswith("+"):
        digits = digits[1:]
    if digits.startswith("0") and len(digits) == 10:
        digits = "254" + digits[1:]
    elif len(digits) == 9 and digits[0] in "71":
        digits = "254" + digits
    if not re.fullmatch(r"254[17]\d{8}", digits):
        raise MpesaError("Enter a valid Safaricom number, e.g. 0712345678.")
    return digits


def callback_url():
    base = settings.MPESA_CALLBACK_BASE_URL
    secret = settings.MPESA_CALLBACK_SECRET
    if not base or not secret:
        raise MpesaError("M-Pesa is not configured on the server (callback URL).")
    if not base.startswith("https://"):
        raise MpesaError("MPESA_CALLBACK_BASE_URL must be a public https:// URL.")
    return f"{base}/api/payments/callback/{secret}/"


class MpesaClient:
    def __init__(self):
        self.env = settings.MPESA_ENV
        if self.env not in BASE_URLS:
            raise MpesaError("MPESA_ENV must be 'sandbox' or 'production'.")
        self.base = BASE_URLS[self.env]
        self.key = settings.MPESA_CONSUMER_KEY
        self.secret = settings.MPESA_CONSUMER_SECRET
        self.shortcode = settings.MPESA_SHORTCODE
        self.passkey = settings.MPESA_PASSKEY
        if not (self.key and self.secret and self.shortcode and self.passkey):
            raise MpesaError("M-Pesa is not configured on the server. Please try again later.")

    # ---- helpers ----
    @staticmethod
    def _timestamp():
        return datetime.now(ZoneInfo("Africa/Nairobi")).strftime("%Y%m%d%H%M%S")

    def _password(self, timestamp):
        return base64.b64encode(f"{self.shortcode}{self.passkey}{timestamp}".encode()).decode()

    def _token(self, force=False):
        if not force:
            token = cache.get(TOKEN_CACHE_KEY)
            if token:
                return token
        try:
            r = requests.get(
                f"{self.base}/oauth/v1/generate",
                params={"grant_type": "client_credentials"},
                auth=(self.key, self.secret),
                timeout=TIMEOUT,
            )
            r.raise_for_status()
            data = r.json()
            token = data["access_token"]
        except (requests.RequestException, KeyError, ValueError) as exc:
            logger.error("Daraja token request failed: %s", exc)
            raise MpesaError("Could not reach M-Pesa right now. Please try again shortly.")
        cache.set(TOKEN_CACHE_KEY, token, max(int(data.get("expires_in", 3599)) - 120, 60))
        return token

    def _post(self, path, payload):
        for attempt in (1, 2):
            token = self._token(force=attempt == 2)
            try:
                r = requests.post(
                    f"{self.base}{path}",
                    json=payload,
                    headers={"Authorization": f"Bearer {token}"},
                    timeout=TIMEOUT,
                )
            except requests.RequestException as exc:
                logger.error("Daraja %s request failed: %s", path, exc)
                raise MpesaError("Could not reach M-Pesa right now. Please try again shortly.")
            if r.status_code == 401 and attempt == 1:  # stale cached token
                cache.delete(TOKEN_CACHE_KEY)
                continue
            try:
                data = r.json()
            except ValueError:
                data = {}
            return r.status_code, data
        raise MpesaError("M-Pesa authentication failed.")

    # ---- API calls ----
    def stk_push(self, phone, amount, account_reference, description):
        phone = normalize_phone(phone)
        print("NORMALIZED MPESA PHONE:", phone)
        """Ask Daraja to pop the PIN prompt on the customer's phone. Returns the raw response dict."""
        ts = self._timestamp()
        txn_type = settings.MPESA_TRANSACTION_TYPE
        party_b = settings.MPESA_PARTY_B or self.shortcode
        payload = {
            "BusinessShortCode": self.shortcode,
            "Password": self._password(ts),
            "Timestamp": ts,
            "TransactionType": txn_type,
            "Amount": int(amount),
            "PartyA": phone,
            "PartyB": party_b,
            "PhoneNumber": phone,
            "CallBackURL": callback_url(),
            "AccountReference": str(account_reference)[:12],
            "TransactionDesc": str(description)[:13],
        }
        status, data = self._post(
            "/mpesa/stkpush/v1/processrequest",
           payload
       )
        
      # Log Safaricom's initial STK Push response
        logger.info("INITIAL STK PUSH HTTP STATUS: %s", status)
        logger.info("INITIAL STK PUSH RESPONSE: %s", data)

        if status != 200 or str(data.get("ResponseCode")) != "0":

       
            logger.warning("STK push rejected (%s): %s", status, data)
            raise MpesaError(
                data.get("CustomerMessage") or data.get("errorMessage") or "M-Pesa could not start the payment."
            )
        return data

    def stk_query(self, checkout_request_id):
        """Ask Daraja for the status of a prompt.

        Returns None while the transaction is still being processed, otherwise
        {"result_code": int, "result_desc": str}.
        """
        ts = self._timestamp()
        payload = {
            "BusinessShortCode": self.shortcode,
            "Password": self._password(ts),
            "Timestamp": ts,
            "CheckoutRequestID": checkout_request_id,
        }
        status, data = self._post("/mpesa/stkpushquery/v1/query", payload)
        if "ResultCode" in data:
            return {"result_code": int(data["ResultCode"]), "result_desc": data.get("ResultDesc", "")}
        # e.g. {"errorCode": "500.001.1001", "errorMessage": "The transaction is being processed"}
        logger.info("STK query not final (%s): %s", status, data)
        return None


def parse_callback(body):
    """Extract the useful fields from Daraja's STK callback JSON. Raises ValueError if malformed."""
    try:
        cb = body["Body"]["stkCallback"]
        result = {
            "checkout_request_id": cb["CheckoutRequestID"],
            "merchant_request_id": cb.get("MerchantRequestID", ""),
            "result_code": int(cb["ResultCode"]),
            "result_desc": cb.get("ResultDesc", ""),
            "amount": None,
            "receipt": None,
            "phone": None,
            "transaction_date": None,
        }
    except (KeyError, TypeError, ValueError) as exc:
        raise ValueError("Malformed STK callback") from exc

    items = (cb.get("CallbackMetadata") or {}).get("Item") or []
    meta = {i.get("Name"): i.get("Value") for i in items if isinstance(i, dict)}
    if meta.get("Amount") is not None:
        result["amount"] = float(meta["Amount"])
    if meta.get("MpesaReceiptNumber"):
        result["receipt"] = str(meta["MpesaReceiptNumber"])
    if meta.get("PhoneNumber") is not None:
        result["phone"] = str(meta["PhoneNumber"])
    if meta.get("TransactionDate") is not None:
        try:
            result["transaction_date"] = datetime.strptime(str(meta["TransactionDate"]), "%Y%m%d%H%M%S").replace(
                tzinfo=ZoneInfo("Africa/Nairobi")
            )
        except ValueError:
            pass
    return result

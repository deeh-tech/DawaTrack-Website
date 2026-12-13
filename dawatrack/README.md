# DawaTrack — full stack

```
dawatrack/
├── backend/    Django 5 + Django REST Framework + JWT + M-Pesa (Daraja) STK Push
└── frontend/   Your React + Vite + Tailwind app, now wired to the API
```

## 1. Run the backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                   # then edit it (see "M-Pesa setup")

python manage.py makemigrations accounts catalog orders payments
python manage.py migrate
python manage.py seed_demo                             # optional: sample data + demo logins (DEBUG only)
python manage.py runserver                             # http://127.0.0.1:8000
```

`makemigrations` is a required step: migration files are generated from the models on your machine.

Demo logins created by `seed_demo` (password `Demo12345!`, change with `--password`):
`admin@dawatrack.test`, `customer@dawatrack.test`, `greenlife@dawatrack.test` (approved pharmacy),
`townmed@dawatrack.test` (pending pharmacy). For a real administrator use `python manage.py createsuperuser`.

Run the tests: `python manage.py test`

## 2. Run the frontend

```bash
cd frontend
npm install
npm run dev          # http://localhost:5173  (Vite proxies /api -> http://127.0.0.1:8000)
```
For production builds set `VITE_API_URL` (see `.env.example`) and add the site origin to `CORS_ALLOWED_ORIGINS` in the backend `.env`.

## 3. M-Pesa setup (Daraja)

1. Create an app at <https://developer.safaricom.co.ke> and copy its **Consumer Key / Secret** into `.env`.
2. Sandbox: shortcode `174379`; copy the sandbox **passkey** from the portal's STK Push simulator page into `MPESA_PASSKEY`.
3. Safaricom must reach your callback over **public HTTPS**. While developing, expose Django with a tunnel:
   `ngrok http 8000` and set `MPESA_CALLBACK_BASE_URL=https://<id>.ngrok-free.app`.
   Also set `MPESA_CALLBACK_SECRET` to a long random string and add the ngrok host to `DJANGO_ALLOWED_HOSTS`.
   Safaricom will call `<BASE>/api/payments/callback/<SECRET>/`.
4. Test in the sandbox with a Safaricom test number as the payer (listed on the portal).
5. **Going live**: set `MPESA_ENV=production`, your real Paybill/Till shortcode, the production passkey and keys
   (for a Till set `MPESA_TRANSACTION_TYPE=CustomerBuyGoodsOnline` and `MPESA_PARTY_B` to the Till number),
   `DJANGO_DEBUG=False`, a real `DJANGO_SECRET_KEY`, PostgreSQL, and ideally `MPESA_CALLBACK_ALLOWED_IPS`
   with the source IPs Safaricom gives you. Daraja go-live approval is done on Safaricom's side.

### How a payment flows
1. Customer checks out → `POST /api/orders/checkout/`. The server **re-prices the cart from the database**
   (including live offers), checks stock, reserves it, creates one order per pharmacy.
2. For M-Pesa the server calls Daraja STK Push; the customer gets a PIN prompt on their phone.
3. The browser polls `GET /api/payments/<id>/status/` every 3 s. If Safaricom's callback is late the server
   asks Daraja (STK Query) itself.
4. Safaricom posts the result to the callback URL. The server checks the secret path, matches the
   `CheckoutRequestID` it created, checks the **amount**, stores the receipt, and marks the orders paid.
   Callbacks are idempotent; a late success overrides a timeout so money is never lost.
5. A cancelled/failed prompt leaves the order reserved so the customer can **retry** ("Pay now" in My Reservations).
   Run `python manage.py expire_unpaid_orders` from cron every few minutes to release stock of abandoned M-Pesa orders.

Payments are never marked successful from the browser. Mismatched amounts or duplicate receipts go to status
`review` for the admin (Admin → Payments).

## 4. API summary (all under `/api/`)

| Area | Endpoints |
|---|---|
| Auth | `POST auth/register/ · auth/login/ · auth/refresh/ · auth/logout/ · auth/password-reset/ · auth/password-reset/confirm/`, `GET/PATCH/DELETE auth/me/` |
| Public catalogue | `GET medicines/ · pharmacies/ · pharmacies/<id>/ · offers/` |
| Pharmacy (approved) | `GET/POST listings/`, `PATCH/DELETE listings/<id>/`, `GET/POST offers/?mine=1`, `PATCH/DELETE offers/<id>/` |
| Orders | `GET orders/`, `POST orders/checkout/`, `POST orders/<id>/cancel/` (customer), `POST orders/<id>/status/` (pharmacy/admin: ready, collected, cancelled) |
| Payments | `POST payments/mpesa/stk-push/`, `GET payments/<id>/status/`, `GET payments/`, `POST payments/<id>/reconcile/` (admin), `POST payments/callback/<secret>/` (Safaricom) |
| Admin | `GET admin/pharmacies/`, `POST admin/pharmacies/<id>/status/`, `GET admin/customers/`, `POST admin/customers/<id>/status/`, `PATCH medicines/<id>/` |
| Dashboards | `GET dashboard/stats/` (role-aware) |

Django's own admin is at `/django-admin/`.

## 5. What changed in the frontend
- `src/api/` fetch client with JWT + automatic refresh; `src/context/AuthContext.jsx`; `RequireRole` route guards.
- `localStorage` demo accounts/sessions and `mockData.js` removed. Only the cart stays in the browser until checkout.
- Auth page, profile, pharmacy approvals, dashboards, catalogue, compare, offers, reservations and checkout now use live data.
- New pages: Pharmacy **Inventory / Add medicine**, Pharmacy **Offers**, Admin **Payments**, Admin **Customers**, **Reset password**.
- Checkout page now shows the real order summary and the full M-Pesa progress (prompt sent → success/failed → retry).
- Removed the unused duplicate `pages/OffersPage.jsx` (it had no imports and was never routed).
- Registration ID is read-only in the pharmacy profile (admins verify it); delete-account now asks for the password.

## 6. Security notes / still to do
- Tokens are kept in `localStorage` (simple, but readable by any XSS). Moving the refresh token to an httpOnly cookie is the next hardening step.
- Login/registration/reset are rate-limited; set a real `EMAIL_BACKEND` (SMTP) so reset emails are actually sent.
- Not built yet (still placeholder pages): reports/exports, notifications, system activity, working-hours editor, refunds (cancelling a paid order flags it `refund_due`; the refund itself is done manually via M-Pesa).

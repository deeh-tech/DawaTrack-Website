# DawaTrack

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Django](https://img.shields.io/badge/Django-REST%20Framework-092E20?logo=django&logoColor=white)](https://www.django-rest-framework.org/)
[![React](https://img.shields.io/badge/React-Vite-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-Styling-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![MySQL](https://img.shields.io/badge/Database-MySQL-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)

**DawaTrack** is a role-based digital pharmacy marketplace and reservation management platform engineered to connect customers with verified pharmacies across Kenya. Built with a **Django REST Framework** and **MySQL** backend paired with a **React** and **Tailwind CSS** frontend, DawaTrack centralizes medicine price discovery, stock visibility, order fulfillment, mobile payments, and administrative oversight.

---

## Table of Contents

1. [System Overview & Architecture](#system-overview--architecture)
2. [Core Capabilities by Role](#core-capabilities-by-role)
3. [Technology Stack](#technology-stack)
4. [Repository Structure](#repository-structure)
5. [Local Development Setup](#local-development-setup)
6. [Configuration & Environment Variables](#configuration--environment-variables)
7. [API & Analytics Notes](#api--analytics-notes)
8. [Troubleshooting & Operational Notes](#troubleshooting--operational-notes)
9. [Contributing & Git Workflow](#contributing--git-workflow)

---

## System Overview & Architecture

DawaTrack separates concerns between a RESTful backend API and a responsive single-page frontend application:

- **Backend API (`dawatrack/backend`)**: Handles authentication and role permissions, catalog and inventory management, reservation lifecycle transitions, sales reporting, and Safaricom M-Pesa STK Push payment initiation and callbacks.
- **Frontend Client (`dawatrack/frontend`)**: Delivers dedicated dashboards and workflows tailored to **Customers**, **Pharmacies**, and **Administrators**, using modular API clients, reusable UI components, and interactive data visualizations.
- **Data Layer (`MySQL`)**: Stores users, pharmacy profiles, medicine listings, stock quantities, promotional offers, orders/reservations, and payment transactions.

---

## Core Capabilities by Role

### 1. Customer Portal
- **Medicine Discovery & Price Comparison**: Search available medicines, compare pricing and stock across pharmacies, and inspect pharmacy details.
- **Promotions & Discounts**: View active promotional offers published by registered pharmacies.
- **Reservations & Mobile Checkout**: Reserve medicines and initiate payments via **Safaricom M-Pesa STK Push**.
- **Order Tracking**: Monitor reservation progress across normalized statuses (`Pending`, `Paid`, `Completed`, `Cancelled`).

### 2. Pharmacy Portal
- **Inventory & Stock Health**: Maintain medicine listings and stock levels, with clear indicators for in-stock, low-stock, and out-of-stock items.
- **Promotional Campaigns**: Publish and manage discounts to attract customers.
- **Order Fulfillment**: View customer reservations and update fulfillment statuses in line with role permissions.
- **Sales & Revenue Analytics**: Track daily, weekly, or monthly revenue summaries, order counts, and top-selling medicines.

### 3. Administrator Portal
- **Pharmacy Onboarding & Approvals**: Review new pharmacy registrations and manage approval statuses.
- **Payment Reconciliation**: Audit payment records and oversee transaction reconciliation.
- **Platform Activity Analytics**: Analyze reservation counts per pharmacy across normalized order statuses with monthly filtering (`YYYY-MM` and `All months`), clean zero-activity axis rendering, and click-to-inspect per-pharmacy breakdowns.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python, Django, Django REST Framework |
| **Database** | MySQL |
| **Frontend** | React, Vite, Tailwind CSS, Lucide Icons |
| **Payments** | Safaricom M-Pesa STK Push Integration |

---

## Repository Structure

```text
Dawatrack-Web/
└── dawatrack/
    ├── backend/
    │   ├── accounts/          # User roles, authentication, and Pharmacy models
    │   ├── core/              # Shared permissions and platform utilities
    │   ├── orders/            # Order/reservation models, services, serializers, and views
    │   ├── payments/          # M-Pesa phone normalization, STK push services, and payloads
    │   ├── manage.py
    │   └── requirements.txt
    └── frontend/
        ├── public/            # Static assets and dashboard imagery
        ├── src/
        │   ├── api/           # API service wrappers
        │   ├── components/    # Reusable UI components and charts
        │   ├── context/       # Authentication and session state
        │   ├── hooks/         # Custom data-fetching hooks
        │   ├── pages/         # Customer, Pharmacy, and Admin dashboards & views
        │   └── utils/         # Formatting and status helpers
        ├── package.json
        └── vite.config.js
```

---

## Local Development Setup

### Prerequisites
- **Python 3.11+** and `pip`
- **Node.js (LTS)** and `npm`
- **MySQL Server** running locally or on a reachable host

### 1. Clone the Repository
```bash
git clone <your-repository-url>
cd Dawatrack-Web
```

### 2. Configure and Start the Backend
```bash
cd dawatrack/backend
python -m venv venv

# Windows (PowerShell)
.\venv\Scripts\Activate.ps1

# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
python manage.py check
python manage.py migrate
python manage.py runserver
```

### 3. Install and Start the Frontend
Open a separate terminal session:
```bash
cd dawatrack/frontend
npm install
npm run dev
```

---

## Configuration & Environment Variables

Ensure sensitive credentials and environment-specific settings are stored in environment variables or a local `.env` file (and excluded from version control via `.gitignore`):

- **Django Settings**: `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`
- **MySQL Database**: Database name, user, password, host, and port
- **M-Pesa Integration**: Consumer key/secret, shortcode, passkey, and callback URLs (as configured in your backend settings/payments module)

---

## API & Analytics Notes

- **Status Normalization**: Order statuses are normalized consistently (`pending`, `paid`, `completed`, `cancelled`, mapping aliases such as `ready`/`collected` to `completed` and `canceled` to `cancelled`) so analytics and UI filters remain deduplicated.
- **Monthly Platform Activity**: The admin platform activity endpoint supports optional `?month=YYYY-MM` filtering and safely extracts year-month keys in Python to avoid database timezone table issues across environments.

---

## Troubleshooting & Operational Notes

- **Database / Timezone Errors**: Verify MySQL is running and credentials match your backend settings. Safe Python-side month grouping avoids MySQL timezone table dependencies during monthly reporting.
- **Git & Secrets Hygiene**: Never commit `.env` files, API secrets, `venv/`, or `node_modules/`. Always verify changes with `git status` before staging.

---

## Contributing & Git Workflow

1. Create a feature or bugfix branch from your main branch.
2. Make focused changes and verify both backend (`python manage.py check`) and frontend builds/dev server.
3. Stage and commit changes with a clear summary:
   ```bash
   git status
   git add .
   git commit -m "Update dashboard features, backend views, and UI styles"
   git push
   ```

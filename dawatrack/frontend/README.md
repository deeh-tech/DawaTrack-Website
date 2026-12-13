# DawaTrack Frontend

Responsive React + Vite + Tailwind CSS frontend prototype with customer, pharmacy and administrator workspaces.

## Requirements
- Node.js 20.19+ or 22.12+
- npm

## Setup
```bash
npm install
npm run dev
```
Open the local URL printed by Vite (normally http://localhost:5173).

## Build
```bash
npm run build
npm run preview
```

## Demo workspaces
- `/customer` — customer medicine discovery, pharmacy directory, price comparison, offers and reservations
- `/pharmacy` — pharmacy overview, inventory, pricing, offers and reservations
- `/admin` — platform overview and management navigation

## Backend
This frontend now talks to the Django REST API in `../backend` (see the top-level README). Authentication, pharmacy approval, stock, offers, reservations and M-Pesa payments are all handled server-side.

## Landing page
`/` is the animated landing page; `/auth` handles sign-in, registration and password reset against the API. Pharmacy accounts start as `pending` and are approved by an administrator.

## Pharmacy approval workflow
1. Pharmacy submits its registration details.
2. Account remains pending and cannot publish public medicines, prices or offers.
3. Administrator checks registration ID/licence, contact details and location.
4. Administrator approves, rejects or requests corrections.
5. Approved pharmacy can then manage profile details, medicine listings, prices, offers and working hours in its pharmacy workspace.

## Suggested administrator controls
The Admin suggestions page includes licence verification, medicine-listing moderation, price-change monitoring, automatic offer expiry, privacy controls, M-Pesa reconciliation, stock freshness and customer complaints.

## Background video
The landing page uses a remotely hosted sample MP4 and a static poster fallback. For production, host an appropriately licensed, compressed pharmacy/healthcare video in your own `public/` directory and update the `<source>` URL in `src/pages/AuthLanding.jsx`.

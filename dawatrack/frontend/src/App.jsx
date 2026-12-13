

import { Navigate, Route, Routes } from 'react-router-dom'
import DashboardLayout from './layouts/DashboardLayout'
import RequireRole from './components/RequireRole'
import AuthLanding from './pages/AuthLanding'
import { CustomerDashboard, PharmacyDashboard, AdminDashboard } from './pages/DashboardPages'
import CustomerNotifications from './pages/CustomerNotifications'
import { PharmaciesPage, MedicinesPage, ComparePage, OffersPage, ReservationsPage, GenericPage } from './pages/SharedPages'
import ProfilePage from './pages/ProfilePage'
import PharmacyApprovalsPage from './pages/PharmacyApprovalsPage'
import PharmacyInventoryPage from './pages/PharmacyInventoryPage'
import PharmacyOffersPage from './pages/PharmacyOffersPage'
import AdminPaymentsPage from './pages/AdminPaymentsPage'
import AdminCustomersPage from './pages/AdminCustomersPage'
import AuthPage from './pages/AuthPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import CheckoutPage from './pages/CheckoutPage'
import CartPage from './pages/CartPage'

import SalesReport from "./pages/salesreport";

// Inside <Route path="/pharmacy" element={<DashboardLayout role="pharmacy" />}>


function Page({ role, children }) { return <DashboardLayout role={role}>{children}</DashboardLayout> }
const generic = (title, description) => <GenericPage title={title} description={description}/>

function PharmacyRoutes() {
  const page = (el) => <Page role="pharmacy">{el}</Page>
  return (
    <Routes>
      <Route index element={page(<PharmacyDashboard />)} />
      <Route path="inventory" element={page(<PharmacyInventoryPage />)} />
      <Route path="add-medicine" element={page(<PharmacyInventoryPage />)} />
      <Route path="offers" element={page(<PharmacyOffersPage />)} />
      <Route path="reservations" element={page(<ReservationsPage role="pharmacy" />)} />
     
      <Route path="working-hours" element={page(generic('Working hours', 'Set your hours from Pharmacy Profile for now.'))} />
      <Route path="profile" element={page(<ProfilePage role="pharmacy" />)} />
      <Route path="notifications" element={page(generic('Notifications'))} />
      <Route path="settings" element={page(generic('Settings'))} />
      <Route path="*" element={<Navigate to="/pharmacy" replace />} />
      <Route path="reports" element={<SalesReport />} />
    </Routes>
  )
}

function CustomerRoutes() {
  const page = (el) => <Page role="customer">{el}</Page>
  return (
    <Routes>
      <Route index element={page(<CustomerDashboard />)} />
      <Route path="profile" element={page(<ProfilePage role="customer" />)} />
      <Route path="medicines" element={page(<MedicinesPage />)} />
      <Route path="cart" element={page(<CartPage />)} />
      <Route path="pharmacies" element={page(<PharmaciesPage />)} />
      <Route path="compare" element={page(<ComparePage />)} />
      <Route path="offers" element={page(<OffersPage />)} />
      <Route path="reservations" element={page(<ReservationsPage role="customer" />)} />
      <Route path="orders" element={page(<ReservationsPage role="customer" />)} />
      <Route path="checkout" element={page(<CheckoutPage />)} />
      <Route path="notifications" element={page(<CustomerNotifications />)} />
      <Route path="settings" element={page(generic('Settings'))} />
      <Route path="*" element={<Navigate to="/customer" replace />} />
    </Routes>
  )
}

function AdminRoutes() {
  const page = (el) => <Page role="admin">{el}</Page>
  return (
    <Routes>
      <Route index element={page(<AdminDashboard />)} />
      <Route path="customers" element={page(<AdminCustomersPage />)} />
      <Route path="pharmacies" element={page(<PharmacyApprovalsPage />)} />
      <Route path="approvals" element={page(<PharmacyApprovalsPage />)} />
      <Route path="medicines" element={page(<MedicinesPage />)} />
      <Route path="inventory" element={page(generic('Inventory monitoring', 'Monitor medicine availability, price updates and suspicious or stale listings.'))} />
      <Route path="offers" element={page(<OffersPage />)} />
      <Route path="reservations" element={page(<ReservationsPage role="admin" />)} />
      <Route path="payments" element={page(<AdminPaymentsPage />)} />
      <Route path="reports" element={page(generic('Reports', 'Review platform activity, pharmacy performance, customer engagement and payment summaries.'))} />
      <Route path="activity" element={page(generic('System activity'))} />
      <Route path="suggestions" element={page(<AdminSuggestions />)} />
      <Route path="notifications" element={page(generic('Notifications'))} />
      <Route path="settings" element={page(generic('Settings'))} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  )
}

function AdminSuggestions(){return <div className="space-y-6"><div><p className="eyebrow">Platform governance</p><h1 className="mt-1 text-2xl font-extrabold">Administrator recommendations</h1><p className="mt-2 text-sm text-slate-500">Suggested controls to keep DawaTrack accurate, safe and useful.</p></div><div className="grid gap-4 md:grid-cols-2">{[['Verify pharmacy licences','Check registration IDs and supporting documents before approval. Re-verify expired or changed licences.'],['Moderate medicine listings','Require standard medicine names, strength, dosage form, pack size and prescription status.'],['Monitor price changes','Flag unusually large price changes and show customers when each price was last updated.'],['Expire offers automatically','Require start and end dates, prevent invalid discounts and automatically hide expired offers.'],['Protect customer data','Use role-based access, secure password hashing, audit logs and minimal access to personal information.'],['Reconcile M-Pesa payments','Match checkout requests to confirmed callbacks; never mark a payment successful from the browser alone.'],['Track stock freshness','Prompt pharmacies to confirm stock regularly and label stale availability clearly.'],['Handle complaints and reports','Provide a process for customers to report incorrect prices, unavailable stock or suspicious listings.']].map(([title,desc])=><div className="panel p-5" key={title}><h3 className="font-bold text-slate-900">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{desc}</p></div>)}</div></div>}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<AuthLanding />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/login" element={<Navigate to="/auth" replace />} />

      {/* Each workspace is only reachable by a signed-in user with that role (the API enforces it again) */}
      <Route path="/customer/*" element={<RequireRole role="customer"><CustomerRoutes /></RequireRole>} />
      <Route path="/pharmacy/*" element={<RequireRole role="pharmacy"><PharmacyRoutes /></RequireRole>} />
      <Route path="/admin/*" element={<RequireRole role="admin"><AdminRoutes /></RequireRole>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

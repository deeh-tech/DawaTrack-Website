import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Users, Store, Pill, BadgePercent, ClipboardList, Package, Wallet, AlertTriangle } from 'lucide-react'
import StatCard from '../components/StatCard'
import SectionHeader from '../components/SectionHeader'
import { BarsChart, ReservationStatusPieChart, InventoryLevelsBarChart } from '../components/Charts'
import { Badge, ErrorBox, Loading } from '../components/Status'
import MedicineImage from '../components/MedicineImage'
import { catalogApi, ordersApi, statsApi } from '../api'
import { useAuth } from '../context/AuthContext'
import useApi from '../hooks/useApi'

import { money, statusStyle } from '../utils/format'

const STAT_MEDIA = {
  pharmacies: {
    src: '/images/stat-pharmacies.jpg',
    alt: 'Registered pharmacies',
    FallbackIcon: Store,
  },
  medicine: {
    src: '/images/stat-medicine.jpg',
    alt: 'Medicine capsules',
    FallbackIcon: Pill,
  },
  offers: {
    src: '/images/stat-offers.jpg',
    alt: 'Special offers and discounts',
    FallbackIcon: BadgePercent,
  },
  stock: {
    src: '/images/stat-stock.jpg',
    alt: 'Available pharmacy stock',
    FallbackIcon: Package,
  },
  reservations: {
    src: '/images/stat-reservations.jpg',
    alt: 'Medicine reservations',
    FallbackIcon: ClipboardList,
  },
}

function ImageStatCard({ title, value, mediaKey }) {
  const [failed, setFailed] = useState(false)
  const media = STAT_MEDIA[mediaKey] || STAT_MEDIA.medicine
  const { FallbackIcon } = media

  useEffect(() => {
    setFailed(false)
  }, [mediaKey])

  return (
    <div className="panel flex items-center justify-between gap-4 p-5">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500">{title}</p>
        <p className="mt-2 text-2xl font-extrabold text-slate-900">{value}</p>
      </div>

      {failed ? (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <FallbackIcon size={28} />
        </div>
      ) : (
        <div className="h-24 w-45 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-xs">
          <img
            src={media.src}
            alt={media.alt}
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        </div>
      )}
    </div>
  )
}

export function CustomerDashboard() {
  const { user } = useAuth()
  const stats = useApi(() => statsApi.get(), [])
  const meds = useApi(() => catalogApi.medicines(), [])
  const offers = useApi(() => catalogApi.offers(), [])
  const myOrders = useApi(() => ordersApi.list({ page_size: 100 }), [])
  const s = stats.data || {}
  const formattedDate = new Date().toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  const reservationBreakdown = s.reservationStatuses || s.reservation_statuses || myOrders.data || []

  return <>
    <div className="mb-7 rounded-2xl bg-gradient-to-r from-emerald-800 to-emerald-600 p-6 text-white sm:p-8">
      <p className="text-sm font-medium text-emerald-100 uppercase">{formattedDate}</p>
      <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{greeting}, {user?.fullName || 'Customer'} 👋</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-emerald-50">Find medicines, compare pharmacy prices and discover offers around your preferred location.</p>
    </div>
    <div className="mb-4"><ErrorBox message={stats.error} onRetry={stats.reload}/></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <ImageStatCard title="Pharmacies available" value={s.pharmacies ?? '–'} mediaKey="pharmacies"/>
      <ImageStatCard title="Medicines listed" value={s.medicines ?? '–'} mediaKey="medicine"/>
      <ImageStatCard title="Active offers" value={s.activeOffers ?? '–'} mediaKey="offers"/>
      <ImageStatCard title="My reservations" value={s.myReservations ?? (Array.isArray(myOrders.data) ? myOrders.data.length : '–')} mediaKey="reservations"/>
    </div>
    <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
      <div className="panel p-5">
        <SectionHeader title="Medicine discovery" description="Explore medicine prices across pharmacies."/>
        <div className="grid gap-3 sm:grid-cols-2">
          {(meds.data || []).slice(0, 4).map(m => <Link to="/customer/compare" key={m.id} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 hover:border-emerald-200">
            <MedicineImage medicine={m} size={40}/>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{m.name}</p>
              <p className="text-xs text-slate-500">{m.strength} · {(m.prices || []).length} pharmacies</p>
            </div>
            <span className="text-xs font-bold text-emerald-700">Compare</span>
          </Link>)}
        </div>
        {meds.loading && !meds.data && <Loading/>}
      </div>
      <div className="panel p-5">
        <SectionHeader title="My reservation statuses" description="Paid, pending, completed and cancelled."/>
        <ReservationStatusPieChart data={reservationBreakdown}/>
      </div>
    </div>
    <div className="mt-6 panel p-5">
      <SectionHeader title="Current offers" description="Promotions from registered pharmacies."/>
      <div className="grid gap-3 sm:grid-cols-3">
        {(offers.data || []).slice(0, 3).map(o => <div key={o.id} className="flex items-center justify-between rounded-xl bg-emerald-50/70 p-3">
          <div>
            <p className="text-sm font-bold text-slate-800">{o.title}</p>
            <p className="text-xs text-slate-500">Ends {o.end}</p>
          </div>
          <span className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-sm font-bold text-white">{o.discount}% off</span>
        </div>)}
        {offers.data?.length === 0 && <p className="text-sm text-slate-500">No active offers right now.</p>}
      </div>
      <Link to="/customer/offers" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">View all offers →</Link>
    </div>
  </>
}

export function PharmacyDashboard() {
  const { user } = useAuth()
  const stats = useApi(() => statsApi.get(), [])
  const recentOrders = useApi(() => ordersApi.list({ page_size: 100 }), [])
  const s = stats.data || {}
  const health = s.inventoryHealth || { inStock: 0, lowStock: 0, outOfStock: 0 }
  const pending = user?.status === 'pending'

  const reservationStatuses = s.reservationStatuses || s.reservation_statuses || recentOrders.data || []
  const inventoryLevels = s.inventoryLevels || s.inventory_levels || []

  return <>
    <SectionHeader title="Pharmacy overview" description="Monitor your pharmacy inventory, offers and customer activity." action={pending
      ? <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">● Awaiting administrator approval</span>
      : <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">● {user?.status === 'approved' ? 'Approved pharmacy' : `Account ${user?.status}`}</span>}/>
    {pending && <p className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Your registration is being reviewed. You can explore your workspace, but medicines, prices and offers can only be published once an administrator approves your pharmacy.</p>}
    <ErrorBox message={stats.error} onRetry={stats.reload}/>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <ImageStatCard title="Listed medicines" value={s.listedMedicines ?? '–'} mediaKey="medicine"/>
      <ImageStatCard title="Available stock units" value={s.stockUnits ?? '–'} mediaKey="stock"/>
      <ImageStatCard title="Reservations" value={s.reservations ?? '–'} mediaKey="reservations"/>
      <ImageStatCard title="Active offers" value={s.activeOffers ?? '–'} mediaKey="offers"/>
    </div>

    <div className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_1fr]">
      <div className="panel p-5">
        <SectionHeader title="Reservation statuses" description="Pie breakdown with percentage & count callouts; all 4 statuses shown below."/>
        <ReservationStatusPieChart data={reservationStatuses}/>
      </div>
      <div className="panel p-5">
        <SectionHeader title="Inventory health" description={`Low stock means ${10} units or fewer.`}/>
        <div className="space-y-5 pt-2">
          {[['In stock',health.inStock,'bg-emerald-600'],['Low stock',health.lowStock,'bg-amber-500'],['Out of stock',health.outOfStock,'bg-rose-500']].map(([label,val,color])=>
            <div key={label}>
              <div className="mb-2 flex justify-between text-sm">
                <span className="font-medium text-slate-600">{label}</span>
                <span className="font-bold">{val}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100">
                <div className={`h-2 rounded-full ${color}`} style={{width:`${val}%`}}/>
              </div>
            </div>
          )}
        </div>
        <Link to="/pharmacy/inventory" className="mt-6 inline-flex text-sm font-semibold text-emerald-700">Manage inventory →</Link>
      </div>
    </div>

    <div className="panel mt-6 p-5">
      <SectionHeader title="Inventory levels" description="Stock units across your pharmacy medicines."/>
      <InventoryLevelsBarChart data={inventoryLevels}/>
    </div>

    <div className="panel mt-6 p-5">
      <SectionHeader title="Recent reservations" description="Latest customer requests."/>
      <ReservationMini/>
    </div>
  </>
}

export function AdminDashboard() {
  const stats = useApi(() => statsApi.get(), [])
  const s = stats.data || {}
  return <>
    <SectionHeader title="Platform overview" description="Monitor DawaTrack users, pharmacies, listings and transactions." action={<span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">System operational</span>}/>
    <ErrorBox message={stats.error} onRetry={stats.reload}/>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard title="Registered customers" value={s.customers ?? '–'} icon={Users}/><StatCard title="Registered pharmacies" value={s.pharmacies ?? '–'} icon={Store}/><StatCard title="Medicine listings" value={s.listings ?? '–'} icon={Pill}/><StatCard title="Paid order value" value={s.revenue != null ? money(s.revenue) : '–'} icon={Wallet}/></div>
    <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]"><div className="panel p-5"><SectionHeader title="Platform activity" description="Reservations placed per month."/><BarsChart data={s.monthly || []}/></div><div className="panel p-5"><SectionHeader title="Pending actions" description="Items requiring administrator review."/><div className="space-y-3"><Link to="/admin/pharmacies"><ActionRow icon={Store} title="Pharmacy approvals" count={`${s.pendingApprovals ?? 0} pending`} tone="amber"/></Link><Link to="/admin/payments"><ActionRow icon={AlertTriangle} title="Payment reconciliation" count="Review payments" tone="rose"/></Link><ActionRow icon={BadgePercent} title="Active promotions" count={`${s.activeOffers ?? 0} running`} tone="blue"/></div><Link to="/admin/pharmacies" className="mt-5 inline-flex text-sm font-semibold text-emerald-700">Review submissions →</Link></div></div>
    <div className="panel mt-6 p-5"><SectionHeader title="Recent platform reservations" description="Latest activity across pharmacies."/><ReservationMini admin/></div>
  </>
}
function ActionRow({icon:Icon,title,count,tone}) { const colors={amber:'bg-amber-50 text-amber-700',blue:'bg-blue-50 text-blue-700',rose:'bg-rose-50 text-rose-700'}; return <div className="flex items-center gap-3 rounded-xl border border-slate-100 p-3"><div className={`rounded-lg p-2 ${colors[tone]}`}><Icon size={17}/></div><div className="min-w-0 flex-1"><p className="text-sm font-semibold">{title}</p><p className="text-xs text-slate-400">{count}</p></div><span className="text-slate-400">›</span></div> }
function ReservationMini({admin=false}) {
  const { data, loading, error, reload } = useApi(() => ordersApi.list({ page_size: 8 }), [])
  if (loading && !data) return <Loading/>
  if (error) return <ErrorBox message={error} onRetry={reload}/>
  const rows = data || []
  if (!rows.length) return <p className="py-4 text-sm text-slate-500">No reservations yet.</p>
  return <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="text-xs uppercase text-slate-400"><tr><th className="pb-3">Reference</th>{admin&&<th className="pb-3">Customer</th>}<th className="pb-3">Medicine</th><th className="pb-3">Pharmacy</th><th className="pb-3">Status</th></tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-t border-slate-100"><td className="py-3 font-semibold">{r.reference}</td>{admin&&<td className="py-3">{r.customer}</td>}<td className="py-3">{r.summary}</td><td className="py-3">{r.pharmacy}</td><td className="py-3"><Badge className={statusStyle[r.status]}>{r.statusLabel}</Badge></td></tr>)}</tbody></table></div>
}
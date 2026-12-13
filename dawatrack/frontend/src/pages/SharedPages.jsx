import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, Phone, Mail, Clock3, Search, ArrowRight, ClipboardList, ShoppingCart, Store } from 'lucide-react'
import SectionHeader from '../components/SectionHeader'
import { Badge, ErrorBox, Loading } from '../components/Status'
import { catalogApi, ordersApi } from '../api'
import { useAuth } from '../context/AuthContext'
import useApi from '../hooks/useApi'
import MedicineImage from '../components/MedicineImage'
import { addToCart, cartCount } from '../utils/cart'
import { money, paymentStyle, statusStyle } from '../utils/format'

function SearchBox({ value, onChange, placeholder = 'Search...' }) {
  return <div className="relative w-full sm:max-w-sm"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input className="field pl-10" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}/></div>
}
function Info({ icon: Icon, label, value }) { return <div className="flex gap-3"><div className="rounded-lg bg-slate-50 p-2 text-emerald-700"><Icon size={17}/></div><div><p className="text-xs text-slate-400">{label}</p><p className="mt-1 text-sm font-medium text-slate-700">{value}</p></div></div> }
function Empty({ text }) { return <div className="panel mt-5 p-10 text-center text-sm text-slate-500">{text}</div> }

function getPharmacyDirectionsUrl(pharmacy) {
  if (!pharmacy) return 'https://www.google.com/maps'

  const lat = pharmacy.latitude ?? pharmacy.lat
  const lng = pharmacy.longitude ?? pharmacy.lng

  if (
    lat !== undefined &&
    lat !== null &&
    lat !== '' &&
    lng !== undefined &&
    lng !== null &&
    lng !== ''
  ) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`
  }

  const place = pharmacy.location || pharmacy.address || ''
  const query = [pharmacy.name, place].filter(Boolean).join(', ') || 'pharmacy'
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`
}

function resolveMediaUrl(url) {
  if (!url || typeof url !== 'string') return ''
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('blob:') ||
    url.startsWith('data:')
  ) {
    return url
  }

  const envApi = (import.meta.env.VITE_API_URL || '').trim()
  if (envApi.startsWith('http://') || envApi.startsWith('https://')) {
    const origin = envApi.replace(/\/api\/?$/, '').replace(/\/+$/, '')
    return `${origin}${url.startsWith('/') ? '' : '/'}${url}`
  }

  return url.startsWith('/') ? url : `/${url}`
}

function PharmacyLogo({ pharmacy, large = false }) {
  const [logoFailed, setLogoFailed] = useState(false)
  const rawLogo =
    pharmacy?.logo ||
    pharmacy?.logo_url ||
    pharmacy?.pharmacy_logo ||
    ''
  const logoSrc = resolveMediaUrl(rawLogo)

  useEffect(() => {
    setLogoFailed(false)
  }, [logoSrc])

  const boxClass = large
    ? 'h-14 min-w-[56px] max-w-[140px] rounded-xl px-2 py-1'
    : 'h-11 min-w-[44px] max-w-[112px] rounded-xl px-1.5 py-1'

  if (!logoSrc || logoFailed) {
    return (
      <div
        aria-hidden="true"
        className={`flex shrink-0 items-center justify-center border border-emerald-100 bg-emerald-50 text-emerald-700 ${
          large ? 'h-14 w-14 rounded-xl' : 'h-11 w-11 rounded-xl'
        }`}
      >
        <Store size={large ? 22 : 18} />
      </div>
    )
  }

  return (
    <img
      src={logoSrc}
      alt={`${pharmacy?.name || pharmacy?.pharmacyName || 'Pharmacy'} logo`}
      onError={() => setLogoFailed(true)}
      className={`shrink-0 border border-slate-200 bg-white object-contain shadow-xs ${boxClass}`}
    />
  )
}

function PharmacyThumb({ pharmacy, compact = false }) {
  const [imgFailed, setImgFailed] = useState(false)

  const rawPhoto =
    pharmacy?.image ||
    pharmacy?.image_url ||
    pharmacy?.photo ||
    pharmacy?.storefront ||
    ''

  const photoSrc = resolveMediaUrl(rawPhoto)

  useEffect(() => {
    setImgFailed(false)
  }, [photoSrc])

  if (photoSrc && !imgFailed) {
    return (
      <div
        className={`mt-3 w-full overflow-hidden rounded-xl border border-slate-100 bg-slate-50 ${
          compact ? 'h-47' : 'h-75'
        }`}
      >
        <img
          src={photoSrc}
          alt={pharmacy?.name || pharmacy?.pharmacyName || 'Pharmacy'}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-center"
        />
      </div>
    )
  }

  return (
    <div
      aria-hidden="true"
      className={`mt-3 flex w-full items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50/70 text-emerald-700 ${
        compact ? 'h-20' : 'h-28'
      }`}
    >
      <div className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 shadow-xs">
        <Store size={compact ? 18 : 22} />
        <span className="text-xs font-bold text-emerald-800">Pharmacy Outlet</span>
      </div>
    </div>
  )
}

// effective unit price: the live offer price when there is one
const unitPrice = (p) => (p.offerPrice ?? p.price)

export function PharmaciesPage() {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const pharm = useApi(() => catalogApi.pharmacies(), [])
  const meds = useApi(() => catalogApi.medicines(), [])

  const all = pharm.data || []
  const filtered = all.filter(p => `${p.name} ${p.location} ${p.address}`.toLowerCase().includes(query.toLowerCase()))
  const pharmacy = selected ? all.find(p => p.id === selected) : null
  const products = pharmacy ? (meds.data || []).filter(m => m.prices.some(p => p.pharmacyId === pharmacy.id)) : []

  return <>
    <SectionHeader title="Find a pharmacy" description="Search registered pharmacies and explore their medicines, prices and current offers."/>
    <SearchBox value={query} onChange={setQuery} placeholder="Search by pharmacy name or location"/>
    <div className="mt-4"><ErrorBox message={pharm.error} onRetry={pharm.reload}/></div>
    {pharm.loading && !pharm.data && <Loading/>}
    {pharmacy ? <div className="mt-5 space-y-5">
      <button className="text-sm font-semibold text-emerald-700" onClick={() => setSelected(null)}>← Back to pharmacies</button>
      <div className="panel p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row">
          <div className="min-w-0 flex-1">
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">Verified pharmacy</span>
            <div className="mt-3 flex items-center gap-3">
              <PharmacyLogo pharmacy={pharmacy} large />
              <div className="min-w-0">
                <h2 className="truncate text-2xl font-bold">{pharmacy.name}</h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-500">
                  <a
                    href={getPharmacyDirectionsUrl(pharmacy)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Get directions to ${pharmacy.name}`}
                    aria-label={`Get directions to ${pharmacy.name}`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100 hover:text-emerald-900"
                  >
                    <MapPin size={14} />
                  </a>
                  <span>{pharmacy.location}</span>
                </p>
              </div>
            </div>
            <PharmacyThumb pharmacy={pharmacy} />
          </div>
          <div className="flex flex-wrap gap-2 self-start">
            <a className="btn-secondary" href={`tel:${pharmacy.phone}`}><Phone size={16}/> Call pharmacy</a>
            <a className="btn-primary" href={`mailto:${pharmacy.email}`}><Mail size={16}/> Email</a>
          </div>
        </div>
        <div className="mt-6 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-3">
          <Info
            icon={MapPin}
            label="Address"
            value={
              <a
                href={getPharmacyDirectionsUrl(pharmacy)}
                target="_blank"
                rel="noopener noreferrer"
                title={`Open directions to ${pharmacy.name}`}
                className="inline-flex items-center gap-1.5 text-emerald-700 hover:underline"
              >
                <span>{pharmacy.address || pharmacy.location}</span>
                <span className="text-xs font-semibold">→ Maps</span>
              </a>
            }
          />
          <Info icon={Phone} label="Phone" value={pharmacy.phone}/>
          <Info icon={Mail} label="Email" value={pharmacy.email}/>
          <Info icon={Clock3} label="Operating hours" value={pharmacy.hours || 'Not provided'}/>
        </div>
      </div>
      <SectionHeader title="Medicines at this pharmacy" description="Prices and stock are kept up to date by the pharmacy."/>
      <div className="panel overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-4">Medicine</th><th className="p-4">Strength / form</th><th className="p-4">Price</th><th className="p-4">Availability</th></tr></thead><tbody>{products.map(m => { const item = m.prices.find(x => x.pharmacyId === pharmacy.id); return <tr key={m.id} className="border-t border-slate-100"><td className="p-4 font-semibold">{m.name}</td><td className="p-4 text-slate-500">{m.strength} · {m.form}</td><td className="p-4 font-semibold">{item.offerPrice ? <>{money(item.offerPrice)} <span className="text-xs font-normal text-slate-400 line-through">{money(item.price)}</span></> : money(item.price)}</td><td className="p-4">{item.stock > 0 ? <span className="text-emerald-700">In stock ({item.stock})</span> : <span className="text-rose-600">Out of stock</span>}</td></tr>})}</tbody></table></div></div>
    </div> : <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{filtered.map(p => <div
      key={p.id}
      role="button"
      tabIndex={0}
      onClick={() => setSelected(p.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          setSelected(p.id)
        }
      }}
      className="panel cursor-pointer p-5 text-left transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
    >
      <div className="flex items-start justify-between"><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Verified</span></div>
      <div className="mt-3 flex items-center gap-3"><PharmacyLogo pharmacy={p} /><h3 className="min-w-0 truncate font-bold text-slate-900">{p.name}</h3></div>
      <PharmacyThumb pharmacy={p} compact />
      {p.email && <p className="mt-2.5 flex items-center gap-1.5 truncate text-xs font-medium text-slate-600"><Mail size={13} className="shrink-0 text-emerald-700"/>{p.email}</p>}
      <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-500">
        <a
          href={getPharmacyDirectionsUrl(p)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          title={`Get directions to ${p.name}`}
          aria-label={`Get directions to ${p.name}`}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100 hover:text-emerald-900"
        >
          <MapPin size={13} />
        </a>
        <span className="truncate">{p.location}</span>
      </p>
      <p className="mt-2 line-clamp-1 text-sm text-slate-500">{p.address}</p>
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-sm"><span className="flex items-center gap-1 text-slate-500"><Phone size={14}/>{p.phone}</span><span className="flex items-center gap-1 font-semibold text-emerald-700">View profile <ArrowRight size={15}/></span></div>
    </div>)}</div>}
    {!selected && !pharm.loading && filtered.length === 0 && <Empty text="No pharmacies match your search."/>}
  </>
}

export function MedicinesPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [actionError, setActionError] = useState('')
  const { data, loading, error, reload } = useApi(() => catalogApi.medicines(), [user?.role])
  const categories = [...new Set((data || []).map(m => m.category).filter(Boolean))].sort()
  const filtered = (data || []).filter(m => (!category || m.category === category) && `${m.name} ${m.generic} ${m.id} ${m.category}`.toLowerCase().includes(query.toLowerCase()))

  async function toggle(m) {
    setActionError('')
    try { await catalogApi.setMedicineActive(m.id, !m.isActive); reload() } catch (e) { setActionError(e.message) }
  }

  return <><SectionHeader title="Medicine catalogue" description="Search medicines by brand name, generic name, ID or category."/><div className="flex flex-wrap gap-3"><SearchBox value={query} onChange={setQuery} placeholder="e.g. Paracetamol, generic name or ID"/><select className="field sm:max-w-xs" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
    <div className="mt-4 space-y-3"><ErrorBox message={error || actionError} onRetry={reload}/></div>
    {loading && !data && <Loading/>}
    <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{filtered.map(m => { const inStock = m.prices.filter(p => p.stock > 0); return <div className={`panel p-5 ${m.isActive === false ? 'opacity-60' : ''}`} key={m.id}><div className="flex items-center justify-between"><MedicineImage medicine={m} size={56}/><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-500">{m.category || 'General'}</span></div><h3 className="mt-4 font-bold">{m.name}</h3><p className="text-sm text-slate-500">{m.generic}</p>{m.description && <p className="mt-2 text-xs leading-5 text-slate-500">{m.description}</p>}<p className="mt-2"><Badge className={m.prescriptionRequired ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}>{m.prescriptionRequired ? 'Prescription required' : 'No prescription needed'}</Badge></p><p className="mt-2 text-xs text-slate-400">{m.strength} · {m.form} · ID {m.id}</p><p className="mt-4 text-sm font-semibold text-emerald-700">{inStock.length ? `From ${money(Math.min(...inStock.map(unitPrice)))}` : 'Not currently in stock'}</p>{isAdmin && <button onClick={() => toggle(m)} className="btn-secondary mt-4 w-full">{m.isActive ? 'Hide from catalogue' : 'Restore to catalogue'}</button>}</div>})}</div>{!loading && filtered.length === 0 && <Empty text="No medicines found."/>}</>
}

export function ReservationsPage({ role = 'customer' }) {
  const navigate = useNavigate()
  const { data, loading, error, reload } = useApi(() => ordersApi.list(), [role])
  const [actionError, setActionError] = useState('')
  const rows = data || []

  async function run(fn) {
    setActionError('')
    try { await fn(); reload() } catch (e) { setActionError(e.message) }
  }

  const actions = (r) => {
    const buttons = []
    if (role === 'customer') {
      if (r.status === 'pending' && r.paymentMethod === 'mpesa' && ['unpaid', 'failed'].includes(r.paymentStatus)) {
        buttons.push(<button key="pay" className="btn-primary !px-3 !py-1.5" onClick={() => navigate('/customer/checkout', { state: { payOrders: [r] } })}>Pay now</button>)
      }
      if (r.status === 'pending' && !['paid', 'pending'].includes(r.paymentStatus)) {
        buttons.push(<button key="cancel" className="btn-secondary !px-3 !py-1.5" onClick={() => window.confirm(`Cancel ${r.reference}?`) && run(() => ordersApi.cancel(r.id))}>Cancel</button>)
      }
    } else {
      const ok = r.paymentMethod === 'paylater' || r.paymentStatus === 'paid'
      if (r.status === 'pending' && ok) buttons.push(<button key="ready" className="btn-primary !px-3 !py-1.5" onClick={() => run(() => ordersApi.setStatus(r.id, 'ready'))}>Mark ready</button>)
      if (r.status === 'ready') buttons.push(<button key="col" className="btn-primary !px-3 !py-1.5" onClick={() => run(() => ordersApi.setStatus(r.id, 'collected'))}>Mark collected</button>)
      if (['pending', 'ready'].includes(r.status)) buttons.push(<button key="x" className="btn-secondary !px-3 !py-1.5" onClick={() => window.confirm(`Cancel ${r.reference}? Stock will be returned.`) && run(() => ordersApi.setStatus(r.id, 'cancelled'))}>Cancel</button>)
    }
    return <div className="flex flex-wrap gap-2">{buttons}</div>
  }

  return <><SectionHeader title={role==='customer'?'My reservations':'Customer reservations'} description="Track reservation requests, payments and collection status."/>
    <div className="mb-4 space-y-3"><ErrorBox message={error || actionError} onRetry={reload}/></div>
    {loading && !data ? <Loading/> : <div className="panel overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-4">Reference</th>{role!=='customer'&&<th className="p-4">Customer</th>}<th className="p-4">Medicine</th>{role!=='pharmacy'&&<th className="p-4">Pharmacy</th>}<th className="p-4">Date</th><th className="p-4">Status</th><th className="p-4">Payment</th><th className="p-4">Amount</th><th className="p-4">Actions</th></tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-t border-slate-100"><td className="p-4 font-semibold">{r.reference}</td>{role!=='customer'&&<td className="p-4">{r.customer}<span className="block text-xs text-slate-400">{r.customerPhone}</span></td>}<td className="p-4">{r.summary}</td>{role!=='pharmacy'&&<td className="p-4">{r.pharmacy}</td>}<td className="p-4 text-slate-500">{r.date}</td><td className="p-4"><Badge className={statusStyle[r.status]}>{r.statusLabel}</Badge></td><td className="p-4"><Badge className={paymentStyle[r.paymentStatus]}>{r.paymentStatusLabel}</Badge><span className="mt-1 block text-xs text-slate-400">{r.paymentMethod === 'mpesa' ? 'M-Pesa' : 'Pay at collection'}</span></td><td className="p-4 font-semibold">{money(r.total)}</td><td className="p-4">{actions(r)}</td></tr>)}</tbody></table></div>{rows.length === 0 && <div className="p-10 text-center text-sm text-slate-500">No reservations yet.</div>}</div>}</>
}

export function GenericPage({ title, description }) { return <><SectionHeader title={title} description={description || `Manage and review ${title.toLowerCase()} in your DawaTrack workspace.`}/><div className="panel p-8 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><ClipboardList/></div><h3 className="mt-4 font-bold text-slate-900">{title}</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">This section is included in the frontend structure. Its create, edit, delete and backend-connected workflows will be added in the next implementation stage.</p></div></> }

export function ComparePage() {
  const [query, setQuery] = useState('')
  const [medicineId, setMedicineId] = useState(null)
  const [cartItems, setCartItems] = useState(cartCount())
  const [notice, setNotice] = useState('')
  const navigate = useNavigate()
  const { data, loading, error, reload } = useApi(() => catalogApi.medicines(), [])

  const medicines = data || []
  const filtered = medicines.filter(m => `${m.name} ${m.generic}`.toLowerCase().includes(query.toLowerCase()))
  const selected = medicines.find(m => m.id === medicineId) || medicines[0]
  const rows = selected ? [...selected.prices].sort((a, b) => unitPrice(a) - unitPrice(b)) : []

  function add(item) {
    const res = addToCart({
      medicineId: selected.id,
      medicineName: selected.name,
      generic: selected.generic,
      strength: selected.strength,
      form: selected.form,
      pharmacyId: item.pharmacyId,
      pharmacyName: item.pharmacyName,
      price: unitPrice(item),
      stock: item.stock,
      prescriptionRequired: selected.prescriptionRequired,
    })
    setNotice(res.message)
    setCartItems(cartCount())
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1">
          <SectionHeader title="Compare medicine prices" description="Compare the same medicine across participating pharmacies."/>
        </div>
        <button onClick={() => navigate('/customer/cart')} className="btn-primary flex items-center gap-2">
          <ShoppingCart size={18} />
          View Cart ({cartItems})
        </button>
      </div>

      <SearchBox value={query} onChange={setQuery} placeholder="Filter medicines" />
      <div className="mt-4 space-y-3">
        <ErrorBox message={error} onRetry={reload}/>
        {notice && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      </div>
      {loading && !data && <Loading/>}

      <div className="mt-4 flex flex-wrap gap-2">
        {filtered.map(m => (
          <button key={m.id} onClick={() => setMedicineId(m.id)} className={`rounded-xl px-3 py-2 text-sm font-semibold ${selected?.id === m.id ? 'bg-emerald-700 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}>
            {m.name}
          </button>
        ))}
      </div>

      {selected && <>
        <div className="panel mt-5 p-5">
          <p className="eyebrow">Selected medicine</p>
          <h3 className="mt-1 text-xl font-bold">{selected.name} · {selected.strength}</h3>
          <p className="mt-1 text-sm text-slate-500">{rows.length} pharmacy price listings</p>{selected.description && <p className="mt-2 text-sm text-slate-500">{selected.description}</p>}{selected.prescriptionRequired && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">Prescription required: bring a valid prescription when you collect this medicine.</p>}
        </div>

        <div className="panel mt-4 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr><th className="p-4">Pharmacy</th><th className="p-4">Location</th><th className="p-4">Price</th><th className="p-4">Stock</th><th className="p-4">Price position</th><th className="p-4">Action</th></tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.pharmacyId} className="border-t border-slate-100">
                    <td className="p-4 font-semibold">{r.pharmacyName}</td>
                    <td className="p-4 text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <a
                          href={getPharmacyDirectionsUrl({ ...r, name: r.pharmacyName, id: r.pharmacyId })}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Get directions to ${r.pharmacyName}`}
                          aria-label={`Get directions to ${r.pharmacyName}`}
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100 hover:text-emerald-900"
                        >
                          <MapPin size={13} />
                        </a>
                        <span>{r.location}</span>
                      </span>
                    </td>
                    <td className="p-4 font-bold">
                      {money(unitPrice(r))}
                      {r.offerPrice && <span className="ml-2 text-xs font-normal text-slate-400 line-through">{money(r.price)}</span>}
                    </td>
                    <td className="p-4">{r.stock > 0 ? 'In stock' : 'Out of stock'}</td>
                    <td className="p-4">
                      {i === 0 ? <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Lowest listed</span> : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="p-4">
                      <button onClick={() => add(r)} disabled={r.stock <= 0} className="btn-primary flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-40">
                        <ShoppingCart size={16} /> Add to Cart
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length === 0 && <div className="p-8 text-center text-sm text-slate-500">No pharmacy currently lists this medicine.</div>}
        </div>
      </>}
      {!loading && medicines.length === 0 && !error && <Empty text="No medicines are listed yet."/>}
    </>
  )
}

export function OffersPage() {
  const { user } = useAuth()
  const isCustomer = user?.role === 'customer'
  const navigate = useNavigate()
  const { data, loading, error, reload } = useApi(() => catalogApi.offers(), [user?.role])
  const [notice, setNotice] = useState('')
  const [cartItems, setCartItems] = useState(cartCount())
  const offers = data || []

  function add(o) {
    const res = addToCart({
      medicineId: o.medicineId,
      medicineName: o.medicine.name,
      generic: o.medicine.generic,
      strength: o.medicine.strength,
      form: o.medicine.form,
      pharmacyId: o.pharmacyId,
      pharmacyName: o.pharmacy.name,
      price: o.offerPrice,
      stock: o.stock,
      prescriptionRequired: o.medicine.prescriptionRequired,
    })
    setNotice(res.message)
    setCartItems(cartCount())
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1"><SectionHeader title="Offers & promotions" description="Discover current offers published by participating pharmacies."/></div>
        {isCustomer && <button onClick={() => navigate('/customer/cart')} className="btn-primary flex items-center gap-2"><ShoppingCart size={18} /> View Cart ({cartItems})</button>}
      </div>
      <div className="mb-4 space-y-3">
        <ErrorBox message={error} onRetry={reload}/>
        {notice && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      </div>
      {loading && !data && <Loading/>}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {offers.map(o => (
          <div className="panel overflow-hidden" key={o.id}>
            <div className="flex items-center justify-between bg-emerald-700 p-5 text-white">
              <div>
                <p className="text-xs font-medium text-emerald-100">{o.isCurrent ? 'LIMITED-TIME OFFER' : 'NOT CURRENTLY ACTIVE'}</p>
                <h3 className="mt-1 text-lg font-bold">{o.title}</h3>
              </div>
              <div className="rounded-xl bg-white/15 px-3 py-2 text-xl font-extrabold">{o.discount}% OFF</div>
            </div>
            <div className="p-5">
              <p className="font-bold">{o.medicine.name} · {o.medicine.strength}</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                <a
                  href={getPharmacyDirectionsUrl(o.pharmacy)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Get directions to ${o.pharmacy?.name}`}
                  aria-label={`Get directions to ${o.pharmacy?.name}`}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100 hover:text-emerald-900"
                >
                  <MapPin size={13} />
                </a>
                <span>{o.pharmacy?.name} · {o.pharmacy?.location}</span>
              </p>
              <div className="mt-4 flex items-end gap-2">
                <span className="text-2xl font-extrabold text-emerald-700">{money(o.offerPrice)}</span>
                <span className="pb-1 text-sm text-slate-400 line-through">{money(o.price)}</span>
              </div>
              <p className="mt-3 text-xs text-slate-400">Offer {o.start} → {o.end}</p>
              {isCustomer && (
                <button onClick={() => add(o)} disabled={!o.isCurrent || o.stock <= 0} className="btn-primary mt-5 flex w-full items-center justify-center gap-2">
                  <ShoppingCart size={18} /> {o.stock > 0 ? 'Add to Cart' : 'Out of stock'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      {!loading && offers.length === 0 && <Empty text="There are no active offers at the moment."/>}
    </>
  )
}
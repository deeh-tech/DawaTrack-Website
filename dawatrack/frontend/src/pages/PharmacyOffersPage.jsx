import { useMemo, useState } from 'react'
import {
  CalendarDays,
  Pause,
  Percent,
  Pill,
  Play,
  Plus,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react'
import SectionHeader from '../components/SectionHeader'
import { Badge, ErrorBox, Loading } from '../components/Status'
import { catalogApi } from '../api'
import { useAuth } from '../context/AuthContext'
import useApi from '../hooks/useApi'
import { money } from '../utils/format'

const today = () => new Date().toISOString().slice(0, 10)
const empty = () => ({ medicineId: '', title: '', discount: '10', start: today(), end: '' })

const PROMO_THEMES = [
  {
    headerBg: 'from-emerald-950 via-teal-900 to-emerald-800',
    accentBorder: 'border-emerald-200/90',
    glowRing: 'ring-emerald-500/15',
    badgeClass: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30',
    discountText: 'text-emerald-300',
    chipClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    headerBg: 'from-teal-950 via-cyan-900 to-emerald-900',
    accentBorder: 'border-teal-200/90',
    glowRing: 'ring-teal-500/15',
    badgeClass: 'bg-teal-400/15 text-teal-200 border-teal-300/30',
    discountText: 'text-teal-300',
    chipClass: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  {
    headerBg: 'from-slate-900 via-emerald-950 to-teal-900',
    accentBorder: 'border-amber-200/90',
    glowRing: 'ring-amber-500/15',
    badgeClass: 'bg-amber-400/15 text-amber-200 border-amber-300/30',
    discountText: 'text-amber-300',
    chipClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    headerBg: 'from-emerald-950 via-slate-900 to-teal-950',
    accentBorder: 'border-sky-200/90',
    glowRing: 'ring-sky-500/15',
    badgeClass: 'bg-sky-400/15 text-sky-200 border-sky-300/30',
    discountText: 'text-sky-300',
    chipClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
]

export default function PharmacyOffersPage() {
  const { user } = useAuth()
  const approved = user?.status === 'approved'
  const offers = useApi(() => catalogApi.offers({ mine: 1 }), [])
  const inv = useApi(() => catalogApi.listings(), [])
  const [form, setForm] = useState(empty())
  const [err, setErr] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const offerList = offers.data || []

  const { liveCount, pausedCount, avgDiscount } = useMemo(() => {
    const live = offerList.filter((o) => o.isCurrent).length
    const paused = offerList.filter((o) => !o.active).length
    const totalDisc = offerList.reduce((acc, o) => acc + (Number(o.discount) || 0), 0)
    const avg = offerList.length ? Math.round(totalDisc / offerList.length) : 0
    return { liveCount: live, pausedCount: paused, avgDiscount: avg }
  }, [offerList])

  const selectedListing = useMemo(
    () => (inv.data || []).find((l) => String(l.medicine?.id) === String(form.medicineId)),
    [inv.data, form.medicineId]
  )

  const previewOfferPrice = useMemo(() => {
    const base = Number(selectedListing?.price) || 0
    const disc = Number(form.discount) || 0
    if (!base) return null
    return Math.max(0, base - (base * disc) / 100)
  }, [selectedListing, form.discount])

  async function create(e) {
    e.preventDefault()
    setErr('')
    setSubmitting(true)
    try {
      await catalogApi.createOffer({
        ...form,
        medicineId: Number(form.medicineId),
        discount: Number(form.discount),
      })
      setForm(empty())
      offers.reload()
    } catch (e2) {
      setErr(e2.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function toggle(o) {
    try {
      await catalogApi.updateOffer(o.id, { active: !o.active })
      offers.reload()
    } catch (e2) {
      setErr(e2.message)
    }
  }

  async function remove(o) {
    if (!window.confirm(`Delete offer "${o.title}"?`)) return
    try {
      await catalogApi.deleteOffer(o.id)
      offers.reload()
    } catch (e2) {
      setErr(e2.message)
    }
  }

  return (
    <div className="space-y-6">
      {/* Editorial Campaign Studio Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 p-6 text-white shadow-sm sm:p-7">
        <div className="pointer-events-none absolute -top-16 -right-16 h-52 w-52 rounded-full bg-teal-400/15 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-amber-300/10 blur-2xl" />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-200 backdrop-blur-xs">
              <Sparkles size={13} className="text-amber-300" />
              <span>Pharmacy Campaign Studio</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Promotions &amp; offers
            </h1>
            <p className="text-sm leading-relaxed text-emerald-100/90">
              Launch targeted medicine discounts, preview promotional pricing, and control live windows in one place.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:shrink-0">
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Live Now
              </span>
              <p className="mt-1 text-xl font-black text-white">{liveCount}</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                Avg Deal
              </span>
              <p className="mt-1 text-xl font-black text-amber-300">
                {offerList.length ? `${avgDiscount}%` : '–'}
              </p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                Paused
              </span>
              <p className="mt-1 text-xl font-black text-white">{pausedCount}</p>
            </div>
          </div>
        </div>
      </div>

      {!approved && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm font-medium text-amber-900">
          Offers can be published once your pharmacy is approved.
        </div>
      )}

      <ErrorBox message={err || offers.error} onRetry={offers.reload} />

      {/* Split Offer Builder + Live Discount Preview */}
      <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
        <form
          onSubmit={create}
          className="panel rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-2xs"
        >
          <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-950 text-emerald-300">
                <Tag size={19} />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  New promotion
                </p>
                <h2 className="text-base font-bold text-slate-900">Create an offer</h2>
              </div>
            </div>
            <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-500 sm:inline-block">
              Instant catalog sync
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700 sm:col-span-2 lg:col-span-3">
              <span>Medicine</span>
              <select
                className="field rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-800 transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/20 focus:outline-none disabled:opacity-60"
                required
                value={form.medicineId}
                onChange={set('medicineId')}
                disabled={!approved || submitting}
              >
                <option value="">Choose from your inventory…</option>
                {(inv.data || []).map((l) => (
                  <option key={l.id} value={l.medicine.id}>
                    {l.medicine.name} {l.medicine.strength} ({money(l.price)})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700 sm:col-span-2 lg:col-span-2">
              <span>Offer title</span>
              <input
                className="field rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-800 placeholder-slate-400 transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/20 focus:outline-none disabled:opacity-60"
                required
                placeholder="Weekend savings"
                value={form.title}
                onChange={set('title')}
                disabled={!approved || submitting}
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700 lg:col-span-1">
              <span>Discount</span>
              <div className="relative flex items-center">
                <input
                  className="field w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-8 pl-3.5 text-sm font-bold text-slate-900 transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/20 focus:outline-none disabled:opacity-60"
                  type="number"
                  min="1"
                  max="90"
                  required
                  value={form.discount}
                  onChange={set('discount')}
                  disabled={!approved || submitting}
                />
                <span className="pointer-events-none absolute right-3 text-xs font-extrabold text-emerald-700">
                  %
                </span>
              </div>
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700 sm:col-span-1 lg:col-span-2">
              <span>Starts</span>
              <input
                className="field rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-800 transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/20 focus:outline-none disabled:opacity-60"
                type="date"
                required
                value={form.start}
                onChange={set('start')}
                disabled={!approved || submitting}
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-700 sm:col-span-1 lg:col-span-2">
              <span>Ends</span>
              <input
                className="field rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-800 transition focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/20 focus:outline-none disabled:opacity-60"
                type="date"
                required
                value={form.end}
                onChange={set('end')}
                disabled={!approved || submitting}
              />
            </label>

            <div className="flex items-end sm:col-span-2 lg:col-span-2">
              <button
                type="submit"
                disabled={!approved || submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus size={18} />
                <span>{submitting ? 'Publishing…' : 'Publish offer'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Live Voucher Preview Card */}
        <aside className="flex flex-col justify-between overflow-hidden rounded-3xl border border-emerald-900/15 bg-gradient-to-b from-emerald-950 to-slate-900 p-5 text-white sm:p-6">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                <Percent size={13} />
                <span>Live Offer Preview</span>
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-100">
                {form.discount || 0}% OFF
              </span>
            </div>

            <h3 className="mt-4 text-xl font-extrabold tracking-tight text-white">
              {form.title.trim() || 'Your Promotion Title'}
            </h3>
            <p className="mt-1 text-xs font-medium text-emerald-200/80">
              {selectedListing
                ? `${selectedListing.medicine.name} ${selectedListing.medicine.strength}`
                : 'Select an inventory medicine to preview pricing'}
            </p>

            <div className="mt-5 rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-slate-300">Estimated offer price</span>
                <span className="text-xl font-black text-amber-300">
                  {previewOfferPrice !== null ? money(previewOfferPrice) : '–'}
                </span>
              </div>
              {selectedListing && (
                <p className="mt-1 text-right text-[11px] text-slate-400 line-through">
                  Regular: {money(selectedListing.price)}
                </p>
              )}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3.5 text-xs text-emerald-200/80">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={14} />
              <span>{form.start || 'Start'}</span>
            </span>
            <span>→</span>
            <span>{form.end || 'End date'}</span>
          </div>
        </aside>
      </div>

      {/* Campaigns Section Header */}
      <div className="flex items-center justify-between pt-1">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Your campaigns
          </p>
          <h2 className="text-lg font-bold text-slate-900">Active promotions</h2>
        </div>
        <span className="rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-bold text-slate-700">
          {offerList.length} {offerList.length === 1 ? 'offer' : 'offers'}
        </span>
      </div>

      {/* Distinct Multi-Tone Voucher Cards Grid */}
      {offers.loading && !offers.data ? (
        <div className="panel rounded-3xl p-8">
          <Loading />
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {offerList.map((o, idx) => {
            const theme = PROMO_THEMES[idx % PROMO_THEMES.length]
            const status = o.isCurrent ? 'Live' : o.active ? 'Scheduled / expired' : 'Paused'
            const statusBadgeClass = o.isCurrent
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : o.active
                ? 'border-amber-200 bg-amber-50 text-amber-700'
                : 'border-slate-200 bg-slate-100 text-slate-600'

            return (
              <article
                key={o.id}
                className={`group flex flex-col justify-between overflow-hidden rounded-3xl border ${theme.accentBorder} bg-white ring-1 ${theme.glowRing} transition duration-200 hover:-translate-y-0.5 hover:shadow-md`}
              >
                <div>
                  {/* Dark Header Band per Card */}
                  <div className={`bg-gradient-to-r ${theme.headerBg} p-5 text-white`}>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${theme.badgeClass}`}
                      >
                        <Pill size={12} />
                        <span className="truncate max-w-[160px]">
                          {o.medicine?.name} {o.medicine?.strength}
                        </span>
                      </span>
                      <Badge className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass}`}>
                        {status}
                      </Badge>
                    </div>

                    <div className="mt-4 flex items-end justify-between gap-3">
                      <h3 className="text-lg font-extrabold leading-snug text-white">
                        {o.title}
                      </h3>
                      <div className="shrink-0 text-right">
                        <span className={`text-2xl font-black leading-none ${theme.discountText}`}>
                          {o.discount}%
                        </span>
                        <span className="block text-[10px] font-extrabold uppercase tracking-widest text-white/75">
                          OFF
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Perforated Divider + Pricing & Dates */}
                  <div className="relative p-5">
                    <div className="flex items-center justify-between rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 px-4 py-3">
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Offer Price
                        </span>
                        <strong className="text-base font-black text-slate-900">
                          {money(o.offerPrice)}
                        </strong>
                      </div>
                      <span className={`rounded-xl border px-2.5 py-1 text-xs font-bold ${theme.chipClass}`}>
                        Save {o.discount}%
                      </span>
                    </div>

                    <div className="mt-4 flex items-center gap-2 text-xs font-medium text-slate-500">
                      <CalendarDays size={15} className="shrink-0 text-slate-400" />
                      <span className="font-semibold text-slate-700">{o.start}</span>
                      <span>→</span>
                      <span className="font-semibold text-slate-700">{o.end}</span>
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => toggle(o)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    {o.active ? <Pause size={14} /> : <Play size={14} />}
                    <span>{o.active ? 'Pause' : 'Resume'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => remove(o)}
                    aria-label={`Delete ${o.title}`}
                    title="Delete offer"
                    className="inline-flex items-center justify-center rounded-xl border border-transparent p-2 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {offers.data?.length === 0 && (
        <div className="panel flex flex-col items-center justify-center rounded-3xl border-dashed py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Tag size={24} />
          </div>
          <h3 className="mt-3 text-base font-bold text-slate-800">No offers yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            Create your first promotion using the form above.
          </p>
        </div>
      )}
    </div>
  )
}
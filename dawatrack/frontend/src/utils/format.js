

export const money = (amount) => `KSh ${Number(amount ?? 0).toLocaleString('en-KE')}`

export const statusStyle = {
  pending: 'bg-amber-50 text-amber-700',
  ready: 'bg-emerald-50 text-emerald-700',
  collected: 'bg-slate-100 text-slate-600',
  cancelled: 'bg-rose-50 text-rose-700',
}

export const paymentStyle = {
  paid: 'bg-emerald-50 text-emerald-700',
  success: 'bg-emerald-50 text-emerald-700',
  pending: 'bg-amber-50 text-amber-700',
  initiated: 'bg-amber-50 text-amber-700',
  unpaid: 'bg-slate-100 text-slate-600',
  failed: 'bg-rose-50 text-rose-700',
  cancelled: 'bg-rose-50 text-rose-700',
  timeout: 'bg-rose-50 text-rose-700',
  review: 'bg-purple-50 text-purple-700',
  refund_due: 'bg-purple-50 text-purple-700',
}

// Suggested categories (the catalogue import uses these; pharmacies may type a new one)
export const CATEGORIES = [
  'Pain relief', 'Antibiotics', 'Antimalarials', 'Allergy', 'Digestive health', 'Vitamins & supplements',
  'Heart & blood pressure', 'Diabetes', 'Respiratory', 'Skin & antifungal', 'Antiparasitics',
  'Reproductive health', 'First aid',
]


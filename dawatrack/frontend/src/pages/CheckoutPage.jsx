
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { ordersApi, paymentsApi } from '../api'
import { useAuth } from '../context/AuthContext'
import { clearCart, getCart } from '../utils/cart'
import { money } from '../utils/format'

const WAITING = ['initiated', 'pending']

export default function CheckoutPage() {
  const { state } = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()

  // "Pay now" from the reservations page passes existing unpaid orders in router state
  const [orders, setOrders] = useState(state?.payOrders || [])
  const [cart] = useState(() => (state?.payOrders ? [] : getCart()))
  const [method, setMethod] = useState('mpesa')
  const [phone, setPhone] = useState(user?.phone || '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reserved, setReserved] = useState(false)
  const [payment, setPayment] = useState(null)
  const [slow, setSlow] = useState(false)

  const payingExisting = orders.length > 0
  const total = payingExisting
    ? orders.reduce((s, o) => s + Number(o.total), 0)
    : cart.reduce((s, i) => s + Number(i.price) * i.quantity, 0)

  // poll the server (which also asks Daraja if the callback is late) until the payment is final
  useEffect(() => {
    if (!payment || !WAITING.includes(payment.status)) return undefined
    let alive = true
    setSlow(false)
    const poll = setInterval(async () => {
      try {
        const p = await paymentsApi.status(payment.id)
        if (alive) setPayment(p)
      } catch { /* keep trying */ }
    }, 3000)
    const slowTimer = setTimeout(() => alive && setSlow(true), 90000)
    return () => { alive = false; clearInterval(poll); clearTimeout(slowTimer) }
  }, [payment?.id, payment?.status])

  async function handleCheckout(e) {
    e.preventDefault()
    setError('')
    if (method === 'mpesa' && !phone.trim()) {
      setError('Enter your M-Pesa phone number to continue.')
      return
    }
    setBusy(true)
    try {
      if (payingExisting) {
        setPayment(await paymentsApi.stkPush({ orderIds: orders.map(o => o.id), phone }))
      } else {
        const res = await ordersApi.checkout({
          items: cart.map(i => ({ medicineId: i.medicineId, pharmacyId: i.pharmacyId, quantity: i.quantity })),
          paymentMethod: method,
          phone: method === 'mpesa' ? phone : undefined,
        })
        clearCart() // the orders now exist on the server and their stock is reserved
        setOrders(res.orders)
        if (method === 'paylater') setReserved(true)
        else if (res.payment) setPayment(res.payment)
        else setError(res.paymentError || 'We could not start the M-Pesa payment. Your medicines are reserved; please try again.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const references = orders.map(o => o.reference).join(', ')
  const shell = (children) => (
    <div className="flex items-center justify-center p-2 md:p-6">
      <div className="mx-auto w-full max-w-xl">{children}</div>
    </div>
  )

  if (reserved) {
    return shell(
      <div className="panel p-8 text-center">
        <CheckCircle2 className="mx-auto text-emerald-600" size={48} />
        <h1 className="mt-3 text-2xl font-extrabold">Reservation confirmed</h1>
        <p className="mt-2 text-sm text-slate-500">Reference {references}. Pay at the pharmacy when you collect your medicine.</p>
        <button className="btn-primary mt-6" onClick={() => navigate('/customer/reservations')}>View my reservations</button>
      </div>,
    )
  }

  if (payment) {
    const waiting = WAITING.includes(payment.status)
    const ok = payment.status === 'success'
    return shell(
      <div className="panel p-8 text-center">
        {waiting && <Loader2 className="mx-auto animate-spin text-emerald-600" size={48} />}
        {ok && <CheckCircle2 className="mx-auto text-emerald-600" size={48} />}
        {!waiting && !ok && <XCircle className="mx-auto text-rose-600" size={48} />}

        <h1 className="mt-3 text-2xl font-extrabold">
          {waiting ? 'Check your phone' : ok ? 'Payment received' : payment.status === 'cancelled' ? 'Payment cancelled' : 'Payment not completed'}
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          {waiting && `An M-Pesa prompt for ${money(payment.amount)} was sent to ${payment.phone}. Enter your M-Pesa PIN to approve.`}
          {ok && `Thank you. M-Pesa receipt ${payment.receipt || '(arriving shortly)'} · ${money(payment.amount)} · ${references}.`}
          {!waiting && !ok && (payment.message || 'The payment did not go through. You have not been charged.')}
        </p>
        {waiting && slow && <p className="mt-3 text-xs text-amber-700">This is taking longer than usual. If you already approved the payment, it will still be confirmed automatically.</p>}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {ok && <button className="btn-primary" onClick={() => navigate('/customer/reservations')}>View my reservations</button>}
          {!waiting && !ok && payment.status !== 'review' && (
            <button className="btn-primary" onClick={() => setPayment(null)}>Try again</button>
          )}
          {!waiting && !ok && <button className="btn-secondary" onClick={() => navigate('/customer/reservations')}>Pay later from reservations</button>}
        </div>
        {payment.status === 'review' && <p className="mt-4 text-xs text-slate-500">We received your payment but need to verify it manually. Contact support with receipt {payment.receipt}.</p>}
      </div>,
    )
  }

  if (!payingExisting && cart.length === 0) {
    return shell(
      <div className="panel p-8 text-center">
        <h1 className="text-xl font-bold">Your cart is empty</h1>
        <button className="btn-primary mt-5" onClick={() => navigate('/customer/compare')}>Browse medicines</button>
      </div>,
    )
  }

  const choice = (value, icon, title, text) => (
    <button
      type="button"
      onClick={() => { setMethod(value); setError('') }}
      className={`mb-4 flex w-full items-center gap-4 rounded-xl border-2 p-5 text-left ${method === value ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 bg-white'}`}
    >
      <span className="text-3xl">{icon}</span>
      <span>
        <span className="block font-extrabold text-slate-900">{title}</span>
        <span className="mt-1 block text-sm text-slate-500">{text}</span>
      </span>
      <span className="ml-auto text-emerald-700">{method === value ? '●' : '○'}</span>
    </button>
  )

  return shell(
    <>
      <button onClick={() => navigate(-1)} className="mb-4 font-semibold text-emerald-700">← Back</button>
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold text-slate-900">Checkout</h1>
        <p className="mt-2 text-slate-500">{payingExisting ? `Complete payment for ${references}.` : 'Select your preferred payment method.'}</p>
      </div>

      <form onSubmit={handleCheckout} className="rounded-2xl border bg-white p-6 shadow-sm sm:p-8">
        <h2 className="mb-3 text-lg font-bold">Order summary</h2>
        <ul className="mb-5 divide-y divide-slate-100 text-sm">
          {payingExisting
            ? orders.map(o => <li key={o.id} className="flex justify-between py-2"><span>{o.reference} · {o.summary} <span className="text-slate-400">({o.pharmacy})</span></span><b>{money(o.total)}</b></li>)
            : cart.map(i => <li key={`${i.medicineId}-${i.pharmacyId}`} className="flex justify-between py-2"><span>{i.medicineName} {i.strength} × {i.quantity} <span className="text-slate-400">({i.pharmacyName})</span></span><b>{money(Number(i.price) * i.quantity)}</b></li>)}
          <li className="flex justify-between py-3 text-base font-extrabold"><span>Total</span><span>{money(total)}</span></li>
        </ul>
        {!payingExisting && cart.some(i => i.prescriptionRequired) && <p className="mb-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">Some items need a prescription ({cart.filter(i => i.prescriptionRequired).map(i => i.medicineName).join(', ')}). The pharmacy will ask to see it before handing them over.</p>}
        {!payingExisting && <p className="mb-5 text-xs text-slate-400">Final prices and stock are confirmed by the pharmacy system when you place the order.</p>}

        {!payingExisting && <>
          <h2 className="mb-3 text-lg font-bold">Payment method</h2>
          {choice('mpesa', '📱', 'Pay Now with M-Pesa', 'Pay instantly using an M-Pesa STK Push.')}
          {choice('paylater', '🏥', 'Reserve Now, Pay Later', 'Reserve your medicine and pay at collection.')}
        </>}

        {method === 'mpesa' && (
          <div className="mb-5">
            <label className="mb-2 block text-sm font-bold">M-Pesa Phone Number</label>
            <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="07XXXXXXXX" className="field" />
          </div>
        )}

        {error && <p className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

        <button type="submit" disabled={busy} className="w-full rounded-xl bg-emerald-700 p-4 font-bold text-white hover:bg-emerald-800 disabled:opacity-60">
          {busy ? 'Please wait…' : method === 'mpesa' ? `Pay ${money(total)} with M-Pesa` : 'Confirm Reservation'}
        </button>
        <p className="mt-4 text-center text-xs text-slate-400">Secure checkout powered by DawaTrack.</p>
      </form>
    </>,
  )
}

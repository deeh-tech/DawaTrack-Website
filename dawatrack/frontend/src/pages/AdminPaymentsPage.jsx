import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import SectionHeader from '../components/SectionHeader'
import { Badge, ErrorBox, Loading } from '../components/Status'
import { paymentsApi } from '../api'
import useApi from '../hooks/useApi'
import { money, paymentStyle } from '../utils/format'

const filters = ['', 'success', 'pending', 'failed', 'cancelled', 'timeout', 'review']

export default function AdminPaymentsPage() {
  const [status, setStatus] = useState('')
  const [err, setErr] = useState('')
  const { data, loading, error, reload } = useApi(() => paymentsApi.list({ status }), [status])
  const rows = data || []

  async function reconcile(p) {
    setErr('')
    try { await paymentsApi.reconcile(p.id); reload() } catch (e) { setErr(e.message) }
  }

  return <div className="space-y-5">
    <SectionHeader title="M-Pesa payments" description="Every STK Push attempt. Payments are only marked successful from Safaricom's confirmation, never from the browser."
      action={<button className="btn-secondary" onClick={reload}><RefreshCw size={15}/> Refresh</button>}/>
    <div className="flex flex-wrap gap-2">{filters.map(f => <button key={f || 'all'} onClick={() => setStatus(f)} className={`rounded-xl px-3 py-2 text-sm font-semibold capitalize ${status === f ? 'bg-emerald-700 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}>{f || 'All'}</button>)}</div>
    <ErrorBox message={err || error} onRetry={reload}/>
    {loading && !data ? <Loading/> : <div className="panel overflow-hidden"><div className="overflow-x-auto">
      <table className="w-full min-w-[900px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-4">Date</th><th className="p-4">Customer</th><th className="p-4">Phone</th><th className="p-4">Orders</th><th className="p-4">Amount</th><th className="p-4">Status</th><th className="p-4">M-Pesa receipt</th><th className="p-4"></th></tr></thead>
        <tbody>{rows.map(p => <tr key={p.id} className="border-t border-slate-100">
          <td className="p-4 text-slate-500">{new Date(p.createdAt).toLocaleString('en-KE')}</td>
          <td className="p-4">{p.customer}</td>
          <td className="p-4">{p.phone}</td>
          <td className="p-4">{p.references.join(', ')}</td>
          <td className="p-4 font-semibold">{money(p.amount)}</td>
          <td className="p-4"><Badge className={paymentStyle[p.status]}>{p.statusLabel}</Badge>{p.message && p.status !== 'success' && <span className="mt-1 block max-w-[220px] text-xs text-slate-400">{p.message}</span>}</td>
          <td className="p-4 font-mono text-xs">{p.receipt || '—'}</td>
          <td className="p-4">{p.status === 'pending' && <button className="btn-secondary !px-3 !py-1.5" onClick={() => reconcile(p)}>Check with M-Pesa</button>}</td>
        </tr>)}</tbody>
      </table>
      {rows.length === 0 && <div className="p-10 text-center text-sm text-slate-500">No payments found.</div>}
    </div></div>}
  </div>
}

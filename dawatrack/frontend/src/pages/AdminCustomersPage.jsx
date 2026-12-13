import { useState } from 'react'
import SectionHeader from '../components/SectionHeader'
import { Badge, ErrorBox, Loading } from '../components/Status'
import { adminApi } from '../api'
import useApi from '../hooks/useApi'

export default function AdminCustomersPage() {
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const { data, loading, error, reload } = useApi(() => adminApi.customers(q), [q])
  const rows = data || []

  async function toggle(c) {
    const next = c.status === 'suspended' ? 'active' : 'suspended'
    if (next === 'suspended' && !window.confirm(`Suspend ${c.email}? They will be unable to sign in.`)) return
    setErr('')
    try { await adminApi.setCustomerStatus(c.id, next); reload() } catch (e) { setErr(e.message) }
  }

  return <div className="space-y-5">
    <SectionHeader title="Customers" description="Search, review and manage customer accounts."/>
    <input className="field sm:max-w-sm" placeholder="Search name, email or phone" value={q} onChange={e => setQ(e.target.value)}/>
    <ErrorBox message={err || error} onRetry={reload}/>
    {loading && !data ? <Loading/> : <div className="panel overflow-hidden"><div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-4">Name</th><th className="p-4">Email</th><th className="p-4">Phone</th><th className="p-4">Location</th><th className="p-4">Joined</th><th className="p-4">Status</th><th className="p-4"></th></tr></thead>
        <tbody>{rows.map(c => <tr key={c.id} className="border-t border-slate-100">
          <td className="p-4 font-semibold">{c.fullName}</td><td className="p-4">{c.email}</td><td className="p-4">{c.phone}</td><td className="p-4 text-slate-500">{c.location}</td>
          <td className="p-4 text-slate-500">{new Date(c.joined).toLocaleDateString('en-KE')}</td>
          <td className="p-4"><Badge className={c.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}>{c.status}</Badge></td>
          <td className="p-4"><button className="btn-secondary !px-3 !py-1.5" onClick={() => toggle(c)}>{c.status === 'suspended' ? 'Reinstate' : 'Suspend'}</button></td>
        </tr>)}</tbody>
      </table>
      {rows.length === 0 && <div className="p-10 text-center text-sm text-slate-500">No customers found.</div>}
    </div></div>}
  </div>
}

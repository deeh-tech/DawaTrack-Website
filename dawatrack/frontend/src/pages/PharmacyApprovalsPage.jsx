
import { useState } from 'react'
import { CheckCircle, XCircle, Clock, Ban, RefreshCw, Store } from 'lucide-react'
import { adminApi } from '../api'
import useApi from '../hooks/useApi'
import { ErrorBox, Loading } from '../components/Status'

export default function PharmacyApprovalsPage() {
  const [filter, setFilter] = useState('all')
  const [actionError, setActionError] = useState('')
  const { data, loading, error, reload } = useApi(() => adminApi.pharmacies(), [])
  const pharmacies = data || []

  function loadPharmacies() {
    reload()
  }

  async function updateStatus(id, status) {
    setActionError('')
    try {
      await adminApi.setPharmacyStatus(id, status)
      reload()
    } catch (err) {
      setActionError(err.message)
    }
  }

  const filtered = pharmacies.filter(pharmacy =>
    filter === 'all'
      ? true
      : pharmacy.status === filter
  )

  const counts = {
    all: pharmacies.length,
    pending: pharmacies.filter(p => p.status === 'pending').length,
    approved: pharmacies.filter(p => p.status === 'approved').length,
    rejected: pharmacies.filter(p => p.status === 'rejected').length,
    suspended: pharmacies.filter(p => p.status === 'suspended').length
  }

  const statusStyle = {
    pending: 'bg-amber-100 text-amber-700',
    approved: 'bg-emerald-100 text-emerald-700',
    rejected: 'bg-red-100 text-red-700',
    suspended: 'bg-slate-200 text-slate-700'
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Platform management</p>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            Pharmacy Approvals
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Review pharmacy registrations and manage account approval.
          </p>
        </div>

        <button
          onClick={loadPharmacies}
          className="flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-slate-50"
        >
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          ['All', counts.all],
          ['Pending', counts.pending],
          ['Approved', counts.approved],
          ['Rejected', counts.rejected],
          ['Suspended', counts.suspended]
        ].map(([label, count]) => (
          <button
            key={label}
            onClick={() => setFilter(label.toLowerCase())}
            className={`panel p-4 text-left transition ${
              filter === label.toLowerCase()
                ? 'ring-2 ring-emerald-500'
                : 'hover:-translate-y-0.5'
            }`}
          >
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">
              {count}
            </p>
          </button>
        ))}
      </div>

      <ErrorBox message={error || actionError} onRetry={reload} />
      {loading && !data && <Loading />}

      <div className="space-y-4">
        {!loading && filtered.length === 0 ? (
          <div className="panel p-10 text-center">
            <Store className="mx-auto text-slate-300" size={40} />
            <h3 className="mt-3 font-bold text-slate-800">
              No pharmacies found
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Pharmacy registrations will appear here.
            </p>
          </div>
        ) : (
          !loading || data ? filtered.map((pharmacy, index) => {
            const status = pharmacy.status || 'pending'

            return (
              <div
                key={pharmacy.id || index}
                className="panel space-y-4 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                      <Store size={23} />
                    </div>
                    <div>
                      <h2 className="font-bold text-slate-900">
                        {pharmacy.name || 'Unnamed Pharmacy'}
                      </h2>
                      <p className="text-sm text-slate-500">
                        {pharmacy.ownerEmail}
                      </p>
                    </div>
                  </div>

                  <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${statusStyle[status] || statusStyle.pending}`}>
                    {status}
                  </span>
                </div>

                <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <p className="text-slate-400">Registration ID</p>
                    <p className="font-semibold text-slate-700">
                      {pharmacy.registrationId || 'Not provided'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Contact</p>
                    <p className="font-semibold text-slate-700">
                      {pharmacy.phone || 'Not provided'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Location</p>
                    <p className="font-semibold text-slate-700">
                      {pharmacy.location || 'Not provided'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Working hours</p>
                    <p className="font-semibold text-slate-700">
                      {pharmacy.hours || 'Not provided'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Registration date</p>
                    <p className="font-semibold text-slate-700">
                      {pharmacy.createdAt
                        ? new Date(pharmacy.createdAt).toLocaleDateString()
                        : 'Not available'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  {status !== 'approved' && (
                    <button
                      onClick={() => updateStatus(pharmacy.id, 'approved')}
                      className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle size={16} /> Approve
                    </button>
                  )}

                  {status !== 'rejected' && (
                    <button
                      onClick={() => updateStatus(pharmacy.id, 'rejected')}
                      className="flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700"
                    >
                      <XCircle size={16} /> Reject
                    </button>
                  )}

                  {status !== 'suspended' && status === 'approved' && (
                    <button
                      onClick={() => updateStatus(pharmacy.id, 'suspended')}
                      className="flex items-center gap-2 rounded-xl bg-slate-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
                    >
                      <Ban size={16} /> Suspend
                    </button>
                  )}

                  {(status === 'rejected' || status === 'suspended') && (
                    <button
                      onClick={() => updateStatus(pharmacy.id, 'pending')}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50"
                    >
                      <Clock size={16} /> Return to Pending
                    </button>
                  )}
                </div>
              </div>
            )
          }) : null
        )}
      </div>
    </div>
  )
}


import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Menu, Search, X } from 'lucide-react'
import { catalogApi } from '../api'
import { useAuth } from '../context/AuthContext'

const medicinePath = { customer: '/customer/medicines', pharmacy: '/pharmacy/inventory', admin: '/admin/medicines' }
const pharmacyPath = { customer: '/customer/pharmacies', pharmacy: '/pharmacy', admin: '/admin/pharmacies' }

export default function Topbar({ role, onMenu }) {
  const navigate = useNavigate()
  const { user: account } = useAuth()
  const [query, setQuery] = useState('')
  const [showResults, setShowResults] = useState(false)
  const [results, setResults] = useState([])

  const names = {
    customer: [account?.fullName || 'Customer', 'Customer'],
    pharmacy: [account?.pharmacyName || 'Pharmacy', 'Pharmacy manager'],
    admin: ['System Administrator', 'Administrator']
  }

  const [name, subtitle] = names[role] || ['User', 'Account']

  const initials = name
    .split(' ')
    .filter(Boolean)
    .map(word => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  // live search against the API (medicines and pharmacies), debounced
  useEffect(() => {
    const term = query.trim()
    if (term.length < 2) {
      setResults([])
      return undefined
    }
    let alive = true
    const timer = setTimeout(async () => {
      try {
        const [meds, pharms] = await Promise.all([catalogApi.medicines(term), catalogApi.pharmacies(term)])
        if (!alive) return
        setResults([
          ...meds.slice(0, 5).map(m => ({
            title: m.name,
            description: `${m.generic} · ${m.strength}`,
            type: 'Medicine',
            path: medicinePath[role]
          })),
          ...pharms.slice(0, 3).map(p => ({
            title: p.name,
            description: p.location,
            type: 'Pharmacy',
            path: pharmacyPath[role]
          }))
        ])
      } catch {
        if (alive) setResults([])
      }
    }, 250)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [query, role])

  const openResult = result => {
    navigate(result.path)
    setQuery('')
    setShowResults(false)
  }

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-7">
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={onMenu}
          aria-label="Open navigation"
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu size={21} />
        </button>

        <div className="relative hidden md:block">
          <div className="flex w-64 items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 focus-within:ring-2 focus-within:ring-emerald-500">
            <Search size={17} className="shrink-0 text-slate-400" />

            <input
              type="text"
              value={query}
              onChange={e => {
                setQuery(e.target.value)
                setShowResults(true)
              }}
              onFocus={() => setShowResults(true)}
              onKeyDown={e => {
                if (e.key === 'Escape') setShowResults(false)
                if (e.key === 'Enter' && results.length) openResult(results[0])
              }}
              placeholder="Search anything..."
              className="w-full bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
            />

            {query && (
              <button
                onClick={() => {
                  setQuery('')
                  setShowResults(false)
                }}
                aria-label="Clear search"
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {showResults && query.trim() && (
            <div className="absolute left-0 top-14 z-50 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              {results.length > 0 ? (
                results.map((result, index) => (
                  <button
                    key={`${result.type}-${result.title}-${index}`}
                    onClick={() => openResult(result)}
                    className="flex w-full flex-col border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-emerald-50"
                  >
                    <span className="text-sm font-semibold text-slate-800">
                      {result.title}
                    </span>
                    <span className="text-xs text-slate-500">
                      {result.type} · {result.description}
                    </span>
                  </button>
                ))
              ) : (
                <p className="px-4 py-5 text-sm text-slate-500">
                  No matching results found.
                </p>
              )}
            </div>
          )}
        </div>

        <p className="text-sm font-semibold text-slate-700 md:hidden">
          DawaTrack
        </p>
      </div>

      <div className="flex items-center gap-3 sm:gap-5">
        <button
          aria-label="Notifications"
          className="relative rounded-xl p-2 text-slate-500 hover:bg-slate-100"
        >
          <Bell size={20} />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-emerald-600 ring-2 ring-white" />
        </button>

        <div className="flex items-center gap-3 border-l border-slate-200 pl-3 sm:pl-5">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-semibold text-slate-800">{name}</p>
            <p className="text-xs text-slate-400">{subtitle}</p>
          </div>

          <div className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold ${
            role === 'pharmacy'
              ? 'bg-blue-100 text-blue-800'
              : 'bg-emerald-100 text-emerald-800'
          }`}>
            {initials}
          </div>
        </div>
      </div>
    </header>
  )
}

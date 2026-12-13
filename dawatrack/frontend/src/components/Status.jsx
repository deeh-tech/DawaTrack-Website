import { Loader2 } from 'lucide-react'

export function Loading({ text = 'Loading…' }) {
  return (
    <div className="panel flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
      <Loader2 className="animate-spin" size={18} /> {text}
    </div>
  )
}

export function ErrorBox({ message, onRetry }) {
  if (!message) return null
  return (
    <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
      {message}
      {onRetry && <button onClick={onRetry} className="ml-3 font-bold underline">Retry</button>}
    </div>
  )
}

export function Badge({ className = '', children }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${className}`}>{children}</span>
}

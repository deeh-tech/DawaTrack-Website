import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { authApi } from '../api'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [form, setForm] = useState({ password: '', confirmPassword: '' })
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setMessage('')
    if (form.password !== form.confirmPassword) return setMessage('Your passwords do not match.')
    setBusy(true)
    try {
      const res = await authApi.resetConfirm({ uid: params.get('uid'), token: params.get('token'), ...form })
      setMessage(res.detail)
      setDone(true)
    } catch (err) {
      setMessage(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5">
      <form onSubmit={submit} className="panel w-full max-w-md space-y-4 p-8">
        <h1 className="text-2xl font-extrabold text-slate-900">Choose a new password</h1>
        {!done && (
          <>
            <input className="field" type="password" placeholder="New password (8+ characters)" required
              value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <input className="field" type="password" placeholder="Confirm new password" required
              value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} />
          </>
        )}
        {message && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{message}</p>}
        {done ? (
          <button type="button" className="btn-primary w-full" onClick={() => navigate('/auth')}>Go to sign in</button>
        ) : (
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
        )}
      </form>
    </main>
  )
}

import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/** Only lets a signed-in user with the matching role through. (The API enforces this again server-side.) */
export default function RequireRole({ role, children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="p-10 text-center text-sm text-slate-500">Loading…</div>
  if (!user) return <Navigate to="/auth" replace />
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />
  return children
}

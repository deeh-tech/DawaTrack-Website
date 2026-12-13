import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { authApi } from '../api'
import { tokenStore } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(tokenStore.access))

  // restore the session on page load
  useEffect(() => {
    // the old prototype stored fake accounts and sessions in the browser; remove them
    localStorage.removeItem('dawatrack-demo-accounts')
    localStorage.removeItem('dawatrack-demo-session')
    if (!tokenStore.access) return
    authApi.me().then(setUser).catch(() => tokenStore.clear()).finally(() => setLoading(false))
  }, [])

  // api client signals when the session can no longer be refreshed
  useEffect(() => {
    const onLogout = () => setUser(null)
    window.addEventListener('dawatrack:logout', onLogout)
    return () => window.removeEventListener('dawatrack:logout', onLogout)
  }, [])

  const startSession = useCallback((res) => {
    tokenStore.set(res)
    setUser(res.user)
    return res.user
  }, [])

  const login = useCallback(async (credentials) => startSession(await authApi.login(credentials)), [startSession])
  const register = useCallback(async (form) => startSession(await authApi.register(form)), [startSession])

  const logout = useCallback(async () => {
    const refresh = tokenStore.refresh
    try { if (refresh) await authApi.logout(refresh) } catch { /* ignore */ }
    tokenStore.clear()
    localStorage.removeItem('dawatrack_cart')
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, register, logout, setUser }),
    [user, loading, login, register, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

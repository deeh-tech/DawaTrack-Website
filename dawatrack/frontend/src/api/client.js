


// Small fetch wrapper: base URL, JWT header, automatic refresh on 401, readable errors.
const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '')
const ACCESS = 'dawatrack_access'
const REFRESH = 'dawatrack_refresh'

export const tokenStore = {
  get access() { return localStorage.getItem(ACCESS) },
  get refresh() { return localStorage.getItem(REFRESH) },
  set({ access, refresh }) {
    if (access) localStorage.setItem(ACCESS, access)
    if (refresh) localStorage.setItem(REFRESH, refresh)
  },
  clear() {
    localStorage.removeItem(ACCESS)
    localStorage.removeItem(REFRESH)
  },
}

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.status = status
    this.data = data
  }
}

function flatten(data) {
  if (!data) return ''
  if (typeof data === 'string') return data
  if (Array.isArray(data)) return data.map(flatten).filter(Boolean).join(' ')
  if (data.detail) return flatten(data.detail)
  return Object.values(data).map(flatten).filter(Boolean).join(' ')
}

let refreshing = null
async function refreshAccess() {
  const refresh = tokenStore.refresh
  if (!refresh) return false
  if (!refreshing) {
    refreshing = fetch(`${BASE}/auth/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh }),
    })
      .then(async (res) => {
        if (!res.ok) return false
        tokenStore.set(await res.json()) // rotated refresh token is returned too
        return true
      })
      .catch(() => false)
      .finally(() => { refreshing = null })
  }
  return refreshing
}

export async function request(path, { method = 'GET', body, params, auth = true } = {}) {
  const query = params
    ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()
    : ''

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData

  const send = () => {
    const headers = {}
    if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json'
    if (auth && tokenStore.access) headers.Authorization = `Bearer ${tokenStore.access}`
    return fetch(`${BASE}${path}${query}`, {
      method,
      headers,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    })
  }

  let res
  try {
    res = await send()
    if (res.status === 401 && auth && tokenStore.refresh && (await refreshAccess())) res = await send()
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0)
  }

  if (res.status === 401 && auth && tokenStore.access) {
    tokenStore.clear()
    window.dispatchEvent(new Event('dawatrack:logout'))
  }
  if (res.status === 204) return null

  let data = null
  try { data = await res.json() } catch { /* empty body */ }
  if (!res.ok) throw new ApiError(flatten(data) || `Request failed (${res.status})`, res.status, data)
  return data
}

// DRF paginates lists as {count, results}; most screens just want the array.
export const unwrap = (data) => (Array.isArray(data) ? data : data?.results ?? [])

export const ordersApi = {
  list: (params) => request('/orders/', { params }).then(unwrap),
  retrieve: (id) => request(`/orders/${id}/`),
  checkout: (body) => request('/orders/checkout/', { method: 'POST', body }),
  cancel: (id) => request(`/orders/${id}/cancel/`, { method: 'POST' }),
  setStatus: (id, status) => request(`/orders/${id}/status/`, { method: 'POST', body: { status } }),
  platformActivity: () => request('/admin/platform-activity/'),
}
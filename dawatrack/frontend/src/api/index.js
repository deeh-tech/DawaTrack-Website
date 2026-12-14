import { request, unwrap } from './client'

const list = async (path, params) => unwrap(await request(path, { params }))

export const authApi = {
  login: (body) => request('/auth/login/', { method: 'POST', body, auth: false }),
  register: (body) => request('/auth/register/', { method: 'POST', body, auth: false }),
  logout: (refresh) => request('/auth/logout/', { method: 'POST', body: { refresh } }),
  me: () => request('/auth/me/'),
  updateMe: (body) => request('/auth/me/', { method: 'PATCH', body }),
  deleteMe: (password) => request('/auth/me/', { method: 'DELETE', body: { password } }),
  forgot: (email) => request('/auth/password-reset/', { method: 'POST', body: { email }, auth: false }),
  resetConfirm: (body) => request('/auth/password-reset/confirm/', { method: 'POST', body, auth: false }),
}

export const catalogApi = {
  medicines: (q) => list('/medicines/', { q, page_size: 500 }),
  pharmacies: (q) => request('/pharmacies/', { params: { q }, auth: false }),
  offers: (params) => list('/offers/', params),
  listings: (q) => list('/listings/', { q, page_size: 500 }),
  inventory: (q) => list('/listings/', { q, page_size: 500 }),
  createListing: (body) => request('/listings/', { method: 'POST', body }),
  updateListing: (id, body) => request(`/listings/${id}/`, { method: 'PATCH', body }),
  deleteListing: (id) => request(`/listings/${id}/`, { method: 'DELETE' }),
  createOffer: (body) => request('/offers/', { method: 'POST', body }),
  updateOffer: (id, body) => request(`/offers/${id}/`, { method: 'PATCH', body }),
  deleteOffer: (id) => request(`/offers/${id}/`, { method: 'DELETE' }),
  setMedicineActive: (id, isActive) => request(`/medicines/${id}/`, { method: 'PATCH', body: { isActive } }),
}

export const ordersApi = {
  list: (params) => list('/orders/', { page_size: 200, ...params }),
  checkout: (body) => request('/orders/checkout/', { method: 'POST', body }),
  cancel: (id) => request(`/orders/${id}/cancel/`, { method: 'POST' }),
  setStatus: (id, status) => request(`/orders/${id}/status/`, { method: 'POST', body: { status } }),
  platformActivity: (params) => request('/admin/platform-activity/' , {params}),
}

export const paymentsApi = {
  stkPush: (body) => request('/payments/mpesa/stk-push/', { method: 'POST', body }),
  status: (id) => request(`/payments/${id}/status/`),
  list: (params) => list('/payments/', params),
  reconcile: (id) => request(`/payments/${id}/reconcile/`, { method: 'POST' }),
}

export const adminApi = {
  pharmacies: (status) => request('/admin/pharmacies/', { params: { status } }),
  setPharmacyStatus: (id, status) => request(`/admin/pharmacies/${id}/status/`, { method: 'POST', body: { status } }),
  customers: (q) => request('/admin/customers/', { params: { q } }),
  setCustomerStatus: (id, status) => request(`/admin/customers/${id}/status/`, { method: 'POST', body: { status } }),
}

export const statsApi = { get: (params) => request('/dashboard/stats/', { params }) }
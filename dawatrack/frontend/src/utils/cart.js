// The cart lives in the browser until checkout. Prices stored here are for display only:
// the server recomputes every price (and checks stock) when the order is placed.
const KEY = 'dawatrack_cart'

export function getCart() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}
export const saveCart = (cart) => localStorage.setItem(KEY, JSON.stringify(cart))
export const clearCart = () => localStorage.removeItem(KEY)
export const cartCount = () => getCart().reduce((n, i) => n + i.quantity, 0)

/** line: {medicineId, medicineName, generic, strength, form, pharmacyId, pharmacyName, price, stock} */
export function addToCart(line) {
  const cart = getCart()
  const existing = cart.find((i) => i.medicineId === line.medicineId && i.pharmacyId === line.pharmacyId)
  if (existing) {
    if (existing.quantity >= line.stock) return { ok: false, message: 'You cannot add more than the available stock.' }
    existing.quantity += 1
    existing.price = line.price
    existing.stock = line.stock
  } else {
    if (line.stock <= 0) return { ok: false, message: 'This medicine is out of stock.' }
    cart.push({ ...line, quantity: 1 })
  }
  saveCart(cart)
  return { ok: true, message: 'Medicine added to cart!' }
}

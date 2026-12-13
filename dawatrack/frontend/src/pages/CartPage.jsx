import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShoppingCart, Trash2, Plus, Minus } from 'lucide-react'
import { getCart, saveCart } from '../utils/cart'

export default function CartPage() {
  const navigate = useNavigate()
  const [cart, setCart] = useState([])

  useEffect(() => {
    setCart(getCart())
  }, [])

  const updateCart = (updatedCart) => {
    setCart(updatedCart)
    saveCart(updatedCart)
  }

  const changeQuantity = (index, amount) => {
    const updatedCart = [...cart]
    const item = updatedCart[index]
    const newQuantity = item.quantity + amount

    if (newQuantity < 1 || newQuantity > item.stock) return

    updatedCart[index].quantity = newQuantity
    updateCart(updatedCart)
  }

  const removeItem = (index) => {
    updateCart(cart.filter((_, i) => i !== index))
  }

  const total = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  )

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">My Cart</h1>
          <p className="text-gray-500">Review your selected medicines.</p>
        </div>
        <ShoppingCart size={28} />
      </div>

      {cart.length === 0 ? (
        <div className="rounded-xl bg-white p-8 text-center shadow-sm">
          <ShoppingCart size={40} className="mx-auto mb-3 text-gray-400" />
          <h2 className="font-semibold">Your cart is empty</h2>
          <p className="mt-2 text-gray-500">
            Add medicines from the Compare Prices page.
          </p>
          <button
            onClick={() => navigate('/customer/compare')}
            className="btn-primary mt-4"
          >
            Browse Medicines
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {cart.map((item, index) => (
              <div
                key={`${item.medicineId}-${item.pharmacyId}`}
                className="flex flex-col justify-between gap-4 rounded-xl bg-white p-5 shadow-sm md:flex-row md:items-center"
              >
                <div>
                  <h3 className="font-semibold">{item.medicineName}</h3>
                  <p className="text-sm text-gray-500">
                    {item.generic} · {item.strength} · {item.form}
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Pharmacy: {item.pharmacyName}
                  </p>
                  <p className="mt-1 font-medium">
                    KSh {Number(item.price).toLocaleString()} each
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => changeQuantity(index, -1)}
                    className="rounded-lg border p-2"
                  >
                    <Minus size={16} />
                  </button>

                  <span className="min-w-6 text-center">{item.quantity}</span>

                  <button
                    onClick={() => changeQuantity(index, 1)}
                    disabled={item.quantity >= item.stock}
                    className="rounded-lg border p-2 disabled:opacity-40"
                  >
                    <Plus size={16} />
                  </button>

                  <strong className="min-w-24 text-right">
                    KSh {(Number(item.price) * item.quantity).toLocaleString()}
                  </strong>

                  <button
                    onClick={() => removeItem(index)}
                    className="text-red-500"
                    title="Remove medicine"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex justify-between text-lg font-bold">
              <span>Cart Total</span>
              <span>KSh {total.toLocaleString()}</span>
            </div>

            <button
              onClick={() => navigate('/customer/checkout')}
              className="btn-primary mt-5 w-full"
            >
              Proceed to Checkout
            </button>
          </div>
        </>
      )}
    </div>
  )
}
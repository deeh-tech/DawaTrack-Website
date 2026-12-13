import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { User, Store, Save, Trash2, ArrowLeft, Upload } from 'lucide-react'
import { authApi } from '../api'
import { useAuth } from '../context/AuthContext'

export default function ProfilePage({ role }) {
  const navigate = useNavigate()
  const { user: session, setUser, logout } = useAuth()

  const [form, setForm] = useState({
    fullName: session?.fullName || '',
    pharmacyName: session?.pharmacyName || session?.pharmacy_name || '',
    registrationId: session?.registrationId || session?.registration_id || '',
    phone: session?.phone || '',
    contact: session?.contact || session?.phone || '',
    email: session?.email || '',
    location: session?.location || '',
    address: session?.address || '',
    hours: session?.hours || ''
  })

  const [logoFile, setLogoFile] = useState(null)
  const [imageFile, setImageFile] = useState(null)
  const [logoPreview, setLogoPreview] = useState(
    session?.logo || session?.logo_url || ''
  )
  const [imagePreview, setImagePreview] = useState(
    session?.image || session?.image_url || session?.photo || ''
  )

  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    return () => {
      if (logoPreview?.startsWith('blob:')) URL.revokeObjectURL(logoPreview)
      if (imagePreview?.startsWith('blob:')) URL.revokeObjectURL(imagePreview)
    }
  }, [logoPreview, imagePreview])

  if (!session || session.role !== role) {
    return <div className="panel p-6">Please log in to view your profile.</div>
  }

  const isPharmacy = role === 'pharmacy'

  const update = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleFileChange = (e, kind) => {
    const file = e.target.files?.[0]
    if (!file) return

    const previewUrl = URL.createObjectURL(file)
    if (kind === 'logo') {
      if (logoPreview?.startsWith('blob:')) URL.revokeObjectURL(logoPreview)
      setLogoFile(file)
      setLogoPreview(previewUrl)
    } else {
      if (imagePreview?.startsWith('blob:')) URL.revokeObjectURL(imagePreview)
      setImageFile(file)
      setImagePreview(previewUrl)
    }
  }

  async function saveProfile(e) {
    e.preventDefault()
    setMessage('')
    setError('')
    setBusy(true)
    try {
      // the registration ID is verified by an administrator and cannot be edited here
      const { registrationId, ...editable } = form

      let payload
      if (isPharmacy && (logoFile || imageFile)) {
        const fd = new FormData()
        fd.append('pharmacyName', editable.pharmacyName)
        fd.append('pharmacy_name', editable.pharmacyName)
        fd.append('contact', editable.contact)
        fd.append('phone', editable.contact)
        fd.append('email', editable.email)
        fd.append('location', editable.location)
        fd.append('address', editable.address)
        fd.append('hours', editable.hours)
        if (logoFile) fd.append('logo', logoFile)
        if (imageFile) fd.append('image', imageFile)
        payload = fd
      } else if (isPharmacy) {
        payload = {
          pharmacyName: editable.pharmacyName,
          contact: editable.contact,
          email: editable.email,
          location: editable.location,
          address: editable.address,
          hours: editable.hours
        }
      } else {
        payload = {
          fullName: editable.fullName,
          phone: editable.phone,
          email: editable.email,
          location: editable.location
        }
      }

      const updated = await authApi.updateMe(payload)
      const nextUser =
        updated && typeof updated === 'object'
          ? { ...session, ...updated }
          : session

      setUser(nextUser)
      setLogoFile(null)
      setImageFile(null)

      const nextLogo = nextUser?.logo || nextUser?.logo_url || ''
      const nextImage =
        nextUser?.image || nextUser?.image_url || nextUser?.photo || ''
      if (nextLogo) setLogoPreview(nextLogo)
      if (nextImage) setImagePreview(nextImage)

      setMessage('Your profile has been updated successfully.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function deleteProfile() {
    const password = window.prompt(
      'This permanently deletes your DawaTrack account and cannot be undone.\nEnter your password to confirm:'
    )
    if (!password) return
    try {
      await authApi.deleteMe(password)
      await logout()
      navigate('/')
    } catch (err) {
      setError(err.message)
    }
  }

  const field = (label, name, placeholder = '') => (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-slate-600">{label}</span>
      <input
        name={name}
        value={form[name]}
        onChange={update}
        placeholder={placeholder}
        required
        readOnly={name === 'registrationId'}
        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
      />
    </label>
  )

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
          isPharmacy ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'
        }`}>
          {isPharmacy ? <Store size={27} /> : <User size={27} />}
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {isPharmacy ? 'Pharmacy Profile' : 'My Profile'}
          </h1>
          <p className="text-sm text-slate-500">View and manage your account information.</p>
        </div>
      </div>

      <form onSubmit={saveProfile} className="panel space-y-6 p-6">
        <h2 className="font-bold text-slate-800">Personal Information</h2>

        <div className="grid gap-5 sm:grid-cols-2">
          {isPharmacy ? (
            <>
              {field('Pharmacy Name', 'pharmacyName')}
              {field('Registration ID', 'registrationId')}
              {field('Email Address', 'email', 'example@email.com')}
              {field('Contact Number', 'contact', '+254...')}
              {field('Physical Location', 'location')}
              {field('Street Address', 'address')}
              {field('Opening Hours', 'hours', 'Mon-Sat, 8:00 AM-8:00 PM')}
            </>
          ) : (
            <>
              {field('Full Name', 'fullName')}
              {field('Phone Number', 'phone', '+254...')}
              {field('Email Address', 'email', 'example@email.com')}
              {field('Location', 'location')}
            </>
          )}
        </div>

        {isPharmacy && (
          <div className="border-t border-slate-100 pt-6">
            <h3 className="font-bold text-slate-800">Pharmacy Branding &amp; Images</h3>
            <p className="mt-1 text-xs text-slate-500">
              Upload your pharmacy logo and a photo of your pharmacy to display on customer listings.
            </p>

            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <label className="block">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                    <Upload size={15} className="text-blue-700" /> Pharmacy Logo
                  </span>
                  <div className="mt-3 flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {logoPreview ? (
                      <img
                        src={logoPreview}
                        alt="Pharmacy logo preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Store size={24} className="text-slate-400" />
                    )}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange(e, 'logo')}
                    className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                  />
                </label>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <label className="block">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                    <Upload size={15} className="text-blue-700" /> Pharmacy Image
                  </span>
                  <div className="mt-3 flex h-24 w-full items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {imagePreview ? (
                      <img
                        src={imagePreview}
                        alt="Pharmacy image preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-slate-400">No pharmacy photo selected</span>
                    )}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange(e, 'image')}
                    className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {message && (
          <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">
            {message}
          </p>
        )}
        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft size={17} /> Back
          </button>

          <button
            type="submit"
            disabled={busy}
            className={`flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white disabled:opacity-60 ${
              isPharmacy ? 'bg-blue-700 hover:bg-blue-800' : 'bg-emerald-700 hover:bg-emerald-800'
            }`}
          >
            <Save size={17} /> Save Changes
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-red-100 bg-red-50 p-5">
        <h2 className="font-bold text-red-800">Delete Account</h2>
        <p className="mt-1 text-sm text-red-700">
          Permanently delete your DawaTrack account and sign out.
        </p>
        <button
          type="button"
          onClick={deleteProfile}
          className="mt-4 flex items-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-700"
        >
          <Trash2 size={17} /> Delete Account
        </button>
      </div>
    </div>
  )
}
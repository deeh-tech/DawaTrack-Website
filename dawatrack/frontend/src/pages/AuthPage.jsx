import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authApi } from '../api'
import DawaTrackIcon from './DawaTrackIcon'
import { useAuth } from '../context/AuthContext'
import {
  Activity,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
  UserRound,
  Store,
  LockKeyhole,
  Sparkles,
  Check
} from 'lucide-react'

const empty = {
  fullName: '',
  phone: '',
  email: '',
  location: '',
  pharmacyName: '',
  registrationId: '',
  contact: '',
  password: '',
  confirmPassword: ''
}

export default function AuthPage() {
  const navigate = useNavigate()
  const { login, register } = useAuth()
  const [busy, setBusy] = useState(false)

  const [mode, setMode] = useState('login')
  const [role, setRole] = useState('customer')
  const [form, setForm] = useState(empty)
  const [showPassword, setShowPassword] = useState(false)
  const [notice, setNotice] = useState('')
  const [welcomeUser, setWelcomeUser] = useState(null)

  const isRegister = mode === 'register'
  const isForgot = mode === 'forgot'

  const update = (key) => (e) => {
    setForm((prev) => ({
      ...prev,
      [key]: e.target.value
    }))
  }

  const resetAuthState = (nextMode = 'login', nextRole = role) => {
    setMode(nextMode)
    setRole(nextRole)
    setForm(empty)
    setNotice('')
    setShowPassword(false)
    setWelcomeUser(null)
  }

  // FORM FIELD
  const field = (label, key, placeholder, type = 'text') => (
    <label className="block" key={key}>
      <span className="mb-1.5 block text-xs font-semibold text-slate-600">
        {label}
      </span>

      <input
        className="field w-full"
        type={type}
        placeholder={placeholder}
        value={form[key]}
        onChange={update(key)}
        required
      />
    </label>
  )

  // LOGIN, REGISTRATION AND PASSWORD RESET -> Django REST API
  const submit = async (e) => {
    e.preventDefault()
    setNotice('')

    if (isForgot) {
      if (!form.email.trim()) {
        setNotice('Please enter your registered email address.')
        return
      }
      setBusy(true)
      try {
        const res = await authApi.forgot(form.email.trim())
        setNotice(res.detail)
      } catch (err) {
        setNotice(err.message)
      } finally {
        setBusy(false)
      }
      return
    }

    if (isRegister && role === 'admin') {
      setNotice('Administrator registration is restricted.')
      return
    }

    if (isRegister) {
      if (form.password.length < 8) {
        setNotice('Your password must contain at least 8 characters.')
        return
      }
      if (form.password !== form.confirmPassword) {
        setNotice('Your passwords do not match.')
        return
      }
    }

    setBusy(true)
    try {
      let user
      if (isRegister) {
        user = await register({ ...form, role, email: form.email.trim().toLowerCase() })
      } else {
        user = await login({ email: form.email.trim().toLowerCase(), password: form.password, role })
      }

      const resolvedRole = user?.role || role
      const resolvedPharmacyName =
        user?.pharmacy?.name ||
        user?.pharmacy_name ||
        user?.pharmacyName ||
        ''

      const resolvedUser = user && typeof user === 'object'
        ? {
            ...user,
            role: resolvedRole,
            ...(resolvedRole === 'pharmacy' && resolvedPharmacyName
              ? {
                  pharmacy_name: resolvedPharmacyName,
                  pharmacyName: resolvedPharmacyName,
                }
              : {}),
          }
        : { role: resolvedRole }

      setForm(empty)
      setShowPassword(false)
      setWelcomeUser(resolvedUser)
    } catch (err) {
      setNotice(err.message)
    } finally {
      setBusy(false)
    }
  }

  const targetRole = welcomeUser?.role || role || 'customer'
  const displayName =
    targetRole === 'pharmacy'
      ? welcomeUser?.pharmacy?.name ||
        welcomeUser?.pharmacy_name ||
        welcomeUser?.pharmacyName ||
        welcomeUser?.name ||
        welcomeUser?.full_name ||
        welcomeUser?.fullName ||
        ''
      : welcomeUser?.full_name ||
        welcomeUser?.fullName ||
        welcomeUser?.name ||
        welcomeUser?.pharmacy?.name ||
        welcomeUser?.pharmacy_name ||
        welcomeUser?.pharmacyName ||
        ''

  useEffect(() => {
    if (!welcomeUser) return

    const timer = setTimeout(() => {
      navigate(`/${targetRole}`)
    }, 2200)

    return () => clearTimeout(timer)
  }, [welcomeUser, targetRole, navigate])

  return (
    <main className={`auth-page role-${role} min-h-screen flex items-center justify-center p-4 sm:p-6`}>

      <div className="auth-container mx-auto grid w-full max-w-6xl overflow-hidden rounded-3xl bg-white shadow-2xl lg:grid-cols-2">

        {/* LEFT SIDE - BRANDING */}
        <section className="auth-brand-panel relative hidden min-h-[650px] flex-col justify-between overflow-hidden p-10 text-white lg:flex">

          <div
            className="absolute inset-0 bg-cover bg-center opacity-40"
            style={{
              backgroundImage: "url('/images/pharmacy-hero.png')"
            }}
          />

          <div className="auth-brand-overlay absolute inset-0" />

          <div className="relative z-10">
            <div className="flex items-center gap-3">
             
              <span className="brand-icon">
                            <DawaTrackIcon size={55} />
                          </span>

              <div>
                <h1 className="text-2xl font-extrabold tracking-tight">
                  DawaTrack
                </h1>
                <p className="text-xs text-white/90">
                  Medicine discovery made easier
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 max-w-md">
            <p className="mb-4 text-sm font-bold uppercase tracking-[0.2em] text-white/90">
              Your health, your choice
            </p>

            <h2 className="text-3xl font-extrabold leading-tight">
              Register/login.
              <br />
              Explore.
              <br />
              Purchase your choices.
            </h2>

            <p className="mt-6 max-w-sm text-sm leading-7 text-white/90">
              Discover medicines from registered pharmacies, compare
              prices and availability, and make informed decisions
              about where to get your medication.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              {['Search medicines', 'Compare prices', 'Find pharmacies'].map(
                (item) => (
                  <span
                    key={item}
                    className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold"
                  >
                    {item}
                  </span>
                )
              )}
            </div>
          </div>

          <p className="relative z-10 text-xs text-white/70">
            © {new Date().getFullYear()} DawaTrack. All rights reserved.
          </p>

        </section>

        {/* RIGHT SIDE - AUTHENTICATION */}
        <section className="auth-form-panel flex min-h-[650px] items-center justify-center bg-white p-5 sm:p-8 lg:p-10">

          <div className="w-full max-w-md">

            {/* RETURN TO LANDING PAGE */}
            <button
              type="button"
              onClick={() => navigate('/')}
              className="auth-back-link mb-6 flex items-center gap-2 text-sm font-semibold text-slate-500 transition"
            >
              <ArrowLeft size={15} />
              Back to landing page
            </button>

            {/* CARD HEADING */}
            <div className="auth-card-heading mb-6 flex items-start justify-between gap-4">
              <div>
                

                <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  {isForgot
                    ? 'Reset your password'
                    : isRegister
                    ? 'Create your account'
                    : 'Welcome back'}
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {isForgot
                    ? 'Enter your registered email to get reset instructions.'
                    : isRegister
                    ? 'Join DawaTrack as a customer or pharmacy.'
                    : 'Sign in to continue to your workspace.'}
                </p>
              </div>

              <span className="auth-heading-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                {isForgot
                  ? <LockKeyhole size={24} />
                  : <Activity size={24} />}
              </span>
            </div>

            {/* BACK TO LOGIN */}
            {isForgot && (
              <button
                type="button"
                onClick={() => {
                  setMode('login')
                  setNotice('')
                }}
                className="auth-accent mb-5 flex items-center gap-2 text-sm font-bold"
              >
                <ArrowLeft size={16} />
                Back to Login
              </button>
            )}

            {/* ADMIN ACCESS */}
            {!isForgot && (
              <div className="mb-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setRole('admin')
                    setMode('login')
                    setNotice('')
                  }}
                  className="auth-accent text-xs font-bold hover:underline"
                >
                  Administrator access
                </button>
              </div>
            )}

            {/* ROLE SELECTOR */}
            {!isForgot && role !== 'admin' && (
              <div className="mb-5 grid grid-cols-2 gap-3">

                <button
                  type="button"
                  onClick={() => {
                    setRole('customer')
                    setNotice('')
                  }}
                  className={`role-option flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition-all duration-500 ${
                    role === 'customer'
                      ? 'selected border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 text-slate-500'
                  }`}
                >
                  <UserRound size={16} />
                  Customer
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setRole('pharmacy')
                    setNotice('')
                  }}
                  className={`role-option flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition-all duration-500 ${
                    role === 'pharmacy'
                      ? 'selected border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-slate-200 text-slate-500'
                  }`}
                >
                  <Store size={16} />
                  Pharmacy
                </button>

              </div>
            )}

            {/* ADMIN NOTICE */}
            {role === 'admin' && !isForgot && (
              <div className="mb-5 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-800">
                Administrator sign-in. Registration is restricted.
              </div>
            )}

            {/* AUTHENTICATION FORM */}
            <form onSubmit={submit} className="space-y-3.5">

              {/* CUSTOMER REGISTRATION */}
              {isRegister && role === 'customer' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {field('Full name', 'fullName', 'Your full name')}
                  {field('Phone number', 'phone', 'e.g. 07XX XXX XXX', 'tel')}
                </div>
              )}

              {/* PHARMACY REGISTRATION */}
              {isRegister && role === 'pharmacy' && (
                <>
                  {field('Pharmacy name', 'pharmacyName', 'Registered pharmacy name')}

                  {field('Pharmacy registration ID', 'registrationId', 'Registration / licence ID')}

                  <div className="grid gap-3 sm:grid-cols-2">
                    {field('Contact number', 'contact', 'Pharmacy phone', 'tel')}
                    {field('Physical location', 'location', 'Town / estate / address')}
                  </div>
                </>
              )}

              {/* CUSTOMER LOCATION */}
              {isRegister && role === 'customer' &&
                field('Your location', 'location', 'Town, estate or area')}

              {/* EMAIL */}
              {field('Email address', 'email', 'you@example.com', 'email')}

              {/* LOGIN PASSWORD */}
              {!isRegister && !isForgot && (
                <>
                  <div className="text-xs text-slate-500">
                    Signing in as {role}
                  </div>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Password
                    </span>

                    <div className="relative">
                      <input
                        className="field w-full pr-11"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Enter your password"
                        value={form.password}
                        onChange={update('password')}
                        required
                      />

                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </label>

                  {/* FORGOT PASSWORD */}
                  {role !== 'admin' && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot')
                          setNotice('')
                        }}
                        className="auth-accent text-xs font-bold hover:underline"
                      >
                        Forgot Password?
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* REGISTRATION PASSWORD */}
              {isRegister &&
                field('Password', 'password', 'At least 8 characters', 'password')}

              {isRegister &&
                field('Confirm password', 'confirmPassword', 'Re-enter password', 'password')}

              {/* NOTIFICATION */}
              {notice && (
                <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-800">
                  {notice}
                </p>
              )}

              {/* SUBMIT BUTTON */}
              <button
                className="auth-submit flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-bold text-white transition-all duration-500 disabled:opacity-60"
                type="submit"
                disabled={busy}
              >
                {isForgot
                  ? 'Send Reset Instructions'
                  : isRegister
                  ? 'Create account'
                  : 'Sign in'}

                <ArrowRight size={17} />
              </button>

            </form>

            {/* FOOTER LINKS */}
            {!isForgot && role !== 'admin' && (
              <p className="mt-5 text-center text-sm text-slate-500">
                {isRegister
                  ? 'Already have an account?'
                  : 'New to DawaTrack?'}

                <button
                  type="button"
                  onClick={() => {
                    setMode(isRegister ? 'login' : 'register')
                    setNotice('')
                    setShowPassword(false)
                  }}
                  className="auth-accent ml-1 font-bold hover:underline"
                >
                  {isRegister ? 'Sign in' : 'Create account'}
                </button>
              </p>
            )}

            {/* ADMIN FOOTER */}
            {role === 'admin' && !isForgot && (
              <p className="mt-5 text-center text-xs text-slate-500">
                Administrator access is restricted to authorised users.
              </p>
            )}

            {/* MOBILE BRANDING */}
            <div className="mt-8 text-center lg:hidden">
              <p className="text-xs font-bold text-emerald-800">
                DawaTrack
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Medicine discovery made easier.
              </p>
            </div>

          </div>

        </section>

      </div>

      {/* POST-SIGN-IN WELCOME POP-UP */}
      {welcomeUser && (
        <div
          className="auth-welcome-backdrop"
          role="dialog"
          aria-modal="true"
          aria-live="polite"
        >
          <div className={`auth-welcome-popup role-${targetRole}`}>
            <div className="auth-welcome-star-stage" aria-hidden="true">
              <span className="auth-welcome-star-halo" />
              <span className="auth-welcome-star-ring">
                <Sparkles size={80} strokeWidth={1.6} />
              </span>
              <span className="auth-welcome-star-core">
                <Check size={24} strokeWidth={2.6} />
              </span>
            </div>

            <p className="auth-welcome-label auth-welcome-word auth-welcome-word--1">
              {isRegister ? 'ACCOUNT READY' : 'SIGNED IN'}
            </p>

            <h2 className="auth-welcome-word auth-welcome-word--2">
              {displayName ? `Welcome, ${displayName}` : 'Welcome back'}
            </h2>

            <p className="auth-welcome-description auth-welcome-word auth-welcome-word--3">
              Signed in as <strong className="capitalize">{targetRole}</strong>. Taking
              you to your workspace automatically...
            </p>

            <div className="auth-welcome-word auth-welcome-word--4">
              <button
                type="button"
                onClick={() => navigate(`/${targetRole}`)}
                className="auth-welcome-button"
              >
                Enter {targetRole} workspace now
                <ArrowRight size={17} />
              </button>

              <div className="auth-welcome-progress" aria-hidden="true">
                <div className="auth-welcome-progress-bar" />
              </div>

              <div className="auth-welcome-footer">
                Wrong account?{' '}
                <button
                  type="button"
                  onClick={() =>
                    resetAuthState('login', targetRole === 'admin' ? 'customer' : targetRole)
                  }
                >
                  Sign in with another account
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
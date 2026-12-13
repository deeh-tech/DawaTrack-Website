import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import DawaTrackIcon from './DawaTrackIcon'
import '../index.css'
import Footer from '../components/Footer'
import {
  ArrowRight,
  ShieldCheck,
  Store,
  Pill,
  ShoppingCart,
  CheckCircle2,
  FileText,
  MapPin,
  Users,
  Building2,
} from 'lucide-react'

const PENDING_CART_KEY = 'dawatrack_pending_cart_item'
const BASE_PATH = (import.meta.env?.BASE_URL || '/').replace(/\/?$/, '/')

const DIRECT_ASSET_MAP = {
  'medicine-discovery': `${BASE_PATH}images/medicine-discovery.jpg`,
  'pharmacy-connection': `${BASE_PATH}images/pharmacy-connection.jpg`,
  'informed-decisions': `${BASE_PATH}images/informed-decisions.jpg`,
  'pop-paracetamol': `${BASE_PATH}images/paracetamol.jpg`,
  'pop-amoxicillin': `${BASE_PATH}images/amoxicillin.jpg`,
  'pop-cetirizine': `${BASE_PATH}images/cetirizine.jpg`,
  'pop-ibuprofen': `${BASE_PATH}images/ibuprofen.jpg`,
  'pop-omeprazole': `${BASE_PATH}images/omeprazole.jpg`,
}

const POPULAR_MEDICINES = [
  {
    id: 'pop-paracetamol',
    name: 'Paracetamol',
    generic: 'Acetaminophen',
    strength: '500 mg',
    form: 'Tablets',
    category: 'Pain & Fever',
    rxRequired: false,
    startingPrice: 120,
  },
  {
    id: 'pop-amoxicillin',
    name: 'Amoxicillin',
    generic: 'Amoxicillin Trihydrate',
    strength: '250 mg',
    form: 'Capsules',
    category: 'Antibiotics',
    rxRequired: true,
    startingPrice: 240,
  },
  {
    id: 'pop-cetirizine',
    name: 'Cetirizine',
    generic: 'Cetirizine HCl',
    strength: '10 mg',
    form: 'Tablets',
    category: 'Allergy',
    rxRequired: false,
    startingPrice: 150,
  },
  {
    id: 'pop-ibuprofen',
    name: 'Ibuprofen',
    generic: 'Ibuprofen',
    strength: '400 mg',
    form: 'Tablets',
    category: 'Pain & Fever',
    rxRequired: false,
    startingPrice: 180,
  },
  {
    id: 'pop-omeprazole',
    name: 'Omeprazole',
    generic: 'Omeprazole',
    strength: '20 mg',
    form: 'Capsules',
    category: 'Digestive',
    rxRequired: false,
    startingPrice: 195,
  },
]

function formatKes(amount) {
  return `KSh ${Number(amount).toLocaleString()}`
}

function DirectMediaBadge({
  assetKey,
  alt,
  className = 'dawa-card-photo',
  fallbackIcon = null,
}) {
  const [failed, setFailed] = useState(false)
  const src = DIRECT_ASSET_MAP[assetKey]

  if (!src || failed) {
    return (
      <span className="dawa-icon-fallback" aria-hidden="true">
        {fallbackIcon || <Pill size={22} />}
      </span>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  )
}

export default function AuthLanding() {
  const [activeSection, setActiveSection] = useState('home')
  const [renderedSection, setRenderedSection] = useState('home')
  const [transitionStage, setTransitionStage] = useState('entering')
  const [expandedCardKey, setExpandedCardKey] = useState(null)
  const transitionTimerRef = useRef(null)
  const navigate = useNavigate()

  function selectPage(nextSection) {
    if (nextSection === activeSection && transitionStage !== 'exiting') return

    setActiveSection(nextSection)
    setExpandedCardKey(null)
    setTransitionStage('exiting')

    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current)
    }

    transitionTimerRef.current = setTimeout(() => {
      setRenderedSection(nextSection)
      setTransitionStage('entering')
      window.scrollTo({ top: 0, behavior: 'instant' })
    }, 260)
  }

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current)
      }
    }
  }, [])

  function handleCardClick(cardKey) {
    setExpandedCardKey((prev) => (prev === cardKey ? null : cardKey))
  }

  function handleAddToCart(e, med) {
    e.stopPropagation()
    const payload = {
      medicineId: med.id,
      medicineName: med.name,
      generic: med.generic,
      strength: med.strength,
      form: med.form,
      price: med.startingPrice,
      rxRequired: med.rxRequired,
      image: DIRECT_ASSET_MAP[med.id] || '',
    }
    sessionStorage.setItem(PENDING_CART_KEY, JSON.stringify(payload))
    navigate('/auth', { state: { from: '/customer/compare', pendingCartItem: payload } })
  }

  const isMarqueePaused = expandedCardKey !== null
  const marqueeItems = [...POPULAR_MEDICINES, ...POPULAR_MEDICINES]

  return (
    <main className="auth-shell min-h-screen">
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,600;0,9..144,700;1,9..144,600&family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
      />

      <style>{`
        .auth-shell {
          font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
        }

        .auth-shell .brand-icon {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          background: transparent;
          padding: 0;
          border: none;
          box-shadow: none;
        }

        .auth-shell .brand-name {
          font-family: 'Fraunces', Georgia, serif;
          letter-spacing: -0.02em;
          font-size:35px;
        }

        .auth-shell .welcome-label,
        .auth-shell .dawa-trust-chip,
        .auth-shell .dawa-green-meta,
        .auth-shell .dawa-med-cat,
        .auth-shell .dawa-med-meta,
        .auth-shell .dawa-audience-tag {
          font-family: 'JetBrains Mono', ui-monospace, monospace;
        }

        .auth-shell .dawa-unified-inner h1.dawa-hero-heading,
        .auth-shell .dawa-unified-inner h1.dawa-hero-heading span {
          font-family: 'Fraunces', Georgia, serif !important;
          font-weight: 700 !important;
          font-size: clamp(2rem, 3.6vw, 3.25rem) !important;
          line-height: 1.14 !important;
          color: #fde047 !important;
          text-shadow: 0 2px 14px rgba(15, 23, 42, 0.55);
          letter-spacing: -0.02em;
        }

        @media (min-width: 640px) {
          .auth-shell .dawa-unified-inner h1.dawa-hero-heading {
            white-space: nowrap;
          }

          .auth-shell .dawa-unified-inner p.dawa-continuous-line {
            max-width: none !important;
            white-space: nowrap;
          }
        }

        .auth-shell .dawa-green-box h3,
        .auth-shell .dawa-med-title,
        .auth-shell .dawa-unified-inner p,
        .auth-shell .dawa-med-sub,
        .auth-shell .dawa-med-price,
        .auth-shell .dawa-audience-card h3,
        .auth-shell .dawa-about-round-card h3 {
          font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
        }

        /* Single unified end-to-end landing layout with original background preserved */
        .auth-shell .landing-page-frame {
          width: 100% !important;
          max-width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
        }

        .auth-shell .landing-content,
        .auth-shell .dawa-unified-shell {
          display: flex !important;
          grid-template-columns: none !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
          width: 100% !important;
          max-width: 100% !important;
          min-height: calc(100vh - 5.5rem);
          padding: 2.5rem 1.5rem 3.5rem !important;
          margin: 0 auto !important;
          text-align: center !important;
          background: transparent !important;
          perspective: 1400px;
          overflow-x: hidden;
        }

        .auth-shell .landing-left,
        .auth-shell .dawa-unified-inner,
        .auth-shell .landing-panel {
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
          width: 100% !important;
          max-width: 92rem !important;
          margin-left: auto !important;
          margin-right: auto !important;
          align-self: center !important;
          float: none !important;
          text-align: center !important;
        }

        /* Book / letter page-flip transition from left spine */
        .auth-shell .landing-panel {
          transform-origin: left center;
          transform-style: preserve-3d;
          backface-visibility: hidden;
          will-change: transform, opacity, box-shadow;
        }

        .auth-shell .landing-panel.is-exiting {
          animation: dawaBookTurnOut 0.26s cubic-bezier(0.55, 0.05, 0.68, 0.53) forwards;
          pointer-events: none;
        }

        .auth-shell .landing-panel.is-entering {
          animation: dawaBookOpenIn 0.42s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        @keyframes dawaBookTurnOut {
          0% {
            opacity: 1;
            transform: rotateY(0deg) scale(1);
            box-shadow: 0 0 0 rgba(15, 23, 42, 0);
          }
          100% {
            opacity: 0;
            transform: rotateY(-74deg) scale(0.97);
            box-shadow: 18px 16px 36px rgba(15, 23, 42, 0.28);
          }
        }

        @keyframes dawaBookOpenIn {
          0% {
            opacity: 0;
            transform: rotateY(68deg) scale(0.97);
            box-shadow: -18px 16px 36px rgba(15, 23, 42, 0.24);
          }
          65% {
            opacity: 1;
          }
          100% {
            opacity: 1;
            transform: rotateY(0deg) scale(1);
            box-shadow: 0 0 0 rgba(15, 23, 42, 0);
          }
        }

        .auth-shell .landing-nav button {
          transition: transform 0.2s ease, background-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
        }

        .auth-shell .landing-nav button:hover {
          transform: translateY(-2px);
        }

        .auth-shell .dawa-unified-inner .welcome-label,
        .auth-shell .dawa-unified-inner .welcome-title,
        .auth-shell .dawa-unified-inner .welcome-title h1,
        .auth-shell .dawa-unified-inner .welcome-description,
        .auth-shell .dawa-unified-inner .welcome-description p,
        .auth-shell .dawa-unified-inner .welcome2,
        .auth-shell .dawa-unified-inner .welcome2 p,
        .auth-shell .dawa-unified-inner h1,
        .auth-shell .dawa-unified-inner h2,
        .auth-shell .dawa-unified-inner > p {
          margin-left: auto !important;
          margin-right: auto !important;
          text-align: center !important;
          justify-content: center !important;
        }

        .auth-shell .dawa-unified-inner .welcome-label {
          display: inline-flex !important;
          align-items: center !important;
          gap: 0.45rem;
          font-size: 0.84rem;
          letter-spacing: 0.08em;
        }

        .auth-shell .dawa-unified-inner .welcome-description p,
        .auth-shell .dawa-unified-inner .welcome2 p,
        .auth-shell .dawa-unified-inner > p {
          max-width: 52rem;
          font-size: 1.15rem;
          line-height: 1.72;
          font-weight: 500;
        }

        .dawa-catalog-action-row {
          margin-top: 1.1rem;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: center;
          gap: 0.75rem;
        }

        .dawa-auth-inline-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.62rem 1.15rem;
          border-radius: 0.75rem;
          border: 2px solid #a7f3d0;
          background-color: #047857;
          color: #ffffff;
          font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
          font-size: 0.94rem;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 8px 18px rgba(15, 23, 42, 0.16);
          transition: background-color 0.2s ease, transform 0.2s ease, color 0.2s ease;
        }

        .dawa-auth-inline-btn:hover {
          background-color: #a7f3d0;
          color: #064e3b;
          transform: translateY(-2px);
        }

        .dawa-audience-row {
          width: 100%;
          margin-top: 1.65rem;
          display: flex;
          flex-direction: row;
          flex-wrap: wrap;
          align-items: stretch;
          justify-content: center;
          gap: 1.2rem;
        }

        .dawa-audience-card {
          flex: 1 1 20rem;
          max-width: 39rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.6rem;
          border-radius: 1rem;
          background-color: rgba(255, 255, 255, 0.95);
          border: 2px solid #10b981;
          padding: 1.35rem 1.25rem;
          text-align: center;
          box-shadow: 0 10px 24px rgba(15, 23, 42, 0.14);
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease;
        }

        .dawa-audience-card:hover {
          transform: translateY(-4px) scale(1.015);
          border-color: #047857;
          box-shadow: 0 14px 28px rgba(4, 120, 87, 0.2);
        }

        .dawa-audience-tag {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.3rem 0.8rem;
          border-radius: 9999px;
          background-color: #ecfdf5;
          border: 1px solid #6ee7b7;
          color: #047857;
          font-size: 0.78rem;
          font-weight: 700;
          letter-spacing: 0.066em;
        }

        .dawa-audience-card h3 {
          margin: 0.15rem 0 0;
          font-size: 1.2rem;
          font-weight: 800;
          color: #064e3b;
        }

        .dawa-audience-card p {
          margin: 0;
          font-size: 1.02rem;
          line-height: 1.58;
          color: #1e293b;
        }

        .dawa-trust-row {
          width: 100%;
          margin-top: 1.45rem;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: center;
          gap: 0.75rem;
        }

        .dawa-trust-chip {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.52rem 1rem;
          border-radius: 9999px;
          background-color: rgba(255, 255, 255, 0.94);
          border: 1px solid #a7f3d0;
          color: #065f46;
          font-size: 0.86rem;
          font-weight: 700;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.08);
          transition: transform 0.2s ease, background-color 0.2s ease;
        }

        .dawa-trust-chip:hover {
          transform: translateY(-2px);
          background-color: #ecfdf5;
        }

        /* Unique round/circular cards for About section */
        .dawa-about-round-row {
          width: 100%;
          margin-top: 1.85rem;
          display: flex !important;
          flex-direction: row !important;
          flex-wrap: wrap !important;
          align-items: center !important;
          justify-content: center !important;
          gap: 1.5rem;
        }

        .dawa-about-round-card {
          width: 22.5rem;
          height: 22.5rem;
          flex-shrink: 0;
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
          gap: 0.5rem;
          border-radius: 50%;
          background-color: #047857 !important;
          border: 3px solid #a7f3d0;
          padding: 2.15rem 2.25rem;
          text-align: center !important;
          box-shadow: 0 14px 30px rgba(15, 23, 42, 0.24);
          color: #ffffff !important;
          transition: background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, transform 0.25s ease, box-shadow 0.25s ease;
        }

        .dawa-about-round-card:hover {
          background-color: #a7f3d0 !important;
          border-color: #047857;
          color: #064e3b !important;
          transform: translateY(-5px) scale(1.02);
          box-shadow: 0 18px 34px rgba(4, 120, 87, 0.28);
        }

        .dawa-about-round-card h3 {
          margin: 0.1rem 0 0;
          font-size: 1.15rem;
          font-weight: 800;
          color: #ffffff !important;
          transition: color 0.25s ease;
        }

        .dawa-about-round-card:hover h3 {
          color: #064e3b !important;
        }

        .dawa-about-round-card p {
          margin: 0;
          max-width: 17.5rem;
          font-size: 0.92rem;
          line-height: 1.42;
          color: #ecfdf5 !important;
          transition: color 0.25s ease;
        }

        .dawa-about-round-card:hover p {
          color: #064e3b !important;
        }

        .dawa-about-round-card .dawa-green-meta {
          margin-top: 0.1rem;
          padding-top: 0;
          font-size: 0.78rem;
          font-weight: 700;
          color: #fde047 !important;
          transition: color 0.25s ease;
        }

        .dawa-about-round-card:hover .dawa-green-meta {
          color: #047857 !important;
        }

        /* Wider, larger image inside each circular About card */
        .dawa-about-round-img {
          width: 8.5rem;
          height: 6rem;
          object-fit: cover;
          border-radius: 1rem;
          border: 2px solid #fde047;
          background-color: #065f46;
          box-shadow: 0 6px 14px rgba(15, 23, 42, 0.25);
        }

        .dawa-about-round-fallback {
          display: inline-flex;
          width: 8.5rem;
          height: 6rem;
          align-items: center;
          justify-content: center;
          border-radius: 1rem;
          background-color: #065f46;
          border: 2px solid #fde047;
          color: #ffffff;
        }

        @media (max-width: 480px) {
          .dawa-about-round-card {
            width: 19.5rem;
            height: 19.5rem;
            padding: 1.6rem;
          }

          .dawa-about-round-img,
          .dawa-about-round-fallback {
            width: 7rem;
            height: 5rem;
          }

          .dawa-about-round-card p {
            max-width: 15rem;
            font-size: 0.85rem;
          }
        }

        /* Horizontal flex row: green boxes with crisp white text and faded-green hover (Features) */
        .dawa-horizontal-row {
          width: 100%;
          margin-top: 1.85rem;
          display: flex !important;
          flex-direction: row !important;
          flex-wrap: wrap !important;
          align-items: stretch !important;
          justify-content: center !important;
          gap: 1.2rem;
        }

        .dawa-green-box {
          flex: 1 1 17.5rem;
          max-width: 22.5rem;
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: flex-start !important;
          gap: 0.75rem;
          border-radius: 1rem;
          background-color: #047857 !important;
          border: 2px solid #065f46;
          padding: 1.45rem 1.2rem;
          text-align: center !important;
          box-shadow: 0 10px 24px rgba(15, 23, 42, 0.2);
          color: #ffffff !important;
          transition: background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, transform 0.25s ease, box-shadow 0.25s ease;
        }

        .dawa-green-box:hover {
          background-color: #a7f3d0 !important;
          border-color: #34d399;
          color: #064e3b !important;
          transform: translateY(-4px) scale(1.015);
          box-shadow: 0 14px 28px rgba(4, 120, 87, 0.24);
        }

        .dawa-green-box h3 {
          margin: 0;
          font-size: 1.2rem;
          font-weight: 700;
          color: #ffffff !important;
          text-align: center !important;
          transition: color 0.25s ease;
        }

        .dawa-green-box:hover h3 {
          color: #064e3b !important;
        }

        .dawa-green-box p {
          margin: 0;
          font-size: 1.04rem;
          line-height: 1.58;
          color: #ffffff !important;
          text-align: center !important;
          transition: color 0.25s ease;
        }

        .dawa-green-box:hover p {
          color: #064e3b !important;
        }

        .dawa-green-meta {
          margin-top: auto;
          padding-top: 0.4rem;
          font-size: 0.84rem;
          font-weight: 700;
          letter-spacing: 0.02em;
          color: #d1fae5 !important;
          transition: color 0.25s ease;
        }

        .dawa-green-box:hover .dawa-green-meta {
          color: #047857 !important;
        }

        /* Numbered step badge for Features step cards */
        .dawa-green-icon-badge {
          display: inline-flex;
          height: 2.85rem;
          width: 2.85rem;
          align-items: center;
          justify-content: center;
          border-radius: 0.75rem;
          background-color: #065f46;
          border: 1px solid #a7f3d0;
          color: #ffffff;
          font-family: 'JetBrains Mono', ui-monospace, monospace;
          font-weight: 700;
          font-size: 1rem;
          transition: background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease;
        }

        .dawa-green-box:hover .dawa-green-icon-badge {
          background-color: #d1fae5;
          border-color: #047857;
          color: #064e3b;
        }

        .dawa-safety-banner {
          margin-top: 1.45rem;
          max-width: 50rem;
          padding: 0.85rem 1.2rem;
          border-radius: 0.85rem;
          background-color: rgba(255, 255, 255, 0.94);
          border-left: 4px solid #047857;
          font-size: 1rem;
          line-height: 1.6;
          color: #1e293b;
          text-align: center;
        }

        /* Full end-to-end moving strip across the viewport (left -> right) */
        .dawa-marquee-fullbleed {
          width: 100%;
          overflow: hidden;
          margin-top: 1.5rem;
          padding: 1rem 0 1.75rem;
        }

        @keyframes dawaMoveLeftToRight {
          0% {
            transform: translateX(-50%);
          }
          100% {
            transform: translateX(0%);
          }
        }

        .dawa-marquee-row {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 1.15rem;
          width: max-content;
          padding: 0.75rem 1.5rem 1.25rem;
          animation: dawaMoveLeftToRight 32s linear infinite;
        }

        .dawa-marquee-row.paused {
          animation-play-state: paused;
        }

        .dawa-med-item {
          width: 17rem;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          border-radius: 1rem;
          background-color: #ffffff;
          border: 2px solid #10b981;
          padding: 1.05rem;
          text-align: center;
          cursor: pointer;
          box-shadow: 0 8px 20px rgba(15, 23, 42, 0.14);
          transition: transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease, width 0.25s ease;
        }

        .dawa-med-item:hover {
          transform: translateY(-4px) scale(1.02);
          border-color: #047857;
          box-shadow: 0 14px 28px rgba(4, 120, 87, 0.22);
        }

        .dawa-med-item.expanded {
          width: 21rem;
          transform: scale(1.07);
          z-index: 10;
          border-color: #047857;
          background-color: #ecfdf5;
          box-shadow: 0 20px 40px rgba(4, 120, 87, 0.34);
        }

        .dawa-med-top {
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.5rem;
        }

        .dawa-med-img {
          width: 10.5rem;
          height: 6.5rem;
          object-fit: cover;
          border-radius: 0.85rem;
          border: 2px solid #047857;
          background-color: #f0fdf4;
        }

        .dawa-med-item.expanded .dawa-med-img {
          width: 10rem;
          height: 7rem;
        }

        .dawa-med-cat {
          border-radius: 9999px;
          background-color: #047857;
          padding: 0.28rem 0.75rem;
          font-size: 0.78rem;
          font-weight: 700;
          color: #ffffff;
        }

        .dawa-med-title {
          margin-top: 0.75rem;
          font-size: 1.15rem;
          font-weight: 800;
          color: #0f172a;
        }

        .dawa-med-sub {
          font-size: 0.94rem;
          font-weight: 500;
          color: #334155;
        }

        .dawa-med-meta {
          margin-top: 0.3rem;
          font-size: 0.82rem;
          color: #475569;
        }

        .dawa-med-price {
          margin-top: 0.75rem;
          font-size: 1.06rem;
          font-weight: 800;
          color: #047857;
        }

        .dawa-med-btn {
          margin-top: 0.95rem;
          display: inline-flex;
          width: 100%;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          border: none;
          border-radius: 0.75rem;
          background-color: #047857;
          padding: 0.65rem 0.95rem;
          font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
          font-size: 0.94rem;
          font-weight: 700;
          color: #ffffff;
          cursor: pointer;
        }

        .dawa-med-btn:hover {
          background-color: #065f46;
        }
      `}</style>

      <div className="landing-page-frame">
        {/* NAVIGATION: HOME -> ABOUT -> FEATURES -> POPULAR MEDICINES */}
        <header className="landing-navbar">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault()
              selectPage('home')
            }}
            className="landing-brand"
          >
            <span className="brand-icon">
              <DawaTrackIcon size={55} />
            </span>

            <span className="brand-name">
              Dawa<span>Track</span>
            </span>
          </a>

          <nav className="landing-nav">
            <button
              type="button"
              className={activeSection === 'home' ? 'active' : ''}
              onClick={() => selectPage('home')}
            >
              Home
            </button>

            <button
              type="button"
              className={activeSection === 'about' ? 'active' : ''}
              onClick={() => selectPage('about')}
            >
              About
            </button>

            <button
              type="button"
              className={activeSection === 'features' ? 'active' : ''}
              onClick={() => selectPage('features')}
            >
              Features
            </button>

            <button
              type="button"
              className={activeSection === 'popular-medicines' ? 'active' : ''}
              onClick={() => selectPage('popular-medicines')}
            >
              
              Popular Medicines
            </button>

            <button
              type="button"
              className="get-started-btn"
              onClick={() => navigate('/auth')}
            >
              Get Started <ArrowRight size={16} />
            </button>
          </nav>
        </header>

        {/* SINGLE UNIFIED END-TO-END SECTION */}
        <section className="landing-content dawa-unified-shell">
          <div className="landing-left dawa-unified-inner">
            {/* 1. HOME */}
            {renderedSection === 'home' && (
              <div
                key="home"
                className={`landing-panel ${transitionStage === 'exiting' ? 'is-exiting' : 'is-entering'}`}
              >
                <span className="welcome-label">
                  <span className="welcome-dot" />
                  MEDICINE ACCESS, MADE CLEARER
                </span>

                <div className="welcome-title">
                  <h1 className="dawa-hero-heading">
                    Welcome to Dawa<span>Track</span>
                  </h1>
                </div>

                <div className="welcome-description">
                  <p>
                    Find medicines, compare transparent prices and connect
                    with registered pharmacies before you travel. Make
                    confident decisions on where to access your care.
                  </p>
                </div>

                <div className="dawa-audience-row">
                  <div className="dawa-audience-card">
                    <span className="dawa-audience-tag">
                      <Users size={15} />
                      FOR PATIENTS &amp; CAREGIVERS
                    </span>
                    <h3>Check Stock &amp; Reserve Ahead</h3>
                    <p>
                      Verify which nearby pharmacy has your prescription or
                      over-the-counter medicine in stock at a fair price before
                      leaving home.
                    </p>
                  </div>

                  <div className="dawa-audience-card">
                    <span className="dawa-audience-tag">
                      <Building2 size={15} />
                      FOR REGISTERED PHARMACIES
                    </span>
                    <h3>Publish Availability &amp; Serve Faster</h3>
                    <p>
                      Keep local medicine inventory visible, showcase competitive
                      offers, and receive clear patient reservations ready for
                      pickup.
                    </p>
                  </div>
                </div>

                <div className="dawa-trust-row">
                  <span className="dawa-trust-chip">
                    <CheckCircle2 size={16} />
                    Registered Pharmacy Listings
                  </span>
                  <span className="dawa-trust-chip">
                    <FileText size={16} />
                    Clear Pricing &amp; Stock Visibility
                  </span>
                  <span className="dawa-trust-chip">
                    <MapPin size={16} />
                    Local Pickup &amp; Reservations
                  </span>
                </div>
              </div>
            )}

            {/* 2. ABOUT */}
            {renderedSection === 'about' && (
              <div
                key="about"
                className={`landing-panel ${transitionStage === 'exiting' ? 'is-exiting' : 'is-entering'}`}
              >
                <span className="welcome-label">
                  ABOUT DAWATRACK
                </span>

                <h1 className="dawa-hero-heading">
                  Making Medicine <span>Access Easier</span>
                </h1>
                <b></b>

                <div className="welcome2">
                  <p>
                    DawaTrack bridges the gap between patients and local
                    pharmacies—reducing wasted trips, clarifying price
                    differences, and helping you find available stock quickly.
                  </p>
                </div>

                <div className="dawa-about-round-row">
                  <div className="dawa-about-round-card">
                    <DirectMediaBadge
                      assetKey="medicine-discovery"
                      alt="Medicine Discovery"
                      className="dawa-about-round-img"
                      fallbackIcon={
                        <span className="dawa-about-round-fallback">
                          <Pill size={28} />
                        </span>
                      }
                    />
                    <h3>Medicine Discovery</h3>
                    <p>
                      Look up medicines by brand, generic ingredient, form, or
                      ID.
                    </p>
                    <span className="dawa-green-meta">
                      Brand &amp; generic clarity
                    </span>
                  </div>

                  <div className="dawa-about-round-card">
                    <DirectMediaBadge
                      assetKey="pharmacy-connection"
                      alt="Pharmacy Connection"
                      className="dawa-about-round-img"
                      fallbackIcon={
                        <span className="dawa-about-round-fallback">
                          <Store size={28} />
                        </span>
                      }
                    />
                    <h3>Pharmacy Connection</h3>
                    <p>
                      View registered pharmacies, locations, contacts, and
                      shelf stock.
                    </p>
                    <span className="dawa-green-meta">
                      Verified dispensary details
                    </span>
                  </div>

                  <div className="dawa-about-round-card">
                    <DirectMediaBadge
                      assetKey="informed-decisions"
                      alt="Informed Decisions"
                      className="dawa-about-round-img"
                      fallbackIcon={
                        <span className="dawa-about-round-fallback">
                          <ShieldCheck size={28} />
                        </span>
                      }
                    />
                    <h3>Informed Decisions</h3>
                    <p>
                      Compare prices and offers across pharmacies before
                      reserving.
                    </p>
                    <span className="dawa-green-meta">
                      Upfront price comparison
                    </span>
                  </div>
                </div>

                <div className="dawa-safety-banner">
                  <strong>Responsible Care Note:</strong> Always verify
                  whether a medicine requires a valid prescription and follow
                  guidance from a licensed pharmacist or healthcare provider.
                </div>
              </div>
            )}

            {/* 3. FEATURES */}
            {renderedSection === 'features' && (
              <div
                key="features"
                className={`landing-panel ${transitionStage === 'exiting' ? 'is-exiting' : 'is-entering'}`}
              >
                <span className="welcome-label">
                  HOW DAWATRACK WORKS
                </span>

                <h1 className="dawa-hero-heading">
                  Three Simple Steps <span>To Better Access</span>
                </h1>

                <p className="dawa-continuous-line">
                  Move medicine lookup to pharmacy reservation in three steps.
                </p>

                <div className="dawa-horizontal-row">
                  <div className="dawa-green-box">
                    <span className="dawa-green-icon-badge">01</span>
                    <h3>Search</h3>
                    <p>
                      Search by medicine name, generic name, or ID to
                      pinpoint the exact formulation and strength you need.
                    </p>
                    <span className="dawa-green-meta">
                      Instant catalog lookup
                    </span>
                  </div>

                  <div className="dawa-green-box">
                    <span className="dawa-green-icon-badge">02</span>
                    <h3>Compare</h3>
                    <p>
                      Review pricing, available offers, and stock levels across
                      participating pharmacies in one view.
                    </p>
                    <span className="dawa-green-meta">
                      Side-by-side price &amp; stock check
                    </span>
                  </div>

                  <div className="dawa-green-box">
                    <span className="dawa-green-icon-badge">03</span>
                    <h3>Choose</h3>
                    <p>
                      Pick the pharmacy that best fits your budget and
                      location, check details, and reserve your medicine.
                    </p>
                    <span className="dawa-green-meta">
                      Direct reservation handoff
                    </span>
                  </div>
                </div>

                <div className="dawa-trust-row" style={{ marginTop: '1.35rem' }}>
                  <span className="dawa-trust-chip">
                    Offer &amp; Price Transparency
                  </span>
                  <span className="dawa-trust-chip">
                    Prescription &amp; Stock Awareness
                  </span>
                  <span className="dawa-trust-chip">
                    Quick Cart &amp; Checkout Flow
                  </span>
                </div>
              </div>
            )}

            {/* 4. POPULAR MEDICINES */}
            {renderedSection === 'popular-medicines' && (
              <div
                key="popular-medicines"
                className={`landing-panel ${transitionStage === 'exiting' ? 'is-exiting' : 'is-entering'}`}
              >
                

                <h1 className="dawa-hero-heading">
                  Browse Popular <span>Medicines</span>
                </h1>

                <p>
                  Explore a variety of essential medicines stocked across our
                  registered pharmacies with varying prices. Sign in or log in
                  to compare full pharmacy offers and purchase your preferred
                  choice.
                </p>

                <div className="dawa-catalog-action-row">
                  <button
                    type="button"
                    onClick={() => navigate('/auth')}
                    className="dawa-auth-inline-btn"
                  >
                    Sign In or Log In to Compare &amp; Purchase
                    <ArrowRight size={16} />
                  </button>
                </div>

                <div className="dawa-marquee-fullbleed">
                  <div className={`dawa-marquee-row ${isMarqueePaused ? 'paused' : ''}`}>
                    {marqueeItems.map((med, idx) => {
                      const cardKey = `${med.id}-${idx}`
                      const isExpanded = expandedCardKey === cardKey

                      return (
                        <div
                          key={cardKey}
                          onClick={() => handleCardClick(cardKey)}
                          className={`dawa-med-item ${isExpanded ? 'expanded' : ''}`}
                        >
                          <div className="dawa-med-top">
                            <DirectMediaBadge
                              assetKey={med.id}
                              alt={med.name}
                              className="dawa-med-img"
                              fallbackIcon={<Pill size={24} color="#047857" />}
                            />
                            <span className="dawa-med-cat">{med.category}</span>
                          </div>

                          <h3 className="dawa-med-title">{med.name}</h3>
                          <p className="dawa-med-sub">{med.generic}</p>
                          <p className="dawa-med-meta">
                            {med.strength} · {med.form}
                          </p>
                          <p className="dawa-med-price">
                            From {formatKes(med.startingPrice)}
                          </p>

                          <button
                            type="button"
                            onClick={(e) => handleAddToCart(e, med)}
                            className="dawa-med-btn"
                          >
                            <ShoppingCart size={15} />
                            Add to Cart
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
        <Footer onNavigateSection="{selectPage}"/>
      </div>
    </main>
  )
}
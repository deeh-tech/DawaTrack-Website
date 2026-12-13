import { Pill, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react'
import { useNavigate } from 'react-router-dom'


export default function Footer({ onNavigateSection }) {
  const navigate = useNavigate()

  function handleSectionClick(section) {
    if (typeof onNavigateSection === 'function') {
      onNavigateSection(section)
    }
  }

  return (
    <footer className="dawa-landing-footer" aria-label="Site footer">
      <div className="dawa-footer-inner">
        <div className="dawa-footer-brand">
          <div className="dawa-footer-title-row">
            <span className="dawa-footer-badge" aria-hidden="true">
              <Pill size={19} />
            </span>
            <span className="dawa-footer-name">
              Dawa<span>Track</span>
            </span>
          </div>

          <p className="dawa-footer-copy">
            Find medicines, compare transparent prices across registered
            pharmacies, and reserve ahead before you travel—built for clearer,
            faster healthcare access.
          </p>

          <span className="dawa-footer-pill">
            <Sparkles size={13} />
            Verified Pharmacy &amp; Stock Clarity
          </span>
        </div>

        <div className="dawa-footer-links">
          <h4>Navigate</h4>
          <button type="button" onClick={() => handleSectionClick('home')}>
            Home
          </button>
          <button type="button" onClick={() => handleSectionClick('about')}>
            About DawaTrack
          </button>
          <button type="button" onClick={() => handleSectionClick('features')}>
            Three Simple Steps
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('popular-medicines')}
          >
            Popular Medicines
          </button>
        </div>

        <div className="dawa-footer-cta">
          <h4>Start Comparing</h4>
          <p>
            Sign in to compare live pharmacy offers or manage your pharmacy
            inventory and reservations.
          </p>
          <button
            type="button"
            className="dawa-footer-auth-btn"
            onClick={() => navigate('/auth')}
          >
            Sign In / Register
            <ArrowRight size={16} />
          </button>
        </div>
      </div>

      <div className="dawa-footer-bottom">
        <span className="dawa-footer-note">
          <ShieldCheck size={16} />
          Always confirm prescription status and dosage guidance with a licensed
          pharmacist or clinician.
        </span>
        <span className="dawa-footer-copyright">
          © {new Date().getFullYear()} DawaTrack. All rights reserved.
        </span>
      </div>
    </footer>
  )
}
import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  ShieldCheck,
  Menu,
  X,
  PhoneCall,
  Info,
  AlertTriangle,
} from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';
import VoiceStatusBar from './VoiceStatusBar';
import JourneyStepper from './JourneyStepper';

export default function Layout({ children }) {
  const { language, setLanguage, t, backendStatus, backendInfo } = useAlertMitra();
  const [menuOpen, setMenuOpen] = useState(false);

  const isLiveAi = Boolean(backendInfo?.llm_configured && backendInfo?.sarvam_configured);
  const bannerMessage =
    backendStatus === 'connected' && isLiveAi
      ? language === 'te'
        ? 'రియల్ Gemini AI + Sarvam AI తెలుగు వాయిస్ & ఆఫ్‌లైన్ ML మోస గుర్తింపు యాక్టివ్‌లో ఉన్నాయి. (ఇది మార్గదర్శక సహాయకుడు — అధికారిక ప్రభుత్వ సేవ కాదు.)'
        : 'Live Gemini AI + Sarvam Telugu Voice + Offline ML Scam Detection are active. (Guidance assistant only — not an official government service.)'
      : t.demoBannerText;

  const navItems = [
    { to: '/', label: t.nav.home, end: true },
    { to: '/assistant', label: language === 'te' ? 'సహాయం ప్రారంభించండి' : 'Start Guide' },
    { to: '/indicators', label: language === 'te' ? 'నంబర్ / లింక్ తనిఖీ' : 'Number / Link Check' },
    { to: '/report', label: language === 'te' ? 'ఫిర్యాదు డ్రాఫ్ట్' : 'Complaint' },
    { to: '/reporting', label: language === 'te' ? 'AP రిపోర్ట్' : 'AP Report' },
    { to: '/emergency', label: '1930', emergency: true },
    { to: '/about', label: t.nav.about },
  ];

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="app-shell">
      {/* Honest Backend & Prototype Status Banner */}
      <div className="demo-banner" role="status">
        <Info size={15} aria-hidden="true" />
        <span>
          <strong>{t.demoBannerPrefix}</strong> {bannerMessage}
        </span>
        <span
          className="badge"
          style={{
            background:
              backendStatus === 'connected'
                ? 'rgba(16, 185, 129, 0.2)'
                : 'rgba(245, 158, 11, 0.22)',
            color: backendStatus === 'connected' ? '#a7f3d0' : '#fde68a',
            borderColor:
              backendStatus === 'connected'
                ? 'rgba(110, 231, 183, 0.45)'
                : 'rgba(252, 211, 77, 0.45)',
            padding: '0.12rem 0.55rem',
            fontSize: '0.72rem',
          }}
        >
          {backendStatus === 'connected'
            ? 'API Connected'
            : backendStatus === 'offline'
            ? 'API Offline (Fallback)'
            : 'Checking API...'}
        </span>
      </div>

      {/* Sticky Navigation Bar */}
      <header className="navbar">
        <div className="navbar-inner">
          <Link to="/" className="brand-link" onClick={closeMenu}>
            <div className="brand-icon" aria-hidden="true">
              <ShieldCheck size={23} />
            </div>
            <div className="brand-text">
              <span className="brand-name">{t.brandName}</span>
              <span className="brand-tag">{t.tagline}</span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="nav-links" aria-label="Main navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'nav-link',
                    isActive ? 'active' : '',
                    item.emergency ? 'nav-emergency' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Language Toggle + Mobile Menu Button */}
          <div className="nav-actions">
            <div className="lang-toggle" role="group" aria-label="Language selection">
              <button
                type="button"
                className={`lang-btn ${language === 'te' ? 'active' : ''}`}
                onClick={() => setLanguage('te')}
                aria-pressed={language === 'te'}
              >
                తెలుగు
              </button>
              <button
                type="button"
                className={`lang-btn ${language === 'en' ? 'active' : ''}`}
                onClick={() => setLanguage('en')}
                aria-pressed={language === 'en'}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Navigation */}
        {menuOpen && (
          <nav className="mobile-nav" aria-label="Mobile navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={closeMenu}
                className={({ isActive }) =>
                  [
                    'nav-link',
                    isActive ? 'active' : '',
                    item.emergency ? 'nav-emergency' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      {/* Global Voice Status & Non-Overlapping Playback Controls */}
      <VoiceStatusBar />

      {/* Clear Guided Step-by-Step Journey Bar */}
      <JourneyStepper />

      {/* Main Page Content */}
      <main className="main-content">{children}</main>

      {/* Footer with Mandatory Disclaimer & Verified Reporting Info */}
      <footer className="footer">
        <div className="footer-inner">
          <div>
            <h4>{t.brandName}</h4>
            <p>{t.tagline}</p>
            <p style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}>
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '0.2rem', color: '#fcd34d' }} />
              <span>{t.footer.disclaimer}</span>
            </p>
          </div>

          <div>
            <h4>{t.footer.quickEmergency}</h4>
            <p style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <PhoneCall size={16} style={{ color: '#5eead4' }} />
              <strong style={{ color: '#ffffff', fontSize: '1.05rem' }}>1930</strong>
              <span>•</span>
              <a
                href="https://cybercrime.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: '#5eead4', fontWeight: 600 }}
              >
                cybercrime.gov.in
              </a>
            </p>
            <p>{t.footer.neverShare}</p>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} AlertMitra AI — Prototype Build</span>
          <span>InnoNexus Project • Telugu & English</span>
        </div>
      </footer>
    </div>
  );
}

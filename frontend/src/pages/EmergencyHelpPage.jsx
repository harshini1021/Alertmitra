import { Link } from 'react-router-dom';
import { PhoneCall, ExternalLink, Building2, AlertTriangle, ArrowRight } from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';

export default function EmergencyHelpPage() {
  const { language, t } = useAlertMitra();

  return (
    <div>
      <header className="page-header">
        <h1 className="page-title" style={{ color: 'var(--color-danger)' }}>
          {t.emergency.title}
        </h1>
        <p className="page-subtitle">{t.emergency.subtitle}</p>
      </header>

      {/* Official Indian Reporting Channels */}
      <div className="grid grid-2 mb-3">
        <section className="card card-danger" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <PhoneCall size={28} color="var(--color-danger)" />
            <h2 style={{ fontSize: '1.15rem', margin: 0, color: 'var(--color-danger)' }}>
              {t.emergency.helplineTitle}
            </h2>
          </div>

          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '3rem',
              fontWeight: 800,
              color: 'var(--color-danger)',
              lineHeight: 1.05,
            }}
          >
            {t.emergency.helplineNum}
          </div>

          <p className="text-sm" style={{ flex: 1, marginBottom: 0 }}>
            {t.emergency.helplineDesc}
          </p>

          <a href="tel:1930" className="btn btn-danger btn-lg">
            <PhoneCall size={19} />
            <span>{t.emergency.callNowBtn}</span>
          </a>
        </section>

        <section className="card card-blue" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <ExternalLink size={26} color="var(--color-primary)" />
            <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
              {t.emergency.portalTitle}
            </h2>
          </div>

          <div
            style={{
              fontWeight: 700,
              fontSize: '1.12rem',
              color: 'var(--color-primary)',
              wordBreak: 'break-all',
            }}
          >
            https://cybercrime.gov.in
          </div>

          <p className="text-sm" style={{ flex: 1, marginBottom: 0 }}>
            {t.emergency.portalDesc}
          </p>

          <p className="text-xs text-muted" style={{ marginBottom: 0 }}>
            {language === 'te'
              ? 'సైట్ తెరవకపోతే: VPN ఆఫ్ చేయండి, Incognito విండో లేదా మొబైల్ డేటా/వేరే నెట్‌వర్క్ ప్రయత్నించండి — అత్యవసరం అయితే నేరుగా 1930 కు కాల్ చేయండి.'
              : 'If the portal does not open: turn off VPN, try an Incognito window or switch Wi-Fi/mobile data — and call 1930 directly for urgent financial fraud.'}
          </p>

          <a
            href="https://cybercrime.gov.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-lg"
          >
            <ExternalLink size={19} />
            <span>{t.emergency.openPortalBtn}</span>
          </a>
        </section>
      </div>

      {/* Bank / UPI Safe Contact Guide */}
      <section className="card mb-3">
        <h2 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Building2 size={22} color="var(--color-teal)" />
          <span>{t.emergency.bankCardTitle}</span>
        </h2>
        <ul className="clean-list" style={{ marginBottom: 0 }}>
          {t.emergency.bankSteps.map((step) => (
            <li key={step} className="text-sm">
              {step}
            </li>
          ))}
        </ul>
      </section>

      {/* Additional Verified Official Portals (India) */}
      <section className="card card-blue mb-3">
        <h2 style={{ fontSize: '1.15rem', marginBottom: '0.75rem' }}>
          {language === 'te'
            ? 'ఇతర ధృవీకరించిన అధికారిక పోర్టల్స్ (భారతదేశం)'
            : 'Other Verified Official Portals (India)'}
        </h2>
        <div className="grid grid-3">
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '1rem' }}>
            <strong style={{ color: 'var(--color-primary-dark)' }}>Sanchar Saathi (Chakshu)</strong>
            <p className="text-muted text-sm" style={{ flex: 1, marginBottom: 0 }}>
              {language === 'te'
                ? 'అనుమానాస్పద కాల్స్, SMS లేదా WhatsApp మోసాలను రిపోర్ట్ చేసి, పోయిన ఫోన్‌ను (CEIR) బ్లాక్ చేయండి.'
                : 'Report suspected fraud calls, SMS, or WhatsApp messages and block lost/stolen phones (CEIR).'}
            </p>
            <a
              href="https://www.sancharsaathi.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
            >
              <ExternalLink size={15} />
              <span>sancharsaathi.gov.in</span>
            </a>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '1rem' }}>
            <strong style={{ color: 'var(--color-primary-dark)' }}>RBI CMS (Ombudsman)</strong>
            <p className="text-muted text-sm" style={{ flex: 1, marginBottom: 0 }}>
              {language === 'te'
                ? 'మీ బ్యాంక్ 30 రోజులలో సమస్యను పరిష్కరించకపోతే RBI లో ఫిర్యాదు చేయండి.'
                : 'Escalate unresolved bank or digital payment complaints if not resolved within 30 days.'}
            </p>
            <a
              href="https://cms.rbi.org.in"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
            >
              <ExternalLink size={15} />
              <span>cms.rbi.org.in</span>
            </a>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '1rem' }}>
            <strong style={{ color: 'var(--color-primary-dark)' }}>NPCI Official Portal</strong>
            <p className="text-muted text-sm" style={{ flex: 1, marginBottom: 0 }}>
              {language === 'te'
                ? 'UPI లావాదేవీ స్థితి మరియు వివాద పరిష్కార మార్గదర్శకత్వం.'
                : 'Official UPI transaction status and dispute redressal guidance.'}
            </p>
            <a
              href="https://www.npci.org.in"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
            >
              <ExternalLink size={15} />
              <span>npci.org.in</span>
            </a>
          </div>
        </div>
      </section>

      <div className="alert alert-warning mb-3" role="note">
        <AlertTriangle size={20} className="alert-icon" />
        <span className="text-sm">{t.emergency.noAutoNote}</span>
      </div>

      <div className="btn-row">
        <Link to="/reporting" className="btn btn-primary btn-lg">
          <span>{language === 'te' ? 'ఆంధ్రప్రదేశ్ అధికారిక ఫిర్యాదు మార్గదర్శకం' : 'Open AP Official Reporting Assistant'}</span>
          <ArrowRight size={18} />
        </Link>
        <Link to="/report" className="btn btn-outline btn-lg">
          <span>{language === 'te' ? 'ఫిర్యాదు డ్రాఫ్ట్ సిద్ధం చేయండి' : 'Prepare Bilingual Complaint'}</span>
        </Link>
      </div>
    </div>
  );
}

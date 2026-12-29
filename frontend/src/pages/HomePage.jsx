import { useNavigate, Link } from 'react-router-dom';
import {
  Mic,
  MessageSquareText,
  PhoneCall,
  AlertOctagon,
  MailWarning,
  ShieldAlert,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';

export default function HomePage() {
  const { t, setDraftText, runAnalysis } = useAlertMitra();
  const navigate = useNavigate();

  const scenarios = [
    {
      id: 'bank_call',
      icon: PhoneCall,
      tone: 'warning',
      data: t.scenarios.bank_call,
    },
    {
      id: 'money_debited',
      icon: AlertOctagon,
      tone: 'danger',
      data: t.scenarios.money_debited,
    },
    {
      id: 'suspicious_message',
      icon: MailWarning,
      tone: 'info',
      data: t.scenarios.suspicious_message,
    },
  ];

  const handleTryScenario = async (samplePrompt) => {
    setDraftText(samplePrompt);
    await runAnalysis(samplePrompt, 'text');
    navigate('/results');
  };

  return (
    <div>
      {/* Hero Banner with Large Microphone Button */}
      <section className="hero">
        <div>
          <div className="hero-tagline">
            <ShieldAlert size={16} aria-hidden="true" />
            <span>{t.home.heroBadge}</span>
          </div>
          <h1>{t.home.heroTitle}</h1>
          <p className="hero-desc">{t.home.heroDesc}</p>

          <div className="btn-row">
            <Link to="/assistant" className="btn btn-teal btn-lg">
              <Mic size={20} aria-hidden="true" />
              <span>{t.home.startVoice}</span>
            </Link>
            <Link
              to="/assistant"
              className="btn btn-outline btn-lg"
              style={{ background: 'rgba(255,255,255,0.95)' }}
            >
              <MessageSquareText size={19} aria-hidden="true" />
              <span>{t.home.typeInstead}</span>
            </Link>
            <Link to="/emergency" className="btn btn-danger btn-lg">
              <PhoneCall size={19} aria-hidden="true" />
              <span>{t.home.emergencyBtn}</span>
            </Link>
          </div>
        </div>

        {/* Large Interactive Microphone Call-to-Action */}
        <div className="hero-mic-panel">
          <button
            type="button"
            className="mic-button"
            onClick={() => navigate('/assistant?mode=voice')}
            aria-label={t.home.micLabel}
          >
            <Mic size={46} aria-hidden="true" />
          </button>
          <p className="mic-button-label">{t.home.micLabel}</p>
          <p className="mic-button-sub">{t.home.micSub}</p>
        </div>
      </section>

      {/* Safety First Reminder */}
      <div className="alert alert-warning mb-3" role="note">
        <Lock size={20} className="alert-icon" aria-hidden="true" />
        <div>
          <strong>{t.home.safetyNoteTitle}:</strong> {t.home.safetyNoteBody}
        </div>
      </div>

      {/* Supported Scenarios Section */}
      <section className="mb-3">
        <div className="page-header">
          <h2 className="page-title" style={{ fontSize: '1.5rem' }}>
            {t.home.scenariosTitle}
          </h2>
          <p className="page-subtitle">{t.home.scenariosSub}</p>
        </div>

        <div className="grid grid-3">
          {scenarios.map(({ id, icon: Icon, tone, data }) => (
            <article key={id} className="card scenario-card">
              <div
                className={`scenario-icon ${
                  tone === 'danger' ? 'danger' : tone === 'warning' ? 'warning' : ''
                }`}
                aria-hidden="true"
              >
                <Icon size={24} />
              </div>
              <h3 style={{ fontSize: '1.12rem' }}>{data.title}</h3>
              <p className="text-muted text-sm" style={{ flex: 1 }}>
                {data.short}
              </p>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => handleTryScenario(data.samplePrompt)}
              >
                <span>{t.home.tryScenario}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* How It Works Section */}
      <section className="card card-blue">
        <h2 style={{ fontSize: '1.35rem', marginBottom: '1rem' }}>
          {t.home.howTitle}
        </h2>
        <div className="grid grid-4">
          {t.home.steps.map((step) => (
            <div key={step.title} className="card" style={{ padding: '1rem' }}>
              <h3 style={{ fontSize: '0.98rem', color: 'var(--color-primary)' }}>
                {step.title}
              </h3>
              <p className="text-muted text-sm" style={{ margin: 0 }}>
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

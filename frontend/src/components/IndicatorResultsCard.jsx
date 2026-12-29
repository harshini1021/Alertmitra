import {
  Phone,
  Mail,
  Globe,
  MessageSquareWarning,
  ShieldAlert,
  AlertTriangle,
  HelpCircle,
  Volume2,
  ShieldCheck,
  Info,
  CheckCircle2,
} from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';
import { useVoice } from '../context/VoiceContext';

const TYPE_META = {
  phone: { icon: Phone, label: { te: 'ఫోన్ నంబర్ తనిఖీ', en: 'Phone Number Analysis' } },
  email: { icon: Mail, label: { te: 'ఇమెయిల్ తనిఖీ', en: 'Email Analysis' } },
  url: { icon: Globe, label: { te: 'వెబ్‌సైట్ URL తనిఖీ (ఓపెన్ చేయకుండా)', en: 'Website URL Analysis (Never Opened)' } },
  message: { icon: MessageSquareWarning, label: { te: 'మెసేజ్ & ప్రశ్నల తనిఖీ', en: 'Message & Questions Analysis' } },
};

const OUTCOME_STYLE = {
  known_warning_signals: { card: 'card-danger', badge: 'badge-danger', icon: ShieldAlert },
  suspicious_indicators: { card: 'card-warning', badge: 'badge-warning', icon: AlertTriangle },
  official_match: { card: 'card-success', badge: 'badge-verified', icon: CheckCircle2 },
  no_fraud_record_found: { card: 'card-teal', badge: 'badge-teal', icon: ShieldCheck },
  insufficient_information: { card: 'card-blue', badge: 'badge-blue', icon: HelpCircle },
};

export default function IndicatorResultsCard({ data }) {
  const { language } = useAlertMitra();
  const { speak } = useVoice();
  const isTe = language === 'te';

  if (!data || !Array.isArray(data.indicators) || data.indicators.length === 0) {
    return null;
  }

  const overallStyle = OUTCOME_STYLE[data.overall_outcome] || OUTCOME_STYLE.insufficient_information;
  const OverallIcon = overallStyle.icon;

  const speakSummary = () => {
    const parts = [
      data.overall_label?.[language],
      data.overall_summary?.[language],
      ...data.indicators.map(
        (ind) =>
          `${TYPE_META[ind.type]?.label?.[language] || ind.type}: ${ind.outcome_label?.[language]}. ${ind.reasoning?.[language]}`
      ),
    ];
    speak(parts.filter(Boolean).join('. '), { lang: language, force: true });
  };

  return (
    <section className={`card ${overallStyle.card} mb-3`} style={{ borderWidth: '2px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '0.75rem',
          flexWrap: 'wrap',
          marginBottom: '0.6rem',
        }}
      >
        <div>
          <span className={`badge ${overallStyle.badge} mb-1`}>
            <OverallIcon size={14} />
            <span>{data.overall_label?.[language]}</span>
          </span>
          <h2 style={{ fontSize: '1.2rem', margin: '0.35rem 0 0.2rem' }}>
            {isTe ? 'నంబర్ / ఇమెయిల్ / లింక్ / మెసేజ్ విశ్లేషణ' : 'Indicator Intelligence Results'}
          </h2>
          <p className="text-sm" style={{ margin: 0 }}>
            {data.overall_summary?.[language]}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-teal"
          style={{ padding: '0.45rem 0.9rem', fontSize: '0.86rem' }}
          onClick={speakSummary}
        >
          <Volume2 size={16} />
          <span>{isTe ? 'ఫలితం వినండి' : 'Hear Results'}</span>
        </button>
      </div>

      {/* Individual Analyzer Cards */}
      <div className="grid grid-2 mt-2">
        {data.indicators.map((ind) => {
          const meta = TYPE_META[ind.type] || TYPE_META.message;
          const TypeIcon = meta.icon;
          const st = OUTCOME_STYLE[ind.outcome] || OUTCOME_STYLE.insufficient_information;
          return (
            <article key={`${ind.type}-${ind.input_value}`} className="card" style={{ padding: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.96rem' }}>
                  <TypeIcon size={17} color="var(--color-primary)" />
                  <span>{meta.label[language]}</span>
                </strong>
                <span className={`badge ${st.badge}`} style={{ fontSize: '0.73rem' }}>
                  {ind.outcome_label?.[language]}
                </span>
              </div>

              {/* Render untrusted values strictly as PLAIN TEXT (never clickable links!) */}
              <div
                style={{
                  background: 'var(--color-surface-alt)',
                  padding: '0.45rem 0.65rem',
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  fontFamily: 'monospace',
                  wordBreak: 'break-all',
                  marginBottom: '0.55rem',
                }}
              >
                {ind.input_value}
              </div>

              <span
                className={`badge ${ind.is_preliminary ? 'badge-ai' : 'badge-verified'} mb-1`}
                style={{ fontSize: '0.71rem' }}
              >
                {ind.is_preliminary ? <Info size={12} /> : <ShieldCheck size={12} />}
                <span>{ind.verification_source?.[language]}</span>
              </span>

              <ul className="clean-list mt-1 mb-1">
                {(ind.evidence?.[language] || []).map((ev, evIdx) => (
                  <li key={`${ind.type}-ev-${evIdx}`} className="text-sm">
                    {ev}
                  </li>
                ))}
              </ul>

              <p className="text-xs text-muted" style={{ margin: 0 }}>
                <strong>{isTe ? 'కారణం:' : 'Reasoning:'}</strong> {ind.reasoning?.[language]}
              </p>

              {/* Calm practical guidance when NOT a fraud record */}
              {ind.guidance?.[language]?.length > 0 && (
                <div
                  className="mt-1"
                  style={{
                    background: 'var(--color-teal-light)',
                    border: '1px solid #99f6e4',
                    borderRadius: '8px',
                    padding: '0.6rem 0.75rem',
                  }}
                >
                  <strong className="text-xs" style={{ color: 'var(--color-teal-dark)', display: 'block', marginBottom: '0.25rem' }}>
                    {isTe ? 'మోస రికార్డ్ లేనప్పుడు మీరు చేయాల్సినవి:' : 'Safe Guidance (Not Listed as Fraud):'}
                  </strong>
                  <ul className="clean-list" style={{ margin: 0 }}>
                    {ind.guidance[language].map((tip, tipIdx) => (
                      <li key={`${ind.type}-tip-${tipIdx}`} className="text-xs">{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

import { useNavigate } from 'react-router-dom';
import { Clock, Trash2 } from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';
import AdaptiveInterviewPanel from '../components/AdaptiveInterviewPanel';

/**
 * Unified Voice Assistant Page
 * Single calm flow: speak or type your problem -> AI asks only relevant follow-up
 * questions aloud in your chosen language (Telugu or English) -> guides you to
 * Scam Details, Assessment, Checklist, Complaint, and AP Official Reporting.
 */
export default function VoiceAssistantPage() {
  const {
    language,
    t,
    setDraftText,
    runAnalysis,
    history,
    savedCases,
    clearHistory,
    selectHistoryItem,
  } = useAlertMitra();
  const navigate = useNavigate();

  return (
    <div>
      <header className="page-header">
        <h1 className="page-title">{t.assistant.title}</h1>
        <p className="page-subtitle">
          {language === 'te'
            ? 'ఒకే చోట మాట్లాడి లేదా టైప్ చేసి మీ సమస్యను చెప్పండి. AI ప్రతి ప్రశ్నను మీ భాషలోనే (తెలుగు / English) అడిగి వినిపిస్తుంది.'
            : 'Speak or type your situation in one place. The AI asks only relevant follow-up questions and speaks every question aloud in your chosen language (Telugu or English).'}
        </p>
      </header>

      <div className="mb-3">
        <AdaptiveInterviewPanel />
      </div>

      {/* Saved Anonymized SQLite Cases / Session History */}
      <section className="card mt-3">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
            marginBottom: '0.75rem',
          }}
        >
          <h2 style={{ fontSize: '1.15rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Clock size={19} aria-hidden="true" />
            <span>
              {language === 'te'
                ? 'సేవ్ అయిన సురక్షిత సమస్యలు (డేటాబేస్ — రహస్య వివరాలు లేకుండా)'
                : 'Saved Anonymized Cases (SQLite — Secrets Auto-Redacted)'}
            </span>
          </h2>
          {(history.length > 0 || savedCases.length > 0) && (
            <button type="button" className="btn btn-outline" onClick={clearHistory}>
              <Trash2 size={15} aria-hidden="true" />
              <span>{t.assistant.clearHistory}</span>
            </button>
          )}
        </div>

        <p className="text-muted text-xs mb-2">
          {language === 'te'
            ? 'భవిష్యత్తులో ఇదే రకమైన సమస్యలకు సహాయపడటానికి OTP, PIN, ఫోన్ నంబర్ మరియు కార్డ్ నంబర్లు ఆటోమేటిక్‌గా తొలగించి మాత్రమే సేవ్ అవుతాయి.'
            : 'Secrets (OTPs, PINs, phone & card numbers) are auto-redacted before saving to SQLite.'}
        </p>

        {savedCases.length === 0 && history.length === 0 ? (
          <p className="text-muted text-sm" style={{ margin: 0 }}>
            {t.assistant.historyEmpty}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {savedCases.length > 0
              ? savedCases.map((entry) => (
                  <button
                    key={`db-${entry.id}`}
                    type="button"
                    className="card"
                    style={{
                      textAlign: 'left',
                      padding: '0.85rem 1rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.75rem',
                      flexWrap: 'wrap',
                    }}
                    onClick={async () => {
                      setDraftText(entry.redacted_problem);
                      await runAnalysis(entry.redacted_problem, entry.input_mode || 'text');
                      navigate('/results');
                    }}
                  >
                    <div style={{ flex: 1, minWidth: '200px' }}>
                      <strong style={{ display: 'block', fontSize: '0.94rem' }}>
                        {t.scenarios[entry.scenario_id]?.title || entry.scenario_id}
                      </strong>
                      <span className="text-muted text-sm">{entry.redacted_problem}</span>
                    </div>
                    <span
                      className={`badge ${
                        entry.urgency === 'high'
                          ? 'badge-danger'
                          : entry.urgency === 'medium'
                          ? 'badge-warning'
                          : 'badge-blue'
                      }`}
                    >
                      {entry.urgency.toUpperCase()}
                    </span>
                  </button>
                ))
              : history.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className="card"
                    style={{
                      textAlign: 'left',
                      padding: '0.85rem 1rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '0.75rem',
                      flexWrap: 'wrap',
                    }}
                    onClick={() => {
                      selectHistoryItem(entry);
                      navigate('/results');
                    }}
                  >
                    <div>
                      <strong style={{ display: 'block', fontSize: '0.94rem' }}>
                        {entry.category[language]}
                      </strong>
                      <span className="text-muted text-sm">{entry.inputPreview}</span>
                    </div>
                    <span
                      className={`badge ${
                        entry.urgency === 'high'
                          ? 'badge-danger'
                          : entry.urgency === 'medium'
                          ? 'badge-warning'
                          : 'badge-blue'
                      }`}
                    >
                      {entry.urgency.toUpperCase()}
                    </span>
                  </button>
                ))}
          </div>
        )}
      </section>
    </div>
  );
}

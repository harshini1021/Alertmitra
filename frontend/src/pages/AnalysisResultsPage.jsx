import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  HelpCircle,
  Volume2,
  VolumeX,
  CheckSquare,
  FileText,
  Mic,
  ExternalLink,
  PhoneCall,
  CheckCircle2,
  RefreshCw,
  ShieldAlert,
  MessageSquarePlus,
  Database,
  ThumbsUp,
} from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';
import { useVoice } from '../context/VoiceContext';
import { voteCaseHelpfulApi } from '../services/api';
import { detectSensitiveInput } from '../data/mockAnalysis';
import MiniVoiceInput from '../components/MiniVoiceInput';
import IndicatorResultsCard from '../components/IndicatorResultsCard';

export default function AnalysisResultsPage() {
  const {
    language,
    setLanguage,
    t,
    currentAnalysis,
    incidentAssessment,
    runIncidentAssessment,
    clarificationAnswers,
    setQuestionAnswer,
    extraNote,
    setExtraNote,
    clarificationSummary,
    clarificationTips,
    clarificationSensitive,
    submitClarification,
    isClarifying,
  } = useAlertMitra();

  const {
    speak,
    stop: stopSpeaking,
    isSpeaking,
    autoSpeak,
    activeEngineLabel,
    setAgentStatus,
  } = useVoice();

  const [votedIds, setVotedIds] = useState({});
  const lastAutoSpokenAnalysisIdRef = useRef(null);
  const lastAutoSpokenClarifyRef = useRef(null);

  // Auto-speak new analysis explanation + first question (never repeats on re-render)
  useEffect(() => {
    if (!currentAnalysis || !autoSpeak) return;
    const key = `${currentAnalysis.id}-${language}`;
    if (lastAutoSpokenAnalysisIdRef.current === key) return;
    lastAutoSpokenAnalysisIdRef.current = key;

    const firstQ = currentAnalysis.clarificationQuestions?.[0];
    const firstQText =
      typeof firstQ === 'string'
        ? firstQ
        : firstQ?.question?.[language] || firstQ?.question?.te || '';

    const fullText = [
      currentAnalysis.category?.[language],
      currentAnalysis.explanation?.[language],
      firstQText
        ? language === 'te'
          ? `మొదటి ప్రశ్న: ${firstQText}`
          : `First question: ${firstQText}`
        : '',
    ]
      .filter(Boolean)
      .join('. ');

    speak(fullText, { lang: language });
  }, [currentAnalysis, language, autoSpeak, speak]);

  // Auto-speak updated guidance after clarification answers are submitted
  useEffect(() => {
    if (!clarificationSummary || !autoSpeak) return;
    const text = clarificationSummary[language] || clarificationSummary.te || '';
    const key = `${language}-${text.slice(0, 60)}`;
    if (!text || lastAutoSpokenClarifyRef.current === key) return;
    lastAutoSpokenClarifyRef.current = key;

    const tips = (clarificationTips?.[language] || []).slice(0, 2).join('. ');
    speak(`${text}${tips ? `. ${tips}` : ''}`, { lang: language });
  }, [clarificationSummary, clarificationTips, language, autoSpeak, speak]);

  if (!currentAnalysis) {
    return (
      <div className="card card-elevated" style={{ textAlign: 'center', padding: '2.5rem 1.25rem' }}>
        <Mic size={40} color="var(--color-primary)" style={{ marginBottom: '0.75rem' }} />
        <h1 className="page-title" style={{ fontSize: '1.5rem' }}>
          {t.results.noResultTitle}
        </h1>
        <p className="text-muted" style={{ maxWidth: '46ch', margin: '0 auto 1.25rem' }}>
          {t.results.noResultBody}
        </p>
        <Link to="/assistant" className="btn btn-primary btn-lg">
          {t.results.goToAssistant}
        </Link>
      </div>
    );
  }

  // Output stays Telugu-first and easy to understand for everyone
  const displayLang = language;

  const urgencyMap = {
    high: { label: t.results.urgencyHigh, badgeClass: 'badge-danger' },
    medium: { label: t.results.urgencyMedium, badgeClass: 'badge-warning' },
    low: { label: t.results.urgencyLow, badgeClass: 'badge-blue' },
  };
  const urgencyInfo = urgencyMap[currentAnalysis.urgency] || urgencyMap.low;

  const handleToggleSpeak = () => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }

    const summaryText = clarificationSummary
      ? ` ${clarificationSummary[displayLang]}`
      : '';
    const textToRead = `${currentAnalysis.category[displayLang]}. ${currentAnalysis.explanation[displayLang]}.${summaryText} ${currentAnalysis.verifiedInfo[displayLang]}`;
    speak(textToRead, { lang: displayLang, force: true });
  };

  const questions = currentAnalysis.clarificationQuestions || [];
  const hasAnyAnswer =
    Object.values(clarificationAnswers).some((val) => (val || '').trim().length > 0) ||
    extraNote.trim().length > 0;

  const liveSensitiveInFollowup =
    clarificationSensitive ||
    detectSensitiveInput(
      `${Object.values(clarificationAnswers).join(' ')} ${extraNote}`
    );

  const officialLinks = currentAnalysis.officialLinks || [];

  const quickChips = [
    { value: 'yes', label: displayLang === 'te' ? 'అవును' : 'Yes' },
    { value: 'no', label: displayLang === 'te' ? 'కాదు' : 'No' },
    { value: 'unsure', label: displayLang === 'te' ? 'తెలియదు' : 'Not Sure' },
  ];

  return (
    <div>
      <header className="page-header">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div>
            <h1 className="page-title">{t.results.title}</h1>
            <p className="page-subtitle">{t.results.subtitle}</p>
          </div>
          {displayLang !== 'te' && (
            <button
              type="button"
              className="btn btn-teal"
              onClick={() => setLanguage('te')}
            >
              తెలుగులో చదవండి (Simple Telugu)
            </button>
          )}
        </div>
      </header>

      {/* Summary Banner */}
      <section className="card card-elevated mb-3">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ flex: 1, minWidth: '240px' }}>
            <div className="text-xs text-muted" style={{ fontWeight: 700, marginBottom: '0.25rem' }}>
              {t.results.categoryLabel}
            </div>
            <h2 style={{ fontSize: '1.35rem', color: 'var(--color-primary-dark)' }}>
              {currentAnalysis.category[displayLang]}
            </h2>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.65rem' }}>
              <span className={`badge ${urgencyInfo.badgeClass}`}>
                {t.results.urgencyLabel}: {urgencyInfo.label}
              </span>
              {currentAnalysis.isMock ? (
                <span className="badge badge-ai">
                  Mock Mode • {currentAnalysis.provider || 'knowledge-agent'}
                </span>
              ) : (
                <span className="badge badge-verified">
                  AI Provider • {currentAnalysis.provider}
                </span>
              )}
              {typeof currentAnalysis.confidence === 'number' && (
                <span className="badge badge-teal">
                  {displayLang === 'te' ? 'అంచనా:' : 'Match:'} {Math.round(currentAnalysis.confidence * 100)}%
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.4rem' }}>
            <button
              type="button"
              className={`btn ${isSpeaking ? 'btn-danger' : 'btn-teal'}`}
              onClick={handleToggleSpeak}
            >
              {isSpeaking ? <VolumeX size={18} /> : <Volume2 size={18} />}
              <span>{isSpeaking ? t.results.stopAudio : t.results.readAloud}</span>
            </button>
            {activeEngineLabel && <span className="text-xs text-muted">{activeEngineLabel}</span>}
          </div>
        </div>

        <div className="card mt-2" style={{ background: 'var(--color-surface-alt)', padding: '0.85rem 1rem' }}>
          <div className="text-xs text-muted" style={{ fontWeight: 700, marginBottom: '0.2rem' }}>
            {t.report.userDescLabel}
          </div>
          <p style={{ margin: 0, fontSize: '0.95rem' }}>{currentAnalysis.inputText}</p>
        </div>
      </section>

      {/* INTERACTIVE Open-Ended Clarification Questions (Quick buttons OR Text OR Voice!) */}
      <section className="card card-teal mb-3" style={{ borderWidth: '2px' }}>
        <h3 style={{ fontSize: '1.18rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <HelpCircle size={22} color="var(--color-teal-dark)" />
          <span>
            {displayLang === 'te'
              ? 'మీ సమస్యను పూర్తిగా అర్థం చేసుకోవడానికి కొన్ని సులభమైన ప్రశ్నలు'
              : 'A Few Simple Questions to Help You Better'}
          </span>
        </h3>
        <p className="text-sm text-muted mb-2">
          {displayLang === 'te'
            ? 'అవును/కాదు బటన్ నొక్కవచ్చు, లేదా కింద బాక్స్‌లో మీ సొంత మాటలలో తెలుగు/ఇంగ్లీష్‌లో టైప్ చేయవచ్చు, లేదా "మాట్లాడండి" నొక్కి వాయిస్‌లో చెప్పవచ్చు! (OTP, PIN, పాస్‌వర్డ్ ఎప్పుడూ చెప్పవద్దు.)'
            : 'Tap Yes/No/Not Sure, OR type any answer in your own words (Telugu or English), OR tap "Speak" to answer by voice! (Never share OTPs, PINs, or passwords.)'}
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {questions.map((q, idx) => {
            const qId = q.id || `q-${idx}`;
            const qText = typeof q === 'string' ? q : q.question?.[displayLang] || q.question?.te || q.question?.en;
            const currentVal = clarificationAnswers[qId] || '';

            return (
              <div key={qId} className="card" style={{ padding: '1rem' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '0.5rem',
                    marginBottom: '0.55rem',
                  }}
                >
                  <p style={{ fontWeight: 700, margin: 0, fontSize: '0.98rem' }}>
                    {idx + 1}. {qText}
                  </p>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '0.28rem 0.6rem', fontSize: '0.78rem', flexShrink: 0 }}
                    onClick={() => speak(qText, { lang: displayLang, force: true })}
                    aria-label={displayLang === 'te' ? 'ఈ ప్రశ్నను వినండి' : 'Hear this question'}
                  >
                    <Volume2 size={14} />
                    <span>{displayLang === 'te' ? 'వినండి' : 'Hear'}</span>
                  </button>
                </div>

                {/* Optional quick chips for fast mobile tapping */}
                <div className="btn-row mb-2">
                  {quickChips.map((opt) => {
                    const isExact = currentVal.trim().toLowerCase() === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        className={`btn ${
                          isExact
                            ? opt.value === 'yes'
                              ? 'btn-danger'
                              : opt.value === 'no'
                              ? 'btn-teal'
                              : 'btn-primary'
                            : 'btn-outline'
                        }`}
                        style={{ padding: '0.38rem 0.85rem', fontSize: '0.84rem' }}
                        onClick={() => setQuestionAnswer(qId, opt.value)}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Free-form answer input + inline Voice Mic button */}
                <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <input
                    type="text"
                    className="input"
                    style={{ flex: 1, minWidth: '210px' }}
                    value={currentVal}
                    onChange={(e) => setQuestionAnswer(qId, e.target.value)}
                    placeholder={
                      displayLang === 'te'
                        ? 'లేదా మీ సొంత మాటలలో ఇక్కడ రాయండి / మాట్లాడండి...'
                        : 'Or type / speak anything in Telugu or English...'
                    }
                  />
                  <MiniVoiceInput
                    language={displayLang}
                    currentValue={currentVal}
                    onTranscript={(spoken) => setQuestionAnswer(qId, spoken)}
                  />
                </div>
              </div>
            );
          })}

          {/* Open-ended extra details box (text or voice!) */}
          <div className="card" style={{ padding: '1rem', borderStyle: 'dashed', borderColor: 'var(--color-teal)' }}>
            <label
              htmlFor="extra-followup-note"
              className="field-label"
              style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}
            >
              <MessageSquarePlus size={18} color="var(--color-teal-dark)" />
              <span>
                {displayLang === 'te'
                  ? 'ఇంకా ఏమైనా చెప్పాలా? (ఎంత మొత్తం, ఏ యాప్ — PhonePe/GPay/బ్యాంక్, వారు ఏం అడిగారు మొదలైనవి)'
                  : 'Anything else to tell us? (amount, app like PhonePe/GPay/Bank, what they asked, etc.)'}
              </span>
            </label>
            <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <textarea
                id="extra-followup-note"
                className="textarea"
                rows={2}
                style={{ flex: 1, minWidth: '220px', minHeight: '74px' }}
                value={extraNote}
                onChange={(e) => setExtraNote(e.target.value)}
                placeholder={
                  displayLang === 'te'
                    ? 'ఉదాహరణ: "నా PhonePe నుండి 5,000 రూపాయలు కట్ అయ్యాయి, వాళ్ళు మళ్ళీ కాల్ చేస్తున్నారు..."'
                    : 'Example: "Rs 5,000 was cut from my PhonePe and they are still calling me..."'
                }
              />
              <MiniVoiceInput
                language={displayLang}
                currentValue={extraNote}
                onTranscript={(spoken) => setExtraNote(spoken)}
              />
            </div>
          </div>
        </div>

        {liveSensitiveInFollowup && (
          <div className="alert alert-danger mt-2" role="alert">
            <ShieldAlert size={20} className="alert-icon" />
            <div>
              <strong>{t.assistant.sensitiveWarningTitle}:</strong>{' '}
              {t.assistant.sensitiveWarningBody}
            </div>
          </div>
        )}

        <div className="btn-row mt-2">
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={!hasAnyAnswer || isClarifying}
            onClick={async () => {
              stopSpeaking();
              setAgentStatus('thinking');
              await submitClarification();
              setAgentStatus('idle');
            }}
          >
            <RefreshCw size={18} />
            <span>
              {isClarifying
                ? displayLang === 'te'
                  ? 'సమాచారం పరిశీలిస్తోంది...'
                  : 'Updating...'
                : displayLang === 'te'
                ? 'నా సమాధానాల ఆధారంగా సూచనలు ఇవ్వండి'
                : 'Get Updated Guidance From My Answers'}
            </span>
          </button>
        </div>

        {clarificationSummary && (
          <div className="alert alert-success mt-2" role="status" style={{ flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'flex-start' }}>
              <CheckCircle2 size={20} className="alert-icon" />
              <strong style={{ fontSize: '0.98rem' }}>
                {clarificationSummary[displayLang] || clarificationSummary.te}
              </strong>
            </div>

            {clarificationTips?.[displayLang]?.length > 0 && (
              <ul className="clean-list" style={{ marginBottom: 0, paddingLeft: '1.6rem' }}>
                {clarificationTips[displayLang].map((tip) => (
                  <li key={tip} className="text-sm">
                    {tip}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Phase 5: Multi-Factor Incident Assessment (12 Cybercrime Categories) */}
      {incidentAssessment && (
        <section className="card card-elevated mb-3" style={{ border: '2px solid var(--color-primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.65rem' }}>
            <div>
              <span className="badge badge-blue mb-1">
                {displayLang === 'te' ? 'బహుళ-అంశాల సంఘటన విశ్లేషణ (12 వర్గాలు)' : 'Multi-Factor Incident Assessment (12 Categories)'}
              </span>
              <h2 style={{ fontSize: '1.28rem', margin: '0.25rem 0', color: 'var(--color-primary-dark)' }}>
                {incidentAssessment.category_label?.[displayLang]}
              </h2>
              {incidentAssessment.secondary_categories?.length > 0 && (
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.4rem' }}>
                  <span className="text-xs text-muted">{displayLang === 'te' ? 'ఇతర సంబంధిత వర్గాలు:' : 'Also possible:'}</span>
                  {incidentAssessment.secondary_categories.map((sc) => (
                    <span key={sc.id} className="badge badge-teal" style={{ fontSize: '0.72rem' }}>
                      {sc.label?.[displayLang]}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '0.35rem 0.75rem', fontSize: '0.82rem' }}
              onClick={() => runIncidentAssessment()}
            >
              <RefreshCw size={14} />
              <span>{displayLang === 'te' ? 'మళ్ళీ విశ్లేషించు' : 'Re-run Assessment'}</span>
            </button>
          </div>

          <p className="text-sm" style={{ marginBottom: '0.85rem' }}>
            <strong>{displayLang === 'te' ? 'అత్యవసరత కారణం:' : 'Urgency Reason:'}</strong>{' '}
            {incidentAssessment.urgency_reason?.[displayLang]}
          </p>

          <div className="grid grid-3">
            <div className="card" style={{ padding: '0.9rem', background: 'var(--color-surface-alt)' }}>
              <strong style={{ fontSize: '0.9rem', display: 'block', marginBottom: '0.35rem' }}>
                {displayLang === 'te' ? 'పరిగణించిన అంశాలు' : 'Factors Considered'}
              </strong>
              <ul className="clean-list" style={{ marginBottom: 0 }}>
                {(incidentAssessment.factors_considered?.[displayLang] || []).map((f) => (
                  <li key={f} className="text-xs">{f}</li>
                ))}
              </ul>
            </div>

            <div className="card" style={{ padding: '0.9rem', background: 'var(--color-success-bg)' }}>
              <strong style={{ fontSize: '0.9rem', display: 'block', marginBottom: '0.35rem', color: 'var(--color-success)' }}>
                {displayLang === 'te' ? 'లభ్యమైన ఆధారాలు' : 'Evidence Available'}
              </strong>
              {(incidentAssessment.evidence_available?.[displayLang] || []).length > 0 ? (
                <ul className="clean-list" style={{ marginBottom: 0 }}>
                  {incidentAssessment.evidence_available[displayLang].map((e) => (
                    <li key={e} className="text-xs">{e}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted" style={{ margin: 0 }}>
                  {displayLang === 'te' ? 'ఇంకా ఆధారాలు జోడించలేదు.' : 'None recorded yet.'}
                </p>
              )}
            </div>

            <div className="card" style={{ padding: '0.9rem', background: 'var(--color-warning-bg)' }}>
              <strong style={{ fontSize: '0.9rem', display: 'block', marginBottom: '0.35rem', color: 'var(--color-warning)' }}>
                {displayLang === 'te' ? 'ఇంకా కావాల్సిన వివరాలు' : 'Missing Information'}
              </strong>
              {(incidentAssessment.missing_information?.[displayLang] || []).length > 0 ? (
                <ul className="clean-list" style={{ marginBottom: 0 }}>
                  {incidentAssessment.missing_information[displayLang].map((m) => (
                    <li key={m} className="text-xs">{m}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs" style={{ margin: 0 }}>
                  {displayLang === 'te' ? 'ప్రధాన వివరాలు అన్నీ ఉన్నాయి!' : 'All key details are captured!'}
                </p>
              )}
            </div>
          </div>

          <div className="mt-2">
            <IndicatorResultsCard data={incidentAssessment.indicator_analysis} />
          </div>
        </section>
      )}

      {/* Clearly Distinguish AI Explanation vs Verified Official Info */}
      <div className="grid grid-2 mb-3">
        <section className="card card-blue">
          <span className="badge badge-ai mb-2">
            <Sparkles size={14} />
            <span>{t.results.aiBadge}</span>
          </span>
          <p style={{ margin: 0 }}>{currentAnalysis.explanation[displayLang]}</p>
        </section>

        <section className="card card-success">
          <span className="badge badge-verified mb-2">
            <ShieldCheck size={14} />
            <span>{t.results.verifiedBadge}</span>
          </span>
          <p style={{ margin: 0 }}>{currentAnalysis.verifiedInfo[displayLang]}</p>
        </section>
      </div>

      {/* Warning Signs */}
      <section className="card mb-3">
        <h3 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <AlertTriangle size={20} color="var(--color-warning)" />
          <span>{t.results.warningSignsTitle}</span>
        </h3>
        <ul className="clean-list" style={{ marginBottom: 0 }}>
          {currentAnalysis.warningSigns[displayLang].map((item) => (
            <li key={item} className="text-sm">
              {item}
            </li>
          ))}
        </ul>
      </section>

      {/* VERIFIED OFFICIAL LINKS TO CONTACT DIRECTLY */}
      {officialLinks.length > 0 && (
        <section className="card card-blue mb-3">
          <h3 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ExternalLink size={20} color="var(--color-primary)" />
            <span>
              {displayLang === 'te'
                ? 'సంప్రదించడానికి ధృవీకరించిన అధికారిక లింక్‌లు (మీరే తెరవండి)'
                : 'Verified Official Links & Helplines (User-Initiated)'}
            </span>
          </h3>
          <p className="text-xs text-muted mb-2">
            {displayLang === 'te'
              ? 'AlertMitra స్వయంగా ఎవరినీ సంప్రదించదు. అవసరమైన అధికారిక పోర్టల్ లేదా నంబర్‌ను కింద నేరుగా తెరవండి.'
              : 'AlertMitra never contacts authorities automatically. Click any verified portal or helpline below to act directly.'}
          </p>

          <div className="grid grid-2">
            {officialLinks.map((link) => (
              <div
                key={link.id}
                className="card"
                style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', padding: '1rem' }}
              >
                <strong style={{ color: 'var(--color-primary-dark)', fontSize: '0.96rem' }}>
                  {link.label[displayLang]}
                </strong>
                <p className="text-muted text-sm" style={{ flex: 1, marginBottom: 0 }}>
                  {link.desc[displayLang]}
                </p>
                {link.type === 'phone' ? (
                  <a href={link.url} className="btn btn-danger">
                    <PhoneCall size={16} />
                    <span>{link.display}</span>
                  </a>
                ) : (
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary"
                  >
                    <ExternalLink size={16} />
                    <span>{link.display}</span>
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Similar Past Anonymized Cases from SQLite Database */}
      {currentAnalysis.similarCases?.length > 0 && (
        <section className="card mb-3">
          <h3 style={{ fontSize: '1.08rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Database size={19} color="var(--color-primary)" />
            <span>
              {displayLang === 'te'
                ? 'గతంలో ఇదే రకమైన సురక్షిత ఉదాహరణలు (డేటాబేస్ నుండి)'
                : 'Similar Past Anonymized Cases (From Local Database)'}
            </span>
          </h3>
          <p className="text-xs text-muted mb-2">
            {displayLang === 'te'
              ? 'గోప్యత కోసం OTP/నంబర్లు ఆటోమేటిక్‌గా తొలగించి సేవ్ చేసిన సమస్యలు మాత్రమే ఇక్కడ కనిపిస్తాయి.'
              : 'All secrets, phone numbers, and IDs are automatically redacted before saving.'}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {currentAnalysis.similarCases.map((sc) => (
              <div
                key={sc.id}
                className="card"
                style={{
                  padding: '0.85rem 1rem',
                  background: 'var(--color-surface-alt)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: '210px' }}>
                  <p style={{ margin: '0 0 0.25rem', fontSize: '0.92rem', fontWeight: 600 }}>
                    {sc.redacted_problem}
                  </p>
                  {sc.followup_summary && (
                    <p className="text-xs text-muted" style={{ margin: 0 }}>
                      {sc.followup_summary}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={Boolean(votedIds[sc.id])}
                  style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}
                  onClick={async () => {
                    try {
                      await voteCaseHelpfulApi(sc.id);
                      setVotedIds((prev) => ({ ...prev, [sc.id]: true }));
                    } catch {
                      // ignore
                    }
                  }}
                >
                  <ThumbsUp size={14} />
                  <span>
                    {votedIds[sc.id]
                      ? displayLang === 'te'
                        ? 'సహాయపడింది ✓'
                        : 'Helpful ✓'
                      : `${displayLang === 'te' ? 'సహాయపడింది' : 'Helpful'} (${sc.helpful_votes || 0})`}
                  </span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Mandatory Short Disclaimer */}
      <div className="alert alert-warning mb-3" role="note">
        <AlertTriangle size={18} className="alert-icon" />
        <span className="text-sm">{t.results.disclaimerShort}</span>
      </div>

      {/* Next Step CTAs */}
      <div className="btn-row">
        <Link to="/checklist" className="btn btn-primary btn-lg">
          <CheckSquare size={19} />
          <span>{t.results.nextStepsBtn}</span>
        </Link>
        <Link to="/report" className="btn btn-outline btn-lg">
          <FileText size={19} />
          <span>{t.results.reportBtn}</span>
        </Link>
      </div>
    </div>
  );
}

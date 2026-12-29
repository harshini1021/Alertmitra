import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bot,
  Send,
  Volume2,
  SkipForward,
  RotateCcw,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';
import { useVoice } from '../context/VoiceContext';
import { startInterviewApi, advanceInterviewApi } from '../services/api';
import { detectSensitiveInput } from '../data/mockAnalysis';
import MiniVoiceInput from './MiniVoiceInput';

/**
 * Module 1: Adaptive Voice Interview Agent UI
 * - Asks ONE contextual question at a time based on previous answers
 * - Automatically speaks every question and urgent alert via Sarvam Bulbul (VoiceContext)
 * - Supports quick chips, free-form Telugu/English text, OR Sarvam Saaras voice replies
 */
export default function AdaptiveInterviewPanel() {
  const {
    language,
    t,
    draftText,
    setDraftText,
    setInterviewFacts,
    runAnalysis,
  } = useAlertMitra();
  const { speak, stop: stopSpeaking, setAgentStatus, isSpeaking, agentStatus } = useVoice();
  const navigate = useNavigate();

  const isTe = language === 'te';

  const [sessionState, setSessionState] = useState(null);
  const [messages, setMessages] = useState([]); // [{ role: 'ai' | 'user', text: string, alert?: bool }]
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [completed, setCompleted] = useState(false);
  const [questionNumber, setQuestionNumber] = useState(0);
  const [maxQuestions, setMaxQuestions] = useState(7);
  const [compiledText, setCompiledText] = useState('');
  const [answerDraft, setAnswerDraft] = useState('');
  const [initialSeed, setInitialSeed] = useState(draftText || '');
  const [immediateAlert, setImmediateAlert] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const lastSpokenLangRef = useRef(language);

  // Re-speak the current active question automatically if the user switches Telugu <-> English!
  useEffect(() => {
    if (!sessionState || completed || !currentQuestion) {
      lastSpokenLangRef.current = language;
      return;
    }
    if (lastSpokenLangRef.current === language) return;
    lastSpokenLangRef.current = language;
    const qText = currentQuestion.question?.[language] || currentQuestion.question?.en || '';
    if (qText) {
      speak(qText, { lang: language, force: false });
    }
  }, [language, sessionState, completed, currentQuestion, speak]);

  const hasSensitive = detectSensitiveInput(
    sessionState ? answerDraft : initialSeed
  );

  const handleStart = async (e) => {
    if (e) e.preventDefault();
    if (!initialSeed.trim() || initialSeed.trim().length < 3) {
      setErrorMsg(
        isTe
          ? 'దయచేసి ముందుగా మీ సమస్యను మాట్లాడి లేదా టైప్ చేసి చెప్పండి (అప్పుడే AI సరైన ప్రశ్నలు అడగగలదు).'
          : 'Please describe what happened first (by speaking or typing) so the AI can ask only relevant questions.'
      );
      return;
    }
    stopSpeaking();
    setErrorMsg('');
    setIsBusy(true);
    setAgentStatus('thinking');

    try {
      const res = await startInterviewApi({
        initialText: initialSeed.trim(),
        language,
      });
      setSessionState(res.state);
      setCurrentQuestion(res.next_question);
      setCompleted(Boolean(res.completed));
      setQuestionNumber(res.question_number || 0);
      setMaxQuestions(res.max_questions || 7);
      setCompiledText(res.compiled_text || initialSeed.trim());
      setImmediateAlert(res.immediate_alert || null);
      setInterviewFacts(res.state?.facts || {});

      const initialMsgs = [];
      if (initialSeed.trim()) {
        initialMsgs.push({ role: 'user', text: initialSeed.trim() });
      }
      if (res.immediate_alert) {
        initialMsgs.push({
          role: 'ai',
          bilingual: res.immediate_alert,
          text: res.immediate_alert[language] || res.immediate_alert.te,
          isAlert: true,
        });
      }
      if (res.assistant_message) {
        initialMsgs.push({
          role: 'ai',
          bilingual: res.assistant_message,
          text: res.assistant_message[language] || res.assistant_message.te,
        });
      }
      setMessages(initialMsgs);
      setAnswerDraft('');
      lastSpokenLangRef.current = language;

      const aiMsg = res.assistant_message?.[language] || res.assistant_message?.te || '';
      const spokenText = [
        res.immediate_alert?.[language],
        aiMsg,
      ]
        .filter(Boolean)
        .join('. ');
      setAgentStatus('idle');
      if (spokenText) {
        speak(spokenText, { lang: language, force: false });
      }
    } catch {
      setAgentStatus('idle');
      setErrorMsg(
        isTe
          ? 'బ్యాకెండ్ సర్వర్‌కు కనెక్ట్ అవ్వలేదు. FastAPI నడుస్తోందని నిర్ధారించుకోండి.'
          : 'Could not reach the backend interview agent. Please confirm FastAPI is running.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleSendAnswer = async (explicitAnswer = null, skip = false) => {
    if (!sessionState) return;
    const textToSend = (explicitAnswer !== null ? explicitAnswer : answerDraft).trim();
    if (!skip && !textToSend) return;

    stopSpeaking();
    setErrorMsg('');
    setIsBusy(true);
    setAgentStatus('thinking');

    if (!skip && textToSend) {
      setMessages((prev) => [...prev, { role: 'user', text: textToSend }]);
    } else if (skip) {
      setMessages((prev) => [
        ...prev,
        { role: 'user', text: isTe ? '(ఈ ప్రశ్నను వదిలేశారు)' : '(Skipped this question)' },
      ]);
    }
    setAnswerDraft('');

    try {
      const res = await advanceInterviewApi({
        state: sessionState,
        answer: textToSend,
        language,
        skip,
      });

      setSessionState(res.state);
      setCurrentQuestion(res.next_question);
      setCompleted(Boolean(res.completed));
      setQuestionNumber(res.question_number || 0);
      setMaxQuestions(res.max_questions || 7);
      setCompiledText(res.compiled_text || '');
      setInterviewFacts(res.state?.facts || {});
      if (res.immediate_alert) {
        setImmediateAlert(res.immediate_alert);
      }

      if (res.assistant_message) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'ai',
            bilingual: res.assistant_message,
            text: res.assistant_message[language] || res.assistant_message.te,
            isAlert: Boolean(res.immediate_alert),
          },
        ]);
      }

      lastSpokenLangRef.current = language;
      const aiMsg = res.assistant_message?.[language] || res.assistant_message?.te || '';
      setAgentStatus('idle');
      if (aiMsg) {
        speak(aiMsg, { lang: language, force: false });
      }
    } catch {
      setAgentStatus('idle');
      setErrorMsg(
        isTe
          ? 'సమాధానాన్ని ప్రాసెస్ చేయడంలో సమస్య వచ్చింది. దయచేసి మళ్ళీ ప్రయత్నించండి.'
          : 'Could not process that answer. Please try again.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleAnalyzeInterview = async () => {
    const finalPayload = compiledText.trim() || initialSeed.trim();
    if (!finalPayload) return;
    stopSpeaking();
    setAgentStatus('thinking');
    setDraftText(finalPayload);
    await runAnalysis(finalPayload, 'voice');
    setAgentStatus('idle');
    navigate('/results');
  };

  const handleGoToScamDetails = () => {
    const finalPayload = compiledText.trim() || initialSeed.trim();
    stopSpeaking();
    if (finalPayload) {
      setDraftText(finalPayload);
    }
    navigate('/details');
  };

  const handleRestart = () => {
    stopSpeaking();
    setSessionState(null);
    setMessages([]);
    setCurrentQuestion(null);
    setCompleted(false);
    setQuestionNumber(0);
    setCompiledText('');
    setAnswerDraft('');
    setImmediateAlert(null);
    setErrorMsg('');
    setInterviewFacts({});
  };

  const progressPct = maxQuestions
    ? Math.min(100, Math.round((questionNumber / maxQuestions) * 100))
    : 0;

  // Step 0: Before interview starts
  if (!sessionState) {
    return (
      <section className="card card-elevated card-teal" style={{ borderWidth: '2px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.5rem' }}>
          <Bot size={26} color="var(--color-teal-dark)" />
          <h2 style={{ margin: 0, fontSize: '1.28rem', color: 'var(--color-primary-dark)' }}>
            {isTe
              ? 'అడాప్టివ్ వాయిస్ ఇంటర్వ్యూ (మీ పరిస్థితిని అడిగి తెలుసుకునే AI ఏజెంట్)'
              : 'Adaptive Voice Interview (Proactive AI Agent)'}
          </h2>
        </div>

        <p className="text-sm text-muted mb-2">
          {isTe
            ? 'ఇది సాధారణ చాట్‌బాట్ కాదు — మీకు జరిగిన దాన్ని బట్టి ఒకేసారి ఒక సులభమైన ప్రశ్న అడిగి, ప్రతి ప్రశ్నను తెలుగులో వినిపిస్తుంది. మీరు మాట్లాడి, టైప్ చేసి లేదా బటన్ నొక్కి సమాధానం చెప్పవచ్చు.'
            : 'AlertMitra guides you proactively: it asks one relevant question at a time based on your answers, speaks every question aloud, and reacts urgently if money was lost or OTP/PIN was shared.'}
        </p>

        <form onSubmit={handleStart}>
          <label htmlFor="interview-seed" className="field-label">
            {isTe
              ? 'మీ సమస్య ఏమిటో చెప్పండి (తప్పనిసరి — మాట్లాడండి లేదా టైప్ చేయండి)'
              : 'Describe what happened (required — speak or type below)'}
          </label>
          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <textarea
              id="interview-seed"
              className="textarea"
              rows={3}
              style={{ flex: 1, minWidth: '240px', minHeight: '84px' }}
              value={initialSeed}
              onChange={(e) => setInitialSeed(e.target.value)}
              placeholder={
                isTe
                  ? 'ఉదాహరణ: "ఒకరు బ్యాంక్ నుండి కాల్ చేసి నా OTP అడిగారు..."'
                  : 'Example: "Someone called claiming to be from my bank and asked for OTP..."'
              }
            />
            <MiniVoiceInput
              language={language}
              currentValue={initialSeed}
              onTranscript={(spoken) => setInitialSeed(spoken)}
            />
          </div>

          {hasSensitive && (
            <div className="alert alert-danger mt-2" role="alert">
              <ShieldAlert size={19} className="alert-icon" />
              <div>
                <strong>{t.assistant.sensitiveWarningTitle}:</strong>{' '}
                {t.assistant.sensitiveWarningBody}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="alert alert-danger mt-2" role="alert">
              <AlertTriangle size={18} className="alert-icon" />
              <span className="text-sm">{errorMsg}</span>
            </div>
          )}

          <div className="btn-row mt-2">
            <button type="submit" className="btn btn-primary btn-lg" disabled={isBusy}>
              <Sparkles size={19} />
              <span>
                {isBusy
                  ? isTe
                    ? 'ప్రారంభిస్తోంది...'
                    : 'Starting...'
                  : isTe
                  ? 'సహాయం ప్రారంభించండి (AI ప్రశ్నలు అడుగుతుంది)'
                  : 'Start (AI Will Ask Next Questions)'}
              </span>
            </button>
            <button
              type="button"
              className="btn btn-outline btn-lg"
              disabled={!initialSeed.trim()}
              onClick={() => {
                setDraftText(initialSeed.trim());
                navigate('/details');
              }}
            >
              <span>{isTe ? 'నేరుగా వివరాల పేజీకి వెళ్లండి' : 'Skip to Details'}</span>
            </button>
          </div>

          {/* Quick Sample Examples */}
          <div className="mt-3">
            <h3 style={{ fontSize: '0.94rem', marginBottom: '0.5rem' }}>
              {t.assistant.sampleTitle}
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {Object.entries(t.scenarios).map(([key, sc]) => (
                <button
                  key={key}
                  type="button"
                  className="btn btn-outline"
                  style={{ justifyContent: 'flex-start', textAlign: 'left', fontWeight: 600 }}
                  onClick={() => setInitialSeed(sc.samplePrompt)}
                >
                  <span className="badge badge-teal" style={{ flexShrink: 0 }}>
                    {sc.title}
                  </span>
                  <span
                    className="text-sm text-muted"
                    style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                  >
                    {sc.samplePrompt}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </form>
      </section>
    );
  }

  // Active conversational interview
  return (
    <section className="card card-elevated" style={{ border: '2px solid var(--color-teal)' }}>
      {/* Header + Progress */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.6rem',
          marginBottom: '0.65rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Bot size={22} color="var(--color-teal-dark)" />
          <strong style={{ fontSize: '1.08rem', color: 'var(--color-primary-dark)' }}>
            {completed
              ? isTe
                ? 'ఇంటర్వ్యూ పూర్తయింది!'
                : 'Interview Complete!'
              : isTe
              ? `ప్రశ్న ${questionNumber} / గరిష్టంగా ${maxQuestions}`
              : `Question ${questionNumber} of up to ${maxQuestions}`}
          </strong>
        </div>

        <button type="button" className="btn btn-outline" onClick={handleRestart} style={{ padding: '0.35rem 0.75rem', fontSize: '0.82rem' }}>
          <RotateCcw size={14} />
          <span>{isTe ? 'మళ్ళీ మొదలుపెట్టండి' : 'Restart'}</span>
        </button>
      </div>

      <div className="progress-track mb-2" aria-label="Interview progress">
        <div className="progress-fill" style={{ width: `${completed ? 100 : progressPct}%` }} />
      </div>

      {/* Urgent Protective Alert (triggered immediately when OTP/app/money loss confirmed) */}
      {immediateAlert && (
        <div className="alert alert-danger mb-2" role="alert">
          <AlertTriangle size={20} className="alert-icon" />
          <div style={{ flex: 1 }}>
            <strong>{immediateAlert[language] || immediateAlert.te}</strong>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.25rem 0.55rem', fontSize: '0.78rem', flexShrink: 0 }}
            onClick={() => speak(immediateAlert[language] || immediateAlert.te, { lang: language, force: true })}
          >
            <Volume2 size={14} />
          </button>
        </div>
      )}

      {/* Conversation History Bubbles */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.6rem',
          maxHeight: '340px',
          overflowY: 'auto',
          padding: '0.75rem',
          background: 'var(--color-surface-alt)',
          borderRadius: 'var(--radius-sm)',
          marginBottom: '1rem',
        }}
      >
        {messages.map((msg, idx) => {
          const displayMsg =
            msg.role === 'ai' && msg.bilingual
              ? msg.bilingual[language] || msg.bilingual.te || msg.text
              : msg.text;
          return (
          <div
            key={`${msg.role}-${idx}`}
            style={{
              alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '88%',
              background:
                msg.role === 'user'
                  ? 'var(--color-primary)'
                  : msg.isAlert
                  ? 'var(--color-danger-bg)'
                  : '#ffffff',
              color: msg.role === 'user' ? '#ffffff' : 'var(--color-text)',
              border:
                msg.role === 'user'
                  ? 'none'
                  : msg.isAlert
                  ? '1px solid var(--color-danger-border)'
                  : '1px solid var(--color-border)',
              borderRadius: '14px',
              padding: '0.7rem 0.9rem',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.5rem',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <p style={{ margin: 0, fontSize: '0.94rem', flex: 1 }}>{displayMsg}</p>
            {msg.role === 'ai' && (
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '0.2rem 0.45rem', fontSize: '0.74rem', flexShrink: 0 }}
                onClick={() => speak(displayMsg, { lang: language, force: true })}
                aria-label={isTe ? 'ఈ సందేశం వినండి' : 'Hear this message'}
              >
                <Volume2 size={13} />
              </button>
            )}
          </div>
          );
        })}
      </div>

      {/* Active Question Input */}
      {!completed && currentQuestion && (
        <div>
          {/* Gentle Hands-Free Voice Cue for elderly users */}
          <div
            className="text-xs mb-2"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.28rem 0.65rem',
              borderRadius: '999px',
              background: isSpeaking ? 'var(--color-teal-bg)' : 'var(--color-primary-bg)',
              color: isSpeaking ? 'var(--color-teal-dark)' : 'var(--color-primary-dark)',
              fontWeight: 600,
            }}
          >
            <Volume2 size={13} />
            <span>
              {isSpeaking
                ? isTe
                  ? 'ప్రశ్న చదువుతోంది... పూర్తయ్యాక "మాట్లాడండి" నొక్కండి'
                  : 'Speaking question... tap "Speak" when ready to answer'
                : agentStatus === 'listening'
                ? isTe
                  ? 'వినబడుతోంది... మీ జవాబును చెప్పండి'
                  : 'Listening... speak your answer clearly'
                : isTe
                ? 'మీరు మాట్లాడటానికి సిద్ధంగా ఉంది — "మాట్లాడండి" లేదా బటన్ నొక్కండి'
                : 'Ready for your answer — tap "Speak", pick a chip, or type below'}
            </span>
          </div>

          {/* Quick Reply Chips */}
          {currentQuestion.quick_replies?.length > 0 && (
            <div className="btn-row mb-2">
              {currentQuestion.quick_replies.map((chip) => (
                <button
                  key={chip.value}
                  type="button"
                  disabled={isBusy}
                  className="btn btn-outline"
                  style={{ padding: '0.45rem 0.9rem', fontSize: '0.88rem' }}
                  onClick={() => handleSendAnswer(chip.value, false)}
                >
                  {chip.label[language] || chip.label.en}
                </button>
              ))}
            </div>
          )}

          {/* Free-form Voice OR Text Reply */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendAnswer();
            }}
          >
            <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <input
                type="text"
                className="input"
                style={{ flex: 1, minWidth: '220px' }}
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                disabled={isBusy}
                placeholder={
                  isTe
                    ? 'మీ జవాబును తెలుగు/ఇంగ్లీష్‌లో టైప్ చేయండి లేదా "మాట్లాడండి" నొక్కండి...'
                    : 'Type your answer or tap "Speak" to reply by voice...'
                }
              />
              <MiniVoiceInput
                language={language}
                currentValue={answerDraft}
                disabled={isBusy}
                onTranscript={(spoken) => setAnswerDraft(spoken)}
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isBusy || !answerDraft.trim()}
              >
                <Send size={16} />
                <span>{isTe ? 'పంపండి' : 'Send'}</span>
              </button>
              <button
                type="button"
                className="btn btn-outline"
                disabled={isBusy}
                onClick={() => handleSendAnswer('', true)}
              >
                <SkipForward size={16} />
                <span>{isTe ? 'దాటవేయి' : 'Skip'}</span>
              </button>
            </div>
          </form>

          {hasSensitive && (
            <div className="alert alert-danger mt-2" role="alert">
              <ShieldAlert size={18} className="alert-icon" />
              <span className="text-sm">{t.assistant.sensitiveWarningBody}</span>
            </div>
          )}
        </div>
      )}

      {completed && (
        <div className="alert alert-success mb-2" role="status">
          <CheckCircle2 size={20} className="alert-icon" />
          <strong>
            {isTe
              ? 'అవసరమైన వివరాలు సేకరించాము! ఇప్పుడు "తదుపరి: మోస వివరాలు & తనిఖీ" నొక్కి ఇది మోసమా కాదా తనిఖీ చేయండి.'
              : 'All key interview details are collected! Click "Next: Check Scam Details & Verdict" below to verify the risk.'}
          </strong>
        </div>
      )}

      {errorMsg && (
        <div className="alert alert-danger mt-2" role="alert">
          <AlertTriangle size={18} className="alert-icon" />
          <span className="text-sm">{errorMsg}</span>
        </div>
      )}

      {/* Proceed to Scam Details (Primary) or Direct Analysis (Secondary) */}
      <div className="btn-row mt-3">
        <button
          type="button"
          className={`btn ${completed ? 'btn-teal' : 'btn-primary'} btn-lg`}
          disabled={isBusy || (!compiledText.trim() && !initialSeed.trim())}
          onClick={handleGoToScamDetails}
        >
          <span>
            {completed
              ? isTe
                ? 'తదుపరి: మోస వివరాలు & తనిఖీ'
                : 'Next: Check Scam Details & Verdict'
              : isTe
              ? 'మోస వివరాల పేజీకి వెళ్లండి'
              : 'Continue to Scam Details'}
          </span>
          <ArrowRight size={18} />
        </button>

        <button
          type="button"
          className="btn btn-outline btn-lg"
          disabled={isBusy || !compiledText.trim()}
          onClick={handleAnalyzeInterview}
        >
          <span>
            {isTe
              ? 'నేరుగా విశ్లేషణ చూడండి'
              : 'Skip to Full Analysis'}
          </span>
        </button>
      </div>
    </section>
  );
}

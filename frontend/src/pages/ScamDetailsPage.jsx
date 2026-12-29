import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Save,
  Trash2,
  ShieldAlert,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Database,
  ArrowRight,
  Volume2,
  SearchCheck,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';
import { useVoice } from '../context/VoiceContext';
import { detectSensitiveInput } from '../data/mockAnalysis';
import {
  saveIncidentApi,
  getIncidentsApi,
  deleteIncidentApi,
  deleteAllIncidentsApi,
} from '../services/api';
import MiniVoiceInput from '../components/MiniVoiceInput';
import IndicatorResultsCard from '../components/IndicatorResultsCard';

// Clean spoken phone digits (e.g., "nine eight seven..." or spaces) when user speaks a number
function cleanSpokenPhone(raw = '') {
  const digits = raw.replace(/[^\d+]/g, '');
  return digits.length >= 6 ? digits : raw;
}

export default function ScamDetailsPage() {
  const {
    language,
    interviewFacts,
    scamDetails,
    setScamDetails,
    draftText,
    runAnalysis,
    isAnalyzing,
    currentAnalysis,
    indicatorAnalysis,
    setIndicatorAnalysis,
    runIncidentAssessment,
  } = useAlertMitra();
  const { speak, stop: stopSpeaking, setAgentStatus } = useVoice();
  const navigate = useNavigate();

  const isTe = language === 'te';
  const [consent, setConsent] = useState(false);
  const [showAllFields, setShowAllFields] = useState(false);
  const [moneyLostToggle, setMoneyLostToggle] = useState(
    interviewFacts?.lost_money === 'yes' || interviewFacts?.requested_money === 'yes'
  );
  const [hasLinkToggle, setHasLinkToggle] = useState(
    interviewFacts?.sent_link === 'yes' || Boolean(interviewFacts?.link_url)
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [storedIncidents, setStoredIncidents] = useState([]);
  const [verdictResult, setVerdictResult] = useState(null);
  const introSpokenRef = useRef(false);

  // Auto-prefill fields from Phase 2 Adaptive Interview
  useEffect(() => {
    setScamDetails((prev) => ({
      ...prev,
      channel: prev.channel || interviewFacts?.channel || '',
      incident_when: prev.incident_when || interviewFacts?.incident_when || '',
      suspected_phone: prev.suspected_phone || interviewFacts?.suspected_phone || '',
      suspected_email: prev.suspected_email || interviewFacts?.email_sender || '',
      suspicious_url: prev.suspicious_url || interviewFacts?.link_url || '',
      scammer_questions: prev.scammer_questions || interviewFacts?.scammer_questions || '',
      message_text: prev.message_text || draftText || '',
    }));
    if (interviewFacts?.lost_money === 'yes' || interviewFacts?.requested_money === 'yes') {
      setMoneyLostToggle(true);
    }
    if (interviewFacts?.sent_link === 'yes' || interviewFacts?.link_url) {
      setHasLinkToggle(true);
    }
  }, [interviewFacts, draftText, setScamDetails]);

  // Speak a calm, elder-friendly welcome instruction once on opening this page
  useEffect(() => {
    if (introSpokenRef.current) return;
    introSpokenRef.current = true;
    const intro = isTe
      ? 'ఇక్కడ అవసరమైన వివరాలు మాత్రమే అడుగుతున్నాము. టైప్ చేయడం కష్టమైతే, ప్రతి బాక్స్ పక్కన ఉన్న మాట్లాడండి బటన్ నొక్కి చెప్పండి. పూర్తయ్యాక ఇది మోసమా కాదా తనిఖీ చేయండి బటన్ నొక్కండి.'
      : 'Here we only ask for the details relevant to your case. If typing is hard, tap the Speak button next to any box. Then tap Check Risk to get a clear assessment.';
    speak(intro, { lang: language, force: false });
  }, [isTe, language, speak]);

  const loadIncidents = async () => {
    try {
      const res = await getIncidentsApi(20);
      setStoredIncidents(Array.isArray(res.items) ? res.items : []);
    } catch {
      // Backend offline — ignore gracefully
    }
  };

  useEffect(() => {
    loadIncidents();
  }, []);

  const updateField = (name, value) => {
    setScamDetails((prev) => ({ ...prev, [name]: value }));
    setSavedNotice('');
  };

  // Conditional field visibility — ask phone/email/URL/loss ONLY when relevant!
  const ch = (scamDetails.channel || '').toLowerCase();
  const showPhone =
    showAllFields || ch === 'call' || ch === 'sms' || ch === 'whatsapp' || Boolean(scamDetails.suspected_phone);
  const showEmail =
    showAllFields || ch === 'email' || Boolean(scamDetails.suspected_email);
  const showUrl =
    showAllFields || hasLinkToggle || ch === 'website' || Boolean(scamDetails.suspicious_url);
  const showMessageBox =
    showAllFields || ch === 'sms' || ch === 'whatsapp' || ch === 'email' || ch === 'website' || Boolean(scamDetails.message_text);
  const showLossFields =
    showAllFields || moneyLostToggle || Boolean(scamDetails.financial_loss_amount) || Boolean(scamDetails.transaction_ref);

  const combinedFreeText = `${scamDetails.message_text} ${scamDetails.scammer_questions} ${scamDetails.notes} ${scamDetails.actions_taken}`;
  const hasSensitive = detectSensitiveInput(combinedFreeText);

  const buildCombinedDescription = () => {
    const parts = [];
    if (scamDetails.channel) parts.push(`Channel: ${scamDetails.channel}`);
    if (scamDetails.incident_when) parts.push(`When: ${scamDetails.incident_when}`);
    if (scamDetails.suspected_phone) parts.push(`Suspected phone: ${scamDetails.suspected_phone}`);
    if (scamDetails.suspected_email) parts.push(`Suspected email: ${scamDetails.suspected_email}`);
    if (scamDetails.suspicious_url) parts.push(`Suspicious URL: ${scamDetails.suspicious_url}`);
    if (scamDetails.message_text) parts.push(`Message: ${scamDetails.message_text}`);
    if (scamDetails.scammer_questions) parts.push(`Scammer asked: ${scamDetails.scammer_questions}`);
    if (scamDetails.financial_loss_amount) parts.push(`Money lost: Rs ${scamDetails.financial_loss_amount}`);
    if (scamDetails.actions_taken) parts.push(`Actions taken: ${scamDetails.actions_taken}`);
    return parts.join('\n').trim() || draftText.trim();
  };

  // Run honest fraud-indicator risk check right here & speak verdict aloud for elders!
  const handleCheckVerdict = async () => {
    setErrorMsg('');
    const combined = buildCombinedDescription();
    if (!combined || combined.length < 3) {
      setErrorMsg(
        isTe
          ? 'తనిఖీ చేయడానికి కనీసం ఒక వివరాన్ని చెప్పండి లేదా రాయండి.'
          : 'Please share at least one detail (by voice or typing) before checking.'
      );
      return;
    }

    stopSpeaking();
    setAgentStatus('thinking');
    const [result, assessment] = await Promise.all([
      runAnalysis(combined, 'voice'),
      runIncidentAssessment(combined),
    ]);
    if (assessment?.indicator_analysis) {
      setIndicatorAnalysis(assessment.indicator_analysis);
    }
    setAgentStatus('idle');
    if (result) {
      setVerdictResult(result);
      const verdictHeader =
        result.urgency === 'high'
          ? isTe
            ? 'జాగ్రత్త! ఇందులో బలమైన మోస ప్రమాద సంకేతాలు కనిపిస్తున్నాయి. ధృవీకరణ లేకుండా 100 శాతం నిర్ధారించలేము, కానీ ఎలాంటి OTP, PIN లేదా డబ్బు ఎప్పుడూ పంపవద్దు.'
            : 'Warning: Strong scam warning signs detected. We cannot confirm 100 percent without verification, but do NOT share OTP, PIN, or send money.'
          : result.urgency === 'medium'
          ? isTe
            ? 'అనుమానాస్పద సంకేతాలు ఉన్నాయి. తొందరపడకండి — అధికారిక యాప్ లేదా నంబర్ ద్వారానే నిర్ధారించుకోండి.'
            : 'Suspicious indicators found. Pause and verify directly through official channels.'
          : isTe
          ? 'నిర్ధారించడానికి మరిన్ని వివరాలు అవసరం. అప్రమత్తంగా ఉండి రహస్య వివరాలు ఎవరికీ చెప్పకండి.'
          : 'Insufficient information to determine yet. Stay cautious and never share secrets.';

      const explanation = result.explanation?.[language] || result.explanation?.te || '';
      speak(`${verdictHeader} ${explanation}`, { lang: language, force: true });
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSavedNotice('');

    if (!consent) {
      setErrorMsg(
        isTe
          ? 'డేటాబేస్‌లో సేవ్ చేయడానికి దయచేసి మీ అనుమతి (Consent) చెక్‌బాక్స్‌పై టిక్ చేయండి.'
          : 'Please tick the consent checkbox before storing incident details.'
      );
      return;
    }

    setSaving(true);
    try {
      const res = await saveIncidentApi({
        consent: true,
        ...scamDetails,
      });
      setSavedNotice(
        isTe
          ? `వివరాలు సురక్షితంగా సేవ్ అయ్యాయి (ID #${res.id}).${
              res.sensitive_redacted ? ' రహస్య కోడ్‌లు ఆటోమేటిక్‌గా తొలగించబడ్డాయి.' : ''
            }`
          : `Incident saved locally with your consent (ID #${res.id}).${
              res.sensitive_redacted ? ' Sensitive codes were automatically redacted.' : ''
            }`
      );
      await loadIncidents();
    } catch {
      setErrorMsg(
        isTe
          ? 'సేవ్ చేయడంలో సమస్య వచ్చింది. బ్యాకెండ్ నడుస్తోందని నిర్ధారించుకోండి.'
          : 'Could not save incident. Confirm the FastAPI backend is running.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOne = async (id) => {
    try {
      await deleteIncidentApi(id);
      setStoredIncidents((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // ignore
    }
  };

  const handleDeleteAll = async () => {
    try {
      await deleteAllIncidentsApi();
      setStoredIncidents([]);
    } catch {
      // ignore
    }
  };

  const activeVerdict = verdictResult || currentAnalysis;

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
            <h1 className="page-title">
              {isTe ? 'మోసం వివరాలు & తనిఖీ' : 'Scam Details & Fraud Risk Check'}
            </h1>
            <p className="page-subtitle">
              {isTe
                ? 'మీకు సంబంధించిన వివరాలు మాత్రమే అడుగుతాము. టైప్ చేయలేకపోతే ప్రతి బాక్స్ పక్కన "మాట్లాడండి" నొక్కి చెప్పండి!'
                : 'Only fields relevant to your incident are shown. Tap "Speak" next to any box if typing is difficult.'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-teal"
            onClick={() =>
              speak(
                isTe
                  ? 'మీకు ఎలా కాల్ లేదా మెసేజ్ వచ్చిందో ఎంచుకుని, అవసరమైన బాక్స్‌లో మాట్లాడి చెప్పండి. తర్వాత ఇది మోసమా కాదా తనిఖీ చేయండి బటన్ నొక్కండి.'
                  : 'Select how they contacted you, speak into the boxes shown, then tap Check Fraud Risk to hear our assessment.',
                { lang: language, force: true }
              )
            }
          >
            <Volume2 size={18} />
            <span>{isTe ? 'సూచనలు వినండి' : 'Hear Instructions'}</span>
          </button>
        </div>
      </header>

      <div className="alert alert-warning mb-3" role="note">
        <Lock size={19} className="alert-icon" />
        <span className="text-sm">
          {isTe
            ? 'భద్రతా నియమం: OTP, PIN, పాస్‌వర్డ్ ఎప్పుడూ చెప్పకండి. అనుమానాస్పద లింక్‌లను ఓపెన్ చేయకండి. మీ అనుమతి లేకుండా ఏ వివరాలు డేటాబేస్‌లో సేవ్ కావు.'
            : 'Safety rule: Never share OTP, PIN, or passwords. Never open suspicious links. Nothing is saved to SQLite without your explicit consent.'}
        </span>
      </div>

      {/* Conditional Smart Form with Inline Voice Mic on Every Field */}
      <form onSubmit={handleSave} className="card card-elevated mb-3">
        {/* Step 1: Channel & Show-All toggle */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.6rem',
            marginBottom: '1rem',
          }}
        >
          <strong style={{ color: 'var(--color-primary-dark)', fontSize: '1.05rem' }}>
            {isTe ? '1. వివరాలు నమోదు చేయండి (లేదా మాట్లాడి చెప్పండి)' : '1. Share Relevant Details (Voice or Type)'}
          </strong>

          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.35rem 0.75rem', fontSize: '0.82rem' }}
            onClick={() => setShowAllFields((prev) => !prev)}
          >
            {showAllFields ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>
              {showAllFields
                ? isTe
                  ? 'అవసరమైనవి మాత్రమే చూపించు'
                  : 'Show Only Relevant Fields'
                : isTe
                ? 'అన్ని ఫీల్డ్స్ చూపించు'
                : 'Show All Optional Fields'}
            </span>
          </button>
        </div>

        <div className="grid grid-2 mb-2">
          <div>
            <label htmlFor="sd-channel" className="field-label">
              {isTe ? 'వారు మిమ్మల్ని ఎలా సంప్రదించారు?' : 'How did they contact you?'}
            </label>
            <select
              id="sd-channel"
              className="input"
              value={scamDetails.channel}
              onChange={(e) => updateField('channel', e.target.value)}
            >
              <option value="">{isTe ? '-- ఎంచుకోండి --' : '-- Select --'}</option>
              <option value="call">{isTe ? 'ఫోన్ కాల్ (Phone Call)' : 'Phone Call'}</option>
              <option value="sms">SMS</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">{isTe ? 'ఇమెయిల్ (Email)' : 'Email'}</option>
              <option value="website">{isTe ? 'వెబ్‌సైట్ / యాప్' : 'Website / App'}</option>
              <option value="other">{isTe ? 'ఇతరం' : 'Other'}</option>
            </select>
          </div>

          <div>
            <label htmlFor="sd-when" className="field-label">
              {isTe ? 'ఈ సంఘటన ఎప్పుడు జరిగింది?' : 'When did this happen?'}
            </label>
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}>
              <input
                id="sd-when"
                type="text"
                className="input"
                value={scamDetails.incident_when}
                onChange={(e) => updateField('incident_when', e.target.value)}
                placeholder={isTe ? 'ఉదా: ఈరోజు ఉదయం 10 గంటలకు' : 'e.g., Today around 10 AM'}
              />
              <MiniVoiceInput
                language={language}
                currentValue={scamDetails.incident_when}
                onTranscript={(spoken) => updateField('incident_when', spoken)}
              />
            </div>
          </div>
        </div>

        {/* Conditional Toggles so fields only appear when needed */}
        <div className="btn-row mb-2">
          <button
            type="button"
            className={`btn ${hasLinkToggle ? 'btn-primary' : 'btn-outline'}`}
            style={{ padding: '0.38rem 0.85rem', fontSize: '0.84rem' }}
            onClick={() => setHasLinkToggle((prev) => !prev)}
          >
            {isTe
              ? hasLinkToggle
                ? '✓ లింక్ పంపారు'
                : '+ వారు లింక్ పంపారా?'
              : hasLinkToggle
              ? '✓ Link Received'
              : '+ Did they send a link?'}
          </button>

          <button
            type="button"
            className={`btn ${moneyLostToggle ? 'btn-danger' : 'btn-outline'}`}
            style={{ padding: '0.38rem 0.85rem', fontSize: '0.84rem' }}
            onClick={() => setMoneyLostToggle((prev) => !prev)}
          >
            {isTe
              ? moneyLostToggle
                ? '✓ డబ్బు కట్ / అడిగారు'
                : '+ డబ్బు పోయిందా లేదా అడిగారా?'
              : moneyLostToggle
              ? '✓ Money Lost / Requested'
              : '+ Was money lost or requested?'}
          </button>
        </div>

        {/* Conditional Phone Number (only for Call / SMS / WhatsApp) */}
        {showPhone && (
          <div className="mb-2">
            <label htmlFor="sd-phone" className="field-label">
              {isTe ? 'అనుమానాస్పద ఫోన్ నంబర్ (ఐచ్ఛికం)' : 'Suspected Phone Number (optional)'}
            </label>
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}>
              <input
                id="sd-phone"
                type="text"
                className="input"
                value={scamDetails.suspected_phone}
                onChange={(e) => updateField('suspected_phone', e.target.value)}
                placeholder="+91 XXXXXXXXXX"
              />
              <MiniVoiceInput
                language={language}
                currentValue={scamDetails.suspected_phone}
                onTranscript={(spoken) => updateField('suspected_phone', cleanSpokenPhone(spoken))}
              />
            </div>
          </div>
        )}

        {/* Conditional Email (ONLY shown when channel === 'email' or toggled) */}
        {showEmail && (
          <div className="mb-2">
            <label htmlFor="sd-email" className="field-label">
              {isTe ? 'అనుమానాస్పద ఇమెయిల్ అడ్రస్' : 'Suspected Email Address'}
            </label>
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}>
              <input
                id="sd-email"
                type="text"
                className="input"
                value={scamDetails.suspected_email}
                onChange={(e) => updateField('suspected_email', e.target.value)}
                placeholder="sender@example.com"
              />
              <MiniVoiceInput
                language={language}
                currentValue={scamDetails.suspected_email}
                onTranscript={(spoken) => updateField('suspected_email', spoken)}
              />
            </div>
          </div>
        )}

        {/* Conditional URL (ONLY shown if link sent / website / toggled) */}
        {showUrl && (
          <div className="mb-2">
            <label htmlFor="sd-url" className="field-label">
              {isTe ? 'అనుమానాస్పద వెబ్‌సైట్ లింక్ (ఓపెన్ చేయకండి)' : 'Suspicious Website URL (do NOT open)'}
            </label>
            <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}>
              <input
                id="sd-url"
                type="text"
                className="input"
                value={scamDetails.suspicious_url}
                onChange={(e) => updateField('suspicious_url', e.target.value)}
                placeholder="https://example-link..."
              />
              <MiniVoiceInput
                language={language}
                currentValue={scamDetails.suspicious_url}
                onTranscript={(spoken) => updateField('suspicious_url', spoken)}
              />
            </div>
          </div>
        )}

        {/* Conditional Message Text */}
        {showMessageBox && (
          <div className="mb-2">
            <label htmlFor="sd-msg" className="field-label">
              {isTe
                ? 'వచ్చిన మెసేజ్ / కాల్‌లో వారు ఏమి చెప్పారు?'
                : 'Message Content / What They Told You'}
            </label>
            <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
              <textarea
                id="sd-msg"
                className="textarea"
                rows={3}
                style={{ flex: 1, minWidth: '220px' }}
                value={scamDetails.message_text}
                onChange={(e) => updateField('message_text', e.target.value)}
                placeholder={
                  isTe
                    ? 'మాట్లాడి చెప్పండి లేదా ఇక్కడ పేస్ట్ చేయండి...'
                    : 'Tap Speak or paste the message here...'
                }
              />
              <MiniVoiceInput
                language={language}
                currentValue={scamDetails.message_text}
                onTranscript={(spoken) => updateField('message_text', spoken)}
              />
            </div>
          </div>
        )}

        {/* Scammer Questions */}
        <div className="mb-2">
          <label htmlFor="sd-qs" className="field-label">
            {isTe
              ? 'వారు మిమ్మల్ని ఏమి ప్రశ్నలు అడిగారు?'
              : 'What Questions Did They Ask You?'}
          </label>
          <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <textarea
              id="sd-qs"
              className="textarea"
              rows={2}
              style={{ flex: 1, minWidth: '220px', minHeight: '72px' }}
              value={scamDetails.scammer_questions}
              onChange={(e) => updateField('scammer_questions', e.target.value)}
              placeholder={
                isTe
                  ? 'ఉదా: OTP చెప్పమన్నారు / AnyDesk ఎక్కించుకోమన్నారు...'
                  : 'e.g., Asked for OTP / told me to install AnyDesk...'
              }
            />
            <MiniVoiceInput
              language={language}
              currentValue={scamDetails.scammer_questions}
              onTranscript={(spoken) => updateField('scammer_questions', spoken)}
            />
          </div>
        </div>

        {/* Conditional Financial Loss & UTR */}
        {showLossFields && (
          <div className="grid grid-2 mb-2">
            <div>
              <label htmlFor="sd-loss" className="field-label">
                {isTe ? 'నష్టపోయిన మొత్తం (₹)' : 'Financial Loss Amount (₹)'}
              </label>
              <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}>
                <input
                  id="sd-loss"
                  type="text"
                  className="input"
                  value={scamDetails.financial_loss_amount}
                  onChange={(e) => updateField('financial_loss_amount', e.target.value)}
                  placeholder={isTe ? 'ఉదా: 5000' : 'e.g., 5000'}
                />
                <MiniVoiceInput
                  language={language}
                  currentValue={scamDetails.financial_loss_amount}
                  onTranscript={(spoken) =>
                    updateField('financial_loss_amount', spoken.replace(/[^\d.,]/g, '') || spoken)
                  }
                />
              </div>
            </div>

            <div>
              <label htmlFor="sd-utr" className="field-label">
                {isTe ? 'ట్రాన్సాక్షన్ రిఫరెన్స్ / UTR (ఐచ్ఛికం)' : 'Transaction Ref / UTR (optional)'}
              </label>
              <input
                id="sd-utr"
                type="text"
                className="input"
                value={scamDetails.transaction_ref}
                onChange={(e) => updateField('transaction_ref', e.target.value)}
                placeholder="UTR / Ref No."
              />
            </div>
          </div>
        )}

        {/* Actions already taken (compact with voice) */}
        <div className="mb-2">
          <label htmlFor="sd-actions" className="field-label">
            {isTe ? 'మీరు ఇప్పటికే ఏమైనా చర్యలు తీసుకున్నారా? (ఐచ్ఛికం)' : 'Have you already taken any action? (optional)'}
          </label>
          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start' }}>
            <input
              id="sd-actions"
              type="text"
              className="input"
              value={scamDetails.actions_taken}
              onChange={(e) => updateField('actions_taken', e.target.value)}
              placeholder={isTe ? 'ఉదా: బ్యాంక్‌కు కాల్ చేసి కార్డ్ బ్లాక్ చేశాను' : 'e.g., Called bank, blocked card'}
            />
            <MiniVoiceInput
              language={language}
              currentValue={scamDetails.actions_taken}
              onTranscript={(spoken) => updateField('actions_taken', spoken)}
            />
          </div>
        </div>

        {hasSensitive && (
          <div className="alert alert-danger mb-2" role="alert">
            <ShieldAlert size={20} className="alert-icon" />
            <span className="text-sm">
              {isTe
                ? 'హెచ్చరిక: OTP, PIN, పాస్‌వర్డ్ లేదా కార్డ్ నంబర్ కనిపిస్తోంది. దయచేసి వాటిని తొలగించండి!'
                : 'Warning: Possible OTP, PIN, password, or card number detected. Please remove secrets.'}
            </span>
          </div>
        )}

        {/* BIG PRIMARY BUTTON: Check Whether This Looks Like Fraud */}
        <div className="btn-row mb-3 mt-2">
          <button
            type="button"
            className="btn btn-danger btn-lg"
            disabled={isAnalyzing}
            onClick={handleCheckVerdict}
          >
            <SearchCheck size={20} />
            <span>
              {isAnalyzing
                ? isTe
                  ? 'తనిఖీ చేస్తోంది...'
                  : 'Checking Risk...'
                : isTe
                ? 'ఇది మోసమా కాదా తనిఖీ చేయండి'
                : 'Check If This Looks Like Fraud'}
            </span>
          </button>

          <Link to="/results" className="btn btn-outline btn-lg">
            <span>{isTe ? 'పూర్తి విశ్లేషణ పేజీ' : 'Open Full Analysis'}</span>
            <ArrowRight size={18} />
          </Link>
        </div>

        {/* Consent-Gated Save */}
        <label className="checklist-item mb-2" style={{ background: 'var(--color-primary-light)' }}>
          <input
            type="checkbox"
            className="checklist-checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span className="text-sm">
            <strong>{isTe ? 'గోప్యతా అనుమతి (Consent):' : 'Privacy Consent:'}</strong>{' '}
            {isTe
              ? 'ఈ నాన్-సెన్సిటివ్ వివరాలను నా స్థానిక SQLite డేటాబేస్‌లో సేవ్ చేయడానికి నేను అంగీకరిస్తున్నాను. ఎప్పుడైనా తొలగించవచ్చు.'
              : 'I consent to store these non-sensitive incident details locally in SQLite. I can delete them anytime.'}
          </span>
        </label>

        {errorMsg && (
          <div className="alert alert-danger mb-2" role="alert">
            <AlertTriangle size={18} className="alert-icon" />
            <span className="text-sm">{errorMsg}</span>
          </div>
        )}

        {savedNotice && (
          <div className="alert alert-success mb-2" role="status">
            <CheckCircle2 size={18} className="alert-icon" />
            <span className="text-sm">{savedNotice}</span>
          </div>
        )}

        <button type="submit" className="btn btn-primary" disabled={saving || !consent}>
          <Save size={17} />
          <span>
            {saving
              ? isTe
                ? 'సేవ్ అవుతోంది...'
                : 'Saving...'
              : isTe
              ? 'అనుమతితో డేటాబేస్‌లో సేవ్ చేయండి'
              : 'Save Incident (With Consent)'}
          </span>
        </button>
      </form>

      {/* Honest 3-Tier Verdict Card (spoken aloud automatically!) */}
      {activeVerdict && verdictResult && (
        <section
          className={`card mb-3 ${
            activeVerdict.urgency === 'high'
              ? 'card-danger'
              : activeVerdict.urgency === 'medium'
              ? 'card-warning'
              : 'card-blue'
          }`}
          style={{ borderWidth: '2px' }}
          role="status"
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginBottom: '0.5rem',
            }}
          >
            <h2 style={{ margin: 0, fontSize: '1.22rem' }}>
              {activeVerdict.urgency === 'high'
                ? isTe
                  ? '🔴 అధిక మోస ప్రమాదం — బలమైన హెచ్చరిక సంకేతాలు'
                  : '🔴 High Risk — Strong Scam Warning Signs Found'
                : activeVerdict.urgency === 'medium'
                ? isTe
                  ? '🟡 అనుమానాస్పద సంకేతాలు ఉన్నాయి — ముందు నిర్ధారించుకోండి'
                  : '🟡 Suspicious Indicators Found — Verify First'
                : isTe
                ? '🔵 నిర్ధారించడానికి మరిన్ని వివరాలు కావాలి'
                : '🔵 Insufficient Information to Determine'}
            </h2>
            <span className="badge badge-ai">
              {activeVerdict.isMock
                ? isTe
                  ? 'AI ప్రాథమిక అంచనా'
                  : 'Preliminary AI Assessment'
                : activeVerdict.provider}
            </span>
          </div>

          <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>
            {activeVerdict.category?.[language]}
          </p>
          <p className="text-sm" style={{ marginBottom: '0.65rem' }}>
            {activeVerdict.explanation?.[language]}
          </p>
          <p className="text-xs text-muted" style={{ marginBottom: '0.85rem' }}>
            {isTe
              ? 'గమనిక: సరైన అధికారిక ధృవీకరణ లేకుండా ఏ కాల్/మెసేజ్ 100% నిజమా లేదా మోసమా అని AI నిర్ధారించదు.'
              : 'Note: AI cannot definitively confirm whether a call, number, or message is genuine or fraudulent without official verification.'}
          </p>

          <div className="btn-row">
            <button
              type="button"
              className="btn btn-teal"
              onClick={() => navigate('/results')}
            >
              <span>{isTe ? 'పూర్తి చర్యలు & అధికారిక లింక్‌లు చూడండి' : 'See Full Actions & Official Links'}</span>
              <ArrowRight size={17} />
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/checklist')}
            >
              <span>{isTe ? 'చర్యల జాబితా తెరవండి' : 'Open Action Checklist'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Phase 4: Detailed Phone / Email / URL / Message Indicator Analysis */}
      <IndicatorResultsCard data={indicatorAnalysis} />

      {/* Stored Consented Incidents List with Delete Controls */}
      <section className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.6rem',
            marginBottom: '0.75rem',
          }}
        >
          <h2 style={{ fontSize: '1.15rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Database size={19} color="var(--color-primary)" />
            <span>
              {isTe
                ? 'సేవ్ చేసిన నా సంఘటనలు (తొలగించవచ్చు)'
                : 'Saved Consented Incidents (Delete Anytime)'}
            </span>
          </h2>
          {storedIncidents.length > 0 && (
            <button type="button" className="btn btn-outline" onClick={handleDeleteAll}>
              <Trash2 size={15} />
              <span>{isTe ? 'అన్నీ తొలగించు' : 'Delete All'}</span>
            </button>
          )}
        </div>

        {storedIncidents.length === 0 ? (
          <p className="text-muted text-sm" style={{ margin: 0 }}>
            {isTe ? 'ఇంకా ఏ సంఘటనలు సేవ్ కాలేదు.' : 'No consented incidents stored yet.'}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {storedIncidents.map((item) => (
              <div
                key={item.id}
                className="card"
                style={{
                  background: 'var(--color-surface-alt)',
                  padding: '0.9rem 1rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                    <span className="badge badge-blue">#{item.id}</span>
                    {item.channel && <span className="badge badge-teal">{item.channel}</span>}
                    {item.financial_loss_amount && (
                      <span className="badge badge-danger">₹{item.financial_loss_amount}</span>
                    )}
                  </div>
                  <p className="text-sm" style={{ margin: '0 0 0.25rem', fontWeight: 600 }}>
                    {item.message_text || item.scammer_questions || '(No message summary)'}
                  </p>
                  <div className="text-xs text-muted">
                    {item.suspected_phone && `Phone: ${item.suspected_phone} • `}
                    {item.suspected_email && `Email: ${item.suspected_email} • `}
                    {item.suspicious_url && `URL: ${item.suspicious_url}`}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: '0.38rem 0.7rem', color: 'var(--color-danger)' }}
                  onClick={() => handleDeleteOne(item.id)}
                >
                  <Trash2 size={14} />
                  <span>{isTe ? 'తొలగించు' : 'Delete'}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

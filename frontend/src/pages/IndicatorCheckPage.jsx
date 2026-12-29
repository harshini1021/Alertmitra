import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  SearchCheck,
  Volume2,
  Lock,
  AlertTriangle,
  Database,
  Upload,
  CheckCircle2,
  ArrowRight,
  Image as ImageIcon,
  ShieldCheck,
  Cpu,
} from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';
import { useVoice } from '../context/VoiceContext';
import {
  analyzeIndicatorsApi,
  getDatasetOverviewApi,
  importDatasetCsvApi,
  syncPublicFeedsApi,
  getMlStatusApi,
  extractImageTextApi,
} from '../services/api';
import IndicatorResultsCard from '../components/IndicatorResultsCard';
import MiniVoiceInput from '../components/MiniVoiceInput';

export default function IndicatorCheckPage() {
  const {
    language,
    scamDetails,
    setScamDetails,
    indicatorAnalysis,
    setIndicatorAnalysis,
  } = useAlertMitra();
  const { speak, setAgentStatus } = useVoice();
  const isTe = language === 'te';

  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [datasetOverview, setDatasetOverview] = useState(null);
  const [showImporter, setShowImporter] = useState(false);
  const [csvText, setCsvText] = useState(
    'indicator_type,value,category,status,report_count,notes\nphone,+919000000099,Example Imported Fraud,flagged,3,Imported demo row'
  );
  const [sourceName, setSourceName] = useState('my_public_dataset');
  const [importMsg, setImportMsg] = useState('');
  const [syncingFeeds, setSyncingFeeds] = useState(false);
  const [mlStatus, setMlStatus] = useState(null);
  const [extractingImg, setExtractingImg] = useState(false);
  const [ocrMsg, setOcrMsg] = useState('');

  const loadDataset = () => {
    getDatasetOverviewApi(25)
      .then((res) => setDatasetOverview(res))
      .catch(() => {});
  };

  useEffect(() => {
    loadDataset();
    getMlStatusApi()
      .then((res) => setMlStatus(res))
      .catch(() => {});
  }, []);

  const handleScreenshotUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtractingImg(true);
    setOcrMsg('');
    setErrorMsg('');
    try {
      const res = await extractImageTextApi(file);
      if (!res.configured) {
        setOcrMsg(
          isTe
            ? 'స్క్రీన్‌షాట్ OCR కోసం Gemini API కీ backend/.env లో అవసరం.'
            : 'Screenshot OCR requires LLM_PROVIDER=gemini in backend/.env.'
        );
      } else {
        setScamDetails((prev) => ({
          ...prev,
          message_text: res.message_text || prev.message_text,
          suspected_phone: res.phone || prev.suspected_phone,
          suspected_email: res.email || prev.suspected_email,
          suspicious_url: res.url || prev.suspicious_url,
        }));
        setOcrMsg(
          isTe
            ? 'స్క్రీన్‌షాట్ నుండి వివరాలు చదవబడ్డాయి. సమీక్షించి "డేటాసెట్‌లో తనిఖీ చేయండి" నొక్కండి.'
            : 'Extracted visible details from screenshot. Review and click "Check Against Dataset".'
        );
      }
    } catch {
      setOcrMsg(
        isTe
          ? 'స్క్రీన్‌షాట్ చదవడంలో సమస్య వచ్చింది. దయచేసి మెసేజ్‌ను పేస్ట్ చేయండి.'
          : 'Could not read screenshot right now. Please paste the text manually.'
      );
    } finally {
      setExtractingImg(false);
      e.target.value = '';
    }
  };

  const update = (field, value) => {
    setScamDetails((prev) => ({ ...prev, [field]: value }));
    setErrorMsg('');
  };

  const runCheck = async (overrides = null) => {
    const payload = overrides || {
      phone: scamDetails.suspected_phone,
      email: scamDetails.suspected_email,
      url: scamDetails.suspicious_url,
      message_text: scamDetails.message_text,
      scammer_questions: scamDetails.scammer_questions,
    };

    if (
      !String(payload.phone || '').trim() &&
      !String(payload.email || '').trim() &&
      !String(payload.url || '').trim() &&
      !String(payload.message_text || '').trim() &&
      !String(payload.scammer_questions || '').trim()
    ) {
      setErrorMsg(
        isTe
          ? 'తనిఖీ చేయడానికి కనీసం ఒక ఫోన్ నంబర్, ఇమెయిల్, URL లేదా మెసేజ్‌ను నమోదు చేయండి.'
          : 'Enter at least one phone number, email, URL, or message to analyze.'
      );
      return;
    }

    setChecking(true);
    setAgentStatus('thinking');
    setErrorMsg('');
    try {
      const result = await analyzeIndicatorsApi(payload);
      setIndicatorAnalysis(result);
      setAgentStatus('idle');
      speak(
        `${result.overall_label?.[language]}. ${result.overall_summary?.[language]}`,
        { lang: language, force: false }
      );
    } catch {
      setAgentStatus('idle');
      setErrorMsg(
        isTe
          ? 'తనిఖీ చేయడంలో సమస్య వచ్చింది. FastAPI బ్యాకెండ్ నడుస్తోందని నిర్ధారించుకోండి.'
          : 'Could not run indicator analysis. Confirm the FastAPI backend is running.'
      );
    } finally {
      setChecking(false);
    }
  };

  const handleAnalyze = (e) => {
    e.preventDefault();
    runCheck();
  };

  const handleQuickTest = (preset) => {
    const normalized = {
      phone: preset.phone || '',
      email: preset.email || '',
      url: preset.url || '',
      message_text: preset.message_text || '',
      scammer_questions: preset.scammer_questions || '',
    };
    setScamDetails((prev) => ({
      ...prev,
      suspected_phone: normalized.phone,
      suspected_email: normalized.email,
      suspicious_url: normalized.url,
      message_text: normalized.message_text,
      scammer_questions: normalized.scammer_questions,
    }));
    runCheck(normalized);
  };

  const handleCsvImport = async () => {
    setImportMsg('');
    try {
      const res = await importDatasetCsvApi({ csvText, sourceName });
      setImportMsg(
        isTe
          ? `విజయవంతంగా ${res.imported} రికార్డ్‌లను SQLite డేటాసెట్‌లో చేర్చాము!`
          : `Successfully imported ${res.imported} record(s) into SQLite fraud_registry!`
      );
      loadDataset();
    } catch {
      setImportMsg(
        isTe
          ? 'CSV ఇంపోర్ట్ విఫలమైంది. కాలమ్ ఫార్మాట్ తనిఖీ చేయండి.'
          : 'CSV import failed. Check the header format and backend status.'
      );
    }
  };

  const handleSyncPublicFeeds = async () => {
    setSyncingFeeds(true);
    setImportMsg('');
    try {
      const res = await syncPublicFeedsApi();
      setImportMsg(
        isTe
          ? `నిజమైన పబ్లిక్ ఫీడ్‌ల (OpenPhish & URLhaus) నుండి ${res.total_imported} హానికర డొమైన్లు SQLite లో చేర్చబడ్డాయి!`
          : `Synced ${res.total_imported} real malicious domains from OpenPhish & URLhaus into SQLite!`
      );
      loadDataset();
    } catch {
      setImportMsg(
        isTe
          ? 'పబ్లిక్ ఫీడ్ సింక్ విఫలమైంది. ఇంటర్నెట్ మరియు బ్యాకెండ్ తనిఖీ చేయండి.'
          : 'Public feed sync failed. Check internet connection and backend.'
      );
    } finally {
      setSyncingFeeds(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setImportMsg(
        isTe
          ? 'CSV ఫైల్ చాలా పెద్దదిగా ఉంది (గరిష్టంగా 2 MB).'
          : 'CSV file is too large (max 2 MB).'
      );
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div>
      <header className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h1 className="page-title">
              {isTe
                ? 'నంబర్, ఇమెయిల్, లింక్ & మెసేజ్ డేటాసెట్ తనిఖీ'
                : 'Real Dataset Lookup: Phone, Email, URL & Message'}
            </h1>
            <p className="page-subtitle">
              {isTe
                ? 'మీ నంబర్, ఇమెయిల్ లేదా లింక్ మన SQLite మోస డేటాసెట్‌లో ఉందో లేదో తనిఖీ చేస్తుంది. మోస రికార్డ్ లేకపోయినా సురక్షిత సూచనలు ఇస్తుంది.'
                : 'Checks indicators against our indexed SQLite fraud dataset + official allowlist — and gives calm, safe guidance even when NOT flagged as fraud.'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-teal"
            onClick={() =>
              speak(
                isTe
                  ? 'మీ దగ్గర ఉన్న ఫోన్ నంబర్, ఇమెయిల్, లింక్ లేదా మెసేజ్ చెప్పి తనిఖీ చేయండి. డేటాసెట్‌లో మోస రికార్డ్ లేకపోయినా సురక్షితంగా ఎలా ఉండాలో నేను చెబుతాను.'
                  : 'Enter or speak any phone number, email, URL, or message to check our dataset. We also guide you calmly if it is not listed as fraud.',
                { lang: language, force: true }
              )
            }
          >
            <Volume2 size={17} />
            <span>{isTe ? 'సూచనలు వినండి' : 'Hear Instructions'}</span>
          </button>
        </div>
      </header>

      <div className="alert alert-warning mb-3" role="note">
        <Lock size={19} className="alert-icon" />
        <span className="text-sm">
          {isTe
            ? 'నిజాయితీ గమనిక: స్టార్టర్ డేటాసెట్‌లో (1) ధృవీకరించిన అధికారిక డొమైన్‌లు/1930 మరియు (2) పరీక్ష కోసం స్పష్టంగా గుర్తించిన నమూనా రికార్డ్‌లు ఉన్నాయి. మీ స్వంత నిజమైన CSV డేటాసెట్‌ను కింద ఎప్పుడైనా ఇంపోర్ట్ చేయవచ్చు!'
            : 'Transparency note: The starter SQLite registry contains (1) verified official domains/1930 and (2) clearly labeled synthetic test entries. Import real public CSV datasets anytime below — we never invent fake government spam reports.'}
        </span>
      </div>

      {/* Live Detection Engine Stats Strip */}
      <section className="grid grid-3 mb-3" aria-label="Detection statistics">
        <div className="card" style={{ padding: '0.85rem 1rem', display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <Cpu size={22} color="var(--color-primary)" />
          <div>
            <div className="text-xs text-muted">{isTe ? 'ఆఫ్‌లైన్ ML మోడల్' : 'Offline ML Model'}</div>
            <strong style={{ fontSize: '1rem' }}>
              {mlStatus?.model_available
                ? `${Math.round((mlStatus.accuracy || 0) * 1000) / 10}% ${isTe ? 'ఖచ్చితత్వం' : 'Accuracy'}`
                : isTe
                ? 'లోడ్ కాలేదు'
                : 'Not loaded'}
            </strong>
          </div>
        </div>
        <div className="card" style={{ padding: '0.85rem 1rem', display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <Database size={22} color="var(--color-teal-dark)" />
          <div>
            <div className="text-xs text-muted">{isTe ? 'SQLite మోస డేటాసెట్' : 'SQLite Fraud Registry'}</div>
            <strong style={{ fontSize: '1rem' }}>
              {datasetOverview?.stats?.total_records ?? 0} {isTe ? 'రికార్డ్‌లు' : 'records'}
            </strong>
          </div>
        </div>
        <div className="card" style={{ padding: '0.85rem 1rem', display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <ShieldCheck size={22} color="var(--color-success)" />
          <div>
            <div className="text-xs text-muted">{isTe ? 'ML శిక్షణ డేటా' : 'Clean Training Rows'}</div>
            <strong style={{ fontSize: '1rem' }}>
              {mlStatus?.total_clean_unique_rows ?? 0} {isTe ? 'ప్రత్యేక వరుసలు' : 'unique rows'}
            </strong>
          </div>
        </div>
      </section>

      {/* Quick One-Click Test Buttons */}
      <section className="card card-blue mb-3">
        <strong className="text-sm" style={{ display: 'block', marginBottom: '0.55rem' }}>
          {isTe ? 'త్వరిత పరీక్ష ఉదాహరణలు:' : 'Try All 4 Dataset Outcomes in 1 Click:'}
        </strong>
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-outline"
            style={{ fontSize: '0.82rem', padding: '0.4rem 0.75rem' }}
            onClick={() => handleQuickTest({ phone: '+919000000001' })}
          >
            {isTe ? '🔴 నమూనా మోస నంబర్ (+919000000001)' : '🔴 Sample Fraud No. (+919000000001)'}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ fontSize: '0.82rem', padding: '0.4rem 0.75rem' }}
            onClick={() => handleQuickTest({ phone: '1930' })}
          >
            {isTe ? '🟢 అధికారిక హెల్ప్‌లైన్ (1930)' : '🟢 Official Helpline (1930)'}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ fontSize: '0.82rem', padding: '0.4rem 0.75rem' }}
            onClick={() => handleQuickTest({ phone: '+919848012345' })}
          >
            {isTe ? '🔵 సాధారణ / డేటాసెట్‌లో లేని నంబర్' : '🔵 Unlisted Normal No. (+919848012345)'}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ fontSize: '0.82rem', padding: '0.4rem 0.75rem' }}
            onClick={() =>
              handleQuickTest({
                email: 'sbi-kyc-alert@gmail.com',
                url: 'https://sbi-kyc-update-test.example',
              })
            }
          >
            {isTe ? '🔴 నమూనా KYC ఇమెయిల్ & లింక్' : '🔴 Sample KYC Email & Domain'}
          </button>
        </div>
      </section>

      <form onSubmit={handleAnalyze} className="card card-elevated mb-3">
        <div className="grid grid-3 mb-2">
          <div>
            <label htmlFor="ind-phone" className="field-label">
              {isTe ? 'ఫోన్ నంబర్' : 'Phone Number'}
            </label>
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'flex-start' }}>
              <input
                id="ind-phone"
                type="text"
                className="input"
                value={scamDetails.suspected_phone}
                onChange={(e) => update('suspected_phone', e.target.value)}
                placeholder="+91 XXXXXXXXXX"
              />
              <MiniVoiceInput
                language={language}
                currentValue={scamDetails.suspected_phone}
                onTranscript={(s) => update('suspected_phone', s.replace(/[^\d+]/g, '') || s)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="ind-email" className="field-label">
              {isTe ? 'ఇమెయిల్ అడ్రస్' : 'Email Address'}
            </label>
            <input
              id="ind-email"
              type="text"
              className="input"
              value={scamDetails.suspected_email}
              onChange={(e) => update('suspected_email', e.target.value)}
              placeholder="sbi-kyc-alert@gmail.com"
            />
          </div>

          <div>
            <label htmlFor="ind-url" className="field-label">
              {isTe ? 'వెబ్‌సైట్ URL (ఓపెన్ చేయకండి)' : 'Website URL (do NOT open)'}
            </label>
            <input
              id="ind-url"
              type="text"
              className="input"
              value={scamDetails.suspicious_url}
              onChange={(e) => update('suspicious_url', e.target.value)}
              placeholder="http://bit.ly/..."
            />
          </div>
        </div>

        <div className="mb-2">
          <label htmlFor="ind-msg" className="field-label">
            {isTe ? 'SMS / WhatsApp / ఇమెయిల్ మెసేజ్' : 'SMS / WhatsApp / Email Text'}
          </label>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <textarea
              id="ind-msg"
              className="textarea"
              rows={3}
              style={{ flex: 1, minWidth: '220px' }}
              value={scamDetails.message_text}
              onChange={(e) => update('message_text', e.target.value)}
              placeholder={
                isTe
                  ? 'వచ్చిన మెసేజ్‌ను ఇక్కడ పేస్ట్ చేయండి లేదా మాట్లాడి చెప్పండి...'
                  : 'Paste suspicious message text or tap Speak...'
              }
            />
            <MiniVoiceInput
              language={language}
              currentValue={scamDetails.message_text}
              onTranscript={(s) => update('message_text', s)}
            />
          </div>
        </div>

        {errorMsg && (
          <div className="alert alert-danger mb-2" role="alert">
            <AlertTriangle size={18} className="alert-icon" />
            <span className="text-sm">{errorMsg}</span>
          </div>
        )}

        <div className="btn-row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="btn-row">
            <button type="submit" className="btn btn-primary btn-lg" disabled={checking}>
              <SearchCheck size={19} />
              <span>
                {checking
                  ? isTe
                    ? 'డేటాసెట్‌లో తనిఖీ చేస్తోంది...'
                    : 'Checking Dataset...'
                  : isTe
                  ? 'డేటాసెట్‌లో తనిఖీ చేయండి'
                  : 'Check Against Dataset'}
              </span>
            </button>

            <label className="btn btn-outline" style={{ cursor: extractingImg ? 'wait' : 'pointer' }}>
              <ImageIcon size={17} />
              <span>
                {extractingImg
                  ? isTe
                    ? 'స్క్రీన్‌షాట్ చదువుతోంది...'
                    : 'Reading Screenshot...'
                  : isTe
                  ? 'స్క్రీన్‌షాట్ అప్‌లోడ్ (OCR)'
                  : 'Upload Screenshot (OCR)'}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleScreenshotUpload}
                disabled={extractingImg}
                style={{ display: 'none' }}
              />
            </label>
          </div>

          <Link to="/details" className="btn btn-teal btn-lg">
            <span>{isTe ? 'తదుపరి: మోస వివరాలు & ఫిర్యాదు దశలకు వెళ్లండి' : 'Next: Continue to Guided Flow'}</span>
            <ArrowRight size={18} />
          </Link>
        </div>

        {ocrMsg && (
          <div className="alert alert-info mt-2" role="status">
            <ImageIcon size={17} className="alert-icon" />
            <span className="text-sm">{ocrMsg}</span>
          </div>
        )}
      </form>

      {/* Safe Official Verification Reminder */}
      <section className="card card-teal mb-3" style={{ padding: '0.95rem 1.15rem' }}>
        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
          <ShieldCheck size={20} color="var(--color-teal-dark)" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
          <div className="text-sm">
            <strong>
              {isTe
                ? 'సురక్షిత ధృవీకరణ నియమం (బ్యాంక్ / కరెంట్ బిల్ / UPI):'
                : 'Safe Verification Rule (Bank / Electricity / UPI):'}
            </strong>{' '}
            {isTe
              ? 'SMS లేదా WhatsApp లో వచ్చిన నంబర్లకు ఎప్పుడూ తిరిగి కాల్ చేయకండి. ఎప్పుడూ మీ ATM కార్డ్ వెనుక ఉన్న అధికారిక నంబర్, మీ అధికారిక బ్యాంక్/కరెంట్ యాప్, లేదా ధృవీకరించిన అధికారిక పోర్టల్ (1930 / cybercrime.gov.in / sancharsaathi.gov.in) ద్వారా మాత్రమే తనిఖీ చేయండి.'
              : 'Never call the phone number written inside a suspicious SMS or WhatsApp message. Always verify using the official customer-care number printed on the back of your bank card, your official electricity/bank app, or verified portals (1930 / cybercrime.gov.in / sancharsaathi.gov.in).'}
          </div>
        </div>
      </section>

      <IndicatorResultsCard data={indicatorAnalysis} />

      {/* SQLite Dataset Registry Overview + CSV Import */}
      <section className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.6rem',
            marginBottom: '0.6rem',
          }}
        >
          <h2 style={{ fontSize: '1.12rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Database size={19} color="var(--color-primary)" />
            <span>
              {isTe
                ? `SQLite మోస డేటాసెట్ రిజిస్ట్రీ (${datasetOverview?.stats?.total_records ?? 0} రికార్డ్‌లు)`
                : `SQLite Fraud Dataset Registry (${datasetOverview?.stats?.total_records ?? 0} records)`}
            </span>
          </h2>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-teal"
              disabled={syncingFeeds}
              style={{ fontSize: '0.82rem', padding: '0.38rem 0.8rem' }}
              onClick={handleSyncPublicFeeds}
            >
              <Database size={15} />
              <span>
                {syncingFeeds
                  ? isTe
                    ? 'సింక్ అవుతోంది...'
                    : 'Syncing...'
                  : isTe
                  ? 'నిజమైన పబ్లిక్ ఫీడ్‌లు సింక్ చేయండి (OpenPhish + URLhaus)'
                  : 'Sync Real Public Feeds (OpenPhish + URLhaus)'}
              </span>
            </button>
            <button
              type="button"
              className="btn btn-outline"
              style={{ fontSize: '0.82rem', padding: '0.38rem 0.8rem' }}
              onClick={() => setShowImporter((prev) => !prev)}
            >
              <Upload size={15} />
              <span>{isTe ? 'నిజమైన CSV డేటాసెట్ ఇంపోర్ట్ చేయండి' : 'Import Real CSV Dataset'}</span>
            </button>
          </div>
        </div>

        {datasetOverview?.stats?.by_source?.length > 0 && (
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            {datasetOverview.stats.by_source.map((s) => (
              <span key={s.source} className="badge badge-blue">
                {s.source}: {s.cnt}
              </span>
            ))}
          </div>
        )}

        {showImporter && (
          <div className="card mt-2" style={{ background: 'var(--color-surface-alt)', padding: '1rem' }}>
            <p className="text-xs text-muted mb-1">
              {isTe
                ? 'కాలమ్‌లు: indicator_type (phone/email/domain), value, category, status (flagged/official), report_count, notes'
                : 'Columns: indicator_type (phone/email/domain), value, category, status (flagged/official), report_count, notes'}
            </p>
            <div className="grid grid-2 mb-2">
              <input
                type="text"
                className="input"
                value={sourceName}
                onChange={(e) => setSourceName(e.target.value)}
                placeholder="Source name (e.g., certin_feed_2026)"
              />
              <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} className="input" />
            </div>
            <textarea
              className="textarea"
              rows={4}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}
            />
            <div className="btn-row mt-2">
              <button type="button" className="btn btn-primary" onClick={handleCsvImport}>
                <Upload size={16} />
                <span>{isTe ? 'డేటాసెట్‌లో చేర్చండి' : 'Import Into SQLite'}</span>
              </button>
            </div>
          </div>
        )}

        {importMsg && (
          <div className="alert alert-success mt-2" role="status">
            <CheckCircle2 size={17} className="alert-icon" />
            <span className="text-sm">{importMsg}</span>
          </div>
        )}
      </section>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Copy,
  Check,
  Printer,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  ArrowRight,
  FileText,
  Volume2,
} from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';
import { useVoice } from '../context/VoiceContext';
import { generateComplaintApi } from '../services/api';
import { SCENARIO_META } from '../data/mockAnalysis';

export default function ReportSummaryPage() {
  const {
    language,
    t,
    currentAnalysis,
    incidentAssessment,
    scamDetails,
    interviewFacts,
    draftText,
    checkedIds,
    complaintData,
    setComplaintData,
  } = useAlertMitra();
  const { speak } = useVoice();

  const isTe = language === 'te';
  const [loading, setLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [evidenceTicks, setEvidenceTicks] = useState({});

  const active = currentAnalysis || {
    ...SCENARIO_META.general,
    timestamp: new Date().toISOString(),
    inputText: draftText || '',
  };

  const actionList = incidentAssessment?.recommended_actions?.length
    ? incidentAssessment.recommended_actions
    : active.actions || [];
  const completedActionTitles = actionList
    .filter((item) => checkedIds[item.id])
    .map((item) => item.title?.[language] || item.title?.en);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const res = await generateComplaintApi({
        description: draftText || active.inputText || '',
        scam_details: scamDetails || {},
        interview_facts: interviewFacts || {},
        incident_assessment: incidentAssessment || {},
        completed_actions: completedActionTitles,
      });
      setComplaintData(res);
    } catch {
      // Offline fallback draft (no invented facts, no secrets)
      setComplaintData({
        generated_at: new Date().toISOString(),
        category_label: incidentAssessment?.category_label || active.category,
        concise_summary: {
          te: draftText || active.inputText || 'సారాంశం అందించబడలేదు.',
          en: draftText || active.inputText || 'No summary provided yet.',
        },
        draft_te: `గౌరవనీయులైన సైబర్ క్రైమ్ సెల్ అధికారులకు,\n\nవిషయం: ${
          (incidentAssessment?.category_label || active.category)?.te
        }\nవివరాలు: ${draftText || active.inputText || 'అందించబడలేదు'}\n\nభద్రత కోసం OTP/PIN/పాస్‌వర్డ్ చేర్చలేదు.`,
        draft_en: `To,\nThe Cyber Crime Cell,\n\nSubject: ${
          (incidentAssessment?.category_label || active.category)?.en
        }\nDetails: ${draftText || active.inputText || 'Not provided'}\n\nNo OTP, PIN, or password is included.`,
        evidence_checklist: {
          te: ['కాల్ లాగ్ / SMS / WhatsApp స్క్రీన్‌షాట్లు', 'బ్యాంక్ స్టేట్‌మెంట్ & UTR (డబ్బు నష్టపోయి ఉంటే)'],
          en: ['Screenshots of call log, SMS, or WhatsApp messages', 'Bank statement & UTR (if money was lost)'],
        },
        secrets_removed_warning: false,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!complaintData) {
      handleGenerate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2200);
    } catch {
      setCopiedKey('');
    }
  };

  // Telugu-safe PDF download via styled printable window with Noto Sans Telugu
  const handleDownloadPdf = () => {
    const win = window.open('', '_blank', 'width=860,height=900');
    if (!win) {
      window.print();
      return;
    }
    const escapeHtml = (str = '') =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    const safeTe = escapeHtml(complaintData?.draft_te || '');
    const safeEn = escapeHtml(complaintData?.draft_en || '');
    win.document.write(`<!doctype html>
<html lang="te">
<head>
<meta charset="utf-8" />
<title>AlertMitra AI — Complaint Draft</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Noto+Sans+Telugu:wght@400;600;700&display=swap" rel="stylesheet">
<style>
  body { font-family: 'Inter', 'Noto Sans Telugu', sans-serif; color: #13293d; padding: 28px; line-height: 1.65; }
  h1 { color: #0f4c81; margin: 0 0 4px; font-size: 22px; }
  h2 { color: #0f766e; margin: 22px 0 8px; font-size: 16px; border-bottom: 1px solid #d8e3ee; padding-bottom: 4px; }
  pre { white-space: pre-wrap; font-family: 'Inter', 'Noto Sans Telugu', sans-serif; font-size: 13.5px; background: #f8fafc; border: 1px solid #d8e3ee; border-radius: 8px; padding: 14px; }
  .note { font-size: 11.5px; color: #475569; margin-top: 20px; border-top: 1px solid #cbd5e1; padding-top: 10px; }
  @media print { body { padding: 12px; } button { display: none; } }
</style>
</head>
<body>
  <button onclick="window.print()" style="padding:8px 14px;background:#0f4c81;color:#fff;border:none;border-radius:6px;font-weight:700;cursor:pointer;float:right;">Print / Save as PDF</button>
  <h1>AlertMitra AI — Bilingual Cybercrime Complaint Draft</h1>
  <div style="font-size:12px;color:#475569;">Prepared for manual citizen submission — NOT submitted automatically.</div>
  <h2>English Complaint Draft</h2>
  <pre>${safeEn}</pre>
  <h2>తెలుగు ఫిర్యాదు డ్రాఫ్ట్ (Telugu Complaint Draft)</h2>
  <pre>${safeTe}</pre>
  <p class="note">Disclaimer: AlertMitra AI is a guidance assistant, not an official government, bank, or police service. Please submit this complaint yourself on 1930, cybercrime.gov.in, or sancharsaathi.gov.in. Never include OTP, UPI PIN, ATM PIN, CVV, or passwords.</p>
</body>
</html>`);
    win.document.close();
    win.focus();
  };

  const evidenceList = complaintData?.evidence_checklist?.[language] || [];

  return (
    <div>
      <header className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h1 className="page-title">
              {isTe ? 'ఫిర్యాదు తయారీ (తెలుగు & ఇంగ్లీష్)' : 'Bilingual Complaint Preparation'}
            </h1>
            <p className="page-subtitle">
              {isTe
                ? 'మీ వాస్తవ వివరాల ఆధారంగా తయారైన ఫిర్యాదు డ్రాఫ్ట్. మార్పులు చేసుకొని, కాపీ చేసి లేదా PDFగా డౌన్‌లోడ్ చేసుకోండి.'
                : 'Formal Telugu & English complaint drafts built strictly from your provided facts. Edit, copy, or save as PDF.'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-teal"
            onClick={() =>
              speak(
                complaintData?.concise_summary?.[language] ||
                  (isTe ? 'మీ ఫిర్యాదు డ్రాఫ్ట్ సిద్ధంగా ఉంది.' : 'Your complaint draft is ready.'),
                { lang: language, force: true }
              )
            }
          >
            <Volume2 size={17} />
            <span>{isTe ? 'సారాంశం వినండి' : 'Hear Summary'}</span>
          </button>
        </div>
      </header>

      {/* Toolbar */}
      <div className="btn-row mb-3 no-print">
        <button type="button" className="btn btn-outline" disabled={loading} onClick={handleGenerate}>
          <RefreshCw size={17} />
          <span>
            {loading
              ? isTe
                ? 'తయారవుతోంది...'
                : 'Generating...'
              : isTe
              ? 'తాజా డ్రాఫ్ట్ తయారుచేయి'
              : 'Refresh Draft From Details'}
          </span>
        </button>

        <button
          type="button"
          className="btn btn-primary"
          disabled={!complaintData}
          onClick={() =>
            copyText(
              'both',
              `--- TELUGU DRAFT ---\n${complaintData?.draft_te || ''}\n\n--- ENGLISH DRAFT ---\n${complaintData?.draft_en || ''}`
            )
          }
        >
          {copiedKey === 'both' ? <Check size={17} /> : <Copy size={17} />}
          <span>{copiedKey === 'both' ? t.report.copiedBtn : isTe ? 'రెండూ కాపీ చేయండి' : 'Copy Both Drafts'}</span>
        </button>

        <button type="button" className="btn btn-teal" disabled={!complaintData} onClick={handleDownloadPdf}>
          <Printer size={17} />
          <span>{isTe ? 'PDFగా డౌన్‌లోడ్ / ప్రింట్' : 'Download PDF / Print'}</span>
        </button>

        <Link to="/reporting" className="btn btn-danger">
          <span>{isTe ? 'AP అధికారిక ఫిర్యాదు గైడ్' : 'AP Official Reporting Guide'}</span>
          <ArrowRight size={17} />
        </Link>
      </div>

      {complaintData?.secrets_removed_warning && (
        <div className="alert alert-danger mb-3" role="alert">
          <AlertTriangle size={19} className="alert-icon" />
          <span className="text-sm">
            {isTe
              ? 'భద్రతా రక్షణ: మీ డ్రాఫ్ట్‌లో కనిపించిన OTP/PIN/పాస్‌వర్డ్/కార్డ్ నంబర్లను AlertMitra ఆటోమేటిక్‌గా తొలగించింది.'
              : 'Safety protection: AlertMitra automatically removed suspected OTP/PIN/password/card secrets from the draft.'}
          </span>
        </div>
      )}

      {/* Concise Summary */}
      {complaintData?.concise_summary && (
        <section className="card card-blue mb-3">
          <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.35rem' }}>
            <FileText size={18} color="var(--color-primary)" />
            <span>{isTe ? 'సంక్షిప్త సంఘటన సారాంశం' : 'Concise Incident Summary'}</span>
          </strong>
          <p className="text-sm" style={{ margin: 0 }}>
            {complaintData.concise_summary[language]}
          </p>
        </section>
      )}

      {/* Editable Telugu & English Complaint Drafts */}
      <div className="grid grid-2 mb-3">
        <section className="card card-elevated">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem', flexWrap: 'wrap' }}>
            <label htmlFor="draft-te" className="field-label" style={{ margin: 0 }}>
              తెలుగు ఫిర్యాదు డ్రాఫ్ట్ (సవరించవచ్చు)
            </label>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem' }}
              onClick={() => copyText('te', complaintData?.draft_te || '')}
            >
              {copiedKey === 'te' ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedKey === 'te' ? 'కాపీ అయింది!' : 'Copy'}</span>
            </button>
          </div>
          <textarea
            id="draft-te"
            className="textarea"
            rows={16}
            style={{ fontSize: '0.92rem', lineHeight: 1.65 }}
            value={complaintData?.draft_te || ''}
            onChange={(e) =>
              setComplaintData((prev) => ({ ...(prev || {}), draft_te: e.target.value }))
            }
          />
        </section>

        <section className="card card-elevated">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem', flexWrap: 'wrap' }}>
            <label htmlFor="draft-en" className="field-label" style={{ margin: 0 }}>
              English Complaint Draft (Editable)
            </label>
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem' }}
              onClick={() => copyText('en', complaintData?.draft_en || '')}
            >
              {copiedKey === 'en' ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedKey === 'en' ? 'Copied!' : 'Copy'}</span>
            </button>
          </div>
          <textarea
            id="draft-en"
            className="textarea"
            rows={16}
            style={{ fontSize: '0.9rem', lineHeight: 1.55 }}
            value={complaintData?.draft_en || ''}
            onChange={(e) =>
              setComplaintData((prev) => ({ ...(prev || {}), draft_en: e.target.value }))
            }
          />
        </section>
      </div>

      {/* Interactive Evidence Checklist */}
      <section className="card card-teal mb-3">
        <h2 style={{ fontSize: '1.12rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <ShieldCheck size={20} color="var(--color-teal-dark)" />
          <span>{isTe ? 'ఆధారాల చెక్‌లిస్ట్ (ఫిర్యాదు చేసేముందు సిద్ధంగా ఉంచుకోండి)' : 'Evidence Checklist (Keep Ready Before Submitting)'}</span>
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {evidenceList.map((item, idx) => {
            const key = `ev-${idx}`;
            return (
              <label key={key} className={`checklist-item ${evidenceTicks[key] ? 'checked' : ''}`} style={{ padding: '0.7rem 0.9rem' }}>
                <input
                  type="checkbox"
                  className="checklist-checkbox"
                  checked={Boolean(evidenceTicks[key])}
                  onChange={() =>
                    setEvidenceTicks((prev) => ({ ...prev, [key]: !prev[key] }))
                  }
                />
                <span className="checklist-title text-sm" style={{ margin: 0, fontWeight: 600 }}>
                  {item}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      <div className="alert alert-warning mb-3" role="note">
        <AlertTriangle size={19} className="alert-icon" />
        <span className="text-sm">{t.report.autoNotice}</span>
      </div>

      <Link to="/reporting" className="btn btn-primary btn-lg">
        <span>
          {isTe
            ? 'తదుపరి: ఆంధ్రప్రదేశ్ అధికారిక ఫిర్యాదు మార్గదర్శకం'
            : 'Next: Andhra Pradesh Official Reporting Assistance'}
        </span>
        <ArrowRight size={19} />
      </Link>
    </div>
  );
}

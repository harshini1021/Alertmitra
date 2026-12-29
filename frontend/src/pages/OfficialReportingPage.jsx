import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ExternalLink,
  PhoneCall,
  Copy,
  Check,
  AlertTriangle,
  ShieldCheck,
  CheckCircle2,
  FileText,
  Volume2,
} from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';
import { useVoice } from '../context/VoiceContext';
import { getReportingGuideApi } from '../services/api';

export default function OfficialReportingPage() {
  const {
    language,
    incidentAssessment,
    complaintData,
    draftText,
  } = useAlertMitra();
  const { speak } = useVoice();

  const isTe = language === 'te';
  const [guide, setGuide] = useState(null);
  const [selectedId, setSelectedId] = useState(
    incidentAssessment?.recommended_portal || 'financial_fraud_1930'
  );
  const [handoffActive, setHandoffActive] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const rec = incidentAssessment?.recommended_portal || 'financial_fraud_1930';
    setSelectedId(rec);
    getReportingGuideApi(rec)
      .then((res) => setGuide(res))
      .catch(() => setGuide(null));
  }, [incidentAssessment?.recommended_portal]);

  const destinations = guide?.destinations || [
    {
      id: 'chakshu',
      title: {
        te: 'ఎంపిక A: Sanchar Saathi — Chakshu (డబ్బు నష్టం లేదు)',
        en: 'Option A: Sanchar Saathi — Chakshu (No Financial Loss)',
      },
      portal_name: 'Sanchar Saathi (Chakshu)',
      url: 'https://www.sancharsaathi.gov.in/',
      display_url: 'sancharsaathi.gov.in',
      helpline: null,
      when_to_use: {
        te: 'డబ్బు నష్టం లేకుండా వచ్చిన అనుమానాస్పద కాల్, SMS లేదా WhatsApp నివేదించడానికి.',
        en: 'Report suspected fraudulent calls, SMS, or WhatsApp without financial loss.',
      },
      steps: { te: ['sancharsaathi.gov.in తెరవండి → Chakshu ఎంచుకోండి → వివరాలు మీరే నమోదు చేయండి.'], en: ['Open sancharsaathi.gov.in → Choose Chakshu → Complete OTP & submit yourself.'] },
      field_mapping: [],
    },
    {
      id: 'financial_fraud_1930',
      title: {
        te: 'ఎంపిక B: ఆర్థిక మోసం / డబ్బు నష్టం (1930 & cybercrime.gov.in)',
        en: 'Option B: Financial Cyber Fraud (1930 & cybercrime.gov.in)',
      },
      portal_name: 'National Cyber Crime Reporting Portal',
      url: 'https://cybercrime.gov.in/',
      display_url: 'cybercrime.gov.in',
      helpline: '1930',
      when_to_use: {
        te: 'డబ్బు కట్ అయినప్పుడు వెంటనే 1930 కు కాల్ చేసి cybercrime.gov.in లో ఫిర్యాదు చేయండి.',
        en: 'Call 1930 promptly and file on cybercrime.gov.in for financial loss.',
      },
      steps: { te: ['1930 కు కాల్ చేయండి → బ్యాంక్‌కు తెలియజేయండి → cybercrime.gov.in లో మీరే ఫిర్యాదు చేయండి.'], en: ['Call 1930 → Alert your bank → Submit yourself at cybercrime.gov.in.'] },
      field_mapping: [],
    },
    {
      id: 'other_cybercrime',
      title: {
        te: 'ఎంపిక C: ఇతర సైబర్ నేరాలు (cybercrime.gov.in)',
        en: 'Option C: Other Cybercrime (cybercrime.gov.in)',
      },
      portal_name: 'National Cyber Crime Reporting Portal',
      url: 'https://cybercrime.gov.in/',
      display_url: 'cybercrime.gov.in',
      helpline: '1930',
      when_to_use: {
        te: 'ఇతర సైబర్ నేరాలకు పోర్టల్‌లో తగిన వర్గాన్ని ఎంచుకోండి.',
        en: 'Choose the matching complaint category on cybercrime.gov.in.',
      },
      steps: { te: ['cybercrime.gov.in తెరవండి → Report Other Cyber Crime ఎంచుకోండి.'], en: ['Open cybercrime.gov.in → Report Other Cyber Crime.'] },
      field_mapping: [],
    },
  ];

  const activeDest = destinations.find((d) => d.id === selectedId) || destinations[1] || destinations[0];
  const recommendedId = guide?.recommended_id || incidentAssessment?.recommended_portal || 'financial_fraud_1930';
  const activeDraft =
    (isTe ? complaintData?.draft_te : complaintData?.draft_en) ||
    draftText ||
    (isTe ? '(ముందుగా ఫిర్యాదు తయారీ పేజీలో డ్రాఫ్ట్ సిద్ధం చేయండి.)' : '(Generate your draft on the Report Summary page first.)');

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(activeDraft);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleProceed = () => {
    setHandoffActive(true);
    window.open(activeDest.url, '_blank', 'noopener,noreferrer');
    speak(
      isTe
        ? `అధికారిక వెబ్‌సైట్ ${activeDest.display_url} కొత్త ట్యాబ్‌లో తెరుచుకుంది. అక్కడ లాగిన్, OTP మరియు CAPTCHA మీరే పూర్తి చేయండి. AlertMitra ఫిర్యాదును స్వయంగా సమర్పించలేదు.`
        : `Opening the official portal ${activeDest.display_url} in a new tab. Please complete login, OTP, CAPTCHA, and final submission yourself. AlertMitra has not submitted the complaint.`,
      { lang: language, force: true }
    );
  };

  return (
    <div>
      <header className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h1 className="page-title">
              {isTe
                ? 'ఆంధ్రప్రదేశ్ అధికారిక ఫిర్యాదు మార్గదర్శకం'
                : 'Andhra Pradesh Official Reporting Assistant'}
            </h1>
            <p className="page-subtitle">
              {isTe
                ? 'మీ పరిస్థితికి సరిపోయే అధికారిక భారత / ఆంధ్రప్రదేశ్ ప్రభుత్వ పోర్టల్‌ను ఎంచుకుని, దశలవారీ సహాయంతో మీరే ఫిర్యాదు సమర్పించండి.'
                : 'Choose the right official India / Andhra Pradesh reporting portal and complete submission yourself with step-by-step guidance.'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-teal"
            onClick={() =>
              speak(activeDest.when_to_use[language], { lang: language, force: true })
            }
          >
            <Volume2 size={17} />
            <span>{isTe ? 'మార్గదర్శకం వినండి' : 'Hear Guidance'}</span>
          </button>
        </div>
      </header>

      {/* Safety Notice */}
      <div className="alert alert-warning mb-3" role="note">
        <AlertTriangle size={20} className="alert-icon" />
        <span className="text-sm">
          {guide?.safety_notice?.[language] ||
            (isTe
              ? 'AlertMitra AI ఏ ప్రభుత్వ వెబ్‌సైట్‌కు మీ ఫిర్యాదును స్వయంగా పంపదు, అలాగే లాగిన్/OTP/CAPTCHA ను దాటదు.'
              : 'AlertMitra AI never submits complaints automatically and never bypasses login, OTP, CAPTCHA, or consent.')}
        </span>
      </div>

      {/* 3 Andhra Pradesh / India Reporting Option Cards */}
      <div className="grid grid-3 mb-3">
        {destinations.map((dest) => {
          const isRec = dest.id === recommendedId;
          const isSelected = dest.id === selectedId;
          return (
            <button
              key={dest.id}
              type="button"
              className="card"
              onClick={() => {
                setSelectedId(dest.id);
                setHandoffActive(false);
              }}
              style={{
                textAlign: 'left',
                borderWidth: isSelected ? '2.5px' : '1px',
                borderColor: isSelected ? 'var(--color-primary)' : undefined,
                background: isSelected ? 'var(--color-primary-light)' : '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem',
              }}
            >
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {isRec && (
                  <span className="badge badge-teal">
                    <CheckCircle2 size={12} />
                    <span>{isTe ? 'మీకు సిఫార్సు చేయబడింది' : 'Recommended'}</span>
                  </span>
                )}
                {dest.helpline && (
                  <span className="badge badge-danger">{dest.helpline}</span>
                )}
              </div>
              <strong style={{ color: 'var(--color-primary-dark)', fontSize: '0.96rem' }}>
                {dest.title[language]}
              </strong>
              <p className="text-xs text-muted" style={{ margin: 0 }}>
                {dest.when_to_use[language]}
              </p>
            </button>
          );
        })}
      </div>

      {/* Pre-Redirect Summary, Evidence & Proceed Button */}
      <section className="card card-elevated mb-3" style={{ border: '2px solid var(--color-teal)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
          <div>
            <span className="badge badge-verified mb-1">
              <ShieldCheck size={13} />
              <span>{activeDest.portal_name}</span>
            </span>
            <h2 style={{ fontSize: '1.25rem', margin: '0.25rem 0 0' }}>{activeDest.display_url}</h2>
          </div>

          <div className="btn-row">
            {activeDest.helpline && (
              <a href={`tel:${activeDest.helpline}`} className="btn btn-danger btn-lg">
                <PhoneCall size={18} />
                <span>{isTe ? `${activeDest.helpline} కు కాల్ చేయండి` : `Call ${activeDest.helpline}`}</span>
              </a>
            )}
            <button type="button" className="btn btn-primary btn-lg" onClick={handleProceed}>
              <ExternalLink size={18} />
              <span>PROCEED TO OFFICIAL COMPLAINT</span>
            </button>
          </div>
        </div>

        {handoffActive && (
          <div className="alert alert-warning mb-2" role="status">
            <AlertTriangle size={19} className="alert-icon" />
            <span className="text-sm">
              <strong>
                {isTe
                  ? 'స్థితి: ఫిర్యాదు ఇంకా సమర్పించబడలేదు!'
                  : 'Status: Complaint NOT submitted yet!'}
              </strong>{' '}
              {isTe
                ? 'కొత్త ట్యాబ్‌లో తెరిచిన అధికారిక ప్రభుత్వ పోర్టల్‌లో లాగిన్, OTP, CAPTCHA మరియు తుది సమర్పణను మీరే పూర్తి చేయండి.'
                : 'Complete login, OTP, CAPTCHA, and final confirmation yourself on the official portal tab.'}
            </span>
          </div>
        )}

        {/* Incident Summary & Draft Side-by-Side with Step-by-Step Guide */}
        <div className="grid grid-2 mt-2">
          <div className="card" style={{ background: 'var(--color-surface-alt)', padding: '1rem' }}>
            <strong style={{ display: 'block', marginBottom: '0.5rem' }}>
              {isTe ? 'అధికారిక పోర్టల్‌లో మీరు చేయాల్సిన దశలు' : 'Steps to Complete on Official Portal'}
            </strong>
            <ul className="clean-list" style={{ marginBottom: '0.9rem' }}>
              {(activeDest.steps?.[language] || []).map((st) => (
                <li key={st} className="text-sm">
                  {st}
                </li>
              ))}
            </ul>

            {activeDest.field_mapping?.length > 0 && (
              <>
                <strong style={{ display: 'block', marginBottom: '0.45rem', fontSize: '0.92rem' }}>
                  {isTe ? 'ఏ సమాచారం ఏ బాక్స్‌లో రాయాలి?' : 'Which Draft Info Goes Where?'}
                </strong>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {activeDest.field_mapping.map((row, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: '#ffffff',
                        border: '1px solid var(--color-border)',
                        borderRadius: '8px',
                        padding: '0.5rem 0.7rem',
                        fontSize: '0.82rem',
                      }}
                    >
                      <strong>{row.portal_field[language]}:</strong>{' '}
                      <span className="text-muted">{row.source[language]}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="card" style={{ padding: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem', flexWrap: 'wrap' }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <FileText size={16} color="var(--color-primary)" />
                <span>{isTe ? 'కాపీ చేసుకోవడానికి మీ ఫిర్యాదు డ్రాఫ్ట్' : 'Prepared Complaint Draft'}</span>
              </strong>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem' }}
                onClick={handleCopyDraft}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? (isTe ? 'కాపీ అయింది!' : 'Copied!') : isTe ? 'కాపీ చేయండి' : 'Copy'}</span>
              </button>
            </div>
            <pre
              style={{
                whiteSpace: 'pre-wrap',
                fontFamily: 'inherit',
                fontSize: '0.84rem',
                background: 'var(--color-surface-alt)',
                padding: '0.75rem',
                borderRadius: '8px',
                maxHeight: '300px',
                overflowY: 'auto',
                margin: 0,
              }}
            >
              {activeDraft}
            </pre>

            <div className="mt-2">
              <Link to="/report" className="btn btn-outline" style={{ fontSize: '0.84rem' }}>
                {isTe ? 'ఫిర్యాదు డ్రాఫ్ట్‌ను సవరించండి / PDF డౌన్‌లోడ్' : 'Edit Draft / Download PDF'}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

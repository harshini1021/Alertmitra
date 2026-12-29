import { Link } from 'react-router-dom';
import {
  RotateCcw,
  ShieldAlert,
  PhoneCall,
  FileText,
  Ban,
  CheckCircle2,
} from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';
import { SCENARIO_META } from '../data/mockAnalysis';

export default function ChecklistPage() {
  const {
    language,
    t,
    currentAnalysis,
    incidentAssessment,
    checkedIds,
    toggleChecklistItem,
    resetChecklist,
  } = useAlertMitra();

  // Prefer tailored Phase 5 personalized actions when available
  const activeScenario = currentAnalysis || SCENARIO_META.general;
  const actions =
    incidentAssessment?.recommended_actions?.length > 0
      ? incidentAssessment.recommended_actions
      : activeScenario.actions || [];
  const completedCount = actions.filter((item) => checkedIds[item.id]).length;
  const progressPercent = actions.length
    ? Math.round((completedCount / actions.length) * 100)
    : 0;
  const allDone = actions.length > 0 && completedCount === actions.length;

  return (
    <div>
      <header className="page-header">
        <h1 className="page-title">{t.checklist.title}</h1>
        <p className="page-subtitle">
          {language === 'te'
            ? 'ఏ మాత్రం కంగారు పడకండి. కింద ఉన్న దశలను 1, 2, 3 క్రమంలో ఒక్కొక్కటిగా పూర్తి చేసి టిక్ పెట్టండి.'
            : 'Take it one step at a time. Follow Steps 1, 2, 3 below in order and tick each box when done.'}
        </p>
        <div className="mt-1">
          <span className="badge badge-blue">
            {incidentAssessment?.category_label?.[language] || activeScenario.category[language]}
          </span>
        </div>
      </header>

      {/* Progress Bar */}
      <section className="card card-elevated mb-3">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
            flexWrap: 'wrap',
            marginBottom: '0.6rem',
          }}
        >
          <strong style={{ fontSize: '1.02rem' }}>
            {t.checklist.progressLabel}: {completedCount} / {actions.length} ({progressPercent}%)
          </strong>
          <button type="button" className="btn btn-outline" onClick={resetChecklist}>
            <RotateCcw size={15} />
            <span>{t.checklist.resetBtn}</span>
          </button>
        </div>

        <div className="progress-track" aria-label="Checklist progress">
          <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>

        {allDone && (
          <div className="alert alert-success mt-2" role="status">
            <CheckCircle2 size={20} className="alert-icon" />
            <strong>
              {language === 'te'
                ? 'చాలా బాగుంది! మీరు అన్ని ముఖ్య భద్రతా దశలను పూర్తి చేశారు. ఇప్పుడు అవసరమైతే నివేదిక సారాంశాన్ని డౌన్‌లోడ్ చేసుకోండి.'
                : 'Great job! You completed all key safety steps. You can now open the Report Summary if needed.'}
            </strong>
          </div>
        )}
      </section>

      {/* Clear Numbered Step-by-Step Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }} className="mb-3">
        {actions.map((item, idx) => {
          const isChecked = Boolean(checkedIds[item.id]);
          const isUrgent = item.priority ? item.priority === 'urgent' : idx < 2;
          return (
            <label
              key={item.id}
              className={`checklist-item ${isChecked ? 'checked' : ''}`}
              style={{
                padding: '1.1rem 1.15rem',
                borderWidth: isUrgent && !isChecked ? '2px' : '1px',
                borderColor:
                  isUrgent && !isChecked ? 'var(--color-danger-border)' : undefined,
              }}
            >
              <input
                type="checkbox"
                className="checklist-checkbox"
                checked={isChecked}
                onChange={() => toggleChecklistItem(item.id)}
              />

              <div className="checklist-text">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    flexWrap: 'wrap',
                    marginBottom: '0.35rem',
                  }}
                >
                  <span
                    className="badge"
                    style={{
                      background: isChecked ? 'var(--color-success)' : 'var(--color-primary)',
                      color: '#ffffff',
                      fontSize: '0.78rem',
                    }}
                  >
                    {language === 'te' ? `దశ ${idx + 1}` : `Step ${idx + 1}`}
                  </span>
                  {!isChecked && (
                    <span
                      className={`badge ${isUrgent ? 'badge-danger' : 'badge-teal'}`}
                      style={{ fontSize: '0.74rem' }}
                    >
                      {isUrgent
                        ? language === 'te'
                          ? 'తక్షణం చేయండి'
                          : 'DO RIGHT NOW'
                        : language === 'te'
                        ? 'తర్వాత చేయండి'
                        : 'DO NEXT'}
                    </span>
                  )}
                </div>

                <div
                  className="checklist-title"
                  style={{ fontSize: '1.05rem', marginBottom: '0.25rem' }}
                >
                  {item.title[language]}
                </div>
                <p className="checklist-desc" style={{ fontSize: '0.94rem' }}>
                  {item.desc[language]}
                </p>
              </div>
            </label>
          );
        })}
      </div>

      {/* Official Channels + Never Do Cards */}
      <div className="grid grid-2 mb-3">
        <section className="card card-blue">
          <h2 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <PhoneCall size={20} color="var(--color-primary)" />
            <span>{t.checklist.officialTipTitle}</span>
          </h2>
          <p className="text-sm">
            {language === 'te'
              ? 'ఆర్థిక సైబర్ మోసం అయితే వెంటనే 1930 కు కాల్ చేయండి (ఇది 24 గంటలూ పనిచేస్తుంది). cybercrime.gov.in వెబ్‌సైట్ తెరవకపోతే VPN ఆఫ్ చేసి ప్రయత్నించండి లేదా నేరుగా 1930 కు కాల్ చేయండి.'
              : 'For financial cyber fraud, call 1930 right away (works 24/7). If cybercrime.gov.in does not open, turn off any VPN or try Incognito — and rely on 1930 immediately.'}
          </p>
          <Link to="/emergency" className="btn btn-primary">
            {t.nav.emergency}
          </Link>
        </section>

        <section className="card card-danger">
          <h2
            style={{
              fontSize: '1.1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              color: 'var(--color-danger)',
            }}
          >
            <Ban size={20} />
            <span>{t.checklist.neverDoTitle}</span>
          </h2>
          <ul className="clean-list" style={{ marginBottom: 0 }}>
            {t.checklist.neverDoItems.map((rule) => (
              <li key={rule} className="text-sm">
                {rule}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="btn-row">
        <Link to="/report" className="btn btn-teal btn-lg">
          <FileText size={19} />
          <span>{language === 'te' ? 'తదుపరి: తెలుగు & ఇంగ్లీష్ ఫిర్యాదు డ్రాఫ్ట్ →' : 'Next: Prepare Bilingual Complaint →'}</span>
        </Link>
        <Link to="/reporting" className="btn btn-primary btn-lg">
          <span>{language === 'te' ? 'AP అధికారిక రిపోర్ట్' : 'AP Official Reporting'}</span>
        </Link>
      </div>
    </div>
  );
}

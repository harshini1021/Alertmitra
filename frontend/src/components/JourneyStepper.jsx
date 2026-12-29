import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';

const STEPS = [
  { path: '/assistant', te: '1. సమస్య చెప్పండి', en: '1. Tell Problem' },
  { path: '/details', te: '2. వివరాలు & తనిఖీ', en: '2. Details & Check' },
  { path: '/results', te: '3. విశ్లేషణ', en: '3. Assessment' },
  { path: '/checklist', te: '4. చర్యలు', en: '4. Checklist' },
  { path: '/report', te: '5. ఫిర్యాదు డ్రాఫ్ట్', en: '5. Complaint' },
  { path: '/reporting', te: '6. AP అధికారిక రిపోర్ట్', en: '6. AP Report' },
];

/**
 * Always-visible guided journey bar so citizens ALWAYS know
 * what step they are on and where to click next!
 */
export default function JourneyStepper() {
  const { language } = useAlertMitra();
  const { pathname } = useLocation();
  const isTe = language === 'te';

  const currentIdx = STEPS.findIndex((s) => s.path === pathname);
  if (currentIdx === -1) return null;

  const prevStep = currentIdx > 0 ? STEPS[currentIdx - 1] : null;
  const nextStep = currentIdx < STEPS.length - 1 ? STEPS[currentIdx + 1] : null;

  return (
    <nav
      className="no-print"
      aria-label={isTe ? 'మార్గదర్శక దశలు' : 'Guided response steps'}
      style={{
        background: 'linear-gradient(90deg, #e8f1fa 0%, #e6f7f5 100%)',
        borderBottom: '1px solid var(--color-border)',
        padding: '0.6rem 1rem',
      }}
    >
      <div
        style={{
          maxWidth: 'var(--max-width)',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
        }}
      >
        {/* Step pills */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            flexWrap: 'wrap',
          }}
        >
          {STEPS.map((step, idx) => {
            const isCurrent = idx === currentIdx;
            const isDone = idx < currentIdx;
            return (
              <Link
                key={step.path}
                to={step.path}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.28rem 0.65rem',
                  borderRadius: '999px',
                  fontSize: '0.77rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                  background: isCurrent
                    ? 'var(--color-primary)'
                    : isDone
                    ? '#d1fae5'
                    : '#ffffff',
                  color: isCurrent
                    ? '#ffffff'
                    : isDone
                    ? '#065f46'
                    : 'var(--color-text-muted)',
                  border: isCurrent
                    ? '1px solid var(--color-primary-dark)'
                    : '1px solid var(--color-border)',
                }}
              >
                {isDone && <Check size={12} />}
                <span>{isTe ? step.te : step.en}</span>
              </Link>
            );
          })}
        </div>

        {/* Clear Previous / You Are Here / Next Step action bar */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.6rem',
            flexWrap: 'wrap',
          }}
        >
          <span className="text-xs" style={{ fontWeight: 700, color: 'var(--color-primary-dark)' }}>
            {isTe
              ? `మీరు దశ ${currentIdx + 1} / ${STEPS.length} లో ఉన్నారు`
              : `Step ${currentIdx + 1} of ${STEPS.length}`}
            {nextStep
              ? isTe
                ? ` — తదుపరి: ${nextStep.te}`
                : ` — Next: ${nextStep.en}`
              : isTe
              ? ' — చివరి దశ'
              : ' — Final step'}
          </span>

          <div style={{ display: 'flex', gap: '0.45rem' }}>
            {prevStep && (
              <Link
                to={prevStep.path}
                className="btn btn-outline"
                style={{ padding: '0.28rem 0.7rem', fontSize: '0.78rem' }}
              >
                <ArrowLeft size={13} />
                <span>{isTe ? 'వెనుకకు' : 'Back'}</span>
              </Link>
            )}
            {nextStep && (
              <Link
                to={nextStep.path}
                className="btn btn-teal"
                style={{ padding: '0.28rem 0.8rem', fontSize: '0.78rem' }}
              >
                <span>{isTe ? `తదుపరి: ${nextStep.te}` : `Next: ${nextStep.en}`}</span>
                <ArrowRight size={13} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

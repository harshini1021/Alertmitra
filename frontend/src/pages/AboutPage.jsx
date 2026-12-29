import { ShieldCheck, AlertTriangle } from 'lucide-react';
import { useAlertMitra } from '../context/AlertMitraContext';

export default function AboutPage() {
  const { t } = useAlertMitra();

  return (
    <div>
      <header className="page-header">
        <h1 className="page-title">{t.about.title}</h1>
        <p className="page-subtitle">{t.about.subtitle}</p>
      </header>

      <section className="card card-blue mb-3">
        <h2 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldCheck size={23} color="var(--color-primary)" />
          <span>{t.about.missionTitle}</span>
        </h2>
        <p style={{ marginBottom: 0, fontSize: '1.02rem' }}>{t.about.missionBody}</p>
      </section>

      <section className="card card-warning">
        <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <AlertTriangle size={21} color="var(--color-warning)" />
          <span>{t.about.disclaimerTitle}</span>
        </h2>
        <p style={{ marginBottom: 0 }}>{t.about.disclaimerBody}</p>
      </section>
    </div>
  );
}

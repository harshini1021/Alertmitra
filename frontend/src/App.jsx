import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AlertMitraProvider } from './context/AlertMitraContext';
import { VoiceProvider } from './context/VoiceContext';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';

const VoiceAssistantPage = lazy(() => import('./pages/VoiceAssistantPage'));
const ScamDetailsPage = lazy(() => import('./pages/ScamDetailsPage'));
const IndicatorCheckPage = lazy(() => import('./pages/IndicatorCheckPage'));
const AnalysisResultsPage = lazy(() => import('./pages/AnalysisResultsPage'));
const ChecklistPage = lazy(() => import('./pages/ChecklistPage'));
const ReportSummaryPage = lazy(() => import('./pages/ReportSummaryPage'));
const OfficialReportingPage = lazy(() => import('./pages/OfficialReportingPage'));
const EmergencyHelpPage = lazy(() => import('./pages/EmergencyHelpPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));

export default function App() {
  return (
    <AlertMitraProvider>
      <VoiceProvider>
        <BrowserRouter>
          <Layout>
            <Suspense
              fallback={
                <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
                  Loading...
                </div>
              }
            >
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/assistant" element={<VoiceAssistantPage />} />
                <Route path="/details" element={<ScamDetailsPage />} />
                <Route path="/indicators" element={<IndicatorCheckPage />} />
                <Route path="/results" element={<AnalysisResultsPage />} />
                <Route path="/checklist" element={<ChecklistPage />} />
                <Route path="/report" element={<ReportSummaryPage />} />
                <Route path="/reporting" element={<OfficialReportingPage />} />
                <Route path="/emergency" element={<EmergencyHelpPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </Layout>
        </BrowserRouter>
      </VoiceProvider>
    </AlertMitraProvider>
  );
}

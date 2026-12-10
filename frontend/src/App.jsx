import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { api, getToken, setToken } from './api/client';
import Sidebar from './components/Sidebar';
import PrintableReport from './components/PrintableReport';
import AuthPage from './pages/AuthPage';
import OverviewPage from './pages/OverviewPage';
import ScreeningLabPage from './pages/ScreeningLabPage';
import FeaturePcaPage from './pages/FeaturePcaPage';
import ModelsShapPage from './pages/ModelsShapPage';
import MdqPage from './pages/MdqPage';
import MoodTrackerPage from './pages/MoodTrackerPage';
import ClinicianReportsPage from './pages/ClinicianReportsPage';

const PAGE_META = {
  overview: { title: 'Clinical Overview', subtitle: 'Patient activity, screenings, and care queue' },
  screening: { title: 'EEG Screening Lab', subtitle: 'Evaluate EEG profiles and key contributing factors' },
  mdq: { title: 'MDQ Assessment', subtitle: 'Structured Mood Disorder Questionnaire screening' },
  mood: { title: 'Daily Mood Journal', subtitle: 'Longitudinal mood, energy, and sleep monitoring' },
  pca: { title: 'Features & PCA', subtitle: 'Biomarker ranking and dimensionality projection' },
  models: { title: 'Models & SHAP', subtitle: 'Classifier benchmarks and global explainability' },
  reports: { title: 'Review Queue & Reports', subtitle: 'Clinician sign-off, patient registry, and summaries' },
};

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activePage, setActivePage] = useState('overview');
  const [reportDetail, setReportDetail] = useState(null);
  const [reportError, setReportError] = useState('');

  useEffect(() => {
    const tok = getToken();
    if (!tok) {
      setCheckingAuth(false);
      return;
    }
    api
      .me()
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => setToken(''))
      .finally(() => setCheckingAuth(false));
  }, []);

  function handleAuthenticated({ token, user: u }) {
    setToken(token);
    setUser(u);
  }

  function handleLogout() {
    setToken('');
    setUser(null);
    setActivePage('overview');
  }

  async function handleOpenReport(screeningId) {
    setReportError('');
    try {
      const detail = await api.screeningDetail(screeningId);
      setReportDetail(detail);
    } catch (err) {
      setReportError(err.message || 'Unable to load screening report.');
    }
  }

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Loading MindCare AI...
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthenticated={handleAuthenticated} />;
  }

  const meta = PAGE_META[activePage] || PAGE_META.overview;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activePage={activePage}
        onSelect={setActivePage}
        user={user}
        onLogout={handleLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/90 bg-white/90 px-6 py-3.5 backdrop-blur-md sm:px-8">
          <div>
            <h2 className="text-sm font-bold tracking-tight text-slate-900">{meta.title}</h2>
            <p className="text-[11px] text-slate-500">{meta.subtitle}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/80 px-3 py-1 text-[11px] font-medium text-indigo-800 sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
              Clinical Decision Support
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-semibold capitalize text-slate-700">
              {user.role}
            </span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
          <div className="mx-auto max-w-7xl">
            {reportError && (
              <div className="mb-4 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
                <span>{reportError}</span>
                <button onClick={() => setReportError('')} className="font-semibold hover:underline">
                  Dismiss
                </button>
              </div>
            )}
            {activePage === 'overview' && <OverviewPage onNavigate={setActivePage} user={user} />}
            {activePage === 'screening' && <ScreeningLabPage onOpenReport={handleOpenReport} />}
            {activePage === 'pca' && <FeaturePcaPage />}
            {activePage === 'models' && <ModelsShapPage user={user} />}
            {activePage === 'mdq' && <MdqPage />}
            {activePage === 'mood' && <MoodTrackerPage />}
            {activePage === 'reports' && <ClinicianReportsPage user={user} onOpenReport={handleOpenReport} />}
          </div>
        </main>
      </div>

      {reportDetail && <PrintableReport detail={reportDetail} onClose={() => setReportDetail(null)} />}
    </div>
  );
}

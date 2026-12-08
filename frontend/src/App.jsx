import React, { useEffect, useState } from 'react';
import { api, getToken, setToken } from './api/client';
import Sidebar from './components/Sidebar';
import PrintableReport from './components/PrintableReport';
import AuthPage from './pages/AuthPage';
import OverviewPage from './pages/OverviewPage';
import ScreeningLabPage from './pages/ScreeningLabPage';
import EdaPage from './pages/EdaPage';
import BandPowerPage from './pages/BandPowerPage';
import ConnectivityPage from './pages/ConnectivityPage';
import FeaturePcaPage from './pages/FeaturePcaPage';
import ModelsShapPage from './pages/ModelsShapPage';
import MdqPage from './pages/MdqPage';
import MoodTrackerPage from './pages/MoodTrackerPage';
import ClinicianReportsPage from './pages/ClinicianReportsPage';

export default function App() {
  const [user, setUser] = useState(null);
  const [dbBackend, setDbBackend] = useState('mongodb');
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
        setDbBackend(res.db_backend || 'mongodb');
      })
      .catch(() => setToken(''))
      .finally(() => setCheckingAuth(false));
  }, []);

  function handleAuthenticated({ token, user: u, db_backend }) {
    setToken(token);
    setUser(u);
    setDbBackend(db_backend || 'mongodb');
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
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Initializing MindCare AI workstation...
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="flex min-h-screen bg-[#f6f8fa]">
      <Sidebar
        activePage={activePage}
        onSelect={setActivePage}
        user={user}
        dbBackend={dbBackend}
        onLogout={handleLogout}
      />

      <main className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-7xl">
          {reportError && (
            <div className="mb-4 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
              <span>{reportError}</span>
              <button onClick={() => setReportError('')} className="font-semibold hover:underline">
                Dismiss
              </button>
            </div>
          )}
          {activePage === 'overview' && <OverviewPage onNavigate={setActivePage} />}
          {activePage === 'screening' && <ScreeningLabPage onOpenReport={handleOpenReport} />}
          {activePage === 'eda' && <EdaPage />}
          {activePage === 'bandpower' && <BandPowerPage />}
          {activePage === 'connectivity' && <ConnectivityPage />}
          {activePage === 'pca' && <FeaturePcaPage />}
          {activePage === 'models' && <ModelsShapPage user={user} />}
          {activePage === 'mdq' && <MdqPage />}
          {activePage === 'mood' && <MoodTrackerPage />}
          {activePage === 'reports' && <ClinicianReportsPage user={user} onOpenReport={handleOpenReport} />}
        </div>
      </main>

      {reportDetail && <PrintableReport detail={reportDetail} onClose={() => setReportDetail(null)} />}
    </div>
  );
}

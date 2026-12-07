import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { initAuth } from './lib/googleWorkspace.ts';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { CandidatePortal } from './components/CandidatePortal.tsx';

type AppView = 'candidate' | 'admin';

function readInitialView(): AppView {
  if (typeof window !== 'undefined' && window.location.hash === '#admin') {
    return 'admin';
  }
  return 'candidate';
}

export default function App() {
  const [view, setView] = useState<AppView>(readInitialView);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleAccessToken(token);
      },
      (user) => {
        setGoogleUser(user);
        setGoogleAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      setView(window.location.hash === '#admin' ? 'admin' : 'candidate');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateTo = (nextView: AppView) => {
    setView(nextView);
    window.location.hash = nextView === 'admin' ? '#admin' : '';
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Clean Header without top navigation menu */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs no-print">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('candidate');
            }}
            className="flex items-center gap-3 font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 min-w-0"
          >
            <img
              src="./assets/aistudio/LOGO_RSUTK_HD_807e4ad8.png"
              alt="Logo RSU Trimedika Ketapang"
              className="h-9 w-9 shrink-0 object-contain"
            />
            <span className="truncate">
              Rekrutmen Staff Keuangan / Kasir RSU Trimedika Ketapang
            </span>
          </a>

          {view === 'admin' && (
            <button
              type="button"
              onClick={() => navigateTo('candidate')}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Kembali ke Portal Kandidat
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {view === 'candidate' ? (
          <CandidatePortal
            onSubmissionComplete={() => {
              setRefreshSignal((n) => n + 1);
            }}
          />
        ) : (
          <AdminDashboard
            adminToken={adminToken}
            adminUsername={adminUsername}
            onAdminAuthUpdated={(token, username) => {
              setAdminToken(token);
              setAdminUsername(username);
            }}
            googleUser={googleUser}
            googleAccessToken={googleAccessToken}
            onGoogleAuthUpdated={(user, token) => {
              setGoogleUser(user);
              setGoogleAccessToken(token);
            }}
            refreshSignal={refreshSignal}
          />
        )}
      </main>

      {/* Quiet Footer with discreet Admin HR access */}
      <footer className="border-t border-slate-200 bg-white py-5 text-xs text-slate-500 no-print">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <span>Rekrutmen Staff Keuangan / Kasir RSU Trimedika Ketapang</span>
          <button
            type="button"
            onClick={() => navigateTo(view === 'admin' ? 'candidate' : 'admin')}
            className="text-slate-500 underline-offset-4 hover:text-slate-900 hover:underline whitespace-nowrap"
          >
            {view === 'admin' ? 'Halaman Peserta Ujian' : 'Console Admin HR'}
          </button>
        </div>
      </footer>
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import './index.css';
import { getSession, getSettings } from './utils/storage';

// Pages
import StartShow    from './components/StartShow';
import Dashboard    from './components/Dashboard';
import NewTransaction from './components/NewTransaction';
import Inventory    from './components/Inventory';
import EndOfDay     from './components/EndOfDay';
import BottomNav    from './components/BottomNav';
import Toast        from './components/Toast';

// Register service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

export const AppContext = React.createContext(null);

export default function App() {
  const [page,       setPage]    = useState('dashboard');
  const [session,    setSession] = useState(null);
  const [settings,   setSettings]= useState(getSettings());
  const [toast,      setToast]   = useState(null);
  const [isOnline,   setIsOnline]= useState(navigator.onLine);

  // Load session on mount
  useEffect(() => {
    const s = getSession();
    if (s?.active) setSession(s);
  }, []);

  // Online/offline detection
  useEffect(() => {
    const on  = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener('online',  on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const showToast = (msg, type = 'success', duration = 2500) => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), duration);
  };

  const refreshSession = () => {
    const s = getSession();
    setSession(s?.active ? s : null);
  };

  const ctx = { session, setSession, settings, setSettings, showToast,
                refreshSession, isOnline, setPage };

  // No active session → show start screen
  if (!session) {
    return (
      <AppContext.Provider value={ctx}>
        <StartShow />
        {toast && <Toast {...toast} />}
      </AppContext.Provider>
    );
  }

  return (
    <AppContext.Provider value={ctx}>
      <div style={{ position: 'fixed', inset: 0, background: 'var(--navy)' }}>

        {/* Online/offline indicator */}
        {!isOnline && (
          <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, zIndex: 500,
            background: 'var(--coral-dark)', padding: '6px',
            textAlign: 'center', fontSize: '0.75rem', fontWeight: 600,
          }}>
            📵 Offline — transactions saved locally
          </div>
        )}

        {/* Page content */}
        {page === 'dashboard'    && <Dashboard    />}
        {page === 'transaction'  && <NewTransaction />}
        {page === 'inventory'    && <Inventory    />}
        {page === 'eod'          && <EndOfDay     />}

        {/* Bottom navigation */}
        <BottomNav page={page} setPage={setPage} />

        {/* Toast */}
        {toast && <Toast {...toast} />}
      </div>
    </AppContext.Provider>
  );
}

import { apiClient } from '../services/api.ts';
import { useEffect, useState, type FormEvent } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDraftQuery, useSettings } from '../hooks/useBillingData.ts';
import { useAppStore } from '../store/useAppStore.ts';
import { BillViewModal } from '../components/invoice/BillViewModal.tsx';
import { PrintArea } from '../components/invoice/PrintArea.tsx';

const TABS = [
  { key: 'home', path: '/', label: 'Summary' },
  { key: 'bill', path: '/bill', label: 'New bill' },
  { key: 'bills', path: '/bills', label: 'Bills' },
  { key: 'acct', path: '/expenses', label: 'Expenses' },
  { key: 'menu', path: '/services', label: 'Services' },
  { key: 'set', path: '/settings', label: 'Settings' },
] as const;

function resetSession() {
  delete apiClient.defaults.headers.common.Authorization;
  window.location.replace('/');
}

export function AppLayout() {
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const id = apiClient.interceptors.response.use(undefined, err => {
      if (err.response?.status === 401 && err.config?.url !== '/login') resetSession();
      return Promise.reject(err);
    });
    return () => apiClient.interceptors.response.eject(id);
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      const { data } = await apiClient.post('/login', {
        username: String(form.get('username')).trim(), password: form.get('password')
      }, { timeout: 90000 });
      if (!/^[a-f0-9]{64}$/.test(data.token)) throw new Error('Invalid response');
      apiClient.defaults.headers.common.Authorization = 'Bearer ' + data.token;
      window.setTimeout(resetSession, data.lifetime);
      setSignedIn(true);
    } catch (err) {
      const status = (err as { response?: { status?: number } }).response?.status;
      setError(status === 401 ? 'Incorrect username or password.' :
        status === 429 ? 'Too many attempts. Try again in a minute.' :
        status === 503 ? 'Login setup is incomplete. Contact the owner.' :
        'Could not reach the billing server. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (signedIn) return <BillingLayout />;
  return (
    <div style={{minHeight:'100dvh',display:'grid',placeItems:'center',padding:20}}>
      <form onSubmit={login} style={{width:'100%',maxWidth:400,display:'grid',gap:20,
        padding:'clamp(22px,5vw,36px)',background:'var(--card)',border:'1px solid var(--line)',
        borderRadius:18,boxShadow:'0 14px 45px #15285f12'}}>
        <div style={{display:'flex',alignItems:'center',gap:10,fontWeight:700}}>
          <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
            <rect width="36" height="36" rx="10" fill="var(--main)"/>
            <path d="M11 8h14v20l-4-2-3 2-3-2-4 2zM15 14h6m-6 5h4" stroke="white" strokeWidth="2" fill="none"/>
          </svg>
          Office Accounts
        </div>
        <h1 style={{fontSize:26}}>Sign in to billing</h1>
        <label>Username<input name="username" required autoComplete="username" /></label>
        <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
        {error && <p role="alert" className="bad">{error}</p>}
        <button className="go" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}

function BillingLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { data: settings } = useSettings();
  const { data: draft } = useDraftQuery();
  const { note, cartLoaded, setCart, setCartLoaded } = useAppStore();

  useEffect(() => {
    if (draft && !cartLoaded) {
      setCart(draft);
      setCartLoaded(true);
    }
  }, [draft, cartLoaded, setCart, setCartLoaded]);

  const isCurrent = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <>
      <header>
        <div>
          <h1 id="shop">{settings?.name || 'Your business name'}</h1>
          <nav aria-label="Screens">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                data-tab={t.key}
                aria-current={isCurrent(t.path) ? 'page' : undefined}
                onClick={() => navigate(t.path)}
              >
                {t.label}
              </button>
            ))}
            <button type="button" onClick={async () => {
              try { await apiClient.post('/logout', {}, { timeout: 5000 }); }
              catch { /* Clear local access even when offline. */ }
              finally { resetSession(); }
            }}>Sign out</button>
          </nav>
        </div>
      </header>
      <div id="note" role="status" hidden={!note}>
        {note?.text || ''}
      </div>
      <main>
        <Outlet />
      </main>
      <BillViewModal />
      <PrintArea />
    </>
  );
}

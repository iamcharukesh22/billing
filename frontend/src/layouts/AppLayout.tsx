import { useEffect } from 'react';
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

export function AppLayout() {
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

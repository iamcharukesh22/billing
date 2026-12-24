import { useEffect, useRef, useState } from 'react';
import {
  P,
  amt,
  calcBill,
  rs,
  summaryRows,
  type AccountType,
  type DraftCart,
  type PayMethod,
  type ProductDTO,
} from '@office-billing/shared';
import {
  useCreateInvoice,
  useInvoices,
  useProducts,
  useSettings,
} from '../hooks/useBillingData.ts';
import { api } from '../services/api.ts';
import { blankCart, useAppStore } from '../store/useAppStore.ts';

const PAY_METHODS: PayMethod[] = ['Cash', 'UPI', 'Bank transfer', 'Credit'];

export function NewBill() {
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: settings } = useSettings();
  const { data: products = [] } = useProducts();
  const { data: invoices = [] } = useInvoices();
  const createInvoice = useCreateInvoice();
  const { cart, cartLoaded, setCart, showNote, setPrintJob } = useAppStore();

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const updateCart = (next: DraftCart) => {
    setCart(next);
    if (!cartLoaded) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      api.saveDraft(next).catch(() => {});
    }, 250);
  };

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const gstEnabled = Boolean(settings?.gst);
  const shopPre = settings?.pre ?? 'INV-';
  const nextNo =
    invoices.length > 0
      ? Math.max(...invoices.map((b) => b.seqNumber ?? b.id)) + 1
      : 1;

  const q = search.trim().toLowerCase();
  const found = products.filter(
    (m) => !q || (/^\d+$/.test(q) && m.id === Number(q)) || m.name.toLowerCase().includes(q)
  );

  const addProduct = (m: ProductDTO) => {
    const existing = cart.lines.find((x) => x.id === m.id);
    const lines = existing
      ? cart.lines.map((x) => (x.id === m.id ? { ...x, qty: +(x.qty + 1).toFixed(3) } : x))
      : [...cart.lines, { ...m, qty: 1 }];
    setSearch('');
    updateCart({ ...cart, lines });
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      const f = search.trim();
      const match = found.find((x) => String(x.id) === f) || found[0];
      if (f && match) {
        addProduct(match);
      }
    }
  };

  const handleCustomerField = (
    field: 'name' | 'phone' | 'gstin' | 'state',
    value: string
  ) => {
    const next = { ...cart, [field]: value };
    if (field === 'name') {
      const prev = invoices.filter((b) => b.cust.name && b.cust.name === value).pop();
      if (prev) {
        next.phone = prev.cust.phone;
        next.gstin = prev.cust.gstin;
        next.state = prev.cust.state;
      }
    }
    updateCart(next);
  };

  const handleLineChange = (index: number, key: 'qty' | 'price', raw: string) => {
    const lines = cart.lines.map((l, i) => {
      if (i !== index) return l;
      return {
        ...l,
        [key]: key === 'qty' ? Math.max(0, parseFloat(raw) || 0) : P(raw),
      };
    });
    updateCart({ ...cart, lines });
  };

  const handleRemoveLine = (index: number) => {
    const lines = cart.lines.filter((_, i) => i !== index);
    updateCart({ ...cart, lines });
  };

  const handleClear = async () => {
    const empty = blankCart();
    setCart(empty);
    try {
      await api.clearDraft();
    } catch {
      // ignore
    }
  };

  const calc = calcBill(cart, {
    gst: Boolean(settings?.gst),
    incl: Boolean(settings?.incl),
  });

  const handleSave = async (shouldPrint: boolean) => {
    if (!calc.items.length || !calc.total || submitting) return;
    if (cart.pay === 'Credit' && !cart.name.trim()) {
      showNote('Enter the customer name for a credit bill.');
      nameInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const idempotencyKey = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const saved = await createInvoice.mutateAsync({ ...cart, idempotencyKey });
      setCart(blankCart());
      showNote(`Bill ${saved.no} saved, ${rs(saved.total)}.`);
      if (shouldPrint) {
        setPrintJob({ bill: saved, paper: settings?.paper || 'A4' });
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not save bill. Please try again.';
      showNote(msg, true);
    } finally {
      setSubmitting(false);
    }
  };

  const customerNames = [...new Set(invoices.map((b) => b.cust.name).filter(Boolean))];
  const sumRows = summaryRows(calc, rs);

  return (
    <section id="bill" data-page="">
      <div>
        <div className="box">
          <div className="g3">
            <label>
              Customer name
              <input
                id="c-name"
                ref={nameInputRef}
                list="cl"
                maxLength={60}
                autoComplete="off"
                placeholder="Walk-in customer"
                value={cart.name}
                onChange={(e) => handleCustomerField('name', e.target.value)}
              />
            </label>
            <datalist id="cl">
              {customerNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <label>
              Phone
              <input
                id="c-phone"
                maxLength={20}
                inputMode="tel"
                autoComplete="off"
                value={cart.phone}
                onChange={(e) => handleCustomerField('phone', e.target.value)}
              />
            </label>
            <label className="gst" hidden={!gstEnabled}>
              Customer GSTIN
              <input
                id="c-gstin"
                maxLength={15}
                autoComplete="off"
                value={cart.gstin}
                onChange={(e) => handleCustomerField('gstin', e.target.value)}
              />
            </label>
            <label className="gst" hidden={!gstEnabled}>
              Customer state, if outside yours
              <input
                id="c-state"
                maxLength={40}
                autoComplete="off"
                placeholder="Same state"
                value={cart.state}
                onChange={(e) => handleCustomerField('state', e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="box">
          <input
            id="find"
            type="search"
            placeholder="Search product name or number, then Enter"
            aria-label="Search product"
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleSearchKeyDown}
          />
          <div id="hits">
            {found.length ? (
              found.slice(0, 12).map((m) => (
                <button key={m.id} type="button" data-id={m.id} onClick={() => addProduct(m)}>
                  {m.name}
                  <span className="mut">{rs(m.price)}</span>
                </button>
              ))
            ) : (
              <p className="mut">No product found. Add it on the Services screen.</p>
            )}
          </div>

          <div id="lines" style={{ marginTop: 14 }}>
            {cart.lines.length ? (
              <>
                <div className="ln h">
                  <div>Item</div>
                  <span>Quantity</span>
                  <span>Rate ₹</span>
                  <span>Amount</span>
                  <span />
                </div>
                {cart.lines.map((l, i) => (
                  <div className="ln" key={`${l.id}-${i}`}>
                    <div>
                      {l.name}{' '}
                      <span className="mut">
                        {l.unit}
                        {gstEnabled ? `, GST ${l.gst}%` : ''}
                      </span>
                    </div>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      id={`q${i}`}
                      aria-label="Quantity"
                      value={l.qty}
                      onChange={(e) => handleLineChange(i, 'qty', e.target.value)}
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      id={`p${i}`}
                      aria-label="Rate"
                      value={l.price / 100}
                      onChange={(e) => handleLineChange(i, 'price', e.target.value)}
                    />
                    <output id={`a${i}`}>{rs(amt(l))}</output>
                    <button
                      type="button"
                      aria-label={`Remove ${l.name}`}
                      onClick={() => handleRemoveLine(i)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </>
            ) : (
              <p className="mut" style={{ padding: '20px 0', textAlign: 'center' }}>
                Tap a product to start the bill.
              </p>
            )}
          </div>
        </div>
      </div>

      <aside id="side" className="box" aria-label="Bill total">
        <div className="sum">
          <h2 id="no">Bill {shopPre + nextNo}</h2>
          <button id="clear" type="button" onClick={handleClear}>
            Clear
          </button>
        </div>

        <label style={{ marginTop: 8 }}>
          Discount in ₹
          <input
            id="disc"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={cart.disc}
            onChange={(e) => updateCart({ ...cart, disc: e.target.value })}
          />
        </label>

        <div id="sums" style={{ marginTop: 12 }}>
          {sumRows.map(([label, value], idx) => (
            <div className="sum" key={idx}>
              <span>{label}</span>
              <span>{value}</span>
            </div>
          ))}
          <div className="sum tot">
            <span>Total</span>
            <span>₹{(calc.total / 100).toLocaleString('en-IN')}</span>
          </div>
        </div>

        <div className="seg" id="pays">
          {PAY_METHODS.map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={o === cart.pay}
              onClick={() => updateCart({ ...cart, pay: o })}
            >
              {o}
            </button>
          ))}
        </div>

        <div
          id="advw"
          className="g3"
          style={{ gridTemplateColumns: '1fr 1fr' }}
          hidden={cart.pay !== 'Credit'}
        >
          <label>
            Received now in ₹
            <input
              id="adv"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={cart.adv}
              onChange={(e) => updateCart({ ...cart, adv: e.target.value })}
            />
          </label>
          <label>
            Received in
            <select
              id="advacc"
              value={cart.advacc}
              onChange={(e) =>
                updateCart({ ...cart, advacc: e.target.value as AccountType })
              }
            >
              <option>Cash</option>
              <option>Bank</option>
            </select>
          </label>
        </div>

        <div className="acts">
          <button
            id="saveprint"
            className="go"
            type="button"
            disabled={!calc.items.length || !calc.total || submitting}
            onClick={() => handleSave(true)}
          >
            Save and print
          </button>
          <button
            id="save"
            type="button"
            disabled={!calc.items.length || !calc.total || submitting}
            onClick={() => handleSave(false)}
          >
            Save only
          </button>
        </div>
      </aside>
    </section>
  );
}

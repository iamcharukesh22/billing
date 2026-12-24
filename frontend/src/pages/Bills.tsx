import { useState } from 'react';
import { day, due, paid, rs, taxOf, when } from '@office-billing/shared';
import { useInvoices } from '../hooks/useBillingData.ts';
import { useAppStore } from '../store/useAppStore.ts';

export function Bills() {
  const todayStr = day(Date.now());
  const [from, setFrom] = useState(todayStr);
  const [to, setTo] = useState(todayStr);
  const [search, setSearch] = useState('');
  const [dueOnly, setDueOnly] = useState(false);

  const { data: invoices = [] } = useInvoices({
    from: from || undefined,
    to: to || undefined,
    search: search || undefined,
    dueOnly,
  });
  const { setViewingBill } = useAppStore();

  const reversed = invoices.slice().reverse();
  const ok = reversed.filter((b) => !b.off);
  const sum = (fn: (b: (typeof ok)[number]) => number) => ok.reduce((a, b) => a + fn(b), 0);

  const figs: Array<[string, string | number]> = [
    ['Total sales', rs(sum((b) => b.total))],
    ['Bills', ok.length],
    ['Received', rs(sum(paid))],
    ['Money due', rs(sum(due))],
    ['GST in sales', rs(sum(taxOf))],
  ];

  return (
    <section id="bills" data-page="">
      <div className="head">
        <h2>Bills</h2>
        <div className="row">
          <label>
            From
            <input
              type="date"
              id="from"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            To
            <input
              type="date"
              id="to"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <button
            id="today"
            type="button"
            onClick={() => {
              const t = day(Date.now());
              setFrom(t);
              setTo(t);
            }}
          >
            Today
          </button>
          <button
            id="alld"
            type="button"
            onClick={() => {
              setFrom('');
              setTo('');
            }}
          >
            All dates
          </button>
        </div>
      </div>

      <input
        id="bfind"
        type="search"
        placeholder="Search customer, phone or bill number"
        aria-label="Search bills"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="figs" id="figs">
        {figs.map(([label, val]) => (
          <div key={label}>
            <span className="mut">{label}</span>
            <b>{val}</b>
          </div>
        ))}
      </div>

      <label className="chk" style={{ marginBottom: 12 }}>
        <input
          type="checkbox"
          id="dueonly"
          checked={dueOnly}
          onChange={(e) => setDueOnly(e.target.checked)}
        />
        Show only bills with money due
      </label>

      <div id="list">
        {reversed.length ? (
          <>
            {reversed.slice(0, 300).map((b) => {
              const d = due(b);
              return (
                <div className={`rec ${b.off ? 'off' : ''}`} key={b.id}>
                  <div>
                    <b>{b.no}</b> {b.cust.name || 'Walk-in customer'}
                    <br />
                    <span className="mut">
                      {when(b.at)}, {b.pay}
                    </span>
                    {b.off ? (
                      <>
                        {' '}
                        <b className="bad">Cancelled</b>
                      </>
                    ) : d > 0 ? (
                      <>
                        {' '}
                        <b className="bad">Due {rs(d)}</b>
                      </>
                    ) : null}
                  </div>
                  <strong>{rs(b.total)}</strong>
                  <button type="button" data-no={b.id} onClick={() => setViewingBill(b)}>
                    Open
                  </button>
                </div>
              );
            })}
            {reversed.length > 300 && (
              <p className="mut">Showing the latest 300. Choose fewer dates to see the others.</p>
            )}
          </>
        ) : (
          <p className="mut">No bills found.</p>
        )}
      </div>
    </section>
  );
}

import { useState } from 'react';
import { day, niceDate, rs, type AccountType } from '@office-billing/shared';
import { useCashBook, useSettings, useSummary } from '../hooks/useBillingData.ts';
import { api } from '../services/api.ts';
import { useAppStore } from '../store/useAppStore.ts';

function currentMonthRange(): [string, string] {
  const d = new Date();
  return [
    day(new Date(d.getFullYear(), d.getMonth(), 1)),
    day(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
  ];
}

export function Summary() {
  const [[from, to], setRange] = useState<[string, string]>(currentMonthRange);
  const [acc, setAcc] = useState<AccountType | ''>('');
  const { data: settings } = useSettings();
  const { data: summary } = useSummary(from, to);
  const { data: book } = useCashBook(from, to, acc);
  const { showNote } = useAppStore();

  const gstEnabled = Boolean(settings?.gst);

  const handleThisMonth = () => setRange(currentMonthRange());

  const handleFinancialYear = () => {
    const d = new Date();
    const y = d.getFullYear() - (d.getMonth() < 3 ? 1 : 0);
    setRange([`${y}-04-01`, `${y + 1}-03-31`]);
  };

  const handleDownloadCsv = async () => {
    try {
      const csv = await api.exportCashBookCsv({ from, to, acc });
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cash-and-bank-book.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      showNote('Could not download CSV.');
    }
  };

  const figCards: Array<[string, number]> = [
    ['Profit', summary?.profit ?? 0],
    [gstEnabled ? 'Billed, without GST' : 'Billed', summary?.sales ?? 0],
    ['Other income', summary?.other ?? 0],
    ['Expenses', summary?.expenses ?? 0],
    ...(gstEnabled
      ? ([
          ['GST on your bills', summary?.gstOnBills ?? 0],
          ['GST on expenses', summary?.gstOnExpenses ?? 0],
        ] as Array<[string, number]>)
      : []),
  ];

  const balCards: Array<[string, number]> = [
    ['Cash in hand', summary?.cashBalance ?? 0],
    ['Bank', summary?.bankBalance ?? 0],
    ['Customers owe you', summary?.customersOwe ?? 0],
    ['You have to pay', summary?.youOwe ?? 0],
  ];

  const categories = summary?.categories || [];
  const maxCat = categories.length ? categories[0].amount : 1;
  const customerDues = summary?.customerDues || [];
  const bookRows = book?.rows || [];
  const visibleRows = bookRows.slice(-300);

  return (
    <section id="home" data-page="">
      <div className="head">
        <h2>Summary</h2>
        <div className="row">
          <label>
            From
            <input
              type="date"
              id="h-from"
              value={from}
              onChange={(e) => setRange([e.target.value, to])}
            />
          </label>
          <label>
            To
            <input
              type="date"
              id="h-to"
              value={to}
              onChange={(e) => setRange([from, e.target.value])}
            />
          </label>
          <button id="h-m" type="button" onClick={handleThisMonth}>
            This month
          </button>
          <button id="h-y" type="button" onClick={handleFinancialYear}>
            Financial year
          </button>
        </div>
      </div>

      <div className="figs" id="hfigs">
        {figCards.map(([label, value]) => (
          <div key={label}>
            <span className="mut">{label}</span>
            <b>{rs(value)}</b>
          </div>
        ))}
      </div>

      <h2 style={{ fontSize: 18 }}>Balance on the &quot;To&quot; date</h2>
      <div className="figs" id="hbal" style={{ marginTop: 8 }}>
        {balCards.map(([label, value]) => (
          <div key={label}>
            <span className="mut">{label}</span>
            <b>{rs(value)}</b>
          </div>
        ))}
      </div>

      <div className="two2">
        <div className="box">
          <h2 style={{ fontSize: 18 }}>Where the money went</h2>
          <div id="hcat">
            {categories.length ? (
              categories.map((c) => (
                <div className="bar" key={c.category}>
                  <span>{c.category}</span>
                  <i style={{ width: `${Math.max(1, (c.amount / maxCat) * 100)}%` }} />
                  <span>{rs(c.amount)}</span>
                </div>
              ))
            ) : (
              <p className="mut">No expenses on these dates.</p>
            )}
          </div>
        </div>

        <div className="box">
          <h2 style={{ fontSize: 18 }}>Customers who owe you</h2>
          <div id="hdue">
            {customerDues.length ? (
              customerDues.map((c) => (
                <div className="sum" style={{ padding: '6px 0' }} key={c.name}>
                  <span>{c.name}</span>
                  <b>{rs(c.amount)}</b>
                </div>
              ))
            ) : (
              <p className="mut">Nobody owes you money.</p>
            )}
          </div>
        </div>
      </div>

      <div className="box">
        <div className="head">
          <h2 style={{ fontSize: 18 }}>Cash and bank book</h2>
          <div className="row">
            <select
              id="h-acc"
              aria-label="Account"
              style={{ width: 'auto' }}
              value={acc}
              onChange={(e) => setAcc(e.target.value as AccountType | '')}
            >
              <option value="">Cash and bank</option>
              <option>Cash</option>
              <option>Bank</option>
            </select>
            <button id="h-csv" type="button" onClick={handleDownloadCsv}>
              Download for Excel
            </button>
          </div>
        </div>

        <div id="hbook">
          <div className="bk mut" style={{ border: 0 }}>
            <span>Date</span>
            <span>Details</span>
            <span>In or out</span>
            <span>Balance</span>
          </div>
          <div className="bk">
            <span>{from ? niceDate(from) : ''}</span>
            <span>Opening balance</span>
            <span />
            <span>{rs(book?.start ?? 0)}</span>
          </div>
          {book && (
            <>
              {visibleRows.map((m, idx) => (
                <div className="bk" key={`${m.d}-${m.t}-${idx}`}>
                  <span>{niceDate(m.d)}</span>
                  <span>
                    {m.text} <span className="mut">{m.acc}</span>
                  </span>
                  <span className={m.amt < 0 ? 'minus' : ''}>
                    {(m.amt > 0 ? '+' : '') + rs(m.amt)}
                  </span>
                  <span>{rs(m.bal)}</span>
                </div>
              ))}
              {bookRows.length > 300 && (
                <p className="mut">Showing the latest 300. The download has all of them.</p>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

import type {
  AccountEntryDTO,
  AccountType,
  BillCalculation,
  CartLine,
  CashBookMove,
  CashBookRow,
  DraftCart,
  InvoiceDTO,
  PaymentDTO,
  ShopSettings,
  TaxBreakdown,
} from '../types/index.js';

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Rent',
  'Salary',
  'Electricity',
  'Internet and phone',
  'Software and hosting',
  'Travel',
  'Stationery',
  'Tea and food',
  'Repairs',
  'Professional fees',
  'Taxes and fees',
  'Other',
] as const;

export const DEFAULT_INCOME_CATEGORIES = ['Interest', 'Commission', 'Refund', 'Other'] as const;

export function fmt(paise: number): string {
  return (Math.abs(paise) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function rs(paise: number): string {
  return (paise < 0 ? '-' : '') + '₹' + fmt(paise);
}

export function n2(paise: number): string {
  return (paise < 0 ? '-' : '') + fmt(paise);
}

export function P(v: string | number | null | undefined): number {
  return Math.max(0, Math.round((parseFloat(String(v ?? '')) || 0) * 100));
}

export function day(t: number | Date): string {
  const d = t instanceof Date ? t : new Date(t);
  return (
    d.getFullYear() +
    '-' +
    String(d.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(d.getDate()).padStart(2, '0')
  );
}

export function when(t: number): string {
  return new Date(t).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function niceDate(d: string): string {
  return new Date(d + 'T00:00').toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function amt(line: Pick<CartLine, 'price' | 'qty'>): number {
  return Math.round(line.price * line.qty);
}

export function paid(bill: Pick<InvoiceDTO, 'pays'>): number {
  return bill.pays.reduce((a, p) => a + p.amt, 0);
}

export function due(bill: Pick<InvoiceDTO, 'off' | 'total' | 'pays'>): number {
  return bill.off ? 0 : bill.total - paid(bill);
}

export function taxOf(bill: Pick<InvoiceDTO, 'tax'>): number {
  return bill.tax.reduce((a, x) => a + x.t, 0);
}

/**
 * Exact replica of the original calc() function:
 * - Filters lines with qty > 0
 * - Prorates bill-level discount across lines (last line absorbs rounding remainder)
 * - Groups taxable net by GST rate
 * - Computes CGST/SGST (even split: 2 * Math.round(raw / 2)) or IGST (Math.round(raw))
 * - Rounds grand total to nearest whole rupee (100 paise)
 */
export function calcBill(
  cart: Pick<DraftCart, 'lines' | 'disc' | 'state'>,
  shop: Pick<ShopSettings, 'gst' | 'incl'>
): BillCalculation {
  const g = shop.gst;
  const L = cart.lines.filter((l) => l.qty > 0);
  const sub = L.reduce((a, l) => a + amt(l), 0);
  const disc = Math.min(sub, P(cart.disc));
  const inter = g && !!cart.state.trim();
  const by = new Map<number, number>();
  let left = disc;

  L.forEach((l, i) => {
    const a = amt(l);
    const d =
      i === L.length - 1 ? left : Math.min(left, Math.round(sub ? (disc * a) / sub : 0));
    left -= d;
    const r = g ? +l.gst : 0;
    by.set(r, (by.get(r) || 0) + a - d);
  });

  const tax: TaxBreakdown[] = [...by]
    .filter((x) => x[0] > 0)
    .map(([r, n]) => {
      const raw = shop.incl ? n - n / (1 + r / 100) : (n * r) / 100;
      const t = inter ? Math.round(raw) : 2 * Math.round(raw / 2);
      return { r, t, base: shop.incl ? n - t : n };
    })
    .sort((a, b) => a.r - b.r);

  const tt = tax.reduce((a, x) => a + x.t, 0);
  const raw = sub - disc + (shop.incl ? 0 : tt);
  const total = Math.round(raw / 100) * 100;

  return {
    items: L.map((l) => ({ ...l })),
    sub,
    disc,
    tax,
    inter,
    gst: g,
    incl: shop.incl,
    round: total - raw,
    total,
  };
}

export function summaryRows(
  t: Pick<BillCalculation, 'sub' | 'total' | 'tax' | 'disc' | 'incl' | 'inter' | 'round'>,
  f: (paise: number) => string
): Array<[string, string]> {
  return [
    ...(t.sub !== t.total || t.tax.length ? ([['Subtotal', f(t.sub)]] as Array<[string, string]>) : []),
    ...(t.disc ? ([['Discount', f(-t.disc)]] as Array<[string, string]>) : []),
    ...t.tax.flatMap((x): Array<[string, string]> => {
      const on = t.incl ? ' (included)' : '';
      return t.inter
        ? [[`IGST ${x.r}%${on}`, f(x.t)]]
        : [
            [`CGST ${x.r / 2}%${on}`, f(x.t / 2)],
            [`SGST ${x.r / 2}%${on}`, f(x.t / 2)],
          ];
    }),
    ...(t.round ? ([['Round off', f(t.round)]] as Array<[string, string]>) : []),
  ];
}

const W1 =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' '
  );
const W2 = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

export function words(n: number): string {
  const num = Math.floor(n);
  if (num < 20) return W1[num] ?? 'zero';
  if (num < 100) return W2[(num / 10) | 0] + (num % 10 ? ' ' + W1[num % 10] : '');
  for (const [d, w] of [
    [1e7, 'crore'],
    [1e5, 'lakh'],
    [1000, 'thousand'],
    [100, 'hundred'],
  ] as const) {
    if (num >= d) {
      return words(Math.floor(num / d)) + ' ' + w + (num % d ? ' ' + words(num % d) : '');
    }
  }
  return 'zero';
}

export function paymentAccount(bill: Pick<InvoiceDTO, 'pay'>, p: Pick<PaymentDTO, 'acc'>): AccountType {
  return p.acc || (bill.pay === 'Cash' ? 'Cash' : 'Bank');
}

export function buildMoves(bills: InvoiceDTO[], entries: AccountEntryDTO[]): CashBookMove[] {
  const m: CashBookMove[] = [];
  const add = (d: string, t: number, acc: AccountType, amount: number, text: string) =>
    m.push({ d, t, acc, amt: amount, text });

  bills
    .filter((b) => !b.off)
    .forEach((b) =>
      b.pays.forEach((p) =>
        add(
          day(p.at),
          p.at,
          paymentAccount(b, p),
          p.amt,
          `Bill ${b.no}, ${b.cust.name || 'Walk-in customer'}`
        )
      )
    );

  entries.forEach((e) => {
    const x = [e.cat, e.party, e.note].filter(Boolean).join(', ') || e.kind;
    const k = e.kind;
    if (k === 'Expense') {
      if (e.acc !== 'Unpaid') {
        add(e.paidOn || e.date, e.at, e.acc, -e.amt, x);
      }
    } else if (k === 'Other income' || k === 'Owner money in') {
      if (e.acc !== 'Unpaid') {
        add(e.date, e.at, e.acc, e.amt, k === 'Other income' ? x : k + (e.party ? ', ' + e.party : ''));
      }
    } else if (k === 'Owner money out') {
      if (e.acc !== 'Unpaid') {
        add(e.date, e.at, e.acc, -e.amt, k + (e.party ? ', ' + e.party : ''));
      }
    } else {
      const c = k === 'Cash to bank';
      add(e.date, e.at, c ? 'Cash' : 'Bank', -e.amt, k);
      add(e.date, e.at, c ? 'Bank' : 'Cash', e.amt, k);
    }
  });

  return m.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.t - b.t));
}

export function openingBalancePaise(
  shop: Pick<ShopSettings, 'ocash' | 'obank'>,
  account: AccountType | ''
): number {
  const raw =
    account === 'Cash'
      ? shop.ocash
      : account === 'Bank'
        ? shop.obank
        : Number(shop.ocash) + Number(shop.obank);
  return Math.round(raw * 100);
}

export function buildCashBook(
  bills: InvoiceDTO[],
  entries: AccountEntryDTO[],
  shop: Pick<ShopSettings, 'ocash' | 'obank'>,
  from: string,
  to: string,
  acc: AccountType | ''
): { start: number; rows: CashBookRow[] } {
  const all = buildMoves(bills, entries).filter(
    (m) => (!acc || m.acc === acc) && (!to || m.d <= to)
  );
  let bal =
    openingBalancePaise(shop, acc) +
    all.filter((m) => from && m.d < from).reduce((a, m) => a + m.amt, 0);
  const start = bal;
  const rows = all
    .filter((m) => !from || m.d >= from)
    .map((m) => ({ ...m, bal: (bal += m.amt) }));
  return { start, rows };
}

export function buildSummary(
  bills: InvoiceDTO[],
  entries: AccountEntryDTO[],
  shop: Pick<ShopSettings, 'ocash' | 'obank' | 'gst'>,
  from: string,
  to: string
) {
  const inn = (d: string) => (!from || d >= from) && (!to || d <= to);
  const upto = (d: string) => !to || d <= to;

  const B = bills.filter((b) => !b.off && inn(day(b.at)));
  const E = entries.filter((e) => inn(e.date));
  const X = E.filter((e) => e.kind === 'Expense');
  const cost = (e: AccountEntryDTO) => e.amt - (e.gst || 0);

  const sales = B.reduce((a, b) => a + (b.total - taxOf(b)), 0);
  const other = E.filter((e) => e.kind === 'Other income').reduce((a, e) => a + e.amt, 0);
  const ex = X.reduce((a, e) => a + cost(e), 0);
  const gstOnBills = B.reduce((a, b) => a + taxOf(b), 0);
  const gstOnExpenses = X.reduce((a, e) => a + (e.gst || 0), 0);

  const mv = buildMoves(bills, entries).filter((m) => upto(m.d));
  const dues = bills
    .filter((b) => !b.off && upto(day(b.at)))
    .map((b) => ({
      bill: b,
      dueAmt:
        b.total -
        b.pays.filter((p) => upto(day(p.at))).reduce((a, p) => a + p.amt, 0),
    }))
    .filter((x) => x.dueAmt > 0);

  const owe = entries.filter(
    (e) =>
      e.kind === 'Expense' &&
      upto(e.date) &&
      (e.acc === 'Unpaid' || (e.paidOn && !upto(e.paidOn)))
  );

  const cashBalance =
    openingBalancePaise(shop, 'Cash') +
    mv.filter((m) => m.acc === 'Cash').reduce((a, m) => a + m.amt, 0);
  const bankBalance =
    openingBalancePaise(shop, 'Bank') +
    mv.filter((m) => m.acc === 'Bank').reduce((a, m) => a + m.amt, 0);
  const customersOwe = dues.reduce((a, x) => a + x.dueAmt, 0);
  const youOwe = owe.reduce((a, e) => a + e.amt, 0);

  const byCat = new Map<string, number>();
  X.forEach((e) => byCat.set(e.cat, (byCat.get(e.cat) || 0) + cost(e)));
  const categories = [...byCat]
    .sort((a, b) => b[1] - a[1])
    .map(([category, amount]) => ({ category, amount }));

  const byCust = new Map<string, number>();
  dues.forEach(({ bill, dueAmt }) => {
    const key = bill.cust.name || 'Walk-in customer';
    byCust.set(key, (byCust.get(key) || 0) + dueAmt);
  });
  const customerDues = [...byCust]
    .sort((a, b) => b[1] - a[1])
    .map(([name, amount]) => ({ name, amount }));

  return {
    profit: sales + other - ex,
    sales,
    other,
    expenses: ex,
    gstOnBills,
    gstOnExpenses,
    cashBalance,
    bankBalance,
    customersOwe,
    youOwe,
    categories,
    customerDues,
  };
}

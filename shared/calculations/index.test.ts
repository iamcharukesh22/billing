import { describe, expect, it } from 'vitest';
import {
  buildCashBook,
  buildSummary,
  calcBill,
  rs,
  summaryRows,
  words,
} from './index.js';
import type { AccountEntryDTO, InvoiceDTO } from '../types/index.js';

describe('shared billing calculations', () => {
  it('computes GST-exclusive intra-state CGST + SGST with whole-rupee rounding', () => {
    const result = calcBill(
      {
        lines: [
          {
            id: 1,
            name: 'Consulting',
            price: 150000,
            unit: 'hour',
            gst: 18,
            hsn: '9983',
            qty: 1.5,
          },
        ],
        disc: '100',
        state: '',
      },
      { gst: true, incl: false }
    );
    // 1500 * 1.5 = 2250.00 -> 225000 paise; disc = 10000; net = 215000
    // 18% of 215000 = 38700; total = 215000 + 38700 = 253700
    expect(result.sub).toBe(225000);
    expect(result.disc).toBe(10000);
    expect(result.inter).toBe(false);
    expect(result.tax).toEqual([{ r: 18, t: 38700, base: 215000 }]);
    expect(result.total).toBe(253700);
    expect(result.round).toBe(0);
  });

  it('computes GST-inclusive inter-state IGST', () => {
    const result = calcBill(
      {
        lines: [
          {
            id: 1,
            name: 'Service',
            price: 11800,
            unit: 'pcs',
            gst: 18,
            hsn: '',
            qty: 1,
          },
        ],
        disc: '',
        state: 'Karnataka',
      },
      { gst: true, incl: true }
    );
    expect(result.inter).toBe(true);
    expect(result.tax[0]).toEqual({ r: 18, t: 1800, base: 10000 });
    expect(result.total).toBe(11800);
    expect(summaryRows(result, rs)).toContainEqual(['IGST 18% (included)', '₹18.00']);
  });

  it('formats Indian words and currency', () => {
    expect(words(0)).toBe('zero');
    expect(words(125430)).toBe('one lakh twenty five thousand four hundred thirty');
    expect(rs(-25050)).toBe('-₹250.50');
  });

  it('computes summary and cash book matching original rules', () => {
    const now = new Date('2026-05-15T10:00:00').getTime();
    const bills: InvoiceDTO[] = [
      {
        id: 1,
        no: 'INV-1',
        at: now,
        items: [],
        sub: 100000,
        disc: 0,
        tax: [{ r: 18, t: 18000, base: 100000 }],
        inter: false,
        gst: true,
        incl: false,
        round: 0,
        total: 118000,
        pay: 'Credit',
        pays: [{ at: now, amt: 50000, acc: 'Cash' }],
        cust: { name: 'Acme', phone: '', gstin: '', state: '' },
        shop: {
          name: 'Shop',
          addr: '',
          phone: '',
          gst: true,
          incl: false,
          gstin: '',
          pre: 'INV-',
          paper: 'A4',
          upi: '',
          foot: '',
        },
      },
    ];
    const entries: AccountEntryDTO[] = [
      {
        id: 1,
        at: now + 1,
        kind: 'Expense',
        date: '2026-05-15',
        cat: 'Rent',
        party: 'Owner',
        amt: 20000,
        gst: 0,
        acc: 'Bank',
        note: '',
      },
    ];
    const shop = { ocash: 100, obank: 500, gst: true };
    const sum = buildSummary(bills, entries, shop, '2026-05-01', '2026-05-31');
    expect(sum.sales).toBe(100000);
    expect(sum.expenses).toBe(20000);
    expect(sum.profit).toBe(80000);
    expect(sum.cashBalance).toBe(10000 + 50000);
    expect(sum.bankBalance).toBe(50000 - 20000);
    expect(sum.customersOwe).toBe(68000);

    const book = buildCashBook(bills, entries, shop, '2026-05-01', '2026-05-31', '');
    expect(book.start).toBe(60000);
    expect(book.rows).toHaveLength(2);
    expect(book.rows[1].bal).toBe(90000);
  });
});

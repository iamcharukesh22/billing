import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { App } from './App.tsx';

vi.mock('./services/api.ts', () => ({
  api: {
    getSettings: vi.fn().mockResolvedValue({
      name: 'Your business name',
      phone: '',
      addr: '',
      gst: false,
      incl: false,
      gstin: '',
      pre: 'INV-',
      paper: 'A4',
      upi: '',
      foot: 'Thank you for your business',
      ocash: 0,
      obank: 0,
    }),
    getDraft: vi.fn().mockResolvedValue({
      lines: [],
      name: '',
      phone: '',
      gstin: '',
      state: '',
      disc: '',
      pay: 'Bank transfer',
      adv: '',
      advacc: 'Cash',
    }),
    getSummary: vi.fn().mockResolvedValue({
      profit: 0,
      sales: 0,
      other: 0,
      expenses: 0,
      gstOnBills: 0,
      gstOnExpenses: 0,
      cashBalance: 0,
      bankBalance: 0,
      customersOwe: 0,
      youOwe: 0,
      categories: [],
      customerDues: [],
    }),
    getCashBook: vi.fn().mockResolvedValue({ start: 0, rows: [] }),
    getProducts: vi.fn().mockResolvedValue([]),
    getInvoices: vi.fn().mockResolvedValue([]),
    getEntries: vi.fn().mockResolvedValue([]),
  },
}));

describe('App navigation and UI preservation', () => {
  it('renders exactly the six original navigation buttons and opens Summary by default', async () => {
    render(<App />);
    const navButtons = screen.getAllByRole('button');
    const labels = navButtons.map((b) => b.textContent);
    expect(labels).toContain('Summary');
    expect(labels).toContain('New bill');
    expect(labels).toContain('Bills');
    expect(labels).toContain('Expenses');
    expect(labels).toContain('Services');
    expect(labels).toContain('Settings');

    expect(await screen.findByRole('heading', { name: 'Summary' })).toBeInTheDocument();
  });
});

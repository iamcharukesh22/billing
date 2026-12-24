import {
  buildCashBook,
  buildSummary,
  type AccountType,
} from '@office-billing/shared';
import { listEntries } from './entryService.js';
import { listInvoices } from './invoiceService.js';
import { getSettings } from './settingsService.js';

export async function getSummaryData(from = '', to = '') {
  const [bills, entries, shop] = await Promise.all([
    listInvoices(),
    listEntries(),
    getSettings(),
  ]);
  return buildSummary(bills, entries, shop, from, to);
}

export async function getBalancesData(to = '') {
  const sum = await getSummaryData('', to);
  return {
    cashBalance: sum.cashBalance,
    bankBalance: sum.bankBalance,
    customersOwe: sum.customersOwe,
    youOwe: sum.youOwe,
  };
}

export async function getOutstandingData(to = '') {
  const sum = await getSummaryData('', to);
  return sum.customerDues;
}

export async function getCashBookData(from = '', to = '', acc: AccountType | '' = '') {
  const [bills, entries, shop] = await Promise.all([
    listInvoices(),
    listEntries(),
    getSettings(),
  ]);
  return buildCashBook(bills, entries, shop, from, to, acc);
}

import axios from 'axios';
import type {
  AccountEntryDTO,
  AccountType,
  CashBookRow,
  CustomerDTO,
  DraftCart,
  InvoiceDTO,
  LegacyBackupPayload,
  ProductDTO,
  ShopSettings,
} from '@office-billing/shared';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface SummaryResponse {
  profit: number;
  sales: number;
  other: number;
  expenses: number;
  gstOnBills: number;
  gstOnExpenses: number;
  cashBalance: number;
  bankBalance: number;
  customersOwe: number;
  youOwe: number;
  categories: Array<{ category: string; amount: number }>;
  customerDues: Array<{ name: string; amount: number }>;
}

export interface CashBookResponse {
  start: number;
  rows: CashBookRow[];
}

export const api = {
  getSettings: () => apiClient.get<ShopSettings>('/settings').then((r) => r.data),
  updateSettings: (data: ShopSettings) =>
    apiClient.put<ShopSettings>('/settings', data).then((r) => r.data),

  getProducts: (search?: string) =>
    apiClient
      .get<ProductDTO[]>('/products', { params: search ? { search } : undefined })
      .then((r) => r.data),
  createProduct: (data: Omit<ProductDTO, 'id'>) =>
    apiClient.post<ProductDTO>('/products', data).then((r) => r.data),
  updateProduct: (id: number, data: Omit<ProductDTO, 'id'>) =>
    apiClient.put<ProductDTO>(`/products/${id}`, data).then((r) => r.data),
  deleteProduct: (id: number) => apiClient.delete(`/products/${id}`),

  getCustomers: (search?: string) =>
    apiClient
      .get<CustomerDTO[]>('/customers', { params: search ? { search } : undefined })
      .then((r) => r.data),

  getInvoices: (params?: { from?: string; to?: string; search?: string; dueOnly?: boolean }) =>
    apiClient.get<InvoiceDTO[]>('/invoices', { params }).then((r) => r.data),
  createInvoice: (data: DraftCart & { idempotencyKey?: string }) =>
    apiClient.post<InvoiceDTO>('/invoices', data).then((r) => r.data),
  recordPayment: (id: number, data: { amt: number; acc: AccountType }) =>
    apiClient.post<InvoiceDTO>(`/invoices/${id}/payments`, data).then((r) => r.data),
  cancelInvoice: (id: number) =>
    apiClient.post<InvoiceDTO>(`/invoices/${id}/cancel`).then((r) => r.data),

  getEntries: (params?: { from?: string; to?: string; search?: string; unpaidOnly?: boolean }) =>
    apiClient.get<AccountEntryDTO[]>('/entries', { params }).then((r) => r.data),
  createEntry: (data: Omit<AccountEntryDTO, 'id' | 'at' | 'paidOn'>) =>
    apiClient.post<AccountEntryDTO>('/entries', data).then((r) => r.data),
  updateEntry: (id: number, data: Omit<AccountEntryDTO, 'id' | 'at' | 'paidOn'>) =>
    apiClient.put<AccountEntryDTO>(`/entries/${id}`, data).then((r) => r.data),
  deleteEntry: (id: number) => apiClient.delete(`/entries/${id}`),
  payEntry: (id: number, acc: AccountType) =>
    apiClient.patch<AccountEntryDTO>(`/entries/${id}/pay`, { acc }).then((r) => r.data),

  getSummary: (params: { from: string; to: string }) =>
    apiClient.get<SummaryResponse>('/summary', { params }).then((r) => r.data),
  getCashBook: (params: { from: string; to: string; acc: AccountType | '' }) =>
    apiClient.get<CashBookResponse>('/summary/cash-book', { params }).then((r) => r.data),

  getDraft: () => apiClient.get<DraftCart>('/draft').then((r) => r.data),
  saveDraft: (cart: DraftCart) => apiClient.put<DraftCart>('/draft', cart).then((r) => r.data),
  clearDraft: () => apiClient.delete<DraftCart>('/draft').then((r) => r.data),

  exportBackup: () => apiClient.get<LegacyBackupPayload>('/backup').then((r) => r.data),
  restoreBackup: (payload: LegacyBackupPayload) =>
    apiClient
      .post<{ billsCount: number; productsCount: number; entriesCount: number }>(
        '/backup/restore',
        payload
      )
      .then((r) => r.data),

  exportCashBookCsv: (params: { from: string; to: string; acc: AccountType | '' }) =>
    apiClient
      .get<string>('/export/cash-book', { params, responseType: 'text' })
      .then((r) => r.data),
};

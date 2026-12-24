import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AccountType, DraftCart, LegacyBackupPayload, ShopSettings } from '@office-billing/shared';
import { api } from '../services/api.ts';

export function useSettings() {
  return useQuery({
    queryKey: ['settings'],
    queryFn: api.getSettings,
  });
}

export function useProducts() {
  return useQuery({
    queryKey: ['products'],
    queryFn: () => api.getProducts(),
  });
}

export function useInvoices(params?: {
  from?: string;
  to?: string;
  search?: string;
  dueOnly?: boolean;
}) {
  return useQuery({
    queryKey: ['invoices', params || {}],
    queryFn: () => api.getInvoices(params),
  });
}

export function useEntries(params?: {
  from?: string;
  to?: string;
  search?: string;
  unpaidOnly?: boolean;
}) {
  return useQuery({
    queryKey: ['entries', params || {}],
    queryFn: () => api.getEntries(params),
  });
}

export function useSummary(from: string, to: string) {
  return useQuery({
    queryKey: ['summary', from, to],
    queryFn: () => api.getSummary({ from, to }),
  });
}

export function useCashBook(from: string, to: string, acc: AccountType | '') {
  return useQuery({
    queryKey: ['cash-book', from, to, acc],
    queryFn: () => api.getCashBook({ from, to, acc }),
  });
}

export function useDraftQuery() {
  return useQuery({
    queryKey: ['draft'],
    queryFn: api.getDraft,
  });
}

export function useInvalidateAll() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['invoices'] });
    qc.invalidateQueries({ queryKey: ['entries'] });
    qc.invalidateQueries({ queryKey: ['summary'] });
    qc.invalidateQueries({ queryKey: ['cash-book'] });
    qc.invalidateQueries({ queryKey: ['products'] });
    qc.invalidateQueries({ queryKey: ['settings'] });
    qc.invalidateQueries({ queryKey: ['draft'] });
  };
}

export function useSaveSettings() {
  const invalidateAll = useInvalidateAll();
  return useMutation({
    mutationFn: (data: ShopSettings) => api.updateSettings(data),
    onSuccess: invalidateAll,
  });
}

export function useCreateInvoice() {
  const invalidateAll = useInvalidateAll();
  return useMutation({
    mutationFn: (data: DraftCart & { idempotencyKey?: string }) => api.createInvoice(data),
    onSuccess: invalidateAll,
  });
}

export function useRecordPayment() {
  const invalidateAll = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, amt, acc }: { id: number; amt: number; acc: AccountType }) =>
      api.recordPayment(id, { amt, acc }),
    onSuccess: invalidateAll,
  });
}

export function useCancelInvoice() {
  const invalidateAll = useInvalidateAll();
  return useMutation({
    mutationFn: (id: number) => api.cancelInvoice(id),
    onSuccess: invalidateAll,
  });
}

export function useRestoreBackup() {
  const invalidateAll = useInvalidateAll();
  return useMutation({
    mutationFn: (payload: LegacyBackupPayload) => api.restoreBackup(payload),
    onSuccess: invalidateAll,
  });
}

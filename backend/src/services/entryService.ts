import type {
  AccountEntryDTO,
  AccountType,
  EntryAccount,
  EntryKind,
} from '@office-billing/shared';
import { day } from '@office-billing/shared';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { mapEntryToDTO } from '../utils/mappers.js';
import { ensureSettings } from './settingsService.js';

export interface EntryInput {
  kind: EntryKind;
  date: string;
  cat: string;
  party: string;
  amt: number;
  gst: number;
  acc: EntryAccount;
  note: string;
}

export async function listEntries(filters?: {
  from?: string;
  to?: string;
  search?: string;
  unpaidOnly?: boolean;
}): Promise<AccountEntryDTO[]> {
  const rows = await prisma.accountEntry.findMany({
    orderBy: [{ entryDate: 'desc' }, { recordedAt: 'desc' }, { id: 'desc' }],
  });

  const f = filters?.from || '';
  const t = filters?.to || '';
  const q = (filters?.search || '').trim().toLowerCase();
  const unpaidOnly = Boolean(filters?.unpaidOnly);

  return rows
    .map(mapEntryToDTO)
    .filter((e) => {
      const dateOk = unpaidOnly
        ? e.acc === 'Unpaid'
        : (!f || e.date >= f) && (!t || e.date <= t);
      const searchOk =
        !q || [e.kind, e.cat, e.party, e.note].join(' ').toLowerCase().includes(q);
      return dateOk && searchOk;
    });
}

export async function getEntryById(id: number): Promise<AccountEntryDTO> {
  const row = await prisma.accountEntry.findUnique({ where: { id } });
  if (!row) throw new AppError(404, 'Entry not found');
  return mapEntryToDTO(row);
}

export async function createEntry(input: EntryInput): Promise<AccountEntryDTO> {
  const settings = await ensureSettings();
  const isExpense = input.kind === 'Expense';
  const isIncomeOrExpense = isExpense || input.kind === 'Other income';
  const isTransfer = / to /.test(input.kind);

  const gstPaise = isExpense ? (settings.gst ? input.gst : 0) : 0;
  if (gstPaise >= input.amt) {
    throw new AppError(400, 'GST must be less than the amount.');
  }

  const row = await prisma.accountEntry.create({
    data: {
      kind: input.kind,
      entryDate: input.date,
      recordedAt: new Date(),
      cat: isIncomeOrExpense ? input.cat.trim() : '',
      party: isTransfer ? '' : input.party.trim(),
      amtPaise: input.amt,
      gstPaise,
      acc: isTransfer ? 'Bank' : input.acc,
      note: input.note.trim(),
    },
  });

  return mapEntryToDTO(row);
}

export async function updateEntry(id: number, input: EntryInput): Promise<AccountEntryDTO> {
  const old = await prisma.accountEntry.findUnique({ where: { id } });
  if (!old) throw new AppError(404, 'Entry not found');

  const settings = await ensureSettings();
  const isExpense = input.kind === 'Expense';
  const isIncomeOrExpense = isExpense || input.kind === 'Other income';
  const isTransfer = / to /.test(input.kind);

  const gstPaise = isExpense ? (settings.gst ? input.gst : old.gstPaise) : 0;
  if (gstPaise >= input.amt) {
    throw new AppError(400, 'GST must be less than the amount.');
  }

  const acc = isTransfer ? 'Bank' : input.acc;
  const paidOn = !isExpense || acc === 'Unpaid' ? null : old.paidOn;

  const row = await prisma.accountEntry.update({
    where: { id },
    data: {
      kind: input.kind,
      entryDate: input.date,
      cat: isIncomeOrExpense ? input.cat.trim() : '',
      party: isTransfer ? '' : input.party.trim(),
      amtPaise: input.amt,
      gstPaise,
      acc,
      paidOn,
      note: input.note.trim(),
    },
  });

  return mapEntryToDTO(row);
}

export async function deleteEntry(id: number): Promise<void> {
  const old = await prisma.accountEntry.findUnique({ where: { id } });
  if (!old) throw new AppError(404, 'Entry not found');
  await prisma.accountEntry.delete({ where: { id } });
}

export async function markEntryPaid(id: number, acc: AccountType): Promise<AccountEntryDTO> {
  const old = await prisma.accountEntry.findUnique({ where: { id } });
  if (!old) throw new AppError(404, 'Entry not found');

  const row = await prisma.accountEntry.update({
    where: { id },
    data: {
      acc,
      paidOn: day(Date.now()),
    },
  });

  return mapEntryToDTO(row);
}

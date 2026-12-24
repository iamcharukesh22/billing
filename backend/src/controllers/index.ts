import type { Request, Response, NextFunction } from 'express';
import * as settingsService from '../services/settingsService.js';
import * as productService from '../services/productService.js';
import * as customerService from '../services/customerService.js';
import * as invoiceService from '../services/invoiceService.js';
import * as entryService from '../services/entryService.js';
import * as summaryService from '../services/summaryService.js';
import * as draftService from '../services/draftService.js';
import * as backupService from '../services/backupService.js';
import * as exportService from '../services/exportService.js';
import type { AccountType } from '@office-billing/shared';
import { AppError } from '../utils/AppError.js';

const parseId = (raw: string | string[]): number => {
  const val = Array.isArray(raw) ? raw[0] : raw;
  const id = Number(val);
  if (!Number.isInteger(id) || id <= 0) throw new AppError(400, 'Invalid ID');
  return id;
};

export const health = (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
};

export const getSettings = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await settingsService.getSettings());
  } catch (e) {
    next(e);
  }
};

export const updateSettings = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await settingsService.updateSettings(req.body));
  } catch (e) {
    next(e);
  }
};

export const listProducts = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await productService.listProducts(req.query.search as string | undefined));
  } catch (e) {
    next(e);
  }
};

export const getProduct = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await productService.getProductById(parseId(req.params.id)));
  } catch (e) {
    next(e);
  }
};

export const createProduct = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(201).json(await productService.createProduct(req.body));
  } catch (e) {
    next(e);
  }
};

export const updateProduct = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await productService.updateProduct(parseId(req.params.id), req.body));
  } catch (e) {
    next(e);
  }
};

export const deleteProduct = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await productService.deleteProduct(parseId(req.params.id));
    res.status(204).send();
  } catch (e) {
    next(e);
  }
};

export const listCustomers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await customerService.listCustomers(req.query.search as string | undefined));
  } catch (e) {
    next(e);
  }
};

export const getCustomer = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await customerService.getCustomerById(parseId(req.params.id)));
  } catch (e) {
    next(e);
  }
};

export const listInvoices = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(
      await invoiceService.listInvoices({
        from: req.query.from as string | undefined,
        to: req.query.to as string | undefined,
        search: req.query.search as string | undefined,
        dueOnly: req.query.dueOnly === 'true',
      })
    );
  } catch (e) {
    next(e);
  }
};

export const getInvoice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await invoiceService.getInvoiceById(parseId(req.params.id)));
  } catch (e) {
    next(e);
  }
};

export const createInvoice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(201).json(await invoiceService.createInvoice(req.body));
  } catch (e) {
    next(e);
  }
};

export const recordPayment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await invoiceService.recordInvoicePayment(parseId(req.params.id), req.body));
  } catch (e) {
    next(e);
  }
};

export const cancelInvoice = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await invoiceService.cancelInvoice(parseId(req.params.id)));
  } catch (e) {
    next(e);
  }
};

export const listEntries = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(
      await entryService.listEntries({
        from: req.query.from as string | undefined,
        to: req.query.to as string | undefined,
        search: req.query.search as string | undefined,
        unpaidOnly: req.query.unpaidOnly === 'true',
      })
    );
  } catch (e) {
    next(e);
  }
};

export const getEntry = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await entryService.getEntryById(parseId(req.params.id)));
  } catch (e) {
    next(e);
  }
};

export const createEntry = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(201).json(await entryService.createEntry(req.body));
  } catch (e) {
    next(e);
  }
};

export const updateEntry = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await entryService.updateEntry(parseId(req.params.id), req.body));
  } catch (e) {
    next(e);
  }
};

export const deleteEntry = async (req: Request, res: Response, next: NextFunction) => {
  try {
    await entryService.deleteEntry(parseId(req.params.id));
    res.status(204).send();
  } catch (e) {
    next(e);
  }
};

export const payEntry = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await entryService.markEntryPaid(parseId(req.params.id), req.body.acc));
  } catch (e) {
    next(e);
  }
};

export const getSummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(
      await summaryService.getSummaryData(
        (req.query.from as string) || '',
        (req.query.to as string) || ''
      )
    );
  } catch (e) {
    next(e);
  }
};

export const getBalances = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await summaryService.getBalancesData((req.query.to as string) || ''));
  } catch (e) {
    next(e);
  }
};

export const getOutstanding = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await summaryService.getOutstandingData((req.query.to as string) || ''));
  } catch (e) {
    next(e);
  }
};

export const getCashBook = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(
      await summaryService.getCashBookData(
        (req.query.from as string) || '',
        (req.query.to as string) || '',
        ((req.query.acc as string) || '') as AccountType | ''
      )
    );
  } catch (e) {
    next(e);
  }
};

export const getDraft = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await draftService.getDraft());
  } catch (e) {
    next(e);
  }
};

export const saveDraft = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await draftService.saveDraft(req.body));
  } catch (e) {
    next(e);
  }
};

export const clearDraft = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await draftService.clearDraft());
  } catch (e) {
    next(e);
  }
};

export const exportBackup = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await backupService.exportBackup());
  } catch (e) {
    next(e);
  }
};

export const restoreBackup = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(await backupService.restoreBackup(req.body));
  } catch (e) {
    next(e);
  }
};

export const exportCashBook = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const csv = await exportService.exportCashBookCsv(
      (req.query.from as string) || '',
      (req.query.to as string) || '',
      ((req.query.acc as string) || '') as AccountType | ''
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="cash-and-bank-book.csv"');
    res.send(csv);
  } catch (e) {
    next(e);
  }
};

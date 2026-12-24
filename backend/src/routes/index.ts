import { Router } from 'express';
import {
  accountEntrySchema,
  backupPayloadSchema,
  createInvoiceSchema,
  draftCartSchema,
  payEntrySchema,
  productSchema,
  recordPaymentSchema,
  settingsSchema,
} from '@office-billing/shared';
import * as ctrl from '../controllers/index.js';
import { validateBody } from '../middleware/validate.js';

export const apiRouter = Router();

apiRouter.get('/health', ctrl.health);

apiRouter.get('/settings', ctrl.getSettings);
apiRouter.put('/settings', validateBody(settingsSchema), ctrl.updateSettings);

apiRouter.get('/products', ctrl.listProducts);
apiRouter.get('/products/:id', ctrl.getProduct);
apiRouter.post('/products', validateBody(productSchema), ctrl.createProduct);
apiRouter.put('/products/:id', validateBody(productSchema), ctrl.updateProduct);
apiRouter.delete('/products/:id', ctrl.deleteProduct);

apiRouter.get('/customers', ctrl.listCustomers);
apiRouter.get('/customers/:id', ctrl.getCustomer);

apiRouter.get('/invoices', ctrl.listInvoices);
apiRouter.get('/invoices/:id', ctrl.getInvoice);
apiRouter.post('/invoices', validateBody(createInvoiceSchema), ctrl.createInvoice);
apiRouter.post('/invoices/:id/payments', validateBody(recordPaymentSchema), ctrl.recordPayment);
apiRouter.post('/invoices/:id/cancel', ctrl.cancelInvoice);

apiRouter.get('/entries', ctrl.listEntries);
apiRouter.get('/entries/:id', ctrl.getEntry);
apiRouter.post('/entries', validateBody(accountEntrySchema), ctrl.createEntry);
apiRouter.put('/entries/:id', validateBody(accountEntrySchema), ctrl.updateEntry);
apiRouter.delete('/entries/:id', ctrl.deleteEntry);
apiRouter.patch('/entries/:id/pay', validateBody(payEntrySchema), ctrl.payEntry);

apiRouter.get('/summary', ctrl.getSummary);
apiRouter.get('/summary/balances', ctrl.getBalances);
apiRouter.get('/summary/outstanding', ctrl.getOutstanding);
apiRouter.get('/summary/cash-book', ctrl.getCashBook);

apiRouter.get('/draft', ctrl.getDraft);
apiRouter.put('/draft', validateBody(draftCartSchema), ctrl.saveDraft);
apiRouter.delete('/draft', ctrl.clearDraft);

apiRouter.get('/backup', ctrl.exportBackup);
apiRouter.post('/backup/restore', validateBody(backupPayloadSchema), ctrl.restoreBackup);

apiRouter.get('/export/cash-book', ctrl.exportCashBook);

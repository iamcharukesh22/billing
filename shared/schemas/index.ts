import { z } from 'zod';

export const paperFormatSchema = z.enum(['A4', '80', '58']);
export const payMethodSchema = z.enum(['Cash', 'UPI', 'Bank transfer', 'Credit']);
export const accountTypeSchema = z.enum(['Cash', 'Bank']);
export const entryAccountSchema = z.enum(['Cash', 'Bank', 'Unpaid']);
export const entryKindSchema = z.enum([
  'Expense',
  'Other income',
  'Owner money in',
  'Owner money out',
  'Cash to bank',
  'Bank to cash',
]);

export const gstinRegex = /^\d{2}[A-Z0-9]{13}$/;

export const settingsSchema = z
  .object({
    name: z.string().trim().min(1, 'Business name is required').max(60),
    phone: z.string().trim().max(30).default(''),
    addr: z.string().trim().max(160).default(''),
    gst: z.boolean(),
    incl: z.boolean(),
    gstin: z.string().trim().toUpperCase().max(15).default(''),
    pre: z.string().trim().max(8).default('INV-'),
    paper: paperFormatSchema.default('A4'),
    upi: z.string().trim().max(100).default(''),
    foot: z.string().trim().max(120).default(''),
    ocash: z.number().finite().default(0),
    obank: z.number().finite().default(0),
  })
  .superRefine((val, ctx) => {
    if (val.gst && !gstinRegex.test(val.gstin)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['gstin'],
        message: 'Enter the 15-character GSTIN to charge GST.',
      });
    }
  });

export const productSchema = z.object({
  name: z.string().trim().min(1, 'Product or service name is required').max(70),
  price: z.number().int().min(1, 'Price must be at least ₹0.01'),
  unit: z.string().trim().min(1, 'Unit is required').max(10),
  gst: z.number().min(0).max(40),
  hsn: z.string().trim().max(8).default(''),
});

export const cartLineSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().trim().min(1).max(70),
  price: z.number().int().min(0),
  unit: z.string().trim().min(1).max(10),
  gst: z.number().min(0).max(40),
  hsn: z.string().trim().max(8).default(''),
  qty: z.number().min(0),
});

export const draftCartSchema = z.object({
  lines: z.array(cartLineSchema),
  name: z.string().max(60).default(''),
  phone: z.string().max(20).default(''),
  gstin: z.string().max(15).default(''),
  state: z.string().max(40).default(''),
  disc: z.string().max(20).default(''),
  pay: payMethodSchema.default('Bank transfer'),
  adv: z.string().max(20).default(''),
  advacc: accountTypeSchema.default('Cash'),
});

export const createInvoiceSchema = z
  .object({
    lines: z.array(cartLineSchema).min(1),
    name: z.string().trim().max(60).default(''),
    phone: z.string().trim().max(20).default(''),
    gstin: z.string().trim().max(15).default(''),
    state: z.string().trim().max(40).default(''),
    disc: z.string().max(20).default(''),
    pay: payMethodSchema,
    adv: z.string().max(20).default(''),
    advacc: accountTypeSchema.default('Cash'),
    idempotencyKey: z.string().max(100).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.pay === 'Credit' && !val.name.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['name'],
        message: 'Enter the customer name for a credit bill.',
      });
    }
  });

export const recordPaymentSchema = z.object({
  amt: z.number().int().min(1, 'Payment amount must be positive'),
  acc: accountTypeSchema,
});

export const accountEntrySchema = z
  .object({
    kind: entryKindSchema,
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
    cat: z.string().trim().max(30).default(''),
    party: z.string().trim().max(60).default(''),
    amt: z.number().int().min(1, 'Amount must be greater than 0'),
    gst: z.number().int().min(0).default(0),
    acc: entryAccountSchema,
    note: z.string().trim().max(100).default(''),
  })
  .superRefine((val, ctx) => {
    if (val.gst >= val.amt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['gst'],
        message: 'GST must be less than the amount.',
      });
    }
    if ((val.kind === 'Expense' || val.kind === 'Other income') && !val.cat.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cat'],
        message: 'Type is required.',
      });
    }
  });

export const payEntrySchema = z.object({
  acc: accountTypeSchema,
});

export const backupPayloadSchema = z.object({
  next: z.number().int().min(1),
  bills: z.array(
    z.object({
      id: z.number().int().min(1),
      no: z.string().min(1).max(32),
      at: z.number().finite(),
      off: z.number().finite().nullable().optional(),
      items: z.array(cartLineSchema),
      sub: z.number().int(),
      disc: z.number().int().min(0),
      tax: z.array(
        z.object({
          r: z.number().min(0),
          t: z.number().int(),
          base: z.number().int(),
        })
      ),
      inter: z.boolean(),
      gst: z.boolean(),
      incl: z.boolean(),
      round: z.number().int(),
      total: z.number().int().min(0),
      pay: payMethodSchema,
      pays: z.array(
        z.object({
          at: z.number().finite(),
          amt: z.number().int().min(0),
          acc: accountTypeSchema.optional(),
        })
      ),
      cust: z.object({
        name: z.string().max(60).default(''),
        phone: z.string().max(20).default(''),
        gstin: z.string().max(15).default(''),
        state: z.string().max(40).default(''),
      }),
      shop: z.object({
        name: z.string().max(60),
        addr: z.string().max(160).default(''),
        phone: z.string().max(30).default(''),
        gst: z.boolean().default(false),
        incl: z.boolean().default(false),
        gstin: z.string().max(15).default(''),
        pre: z.string().max(8).default('INV-'),
        paper: paperFormatSchema.default('A4'),
        upi: z.string().max(100).default(''),
        foot: z.string().max(120).default(''),
      }),
    })
  ),
  menu: z.array(
    z.object({
      id: z.number().int().min(1),
      name: z.string().max(70),
      price: z.number().int().min(0),
      unit: z.string().max(10),
      gst: z.number().min(0).max(40),
      hsn: z.string().max(8).default(''),
    })
  ),
  shop: z.object({
    name: z.string().max(60),
    addr: z.string().max(160).default(''),
    phone: z.string().max(30).default(''),
    gst: z.boolean().default(false),
    incl: z.boolean().default(false),
    gstin: z.string().max(15).default(''),
    pre: z.string().max(8).default('INV-'),
    paper: paperFormatSchema.default('A4'),
    upi: z.string().max(100).default(''),
    foot: z.string().max(120).default(''),
    ocash: z.number().finite().default(0),
    obank: z.number().finite().default(0),
  }),
  cart: draftCartSchema,
  entries: z
    .array(
      z.object({
        id: z.number().int().min(1),
        at: z.number().finite(),
        kind: entryKindSchema,
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        cat: z.string().max(30).default(''),
        party: z.string().max(60).default(''),
        amt: z.number().int().min(0),
        gst: z.number().int().min(0).default(0),
        acc: entryAccountSchema,
        paidOn: z.string().nullable().optional(),
        note: z.string().max(100).default(''),
      })
    )
    .optional()
    .default([]),
});

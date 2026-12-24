import {
  P,
  amt,
  calcBill,
  day,
  due,
  paid,
  type AccountType,
  type CartLine,
  type InvoiceDTO,
  type PayMethod,
} from '@office-billing/shared';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { mapInvoiceToDTO, mapSettingsToDTO } from '../utils/mappers.js';
import { ensureSettings } from './settingsService.js';

export interface CreateInvoiceInput {
  lines: CartLine[];
  name: string;
  phone: string;
  gstin: string;
  state: string;
  disc: string;
  pay: PayMethod;
  adv: string;
  advacc: AccountType;
  idempotencyKey?: string;
}

const recentIdempotency = new Map<string, { invoice: InvoiceDTO; expiresAt: number }>();

export async function listInvoices(filters?: {
  from?: string;
  to?: string;
  search?: string;
  dueOnly?: boolean;
}): Promise<InvoiceDTO[]> {
  const invoices = await prisma.invoice.findMany({
    include: { items: true, taxes: true, payments: true },
    orderBy: [{ issuedAt: 'asc' }, { id: 'asc' }],
  });

  const dtos = invoices.map(mapInvoiceToDTO);
  const f = filters?.from || '';
  const t = filters?.to || '';
  const s = (filters?.search || '').trim().toLowerCase();
  const dueOnly = Boolean(filters?.dueOnly);

  return dtos.filter((b) => {
    const d = day(b.at);
    return (
      (!f || d >= f) &&
      (!t || d <= t) &&
      (!dueOnly || due(b) > 0) &&
      (!s || [b.no, b.cust.name, b.cust.phone].join(' ').toLowerCase().includes(s))
    );
  });
}

export async function getInvoiceById(id: number): Promise<InvoiceDTO> {
  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: { items: true, taxes: true, payments: true },
  });
  if (!inv) throw new AppError(404, 'Bill not found');
  return mapInvoiceToDTO(inv);
}

export async function createInvoice(input: CreateInvoiceInput): Promise<InvoiceDTO> {
  if (input.idempotencyKey) {
    const cached = recentIdempotency.get(input.idempotencyKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.invoice;
    }
  }

  await ensureSettings();

  const created = await prisma.$transaction(async (tx) => {
    const settingsRow = await tx.businessSettings.findUniqueOrThrow({ where: { id: 1 } });
    const shop = mapSettingsToDTO(settingsRow);

    const calc = calcBill(
      {
        lines: input.lines,
        disc: input.disc,
        state: input.state,
      },
      shop
    );

    if (!calc.items.length || !calc.total) {
      throw new AppError(400, 'Add at least one item with a positive total');
    }

    if (input.pay === 'Credit' && !input.name.trim()) {
      throw new AppError(400, 'Enter the customer name for a credit bill.');
    }

    const seqRow = await tx.invoiceSequence.upsert({
      where: { id: 1 },
      update: { nextNumber: { increment: 1 } },
      create: { id: 1, nextNumber: 2 },
    });
    const seqNumber = seqRow.nextNumber - 1;
    const invoiceNo = `${shop.pre}${seqNumber}`;
    const now = new Date();

    let customerId: number | null = null;
    const cleanName = input.name.trim();
    const cleanPhone = input.phone.trim();
    const cleanGstin = input.gstin.trim();
    const cleanState = input.state.trim();

    if (cleanName) {
      const existingCustomer = await tx.customer.findFirst({
        where: {
          name: cleanName,
          phone: cleanPhone,
          gstin: cleanGstin,
          state: cleanState,
        },
      });
      if (existingCustomer) {
        customerId = existingCustomer.id;
      } else {
        const createdCust = await tx.customer.create({
          data: {
            name: cleanName,
            phone: cleanPhone,
            gstin: cleanGstin,
            state: cleanState,
          },
        });
        customerId = createdCust.id;
      }
    }

    const existingProducts = await tx.product.findMany({ select: { id: true } });
    const validProductIds = new Set(existingProducts.map((p) => p.id));

    const got =
      input.pay === 'Credit' ? Math.min(calc.total, P(input.adv)) : calc.total;
    const payAccount: AccountType =
      input.pay === 'Cash'
        ? 'Cash'
        : input.pay === 'Credit'
          ? input.advacc
          : 'Bank';

    const taxTotalPaise = calc.tax.reduce((a, x) => a + x.t, 0);

    const inv = await tx.invoice.create({
      data: {
        invoiceNo,
        seqNumber,
        issuedAt: now,
        payMethod: input.pay,
        gstEnabled: calc.gst,
        gstInclusive: calc.incl,
        interState: calc.inter,
        subtotalPaise: calc.sub,
        discountPaise: calc.disc,
        taxTotalPaise,
        roundOffPaise: calc.round,
        totalPaise: calc.total,
        customerId,
        custName: cleanName,
        custPhone: cleanPhone,
        custGstin: cleanGstin,
        custState: cleanState,
        shopName: shop.name,
        shopAddr: shop.addr,
        shopPhone: shop.phone,
        shopGstin: shop.gstin,
        shopPre: shop.pre,
        shopPaper: shop.paper,
        shopUpi: shop.upi,
        shopFoot: shop.foot,
        items: {
          create: calc.items.map((item, index) => ({
            productId: validProductIds.has(item.id) ? item.id : null,
            name: item.name,
            pricePaise: item.price,
            qty: item.qty,
            unit: item.unit,
            gstRate: item.gst,
            hsn: item.hsn,
            lineTotalPaise: amt(item),
            sortOrder: index,
          })),
        },
        taxes: {
          create: calc.tax.map((t) => ({
            rate: t.r,
            taxPaise: t.t,
            basePaise: t.base,
          })),
        },
        payments:
          got > 0
            ? {
                create: {
                  paidAt: now,
                  amtPaise: got,
                  account: payAccount,
                },
              }
            : undefined,
      },
      include: { items: true, taxes: true, payments: true },
    });

    await tx.draftBill.upsert({
      where: { id: 1 },
      update: {
        name: '',
        phone: '',
        gstin: '',
        state: '',
        disc: '',
        pay: 'Bank transfer',
        adv: '',
        advacc: 'Cash',
      },
      create: {
        id: 1,
        name: '',
        phone: '',
        gstin: '',
        state: '',
        disc: '',
        pay: 'Bank transfer',
        adv: '',
        advacc: 'Cash',
      },
    });
    await tx.draftBillItem.deleteMany({ where: { draftId: 1 } });

    return mapInvoiceToDTO(inv);
  });

  if (input.idempotencyKey) {
    recentIdempotency.set(input.idempotencyKey, {
      invoice: created,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });
  }

  return created;
}

export async function recordInvoicePayment(
  id: number,
  input: { amt: number; acc: AccountType }
): Promise<InvoiceDTO> {
  return prisma.$transaction(async (tx) => {
    const inv = await tx.invoice.findUnique({
      where: { id },
      include: { items: true, taxes: true, payments: true },
    });
    if (!inv) throw new AppError(404, 'Bill not found');
    if (inv.cancelledAt) throw new AppError(400, 'Cannot record payment for a cancelled bill');

    const dto = mapInvoiceToDTO(inv);
    const remaining = due(dto);
    if (remaining <= 0) {
      throw new AppError(400, 'Bill is already fully paid');
    }

    const appliedAmt = Math.min(remaining, input.amt);
    if (appliedAmt <= 0) {
      throw new AppError(400, 'Payment amount must be positive');
    }

    await tx.payment.create({
      data: {
        invoiceId: id,
        paidAt: new Date(),
        amtPaise: appliedAmt,
        account: input.acc,
      },
    });

    const updated = await tx.invoice.findUniqueOrThrow({
      where: { id },
      include: { items: true, taxes: true, payments: true },
    });
    return mapInvoiceToDTO(updated);
  });
}

export async function cancelInvoice(id: number): Promise<InvoiceDTO> {
  return prisma.$transaction(async (tx) => {
    const inv = await tx.invoice.findUnique({
      where: { id },
      include: { items: true, taxes: true, payments: true },
    });
    if (!inv) throw new AppError(404, 'Bill not found');
    if (inv.cancelledAt) throw new AppError(400, 'Bill is already cancelled');

    const dto = mapInvoiceToDTO(inv);
    const totalPaid = paid(dto);
    const now = new Date();

    await tx.invoice.update({
      where: { id },
      data: { cancelledAt: now },
    });

    if (totalPaid > 0) {
      const refundAcc = dto.pays[dto.pays.length - 1]?.acc || 'Bank';
      await tx.refund.create({
        data: {
          invoiceId: id,
          refundedAt: now,
          amtPaise: totalPaid,
          account: refundAcc,
          note: `Bill ${dto.no} cancelled`,
        },
      });
    }

    const updated = await tx.invoice.findUniqueOrThrow({
      where: { id },
      include: { items: true, taxes: true, payments: true },
    });
    return mapInvoiceToDTO(updated);
  });
}

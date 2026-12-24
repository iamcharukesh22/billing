import type { LegacyBackupPayload } from '@office-billing/shared';
import { prisma } from '../config/prisma.js';
import {
  mapDraftToDTO,
  mapEntryToDTO,
  mapInvoiceToDTO,
  mapProductToDTO,
} from '../utils/mappers.js';
import { ensureSettings, getSettings } from './settingsService.js';
import { getDraft } from './draftService.js';

export async function exportBackup(): Promise<LegacyBackupPayload> {
  await ensureSettings();
  const [shop, seq, products, invoices, entries, cart] = await Promise.all([
    getSettings(),
    prisma.invoiceSequence.upsert({
      where: { id: 1 },
      update: {},
      create: { id: 1, nextNumber: 1 },
    }),
    prisma.product.findMany({ orderBy: { id: 'asc' } }),
    prisma.invoice.findMany({
      include: { items: true, taxes: true, payments: true },
      orderBy: [{ issuedAt: 'asc' }, { id: 'asc' }],
    }),
    prisma.accountEntry.findMany({
      orderBy: [{ recordedAt: 'asc' }, { id: 'asc' }],
    }),
    getDraft(),
  ]);

  return {
    next: seq.nextNumber,
    bills: invoices.map(mapInvoiceToDTO),
    menu: products.map(mapProductToDTO),
    shop,
    cart,
    entries: entries.map(mapEntryToDTO),
  };
}

export async function restoreBackup(payload: LegacyBackupPayload): Promise<{
  billsCount: number;
  productsCount: number;
  entriesCount: number;
}> {
  await prisma.$transaction(async (tx) => {
    await tx.draftBillItem.deleteMany();
    await tx.draftBill.deleteMany();
    await tx.refund.deleteMany();
    await tx.payment.deleteMany();
    await tx.invoiceTax.deleteMany();
    await tx.invoiceItem.deleteMany();
    await tx.invoice.deleteMany();
    await tx.customer.deleteMany();
    await tx.accountEntry.deleteMany();
    await tx.product.deleteMany();

    await tx.businessSettings.upsert({
      where: { id: 1 },
      update: {
        name: payload.shop.name,
        phone: payload.shop.phone,
        addr: payload.shop.addr,
        gst: payload.shop.gst,
        incl: payload.shop.incl,
        gstin: payload.shop.gstin,
        pre: payload.shop.pre,
        paper: payload.shop.paper,
        upi: payload.shop.upi,
        foot: payload.shop.foot,
        ocashPaise: Math.round((payload.shop.ocash || 0) * 100),
        obankPaise: Math.round((payload.shop.obank || 0) * 100),
      },
      create: {
        id: 1,
        name: payload.shop.name,
        phone: payload.shop.phone,
        addr: payload.shop.addr,
        gst: payload.shop.gst,
        incl: payload.shop.incl,
        gstin: payload.shop.gstin,
        pre: payload.shop.pre,
        paper: payload.shop.paper,
        upi: payload.shop.upi,
        foot: payload.shop.foot,
        ocashPaise: Math.round((payload.shop.ocash || 0) * 100),
        obankPaise: Math.round((payload.shop.obank || 0) * 100),
      },
    });

    await tx.invoiceSequence.upsert({
      where: { id: 1 },
      update: { nextNumber: payload.next },
      create: { id: 1, nextNumber: payload.next },
    });

    const productIds = new Set<number>();
    for (const item of payload.menu) {
      await tx.product.create({
        data: {
          id: item.id,
          name: item.name,
          pricePaise: item.price,
          unit: item.unit,
          gstRate: item.gst,
          hsn: item.hsn,
        },
      });
      productIds.add(item.id);
    }

    for (const bill of payload.bills) {
      let customerId: number | null = null;
      if (bill.cust.name.trim()) {
        const cust = await tx.customer.create({
          data: {
            name: bill.cust.name,
            phone: bill.cust.phone,
            gstin: bill.cust.gstin,
            state: bill.cust.state,
          },
        });
        customerId = cust.id;
      }

      const taxTotalPaise = bill.tax.reduce((a, t) => a + t.t, 0);

      await tx.invoice.create({
        data: {
          id: bill.id,
          invoiceNo: bill.no,
          seqNumber: bill.seqNumber ?? bill.id,
          issuedAt: new Date(bill.at),
          payMethod: bill.pay,
          gstEnabled: bill.gst,
          gstInclusive: bill.incl,
          interState: bill.inter,
          subtotalPaise: bill.sub,
          discountPaise: bill.disc,
          taxTotalPaise,
          roundOffPaise: bill.round,
          totalPaise: bill.total,
          cancelledAt: bill.off ? new Date(bill.off) : null,
          customerId,
          custName: bill.cust.name,
          custPhone: bill.cust.phone,
          custGstin: bill.cust.gstin,
          custState: bill.cust.state,
          shopName: bill.shop.name,
          shopAddr: bill.shop.addr,
          shopPhone: bill.shop.phone,
          shopGstin: bill.shop.gstin,
          shopPre: bill.shop.pre,
          shopPaper: bill.shop.paper,
          shopUpi: bill.shop.upi,
          shopFoot: bill.shop.foot,
          items: {
            create: bill.items.map((it, idx) => ({
              productId: productIds.has(it.id) ? it.id : null,
              name: it.name,
              pricePaise: it.price,
              qty: it.qty,
              unit: it.unit,
              gstRate: it.gst,
              hsn: it.hsn,
              lineTotalPaise: Math.round(it.price * it.qty),
              sortOrder: idx,
            })),
          },
          taxes: {
            create: bill.tax.map((t) => ({
              rate: t.r,
              taxPaise: t.t,
              basePaise: t.base,
            })),
          },
          payments: {
            create: bill.pays.map((p) => ({
              paidAt: new Date(p.at),
              amtPaise: p.amt,
              account: p.acc || (bill.pay === 'Cash' ? 'Cash' : 'Bank'),
            })),
          },
        },
      });
    }

    for (const entry of payload.entries || []) {
      await tx.accountEntry.create({
        data: {
          id: entry.id,
          kind: entry.kind,
          entryDate: entry.date,
          recordedAt: new Date(entry.at),
          cat: entry.cat,
          party: entry.party,
          amtPaise: entry.amt,
          gstPaise: entry.gst || 0,
          acc: entry.acc,
          paidOn: entry.paidOn ?? null,
          note: entry.note,
        },
      });
    }

    await tx.draftBill.create({
      data: {
        id: 1,
        name: payload.cart.name,
        phone: payload.cart.phone,
        gstin: payload.cart.gstin,
        state: payload.cart.state,
        disc: payload.cart.disc,
        pay: payload.cart.pay,
        adv: payload.cart.adv,
        advacc: payload.cart.advacc || 'Cash',
        items: {
          create: payload.cart.lines.map((line, idx) => ({
            productId: productIds.has(line.id) ? line.id : null,
            name: line.name,
            pricePaise: line.price,
            qty: line.qty,
            unit: line.unit,
            gstRate: line.gst,
            hsn: line.hsn,
            sortOrder: idx,
          })),
        },
      },
    });

    // Reset PostgreSQL serial sequences to avoid primary-key collisions after explicit ID inserts
    const tables = [
      'Product',
      'Customer',
      'Invoice',
      'InvoiceItem',
      'InvoiceTax',
      'Payment',
      'AccountEntry',
      'DraftBillItem',
    ];
    for (const table of tables) {
      await tx.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), COALESCE((SELECT MAX(id) FROM "${table}"), 0) + 1, false)`
      );
    }
  });

  // Verify draft is readable
  await prisma.draftBill.findUnique({ where: { id: 1 }, include: { items: true } }).then((d) => {
    if (d) mapDraftToDTO(d);
  });

  return {
    billsCount: payload.bills.length,
    productsCount: payload.menu.length,
    entriesCount: (payload.entries || []).length,
  };
}

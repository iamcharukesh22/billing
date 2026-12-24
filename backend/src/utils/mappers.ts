import type {
  AccountEntry,
  BusinessSettings,
  Customer,
  DraftBill,
  DraftBillItem,
  Invoice,
  InvoiceItem,
  InvoiceTax,
  Payment,
  Product,
} from '@prisma/client';
import type {
  AccountEntryDTO,
  AccountType,
  CustomerDTO,
  DraftCart,
  EntryAccount,
  EntryKind,
  InvoiceDTO,
  PaperFormat,
  PayMethod,
  ProductDTO,
  ShopSettings,
} from '@office-billing/shared';

export function mapSettingsToDTO(s: BusinessSettings): ShopSettings {
  return {
    name: s.name,
    phone: s.phone,
    addr: s.addr,
    gst: s.gst,
    incl: s.incl,
    gstin: s.gstin,
    pre: s.pre,
    paper: s.paper as PaperFormat,
    upi: s.upi,
    foot: s.foot,
    ocash: s.ocashPaise / 100,
    obank: s.obankPaise / 100,
  };
}

export function mapProductToDTO(p: Product): ProductDTO {
  return {
    id: p.id,
    name: p.name,
    price: p.pricePaise,
    unit: p.unit,
    gst: Number(p.gstRate),
    hsn: p.hsn,
  };
}

export function mapCustomerToDTO(c: Customer): CustomerDTO {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    gstin: c.gstin,
    state: c.state,
  };
}

export type FullInvoice = Invoice & {
  items: InvoiceItem[];
  taxes: InvoiceTax[];
  payments: Payment[];
};

export function mapInvoiceToDTO(inv: FullInvoice): InvoiceDTO {
  return {
    id: inv.id,
    no: inv.invoiceNo,
    seqNumber: inv.seqNumber,
    at: inv.issuedAt.getTime(),
    off: inv.cancelledAt ? inv.cancelledAt.getTime() : null,
    items: inv.items
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((item) => ({
        id: item.productId ?? item.id,
        name: item.name,
        price: item.pricePaise,
        unit: item.unit,
        gst: Number(item.gstRate),
        hsn: item.hsn,
        qty: Number(item.qty),
      })),
    sub: inv.subtotalPaise,
    disc: inv.discountPaise,
    tax: inv.taxes.map((t) => ({
      r: Number(t.rate),
      t: t.taxPaise,
      base: t.basePaise,
    })),
    inter: inv.interState,
    gst: inv.gstEnabled,
    incl: inv.gstInclusive,
    round: inv.roundOffPaise,
    total: inv.totalPaise,
    pay: inv.payMethod as PayMethod,
    pays: inv.payments
      .slice()
      .sort((a, b) => a.paidAt.getTime() - b.paidAt.getTime())
      .map((p) => ({
        id: p.id,
        at: p.paidAt.getTime(),
        amt: p.amtPaise,
        acc: p.account as AccountType,
      })),
    cust: {
      name: inv.custName,
      phone: inv.custPhone,
      gstin: inv.custGstin,
      state: inv.custState,
    },
    shop: {
      name: inv.shopName,
      addr: inv.shopAddr,
      phone: inv.shopPhone,
      gst: inv.gstEnabled,
      incl: inv.gstInclusive,
      gstin: inv.shopGstin,
      pre: inv.shopPre,
      paper: inv.shopPaper as PaperFormat,
      upi: inv.shopUpi,
      foot: inv.shopFoot,
    },
  };
}

export function mapEntryToDTO(e: AccountEntry): AccountEntryDTO {
  return {
    id: e.id,
    at: e.recordedAt.getTime(),
    kind: e.kind as EntryKind,
    date: e.entryDate,
    cat: e.cat,
    party: e.party,
    amt: e.amtPaise,
    gst: e.gstPaise,
    acc: e.acc as EntryAccount,
    paidOn: e.paidOn,
    note: e.note,
  };
}

export function mapDraftToDTO(d: DraftBill & { items: DraftBillItem[] }): DraftCart {
  return {
    lines: d.items
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((i) => ({
        id: i.productId ?? i.id,
        name: i.name,
        price: i.pricePaise,
        unit: i.unit,
        gst: Number(i.gstRate),
        hsn: i.hsn,
        qty: Number(i.qty),
      })),
    name: d.name,
    phone: d.phone,
    gstin: d.gstin,
    state: d.state,
    disc: d.disc,
    pay: d.pay as PayMethod,
    adv: d.adv,
    advacc: d.advacc as AccountType,
  };
}

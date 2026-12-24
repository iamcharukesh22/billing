export type PaperFormat = 'A4' | '80' | '58';
export type PayMethod = 'Cash' | 'UPI' | 'Bank transfer' | 'Credit';
export type AccountType = 'Cash' | 'Bank';
export type EntryAccount = AccountType | 'Unpaid';
export type EntryKind =
  | 'Expense'
  | 'Other income'
  | 'Owner money in'
  | 'Owner money out'
  | 'Cash to bank'
  | 'Bank to cash';

export interface ShopSettings {
  name: string;
  phone: string;
  addr: string;
  gst: boolean;
  incl: boolean;
  gstin: string;
  pre: string;
  paper: PaperFormat;
  upi: string;
  foot: string;
  ocash: number;
  obank: number;
}

export interface ProductDTO {
  id: number;
  name: string;
  price: number; // paise
  unit: string;
  gst: number; // percentage
  hsn: string;
}

export interface CustomerDTO {
  id: number;
  name: string;
  phone: string;
  gstin: string;
  state: string;
}

export interface CartLine {
  id: number; // product id (or snapshot id)
  name: string;
  price: number; // paise
  unit: string;
  gst: number;
  hsn: string;
  qty: number;
}

export interface DraftCart {
  lines: CartLine[];
  name: string;
  phone: string;
  gstin: string;
  state: string;
  disc: string;
  pay: PayMethod;
  adv: string;
  advacc: AccountType;
}

export interface TaxBreakdown {
  r: number;
  t: number; // paise
  base: number; // paise
}

export interface BillCalculation {
  items: CartLine[];
  sub: number;
  disc: number;
  tax: TaxBreakdown[];
  inter: boolean;
  gst: boolean;
  incl: boolean;
  round: number;
  total: number;
}

export interface PaymentDTO {
  id?: number;
  at: number; // epoch ms
  amt: number; // paise
  acc?: AccountType;
}

export interface BillCustomerSnapshot {
  name: string;
  phone: string;
  gstin: string;
  state: string;
}

export interface InvoiceDTO {
  id: number;
  no: string;
  seqNumber?: number;
  at: number; // epoch ms
  off?: number | null; // epoch ms when cancelled
  items: CartLine[];
  sub: number;
  disc: number;
  tax: TaxBreakdown[];
  inter: boolean;
  gst: boolean;
  incl: boolean;
  round: number;
  total: number;
  pay: PayMethod;
  pays: PaymentDTO[];
  cust: BillCustomerSnapshot;
  shop: Omit<ShopSettings, 'ocash' | 'obank'> & Partial<Pick<ShopSettings, 'ocash' | 'obank'>>;
}

export interface AccountEntryDTO {
  id: number;
  at: number; // epoch ms
  kind: EntryKind;
  date: string; // YYYY-MM-DD
  cat: string;
  party: string;
  amt: number; // paise
  gst: number; // paise
  acc: EntryAccount;
  paidOn?: string | null;
  note: string;
}

export interface CashBookMove {
  d: string; // YYYY-MM-DD
  t: number; // epoch ms
  acc: AccountType;
  amt: number; // paise
  text: string;
}

export interface CashBookRow extends CashBookMove {
  bal: number; // paise
}

export interface LegacyBackupPayload {
  next: number;
  bills: InvoiceDTO[];
  menu: ProductDTO[];
  shop: ShopSettings;
  cart: DraftCart;
  entries?: AccountEntryDTO[];
}

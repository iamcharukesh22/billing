import { create } from 'zustand';
import type { DraftCart, InvoiceDTO, PaperFormat } from '@office-billing/shared';

export const blankCart = (): DraftCart => ({
  lines: [],
  name: '',
  phone: '',
  gstin: '',
  state: '',
  disc: '',
  pay: 'Bank transfer',
  adv: '',
  advacc: 'Cash',
});

interface AppState {
  note: { text: string; keep: boolean } | null;
  showNote: (text: string, keep?: boolean) => void;
  hideNote: () => void;

  cart: DraftCart;
  cartLoaded: boolean;
  setCart: (cart: DraftCart) => void;
  setCartLoaded: (loaded: boolean) => void;

  viewingBill: InvoiceDTO | null;
  setViewingBill: (bill: InvoiceDTO | null) => void;

  printJob: { bill: InvoiceDTO; paper: PaperFormat } | null;
  setPrintJob: (job: { bill: InvoiceDTO; paper: PaperFormat } | null) => void;
}

let noteTimer: ReturnType<typeof setTimeout> | undefined;

export const useAppStore = create<AppState>((set) => ({
  note: null,
  showNote: (text, keep = false) => {
    if (noteTimer) clearTimeout(noteTimer);
    set({ note: { text, keep } });
    if (!keep) {
      noteTimer = setTimeout(() => {
        set({ note: null });
      }, 5000);
    }
  },
  hideNote: () => {
    if (noteTimer) clearTimeout(noteTimer);
    set({ note: null });
  },

  cart: blankCart(),
  cartLoaded: false,
  setCart: (cart) => set({ cart }),
  setCartLoaded: (cartLoaded) => set({ cartLoaded }),

  viewingBill: null,
  setViewingBill: (viewingBill) => set({ viewingBill }),

  printJob: null,
  setPrintJob: (printJob) => set({ printJob }),
}));

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { P, due, paid, rs, type AccountType } from '@office-billing/shared';
import {
  useCancelInvoice,
  useRecordPayment,
  useSettings,
} from '../../hooks/useBillingData.ts';
import { api } from '../../services/api.ts';
import { blankCart, useAppStore } from '../../store/useAppStore.ts';
import { Receipt } from './Receipt.tsx';

export function BillViewModal() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const navigate = useNavigate();
  const { viewingBill, setViewingBill, setCart, setPrintJob, showNote } = useAppStore();
  const { data: settings } = useSettings();
  const recordPayment = useRecordPayment();
  const cancelInvoice = useCancelInvoice();

  const [payAmt, setPayAmt] = useState('');
  const [payAcc, setPayAcc] = useState<AccountType>('Bank');
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (viewingBill) {
      setPayAmt(String(due(viewingBill) / 100));
      setPayAcc('Bank');
      setConfirmCancel(false);
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [viewingBill]);

  const handleClose = () => {
    setViewingBill(null);
  };

  if (!viewingBill) {
    return (
      <dialog id="view" ref={dialogRef} onClose={handleClose}>
        <div className="paper">
          <div id="vrc" />
        </div>
      </dialog>
    );
  }

  const remaining = due(viewingBill);
  const totalPaid = paid(viewingBill);
  const paper = settings?.paper || 'A4';

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountPaise = Math.min(remaining, P(payAmt));
    if (!amountPaise) return;
    try {
      const updated = await recordPayment.mutateAsync({
        id: viewingBill.id,
        amt: amountPaise,
        acc: payAcc,
      });
      setViewingBill(updated);
    } catch {
      showNote('Could not record payment.');
    }
  };

  const handleCopy = async () => {
    const nextCart = {
      ...blankCart(),
      ...viewingBill.cust,
      lines: viewingBill.items.map((l) => ({ ...l })),
      disc: viewingBill.disc ? String(viewingBill.disc / 100) : '',
    };
    setCart(nextCart);
    try {
      await api.saveDraft(nextCart);
    } catch {
      // ignore draft sync error
    }
    setViewingBill(null);
    navigate('/bill');
  };

  const handleCancelClick = async () => {
    if (!confirmCancel) {
      setConfirmCancel(true);
      return;
    }
    try {
      const updated = await cancelInvoice.mutateAsync(viewingBill.id);
      setViewingBill(updated);
      setConfirmCancel(false);
    } catch {
      showNote('Could not cancel bill.');
    }
  };

  return (
    <dialog id="view" ref={dialogRef} onClose={handleClose}>
      <div className="paper">
        <div id="vrc">
          <Receipt bill={viewingBill} paper={paper} />
        </div>
      </div>

      <form
        id="rform"
        className="row"
        style={{ display: remaining > 0 ? 'flex' : 'none', marginBottom: 12 }}
        onSubmit={handlePaymentSubmit}
      >
        <label>
          Payment received in ₹
          <input
            id="r-amt"
            type="number"
            min="0.01"
            step="0.01"
            max={remaining / 100}
            required
            value={payAmt}
            onChange={(e) => setPayAmt(e.target.value)}
          />
        </label>
        <label>
          Received in
          <select
            id="r-acc"
            value={payAcc}
            onChange={(e) => setPayAcc(e.target.value as AccountType)}
          >
            <option>Bank</option>
            <option>Cash</option>
          </select>
        </label>
        <button type="submit">Record payment</button>
      </form>

      <div className="row">
        <button
          id="vprint"
          className="go"
          type="button"
          onClick={() => setPrintJob({ bill: viewingBill, paper })}
        >
          Print
        </button>
        <button id="vcopy" type="button" onClick={handleCopy}>
          Copy to new bill
        </button>
        <button id="vx" type="button" onClick={handleClose}>
          Close
        </button>
        <button
          id="vcancel"
          className="bad"
          type="button"
          hidden={!!viewingBill.off}
          onClick={handleCancelClick}
        >
          {confirmCancel
            ? totalPaid
              ? `Yes, cancel and refund ${rs(totalPaid)}`
              : 'Yes, cancel it'
            : 'Cancel this bill'}
        </button>
      </div>
    </dialog>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
  P,
  day,
  niceDate,
  rs,
  type AccountEntryDTO,
  type AccountType,
  type EntryAccount,
  type EntryKind,
} from '@office-billing/shared';
import { useEntries, useInvalidateAll, useSettings } from '../hooks/useBillingData.ts';
import { api } from '../services/api.ts';
import { useAppStore } from '../store/useAppStore.ts';

function currentMonthRange(): [string, string] {
  const d = new Date();
  return [
    day(new Date(d.getFullYear(), d.getMonth(), 1)),
    day(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
  ];
}

export function Expenses() {
  const [[from, to], setRange] = useState<[string, string]>(currentMonthRange);
  const [search, setSearch] = useState('');
  const [unpaidOnly, setUnpaidOnly] = useState(false);

  const { data: settings } = useSettings();
  const { data: entries = [] } = useEntries({
    from: from || undefined,
    to: to || undefined,
    search: search || undefined,
    unpaidOnly,
  });
  const invalidateAll = useInvalidateAll();
  const { showNote } = useAppStore();

  const dialogRef = useRef<HTMLDialogElement>(null);
  const [editingEntry, setEditingEntry] = useState<AccountEntryDTO | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [kind, setKind] = useState<EntryKind>('Expense');
  const [entryDate, setEntryDate] = useState(day(Date.now()));
  const [cat, setCat] = useState('');
  const [party, setParty] = useState('');
  const [amtVal, setAmtVal] = useState('');
  const [gstVal, setGstVal] = useState('');
  const [acc, setAcc] = useState<EntryAccount>('Bank');
  const [note, setNote] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (modalOpen && !dlg.open) dlg.showModal();
    if (!modalOpen && dlg.open) dlg.close();
  }, [modalOpen]);

  const openModal = (e: AccountEntryDTO | null) => {
    setEditingEntry(e);
    setKind(e ? e.kind : 'Expense');
    setEntryDate(e ? e.date : day(Date.now()));
    setCat(e ? e.cat : '');
    setParty(e ? e.party : '');
    setAmtVal(e ? String(e.amt / 100) : '');
    setGstVal(e && e.gst ? String(e.gst / 100) : '');
    setAcc(e ? e.acc : 'Bank');
    setNote(e ? e.note : '');
    setErrMsg('');
    setConfirmDel(false);
    setModalOpen(true);
  };

  const isExpense = kind === 'Expense';
  const isIncome = kind === 'Other income';
  const isTransfer = / to /.test(kind);
  const gstEnabled = Boolean(settings?.gst);

  const handleKindChange = (nextKind: EntryKind) => {
    setKind(nextKind);
    if (nextKind !== 'Expense' && acc === 'Unpaid') {
      setAcc('Bank');
    }
  };

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const amtPaise = P(amtVal);
    const gstPaise = isExpense ? (gstEnabled ? P(gstVal) : editingEntry ? editingEntry.gst : 0) : 0;
    if (gstPaise >= amtPaise) {
      setErrMsg('GST must be less than the amount.');
      return;
    }
    if ((isExpense || isIncome) && !cat.trim()) return;

    const payload = {
      kind,
      date: entryDate,
      cat: isExpense || isIncome ? cat.trim() : '',
      party: isTransfer ? '' : party.trim(),
      amt: amtPaise,
      gst: gstPaise,
      acc: (isTransfer ? 'Bank' : acc) as EntryAccount,
      note: note.trim(),
    };

    try {
      if (editingEntry) {
        await api.updateEntry(editingEntry.id, payload);
      } else {
        await api.createEntry(payload);
      }
      invalidateAll();
      setModalOpen(false);
    } catch {
      setErrMsg('Could not save entry.');
    }
  };

  const handleDelete = async () => {
    if (!editingEntry) return;
    if (!confirmDel) {
      setConfirmDel(true);
      return;
    }
    try {
      await api.deleteEntry(editingEntry.id);
      invalidateAll();
      setModalOpen(false);
    } catch {
      showNote('Could not delete entry.');
    }
  };

  const handlePayNow = async (id: number, payAcc: AccountType) => {
    try {
      await api.payEntry(id, payAcc);
      invalidateAll();
    } catch {
      showNote('Could not mark entry as paid.');
    }
  };

  const catOptions = isExpense
    ? [
        ...new Set([
          ...DEFAULT_EXPENSE_CATEGORIES,
          ...entries.filter((e) => e.kind === 'Expense').map((e) => e.cat).filter(Boolean),
        ]),
      ]
    : [...DEFAULT_INCOME_CATEGORIES];

  return (
    <>
      <section id="acct" data-page="">
        <div className="head">
          <div>
            <h2>Expenses and other entries</h2>
            <p className="mut">
              Customer payments from bills are added by themselves. Do not enter them here.
            </p>
          </div>
          <button className="go" id="eadd" type="button" onClick={() => openModal(null)}>
            Add entry
          </button>
        </div>

        <div className="row" style={{ marginBottom: 12 }}>
          <label>
            From
            <input
              type="date"
              id="e-from"
              value={from}
              onChange={(e) => setRange([e.target.value, to])}
            />
          </label>
          <label>
            To
            <input
              type="date"
              id="e-to"
              value={to}
              onChange={(e) => setRange([from, e.target.value])}
            />
          </label>
          <label style={{ flex: '1 1 180px' }}>
            Search
            <input
              id="efind"
              type="search"
              placeholder="Name, type or note"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>

        <label className="chk" style={{ marginBottom: 12 }}>
          <input
            type="checkbox"
            id="eun"
            checked={unpaidOnly}
            onChange={(e) => setUnpaidOnly(e.target.checked)}
          />
          Show only bills not paid yet
        </label>

        <div id="elist">
          {entries.length ? (
            <>
              {entries.slice(0, 300).map((e) => (
                <div className="rec" key={e.id}>
                  <div>
                    <b>{e.cat || e.kind}</b> {e.party}
                    <br />
                    <span className="mut">
                      {niceDate(e.date)}
                      {/ to /.test(e.kind) ? '' : ', ' + (e.acc === 'Unpaid' ? '' : e.acc)}
                      {e.note ? `, ${e.note}` : ''}
                    </span>
                    {e.acc === 'Unpaid' && (
                      <>
                        {' '}
                        <b className="bad">Not paid yet</b>
                      </>
                    )}
                  </div>
                  <strong>{rs(e.amt)}</strong>
                  {e.acc === 'Unpaid' && (
                    <>
                      <button type="button" onClick={() => handlePayNow(e.id, 'Cash')}>
                        Paid by cash
                      </button>
                      <button type="button" onClick={() => handlePayNow(e.id, 'Bank')}>
                        Paid by bank
                      </button>
                    </>
                  )}
                  <button type="button" data-e={e.id} onClick={() => openModal(e)}>
                    Edit
                  </button>
                </div>
              ))}
              {entries.length > 300 && <p className="mut">Showing the latest 300.</p>}
            </>
          ) : (
            <p className="mut">No entries on these dates. Add rent, salary or any other expense.</p>
          )}
        </div>
      </section>

      <dialog id="ent" ref={dialogRef} onClose={() => setModalOpen(false)}>
        <form id="eform" onSubmit={handleSave}>
          <h2 id="etitle">{editingEntry ? 'Edit entry' : 'Add entry'}</h2>
          <label>
            Entry
            <select
              id="e-kind"
              value={kind}
              onChange={(e) => handleKindChange(e.target.value as EntryKind)}
            >
              <option>Expense</option>
              <option>Other income</option>
              <option>Owner money in</option>
              <option>Owner money out</option>
              <option>Cash to bank</option>
              <option>Bank to cash</option>
            </select>
          </label>
          <label>
            Date
            <input
              id="e-date"
              type="date"
              required
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
            />
          </label>
          <label id="ecw" hidden={!isExpense && !isIncome}>
            Type
            <input
              id="e-cat"
              list="el"
              maxLength={30}
              required={isExpense || isIncome}
              value={cat}
              onChange={(e) => setCat(e.target.value)}
            />
          </label>
          <datalist id="el">
            {catOptions.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <label id="epw" hidden={isTransfer}>
            <span id="epl">
              {isExpense
                ? 'Paid to'
                : isIncome || kind === 'Owner money in'
                  ? 'Received from'
                  : 'Paid to'}
            </span>
            <input
              id="e-party"
              maxLength={60}
              value={party}
              onChange={(e) => setParty(e.target.value)}
            />
          </label>
          <label>
            Amount in ₹
            <input
              id="e-amt"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amtVal}
              onChange={(e) => setAmtVal(e.target.value)}
            />
          </label>
          <label id="egw" hidden={!isExpense || !gstEnabled}>
            GST inside this amount, if you can claim it
            <input
              id="e-gst"
              type="number"
              min="0"
              step="0.01"
              value={gstVal}
              onChange={(e) => setGstVal(e.target.value)}
            />
          </label>
          <label id="eaw" hidden={isTransfer}>
            Account
            <select
              id="e-acc"
              value={acc}
              onChange={(e) => setAcc(e.target.value as EntryAccount)}
            >
              <option>Cash</option>
              <option>Bank</option>
              <option value="Unpaid" hidden={!isExpense} disabled={!isExpense}>
                Not paid yet
              </option>
            </select>
          </label>
          <label>
            Note
            <input
              id="e-note"
              maxLength={100}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <p id="emsg" className="bad" role="status">
            {errMsg}
          </p>
          <div className="row">
            <button className="go" type="submit">
              Save entry
            </button>
            <button type="button" id="ex" onClick={() => setModalOpen(false)}>
              Close
            </button>
            <button
              type="button"
              id="edel"
              className="bad"
              hidden={!editingEntry}
              onClick={handleDelete}
            >
              {confirmDel ? 'Yes, delete' : 'Delete entry'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

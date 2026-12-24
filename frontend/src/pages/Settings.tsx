import { useEffect, useRef, useState } from 'react';
import {
  backupPayloadSchema,
  day,
  gstinRegex,
  type LegacyBackupPayload,
  type PaperFormat,
} from '@office-billing/shared';
import {
  useInvoices,
  useRestoreBackup,
  useSaveSettings,
  useSettings,
} from '../hooks/useBillingData.ts';
import { api } from '../services/api.ts';

export function Settings() {
  const { data: settings } = useSettings();
  const { data: invoices = [] } = useInvoices();
  const saveSettings = useSaveSettings();
  const restoreBackup = useRestoreBackup();

  const gstinRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [addr, setAddr] = useState('');
  const [gst, setGst] = useState(false);
  const [incl, setIncl] = useState(false);
  const [gstin, setGstin] = useState('');
  const [pre, setPre] = useState('INV-');
  const [paper, setPaper] = useState<PaperFormat>('A4');
  const [upi, setUpi] = useState('');
  const [ocash, setOcash] = useState('0');
  const [obank, setObank] = useState('0');
  const [foot, setFoot] = useState('');
  const [smsg, setSmsg] = useState<{ text: string; bad: boolean }>({ text: '', bad: false });

  const [pendingBackup, setPendingBackup] = useState<LegacyBackupPayload | null>(null);
  const [bmsg, setBmsg] = useState('');

  useEffect(() => {
    if (!settings) return;
    setName(settings.name);
    setPhone(settings.phone);
    setAddr(settings.addr);
    setGst(settings.gst);
    setIncl(settings.incl);
    setGstin(settings.gstin);
    setPre(settings.pre);
    setPaper(settings.paper);
    setUpi(settings.upi);
    setOcash(String(settings.ocash));
    setObank(String(settings.obank));
    setFoot(settings.foot);
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanGstin = gstin.trim().toUpperCase();
    if (gst && !gstinRegex.test(cleanGstin)) {
      setSmsg({ text: 'Enter the 15-character GSTIN to charge GST.', bad: true });
      gstinRef.current?.focus();
      return;
    }
    try {
      await saveSettings.mutateAsync({
        name: name.trim(),
        phone: phone.trim(),
        addr: addr.trim(),
        gst,
        incl,
        gstin: cleanGstin,
        pre: pre.trim(),
        paper,
        upi: upi.trim(),
        foot: foot.trim(),
        ocash: Number(ocash) || 0,
        obank: Number(obank) || 0,
      });
      setSmsg({ text: 'Saved.', bad: false });
    } catch {
      setSmsg({ text: 'Could not save settings.', bad: true });
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const data = await api.exportBackup();
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `office-accounts-backup-${day(Date.now())}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      setBmsg('Could not download backup.');
    }
  };

  const handleRestoreClick = async () => {
    if (!pendingBackup) {
      fileRef.current?.click();
      return;
    }
    try {
      await restoreBackup.mutateAsync(pendingBackup);
      setPendingBackup(null);
      setBmsg('Backup restored.');
    } catch {
      setBmsg('Could not restore backup.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const raw = JSON.parse(await f.text());
      const parsed = backupPayloadSchema.parse(raw);
      setPendingBackup(parsed);
      setBmsg(
        `This backup has ${parsed.bills.length} bills and replaces the ${invoices.length} here.`
      );
    } catch {
      setBmsg('That is not a backup file from this app.');
    }
  };

  return (
    <section id="set" data-page="">
      <div className="head">
        <h2>Settings</h2>
      </div>
      <form className="set" id="sform" onSubmit={handleSaveSettings}>
        <label>
          Business name
          <input
            id="s-name"
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          Phone
          <input
            id="s-phone"
            maxLength={30}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label style={{ gridColumn: '1/-1' }}>
          Address
          <input
            id="s-addr"
            maxLength={160}
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
          />
        </label>
        <label className="chk">
          <input
            type="checkbox"
            id="s-gst"
            checked={gst}
            onChange={(e) => setGst(e.target.checked)}
          />
          Charge GST on bills
        </label>
        <label className="chk">
          <input
            type="checkbox"
            id="s-incl"
            checked={incl}
            onChange={(e) => setIncl(e.target.checked)}
          />
          Product prices already include GST
        </label>
        <label>
          GSTIN
          <input
            id="s-gstin"
            ref={gstinRef}
            maxLength={15}
            value={gstin}
            onChange={(e) => setGstin(e.target.value)}
          />
        </label>
        <label>
          Bill number starts with
          <input
            id="s-pre"
            maxLength={8}
            placeholder="INV-"
            value={pre}
            onChange={(e) => setPre(e.target.value)}
          />
        </label>
        <label>
          Paper
          <select
            id="s-paper"
            value={paper}
            onChange={(e) => setPaper(e.target.value as PaperFormat)}
          >
            <option value="A4">A4 sheet</option>
            <option value="80">80 mm roll</option>
            <option value="58">58 mm roll</option>
          </select>
        </label>
        <label>
          UPI ID or bank note to print
          <input
            id="s-upi"
            maxLength={100}
            value={upi}
            onChange={(e) => setUpi(e.target.value)}
          />
        </label>
        <label>
          Cash in hand when you start, ₹
          <input
            id="s-ocash"
            type="number"
            step="0.01"
            value={ocash}
            onChange={(e) => setOcash(e.target.value)}
          />
        </label>
        <label>
          Bank balance when you start, ₹
          <input
            id="s-obank"
            type="number"
            step="0.01"
            value={obank}
            onChange={(e) => setObank(e.target.value)}
          />
        </label>
        <label style={{ gridColumn: '1/-1' }}>
          Line at the bottom of the bill
          <input
            id="s-foot"
            maxLength={120}
            value={foot}
            onChange={(e) => setFoot(e.target.value)}
          />
        </label>
        <div className="row" style={{ gridColumn: '1/-1' }}>
          <button className="go" type="submit">
            Save settings
          </button>
          <span id="smsg" role="status" className={smsg.bad ? 'bad' : ''}>
            {smsg.text}
          </span>
        </div>
      </form>

      <div id="bk" style={{ marginTop: 24, maxWidth: 820 }}>
        <h2>Backup</h2>
        <p className="mut" style={{ margin: '4px 0 10px' }}>
          Bills are kept in this browser on this computer. Clearing browser data deletes them, so
          download a backup every day.
        </p>
        <div className="row">
          <button id="down" type="button" onClick={handleDownloadBackup}>
            Download backup
          </button>
          <button id="upb" type="button" onClick={handleRestoreClick}>
            {pendingBackup ? 'Yes, replace with backup' : 'Restore from backup'}
          </button>
          <input
            type="file"
            id="up"
            ref={fileRef}
            accept=".json"
            hidden
            onChange={handleFileChange}
          />
        </div>
        <p id="bmsg" role="status">
          {bmsg}
        </p>
      </div>
    </section>
  );
}

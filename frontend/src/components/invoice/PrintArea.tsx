import { createPortal } from 'react-dom';
import { useEffect, useRef } from 'react';
import { useAppStore } from '../../store/useAppStore.ts';
import { Receipt } from './Receipt.tsx';

export function PrintArea() {
  const printRef = useRef<HTMLDivElement>(null);
  const styleRef = useRef<HTMLStyleElement>(null);
  const { printJob, setPrintJob } = useAppStore();

  useEffect(() => {
    if (!printJob) return;
    const p = printRef.current;
    const styleEl = styleRef.current;
    if (!p || !styleEl) return;

    const z = printJob.paper;
    p.style.cssText = '';
    let pg = 'A4;margin:12mm';
    if (z !== 'A4') {
      p.style.cssText = `display:block;width:${z}mm;padding:3mm 4mm`;
      const heightMm = Math.max(+z + 1, Math.ceil((p.getBoundingClientRect().height / 96) * 25.4) + 6);
      pg = `${z}mm ${heightMm}mm;margin:0`;
      p.style.display = '';
    }
    styleEl.textContent = `@page{size:${pg}}@media print{html,body{background:#fff;margin:0}body>*{display:none!important}body>#print{display:block!important}}`;

    const timer = setTimeout(() => {
      window.print();
      setPrintJob(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [printJob, setPrintJob]);

  return createPortal(
    <>
      <div id="print" ref={printRef}>
        {printJob && <Receipt bill={printJob.bill} paper={printJob.paper} />}
      </div>
      <style id="page" ref={styleRef} />
    </>,
    document.body
  );
}

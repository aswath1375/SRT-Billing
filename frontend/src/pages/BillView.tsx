import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BillFull, api, errMsg } from '../lib/api';
import { BillSheet } from '../components/BillSheet';
import { PaperToggle, usePaper } from '../components/BillPreview';
import { Confirm, ErrorBox, Spinner, useToast } from '../components/ui';
import { sheetFromBill } from '../lib/sheet';
import { downloadSheetPdf } from '../lib/pdf';
import { T } from '../lib/lang';

export default function BillView() {
  const { id } = useParams(); const [sp, setSp] = useSearchParams(); const nav = useNavigate(); const toast = useToast();
  const [bill, setBill] = useState<BillFull | null>(null); const [err, setErr] = useState('');
  const [paper, setPaper] = usePaper(); const [scale, setScale] = useState(1); const [del, setDel] = useState(false); const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null); const auto = useRef(false);

  useEffect(() => { api.get(`/bills/${id}`).then((r) => setBill(r.data)).catch((e) => setErr(errMsg(e))); }, [id]);
  useEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerWidth - 40) / (paper === 'A4' ? 794 : 559)));
    fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit);
  }, [paper]);

  const pdf = async () => {
    if (!ref.current || !bill) return;
    setBusy(true);
    try { await downloadSheetPdf(ref.current, `SRT-Bill-${bill.bill_no}-${bill.customer_name.replace(/[^\w]+/g, '_')}.pdf`, paper); }
    catch (e) { toast(errMsg(e), 'err'); } finally { setBusy(false); }
  };

  // ?print=1 / ?pdf=1 : used by "Save & Print" and the Print / PDF buttons in Bill History
  useEffect(() => {
    if (!bill || auto.current) return;
    const wantPrint = sp.get('print') === '1', wantPdf = sp.get('pdf') === '1';
    if (!wantPrint && !wantPdf) return;
    auto.current = true;
    (async () => {
      await (document.fonts?.ready ?? Promise.resolve());
      await new Promise((r) => setTimeout(r, 400));
      setSp({}, { replace: true });
      if (wantPrint) window.print(); else await pdf();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bill]);

  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/bills/${id}`); toast('Bill deleted'); nav('/bills'); } catch (e) { toast(errMsg(e), 'err'); setBusy(false); setDel(false); }
  };

  if (err) return <ErrorBox msg={err} />;
  if (!bill) return <Spinner />;
  const w = paper === 'A4' ? 794 : 559, h = paper === 'A4' ? 1123 : 794;
  return (
    <div className="space-y-4">
      <style>{`@page{size:${paper};margin:0}`}</style>
      <div className="no-print flex flex-wrap items-center gap-2">
        <Link to="/bills" className="btn-ghost">← <T en="Back" ta="பின்" /></Link>
        <h1 className="mr-auto text-xl font-bold text-brand-800">Bill #{bill.bill_no}</h1>
        <PaperToggle paper={paper} setPaper={setPaper} />
        <button className="btn-primary" onClick={() => window.print()}>🖨 <T en="Print Bill" ta="அச்சிடு" /></button>
        <button className="btn-gold" onClick={pdf} disabled={busy}>⬇ <T en="Download PDF" ta="PDF" /></button>
        <Link to={`/bills/${bill.id}/edit`} className="btn-ghost">✎ <T en="Edit" ta="திருத்து" /></Link>
        <button className="btn-ghost text-red-600" onClick={() => setDel(true)}>🗑</button>
      </div>
      <div className="no-print overflow-auto rounded-xl bg-stone-200 p-2 sm:p-4">
        <div style={{ width: w * scale, height: h * scale, margin: '0 auto' }}>
          <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: w }} className="shadow-xl">
            <BillSheet ref={ref} data={sheetFromBill(bill)} paper={paper} printArea={false} />
          </div>
        </div>
      </div>
      {/* the copy that actually prints (unscaled) */}
      <div className="print-copy"><BillSheet data={sheetFromBill(bill)} paper={paper} /></div>
      {del && <Confirm title={<T en="Delete bill?" ta="பில்லை நீக்கவா?" />} message={`Bill #${bill.bill_no} (${bill.customer_name}) will be deleted and the customer balance will be corrected.`} onYes={remove} onNo={() => setDel(false)} busy={busy} />}
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BillRow, api, download, errMsg } from '../lib/api';
import { ddmmyyyy, inrFromServer, fmtQty, fromServer, numFromServer } from '../lib/money';
import { Confirm, Empty, ErrorBox, Spinner, useToast } from '../components/ui';
import { T, useTr } from '../lib/lang';

export default function Bills() {
  const nav = useNavigate(); const toast = useToast(); const tr = useTr();
  const [q, setQ] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [page, setPage] = useState(1);
  const [data, setData] = useState<{ total: number; sales: string; rows: BillRow[] } | null>(null); const [err, setErr] = useState('');
  const [del, setDel] = useState<BillRow | null>(null); const LIMIT = 25;

  const load = useCallback(() => {
    api.get('/bills', { params: { q, from, to, page, limit: LIMIT } }).then((r) => { setData(r.data); setErr(''); }).catch((e) => setErr(errMsg(e)));
  }, [q, from, to, page]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);
  useEffect(() => setPage(1), [q, from, to]);

  const remove = async () => {
    if (!del) return;
    try { await api.delete(`/bills/${del.id}`); toast(tr('Bill deleted', 'நீக்கப்பட்டது')); setDel(null); load(); } catch (e) { toast(errMsg(e), 'err'); setDel(null); }
  };
  const pages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-brand-800"><T en="Bill History" ta="பில் பதிவுகள்" /></h1>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => download('/export/bills.xlsx', { q, from, to }, 'srt-bills.xlsx').catch((e) => toast(errMsg(e), 'err'))}>⬇ Excel</button>
          <Link to="/bills/new" className="btn-primary">＋ <T en="New Bill" ta="புதிய பில்" /></Link>
        </div>
      </div>
      <div className="card grid gap-3 p-4 sm:grid-cols-[1fr_170px_170px_auto]">
        <input className="inp" placeholder={tr('Search customer name or bill number', 'பெயர் / பில் எண் தேடு')} value={q} onChange={(e) => setQ(e.target.value)} />
        <input className="inp" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
        <input className="inp" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
        <button className="btn-ghost" onClick={() => { setQ(''); setFrom(''); setTo(''); }}><T en="Clear" ta="அழி" /></button>
      </div>
      <ErrorBox msg={err} />
      {!data ? <Spinner /> : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="bg-brand-50"><tr>
                <th className="th">No</th><th className="th">Date</th><th className="th">Customer</th><th className="th">Village</th><th className="th text-right">Bags</th>
                <th className="th text-right">Bill ₹</th><th className="th text-right">Paid ₹</th><th className="th text-right">Balance ₹</th><th className="th text-right">Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-stone-100">
                {data.rows.map((b) => (
                  <tr key={b.id} className="hover:bg-stone-50">
                    <td className="td font-semibold text-brand-700"><Link to={`/bills/${b.id}`}>{b.bill_no}</Link></td>
                    <td className="td whitespace-nowrap">{ddmmyyyy(b.bill_date)}</td>
                    <td className="td font-medium">{b.customer_name}</td><td className="td text-stone-500">{b.village}</td>
                    <td className="td text-right tabular-nums">{fmtQty(fromServer(b.total_bags))}</td>
                    <td className="td text-right tabular-nums">{numFromServer(b.bill_total)}</td>
                    <td className="td text-right tabular-nums">{numFromServer(b.payment)}</td>
                    <td className="td text-right font-semibold tabular-nums">{numFromServer(b.total_balance)}</td>
                    <td className="td whitespace-nowrap text-right">
                      <button className="btn-ghost px-2 py-1" title="Open" onClick={() => nav(`/bills/${b.id}`)}>👁</button>{' '}
                      <button className="btn-ghost px-2 py-1" title="Edit" onClick={() => nav(`/bills/${b.id}/edit`)}>✎</button>{' '}
                      <button className="btn-ghost px-2 py-1" title="Reprint" onClick={() => nav(`/bills/${b.id}?print=1`)}>🖨</button>{' '}
                      <button className="btn-ghost px-2 py-1" title="Download PDF" onClick={() => nav(`/bills/${b.id}?pdf=1`)}>PDF</button>{' '}
                      <button className="btn-ghost px-2 py-1 text-red-600" title="Delete" onClick={() => setDel(b)}>🗑</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.rows.length === 0 && <Empty><T en="No bills found" ta="பில் எதுவும் இல்லை" /></Empty>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-stone-50 px-4 py-3 text-sm">
            <span>{data.total} bills · <b>{inrFromServer(data.sales)}</b></span>
            <span className="flex items-center gap-2">
              <button className="btn-ghost px-3 py-1.5" disabled={page <= 1} onClick={() => setPage(page - 1)}>‹</button>
              <span>{page} / {pages}</span>
              <button className="btn-ghost px-3 py-1.5" disabled={page >= pages} onClick={() => setPage(page + 1)}>›</button>
            </span>
          </div>
        </div>
      )}
      {del && <Confirm title={<T en="Delete bill?" ta="பில்லை நீக்கவா?" />} message={`Bill #${del.bill_no} – ${del.customer_name} (₹${numFromServer(del.bill_total)}). The customer balance will be corrected. This cannot be undone.`} onYes={remove} onNo={() => setDel(null)} />}
    </div>
  );
}

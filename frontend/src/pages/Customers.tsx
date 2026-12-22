import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Customer, api, download, errMsg } from '../lib/api';
import { inrFromServer } from '../lib/money';
import { Empty, ErrorBox, Spinner, useToast } from '../components/ui';
import CustomerModal from '../components/CustomerModal';
import { T, useTr } from '../lib/lang';

export default function Customers() {
  const nav = useNavigate(); const toast = useToast(); const tr = useTr();
  const [q, setQ] = useState(''); const [rows, setRows] = useState<Customer[] | null>(null); const [err, setErr] = useState(''); const [add, setAdd] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => api.get('/customers', { params: { q } }).then((r) => { setRows(r.data); setErr(''); }).catch((e) => setErr(errMsg(e))), 200);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-brand-800"><T en="Customers" ta="வாடிக்கையாளர்கள்" /></h1>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => download('/export/customers.xlsx', {}, 'srt-customers.xlsx').catch((e) => toast(errMsg(e), 'err'))}>⬇ Excel</button>
          <button className="btn-primary" onClick={() => setAdd(true)}>＋ <T en="Add Customer" ta="புதிய வாடிக்கையாளர்" /></button>
        </div>
      </div>
      <input className="inp max-w-md" placeholder={tr('Search name, village or phone', 'பெயர் / ஊர் / தொலைபேசி')} value={q} onChange={(e) => setQ(e.target.value)} />
      <ErrorBox msg={err} />
      {!rows ? <Spinner /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="bg-brand-50"><tr><th className="th">Customer</th><th className="th">Village</th><th className="th">Phone</th><th className="th text-right">Total Purchases</th><th className="th text-right">Total Payments</th><th className="th text-right">Outstanding</th></tr></thead>
            <tbody className="divide-y divide-stone-100">
              {rows.map((c) => (
                <tr key={c.id} className="cursor-pointer hover:bg-stone-50" onClick={() => nav(`/customers/${c.id}`)}>
                  <td className="td font-semibold text-brand-700"><Link to={`/customers/${c.id}`}>{c.name}</Link></td>
                  <td className="td">{c.village}</td><td className="td">{c.phone}</td>
                  <td className="td text-right tabular-nums">{inrFromServer(c.total_purchases)}</td>
                  <td className="td text-right tabular-nums">{inrFromServer(c.total_payments)}</td>
                  <td className={`td text-right font-bold tabular-nums ${Number(c.outstanding) > 0 ? 'text-red-700' : 'text-brand-700'}`}>{inrFromServer(c.outstanding)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <Empty><T en="No customers yet" ta="வாடிக்கையாளர் இல்லை" /></Empty>}
        </div>
      )}
      {add && <CustomerModal onClose={() => setAdd(false)} onSaved={(c) => nav(`/customers/${c.id}`)} />}
    </div>
  );
}

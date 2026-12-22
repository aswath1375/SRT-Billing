import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Customer, api, errMsg } from '../lib/api';
import { ddmmyyyy, inrFromServer, numFromServer } from '../lib/money';
import { Empty, ErrorBox, Spinner, Stat } from '../components/ui';
import { T, useTr } from '../lib/lang';

interface Dash { bills_today: number; sales_today: string; payments_today: string; total_outstanding: string; customers_with_balance: number;
  total_sales: string; total_customers: number; total_vegetables: number; total_bills: number; pending_bills: number;
  recent_bills: { id: number; bill_no: number; bill_date: string; customer_name: string; village: string; bill_total: string; payment: string; total_balance: string }[] }

export default function Dashboard() {
  const nav = useNavigate(); const tr = useTr();
  const [d, setD] = useState<Dash | null>(null); const [err, setErr] = useState('');
  const [q, setQ] = useState(''); const [res, setRes] = useState<Customer[]>([]);
  useEffect(() => { api.get('/dashboard').then((r) => setD(r.data)).catch((e) => setErr(errMsg(e))); }, []);
  useEffect(() => {
    if (!q.trim()) { setRes([]); return; }
    const t = setTimeout(() => api.get('/customers', { params: { q } }).then((r) => setRes(r.data.slice(0, 6))).catch(() => undefined), 200);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-brand-800"><T en="Dashboard" ta="முகப்பு" /></h1><div className="text-sm font-semibold text-gold-700">ஸ்ரீ முருகன் துணை</div></div>
        <button className="btn-primary px-5 py-3 text-base" onClick={() => nav('/bills/new')}>＋ <T en="Create New Bill" ta="புதிய பில்" /></button>
      </div>
      <ErrorBox msg={err} />
      {!d ? <Spinner /> : (
        <>
          <section className="relative min-h-44 overflow-hidden rounded-2xl bg-brand-900 shadow-lg">
            <img src="/assets/srt-vegetables-logo.webp" alt="SRT Vegetables" className="absolute inset-0 h-full w-full object-cover object-center opacity-55" />
            <div className="absolute inset-0 bg-gradient-to-r from-brand-900/95 via-brand-900/65 to-brand-900/20" />
            <div className="relative flex min-h-44 flex-col justify-center p-5 text-white sm:p-8">
              <div className="text-sm font-semibold uppercase tracking-widest text-gold-300">SRT Vegetables</div>
              <h2 className="mt-1 max-w-xl text-2xl font-bold sm:text-3xl">Gandhi Market, Oddanchatram</h2>
              <p className="mt-2 text-sm text-brand-100">Fresh vegetables · Accurate billing · Customer-ledger management</p>
            </div>
          </section>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label={<T en="Total Sales" ta="மொத்த விற்பனை" />} value={inrFromServer(d.total_sales)} />
            <Stat label={<T en="Bills Today" ta="இன்றைய பில்கள்" />} value={d.bills_today} />
            <Stat label={<T en="Sales Today" ta="இன்றைய விற்பனை" />} value={inrFromServer(d.sales_today)} />
            <Stat tone="gold" label={<T en="Payments Today" ta="இன்றைய வசூல்" />} value={inrFromServer(d.payments_today)} />
            <Stat label={<T en="Total Customers" ta="மொத்த வாடிக்கையாளர்கள்" />} value={d.total_customers} />
            <Stat label={<T en="Total Vegetables" ta="மொத்த காய்கறிகள்" />} value={d.total_vegetables} />
            <Stat label={<T en="Total Bills" ta="மொத்த பில்கள்" />} value={d.total_bills} />
            <Stat tone="gold" label={<T en="Pending Bills" ta="நிலுவை பில்கள்" />} value={d.pending_bills} />
            <Stat tone="red" label={<T en="Total Outstanding" ta="மொத்த பாக்கி" />} value={inrFromServer(d.total_outstanding)} sub={`${d.customers_with_balance} customers`} />
          </div>
          <div className="card relative p-4">
            <input className="inp" placeholder={'🔍 ' + tr('Search customer', 'வாடிக்கையாளரை தேடு')} value={q} onChange={(e) => setQ(e.target.value)} />
            {res.length > 0 && (
              <div className="mt-2 divide-y divide-stone-100 rounded-lg border border-stone-200">
                {res.map((c) => (
                  <Link key={c.id} to={`/customers/${c.id}`} className="flex items-center justify-between px-3 py-2 hover:bg-brand-50">
                    <span><b>{c.name}</b> <span className="text-sm text-stone-500">{c.village}</span></span>
                    <span className="text-sm font-semibold tabular-nums">{inrFromServer(c.outstanding)}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
          <div className="card overflow-x-auto">
            <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3"><span className="font-bold text-brand-800"><T en="Recent Bills" ta="சமீபத்திய பில்கள்" /></span><Link to="/bills" className="text-sm font-semibold text-brand-700">View all →</Link></div>
            <table className="w-full min-w-[640px]">
              <thead className="bg-brand-50"><tr><th className="th">No</th><th className="th">Date</th><th className="th">Customer</th><th className="th text-right">Bill ₹</th><th className="th text-right">Paid ₹</th><th className="th text-right">Balance ₹</th></tr></thead>
              <tbody className="divide-y divide-stone-100">
                {d.recent_bills.map((b) => (
                  <tr key={b.id} className="cursor-pointer hover:bg-stone-50" onClick={() => nav(`/bills/${b.id}`)}>
                    <td className="td font-semibold text-brand-700">{b.bill_no}</td><td className="td">{ddmmyyyy(b.bill_date)}</td>
                    <td className="td">{b.customer_name} <span className="text-stone-500">{b.village}</span></td>
                    <td className="td text-right tabular-nums">{numFromServer(b.bill_total)}</td><td className="td text-right tabular-nums">{numFromServer(b.payment)}</td>
                    <td className="td text-right font-semibold tabular-nums">{numFromServer(b.total_balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {d.recent_bills.length === 0 && <Empty><T en="No bills yet – create your first bill" ta="இன்னும் பில் இல்லை" /></Empty>}
          </div>
        </>
      )}
    </div>
  );
}

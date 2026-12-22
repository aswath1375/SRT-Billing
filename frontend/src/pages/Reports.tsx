import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, download, errMsg } from '../lib/api';
import { ddmmyyyy, fmtINR, fmtQty, fromServer, inrFromServer } from '../lib/money';
import { Empty, ErrorBox, Spinner, useToast } from '../components/ui';
import { T } from '../lib/lang';

type Tab = 'daily' | 'monthly' | 'outstanding' | 'payments';
interface SalesRow { period: string; bills: number; bags: string; sales: string; payments: string }
interface OutRow { id: number; name: string; village: string; phone: string; total_purchases: string; total_payments: string; outstanding: string }
interface PayRow { id: number; entry_date: string; customer_id: number; customer_name: string; village: string; amount: string; note: string; bill_no: number | null; bill_id: number | null }

export default function Reports() {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('daily'); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const [rows, setRows] = useState<unknown[] | null>(null); const [err, setErr] = useState('');
  useEffect(() => {
    setRows(null); setErr('');
    const url = tab === 'outstanding' ? '/reports/outstanding' : tab === 'payments' ? '/reports/payments' : '/reports/sales';
    api.get(url, { params: { from, to, period: tab } }).then((r) => setRows(r.data)).catch((e) => setErr(errMsg(e)));
  }, [tab, from, to]);

  const totals = useMemo(() => {
    if (!rows) return null;
    if (tab === 'daily' || tab === 'monthly') {
      const r = rows as SalesRow[];
      return { bills: r.reduce((a, x) => a + x.bills, 0), bags: r.reduce((a, x) => a + fromServer(x.bags), 0n), sales: r.reduce((a, x) => a + fromServer(x.sales), 0n), payments: r.reduce((a, x) => a + fromServer(x.payments), 0n) };
    }
    return null;
  }, [rows, tab]);
  const sum = (key: 'outstanding' | 'amount') => (rows as Record<string, string>[]).reduce((a, x) => a + fromServer(x[key]), 0n);
  const tabs: [Tab, string, string][] = [['daily', 'Daily Sales', 'தினசரி விற்பனை'], ['monthly', 'Monthly Sales', 'மாதாந்திர'], ['outstanding', 'Outstanding', 'பாக்கி'], ['payments', 'Payments', 'வசூல்']];
  const exp = () => {
    const f = tab === 'outstanding' ? download('/export/customers.xlsx', {}, 'srt-outstanding.xlsx')
      : tab === 'payments' ? Promise.resolve(toast('Payments are included in the daily/monthly Excel export'))
        : download('/export/sales.xlsx', { period: tab, from, to }, `srt-${tab}-sales.xlsx`);
    f.catch((e) => toast(errMsg(e), 'err'));
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-brand-800"><T en="Reports" ta="அறிக்கைகள்" /></h1>
        <button className="btn-ghost" onClick={exp}>⬇ Excel</button>
      </div>
      <div className="flex flex-wrap gap-2">
        {tabs.map(([k, en, ta]) => <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === k ? 'bg-brand-700 text-white' : 'border border-stone-300 bg-white text-stone-700'}`}><T en={en} ta={ta} /></button>)}
      </div>
      {tab !== 'outstanding' && (
        <div className="flex flex-wrap items-center gap-2 text-sm">From <input className="inp w-44" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /> To <input className="inp w-44" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      )}
      <ErrorBox msg={err} />
      {!rows ? <Spinner /> : (
        <div className="card overflow-x-auto">
          {(tab === 'daily' || tab === 'monthly') && (
            <table className="w-full min-w-[560px]">
              <thead className="bg-brand-50"><tr><th className="th">{tab === 'daily' ? 'Date' : 'Month'}</th><th className="th text-right">Bills</th><th className="th text-right">Bags</th><th className="th text-right">Sales</th><th className="th text-right">Payments</th></tr></thead>
              <tbody className="divide-y divide-stone-100">
                {(rows as SalesRow[]).map((r) => <tr key={r.period}><td className="td font-medium">{tab === 'daily' ? ddmmyyyy(r.period) : r.period}</td><td className="td text-right">{r.bills}</td><td className="td text-right tabular-nums">{fmtQty(fromServer(r.bags))}</td><td className="td text-right tabular-nums">{inrFromServer(r.sales)}</td><td className="td text-right tabular-nums">{inrFromServer(r.payments)}</td></tr>)}
              </tbody>
              {totals && rows.length > 0 && <tfoot className="bg-stone-50 font-bold"><tr><td className="td">Total</td><td className="td text-right">{totals.bills}</td><td className="td text-right tabular-nums">{fmtQty(totals.bags)}</td><td className="td text-right tabular-nums">{fmtINR(totals.sales)}</td><td className="td text-right tabular-nums">{fmtINR(totals.payments)}</td></tr></tfoot>}
            </table>
          )}
          {tab === 'outstanding' && (
            <table className="w-full min-w-[640px]">
              <thead className="bg-brand-50"><tr><th className="th">Customer</th><th className="th">Village</th><th className="th">Phone</th><th className="th text-right">Purchases</th><th className="th text-right">Paid</th><th className="th text-right">Outstanding</th></tr></thead>
              <tbody className="divide-y divide-stone-100">
                {(rows as OutRow[]).map((r) => <tr key={r.id}><td className="td font-medium text-brand-700"><Link to={`/customers/${r.id}`}>{r.name}</Link></td><td className="td">{r.village}</td><td className="td">{r.phone}</td><td className="td text-right tabular-nums">{inrFromServer(r.total_purchases)}</td><td className="td text-right tabular-nums">{inrFromServer(r.total_payments)}</td><td className="td text-right font-bold tabular-nums text-red-700">{inrFromServer(r.outstanding)}</td></tr>)}
              </tbody>
              {rows.length > 0 && <tfoot className="bg-stone-50 font-bold"><tr><td className="td" colSpan={5}>Total outstanding</td><td className="td text-right tabular-nums">{fmtINR(sum('outstanding'))}</td></tr></tfoot>}
            </table>
          )}
          {tab === 'payments' && (
            <table className="w-full min-w-[560px]">
              <thead className="bg-brand-50"><tr><th className="th">Date</th><th className="th">Customer</th><th className="th">Details</th><th className="th text-right">Amount</th></tr></thead>
              <tbody className="divide-y divide-stone-100">
                {(rows as PayRow[]).map((r) => <tr key={r.id}><td className="td">{ddmmyyyy(r.entry_date)}</td><td className="td"><Link className="font-medium text-brand-700" to={`/customers/${r.customer_id}`}>{r.customer_name}</Link> <span className="text-stone-500">{r.village}</span></td><td className="td text-stone-600">{r.bill_no ? `With bill #${r.bill_no}` : r.note}</td><td className="td text-right font-semibold tabular-nums">{inrFromServer(r.amount)}</td></tr>)}
              </tbody>
              {rows.length > 0 && <tfoot className="bg-stone-50 font-bold"><tr><td className="td" colSpan={3}>Total</td><td className="td text-right tabular-nums">{fmtINR(sum('amount'))}</td></tr></tfoot>}
            </table>
          )}
          {rows.length === 0 && <Empty>No data for this selection</Empty>}
        </div>
      )}
    </div>
  );
}

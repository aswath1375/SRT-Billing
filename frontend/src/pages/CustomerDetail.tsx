import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Customer, LedgerRow, api, errMsg } from '../lib/api';
import { cleanDecimal, ddmmyyyy, inrFromServer, numFromServer, todayIST } from '../lib/money';
import { Confirm, Empty, ErrorBox, Field, Modal, Spinner, Stat, useToast } from '../components/ui';
import CustomerModal from '../components/CustomerModal';
import { T } from '../lib/lang';

const TYPE: Record<string, string> = { opening: 'Opening balance', bill: 'Bill', payment: 'Payment', adjustment: 'Balance correction' };

export default function CustomerDetail() {
  const { id } = useParams(); const nav = useNavigate(); const toast = useToast();
  const [c, setC] = useState<Customer | null>(null); const [led, setLed] = useState<LedgerRow[]>([]); const [err, setErr] = useState('');
  const [edit, setEdit] = useState(false); const [pay, setPay] = useState(false); const [del, setDel] = useState(false);
  const [amt, setAmt] = useState(''); const [date, setDate] = useState(todayIST()); const [note, setNote] = useState(''); const [perr, setPerr] = useState('');

  const load = useCallback(() => {
    Promise.all([api.get(`/customers/${id}`), api.get(`/customers/${id}/ledger`)]).then(([a, b]) => { setC(a.data); setLed(b.data); }).catch((e) => setErr(errMsg(e)));
  }, [id]);
  useEffect(load, [load]);

  const addPayment = async (e: FormEvent) => {
    e.preventDefault(); setPerr('');
    try { await api.post(`/customers/${id}/payments`, { amount: amt, date, note }); toast('Payment saved'); setPay(false); setAmt(''); setNote(''); load(); } catch (x) { setPerr(errMsg(x)); }
  };
  const remove = async () => { try { await api.delete(`/customers/${id}`); nav('/customers'); } catch (e) { toast(errMsg(e), 'err'); setDel(false); } };
  const delPayment = async (lid: number) => { try { await api.delete(`/reports/payments/${lid}`); load(); } catch (e) { toast(errMsg(e), 'err'); } };

  if (err) return <ErrorBox msg={err} />;
  if (!c) return <Spinner />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link to="/customers" className="btn-ghost">←</Link>
        <div className="mr-auto"><h1 className="text-2xl font-bold text-brand-800">{c.name}</h1><div className="text-stone-500">{c.village} {c.phone && `· ${c.phone}`}</div></div>
        <button className="btn-primary" onClick={() => nav(`/bills/new?customer=${c.id}`)}>＋ <T en="New Bill" ta="புதிய பில்" /></button>
        <button className="btn-gold" onClick={() => setPay(true)}>₹ <T en="Receive Payment" ta="பணம் பெறு" /></button>
        <button className="btn-ghost" onClick={() => setEdit(true)}>✎</button>
        <button className="btn-ghost text-red-600" onClick={() => setDel(true)}>🗑</button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Opening Balance" value={inrFromServer(c.opening_balance)} />
        <Stat label="Total Purchases" value={inrFromServer(c.total_purchases)} />
        <Stat label="Total Payments" value={inrFromServer(c.total_payments)} tone="gold" />
        <Stat label="Outstanding Balance" value={inrFromServer(c.outstanding)} tone="red" />
      </div>
      <div className="card overflow-x-auto">
        <div className="border-b border-stone-200 px-4 py-3 font-bold text-brand-800"><T en="Transaction History" ta="பரிவர்த்தனை வரலாறு" /></div>
        <table className="w-full min-w-[640px]">
          <thead className="bg-brand-50"><tr><th className="th">Date</th><th className="th">Details</th><th className="th text-right">Debit ₹</th><th className="th text-right">Credit ₹</th><th className="th text-right">Balance ₹</th><th className="th" /></tr></thead>
          <tbody className="divide-y divide-stone-100">
            {led.map((l) => {
              const a = Number(l.amount);
              return (
                <tr key={l.id}>
                  <td className="td whitespace-nowrap">{ddmmyyyy(l.entry_date)}</td>
                  <td className="td">{TYPE[l.entry_type]} {l.bill_id && <Link className="font-semibold text-brand-700" to={`/bills/${l.bill_id}`}>#{l.bill_no}</Link>} {l.entry_type === 'payment' && !l.bill_id && l.note && <span className="text-stone-500">· {l.note}</span>}</td>
                  <td className="td text-right tabular-nums">{a > 0 ? numFromServer(l.amount) : ''}</td>
                  <td className="td text-right tabular-nums text-brand-700">{a < 0 ? numFromServer(String(-a)) : ''}</td>
                  <td className="td text-right font-semibold tabular-nums">{numFromServer(l.running_balance)}</td>
                  <td className="td text-right">{l.entry_type === 'payment' && !l.bill_id && <button className="text-red-500" title="Delete payment" onClick={() => delPayment(l.id)}>🗑</button>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {led.length === 0 && <Empty>No transactions yet</Empty>}
      </div>
      {edit && <CustomerModal customer={c} onClose={() => setEdit(false)} onSaved={(x) => { setC({ ...c, ...x }); setEdit(false); load(); }} />}
      {pay && (
        <Modal title={<T en="Receive Payment" ta="பணம் பெறு" />} onClose={() => setPay(false)}>
          <form onSubmit={addPayment} className="space-y-3">
            <Field label="Amount (₹)"><input className="inp-num text-xl" inputMode="decimal" value={amt} onChange={(e) => setAmt(cleanDecimal(e.target.value, 2))} autoFocus /></Field>
            <Field label="Date"><input className="inp" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label="Note (optional)"><input className="inp" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            <ErrorBox msg={perr} />
            <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={() => setPay(false)}>Cancel</button><button className="btn-primary" disabled={!amt}>Save Payment</button></div>
          </form>
        </Modal>
      )}
      {del && <Confirm title="Delete customer?" message="Only customers without saved bills can be deleted." onYes={remove} onNo={() => setDel(false)} />}
    </div>
  );
}

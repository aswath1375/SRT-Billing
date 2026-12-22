import { KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BillFull, Customer, Vegetable, api, errMsg } from '../lib/api';
import { searchVegetables } from '../lib/vegetables';
import { RowIn, calcBill, cleanDecimal, fmtINR, fmtNum, fmtQty, fromServer, todayIST } from '../lib/money';
import { sheetFromForm } from '../lib/sheet';
import { T, useLang, useTr } from '../lib/lang';
import { ErrorBox, Field, Spinner, useToast } from '../components/ui';
import CustomerModal from '../components/CustomerModal';
import BillPreview from '../components/BillPreview';

interface Row extends RowIn { k: number }
let keySeq = 1;
const blankRow = (): Row => ({ k: keySeq++, rate: '', name: '', weight: '', bags: '' });
const COLS = ['rate', 'name', 'weight', 'bags'] as const;

function CustomerPicker({ value, onPick, onAdd }: { value: string; onPick: (c: Customer) => void; onAdd: () => void }) {
  const [q, setQ] = useState(value); const [list, setList] = useState<Customer[]>([]); const [open, setOpen] = useState(false);
  const tr = useTr();
  useEffect(() => setQ(value), [value]);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => api.get('/customers', { params: { q } }).then((r) => setList(r.data.slice(0, 30))).catch(() => undefined), 150);
    return () => clearTimeout(t);
  }, [q, open]);
  return (
    <div className="relative">
      <input className="inp" value={q} placeholder={tr('Search or select customer', 'வாடிக்கையாளரை தேடு')} onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 180)} />
      {open && (
        <div className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-stone-200 bg-white shadow-lg">
          {list.map((c) => (
            <button key={c.id} type="button" className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-brand-50" onMouseDown={() => { onPick(c); setOpen(false); }}>
              <span><b>{c.name}</b> <span className="text-sm text-stone-500">{c.village}</span></span>
              <span className="text-sm tabular-nums text-stone-600">{fmtINR(fromServer(c.outstanding))}</span>
            </button>
          ))}
          {list.length === 0 && <div className="px-3 py-2 text-sm text-stone-500"><T en="No customer found" ta="யாரும் இல்லை" /></div>}
          <button type="button" className="w-full border-t border-stone-200 px-3 py-2 text-left font-semibold text-brand-700 hover:bg-brand-50" onMouseDown={() => { setOpen(false); onAdd(); }}>
            ＋ <T en="Add new customer" ta="புதிய வாடிக்கையாளர்" />
          </button>
        </div>
      )}
    </div>
  );
}

function VegetableInput({ value, vegetables, onChange, onKeyDown, cell, placeholder }: {
  value: string;
  vegetables: Vegetable[];
  onChange: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  cell: string;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const matches = searchVegetables(vegetables, value).slice(0, 20);
  return (
    <div className="relative order-1 col-span-6 sm:order-none sm:col-span-1">
      <input className="inp" value={value} placeholder={placeholder} aria-label="Vegetable" data-cell={cell}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)} onKeyDown={onKeyDown} />
      {open && (
        <div className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-stone-200 bg-white shadow-lg">
          {matches.map((vegetable) => (
            <button key={vegetable.id} type="button" className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-brand-50"
              onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(vegetable.name_ta); setOpen(false); }}>
              <span className="font-medium">{vegetable.name_ta}</span>
              <span className="text-sm text-stone-500">{vegetable.name_en}</span>
            </button>
          ))}
          {matches.length === 0 && <div className="px-3 py-2 text-sm text-stone-500">No vegetables found / காய்கறி இல்லை</div>}
        </div>
      )}
    </div>
  );
}

export default function BillForm() {
  const { id } = useParams(); const editing = !!id;
  const [sp] = useSearchParams(); const nav = useNavigate(); const toast = useToast(); const tr = useTr(); const { mode } = useLang(); const ph = (en: string, ta: string) => (mode === 'ta' ? ta : en);
  const [loading, setLoading] = useState(true);
  const [billNo, setBillNo] = useState(''); const [date, setDate] = useState(todayIST());
  const [custId, setCustId] = useState<number | null>(null); const [custName, setCustName] = useState(''); const [village, setVillage] = useState('');
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: 6 }, blankRow));
  const [prev, setPrev] = useState(''); const [pay, setPay] = useState(''); const [notes, setNotes] = useState('');
  const [vegs, setVegs] = useState<Vegetable[]>([]);
  const [err, setErr] = useState(''); const [saving, setSaving] = useState(false);
  const [showAdd, setShowAdd] = useState(false); const [showPrev, setShowPrev] = useState(false);
  const focusNext = useRef<string | null>(null);

  const pick = useCallback((c: Customer) => {
    setCustId(c.id); setCustName(c.name); setVillage(c.village);
    setPrev(fmtNum(fromServer(c.outstanding)).replace(/,/g, ''));     // previous balance loads automatically
  }, []);

  useEffect(() => {
    api.get('/vegetables').then((r) => setVegs(r.data)).catch((e) => setErr(errMsg(e)));
    (async () => {
      try {
        if (editing) {
          const b: BillFull = (await api.get(`/bills/${id}`)).data;
          setBillNo(String(b.bill_no)); setDate(b.bill_date); setCustId(b.customer_id); setCustName(b.customer_name); setVillage(b.village);
          setPrev(fmtNum(fromServer(b.previous_balance)).replace(/,/g, '')); setPay(fromServer(b.payment) === 0n ? '' : fmtNum(fromServer(b.payment)).replace(/,/g, '')); setNotes(b.notes);
          setRows([...b.items.map((i) => ({ k: keySeq++, rate: String(Number(i.rate)), name: i.vegetable_name, weight: Number(i.weight) ? String(Number(i.weight)) : '', bags: String(Number(i.bags)) })), blankRow(), blankRow()]);
        } else {
          setBillNo(String((await api.get('/bills/next-number')).data.bill_no));
          const cid = sp.get('customer');
          if (cid) pick((await api.get(`/customers/${cid}`)).data);
        }
      } catch (e) { setErr(errMsg(e)); } finally { setLoading(false); }
    })();
  }, [id, editing, sp, pick]);

  useEffect(() => {      // focus requested cell after rows change
    if (focusNext.current) { document.querySelector<HTMLInputElement>(`[data-cell="${focusNext.current}"]`)?.focus(); focusNext.current = null; }
  }, [rows]);

  const calc = useMemo(() => calcBill(rows, prev, pay), [rows, prev, pay]);
  const validRows = calc.rows.filter((r) => r.status === 'ok').length;
  const problems = [...calc.errors];
  if (!custId) problems.push('Select a customer');
  if (validRows === 0 && calc.errors.length === 0) problems.push('Enter at least one vegetable row (rate and weight)');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) problems.push('Choose a date');
  if (billNo && !/^\d{1,10}$/.test(billNo)) problems.push('Bill number must be a number');

  const setCell = (k: number, f: (typeof COLS)[number], v: string) => {
    const val = f === 'rate' || f === 'bags' ? cleanDecimal(v, 2) : f === 'weight' ? cleanDecimal(v, 3) : v;
    setRows((rs) => rs.map((r) => (r.k === k ? { ...r, [f]: val } : r)));
  };
  const addRow = (focus?: string) => { if (focus) focusNext.current = focus; setRows((rs) => [...rs, blankRow()]); };
  const delRow = (k: number) => setRows((rs) => (rs.length <= 1 ? [blankRow()] : rs.filter((r) => r.k !== k)));
  const onKey = (e: React.KeyboardEvent, ri: number, ci: number) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (ci < COLS.length - 1) { document.querySelector<HTMLInputElement>(`[data-cell="${ri}-${ci + 1}"]`)?.focus(); return; }
    if (ri === rows.length - 1) addRow(`${ri + 1}-0`);
    else document.querySelector<HTMLInputElement>(`[data-cell="${ri + 1}-0"]`)?.focus();
  };

  const save = async (then: 'view' | 'print' | 'new') => {
    if (problems.length) { setErr(problems[0]); return; }
    setSaving(true); setErr('');
    const body = {
      bill_no: billNo ? Number(billNo) : undefined, bill_date: date, customer_id: custId, customer_name: custName, village,
      previous_balance: prev || '0', payment: pay || '0', notes,
      items: rows.filter((_, i) => calc.rows[i].status === 'ok').map((r) => ({ vegetable_name: r.name, rate: r.rate, weight: r.weight, bags: r.bags || '0' })),
    };
    try {
      const r = editing ? await api.put(`/bills/${id}`, body) : await api.post('/bills', body);
      toast(tr('Bill saved', 'பில் சேமிக்கப்பட்டது'));
      if (then === 'new') { nav(0); return; }
      nav(`/bills/${r.data.id}${then === 'print' ? '?print=1' : ''}`);
    } catch (e) { setErr(errMsg(e)); } finally { setSaving(false); }
  };

  if (loading) return <Spinner />;
  const sheet = sheetFromForm({ bill_no: billNo, date, customer_name: custName, village }, rows, calc);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-brand-800">{editing ? <T en={`Edit Bill #${billNo}`} ta={`பில் #${billNo} திருத்து`} /> : <T en="New Bill" ta="புதிய பில்" />}</h1>
        <div className="text-sm font-semibold text-gold-700">ஸ்ரீ முருகன் துணை</div>
      </div>

      <div className="card grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2"><Field label={<T en="Customer Name" ta="திரு." />}><CustomerPicker value={custName} onPick={pick} onAdd={() => setShowAdd(true)} /></Field></div>
        <Field label={<T en="Bill No" ta="எண்" />}><input className="inp font-semibold" inputMode="numeric" value={billNo} onChange={(e) => setBillNo(e.target.value.replace(/\D/g, ''))} /></Field>
        <Field label={<T en="Date" ta="தேதி" />}><input className="inp" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <div className="sm:col-span-2"><Field label={<T en="Village" ta="ஊர்" />}><input className="inp" value={village} onChange={(e) => setVillage(e.target.value)} /></Field></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="card p-3 sm:p-4">
          <div className="mb-2 hidden grid-cols-[110px_1fr_100px_100px_150px_40px] gap-2 px-1 text-xs font-bold uppercase text-brand-800 sm:grid">
            <div><T en="Rate ₹/KG" ta="ரேட் ₹/கிலோ" /></div><div><T en="Vegetable" ta="விபரம்" /></div><div><T en="Weight (KG)" ta="எடை (KG)" /></div><div><T en="Bags" ta="மூடை" /></div><div className="text-right"><T en="Amount" ta="தொகை" /></div><div />
          </div>
          <div className="space-y-2">
            {rows.map((r, ri) => {
              const o = calc.rows[ri];
              return (
                <div key={r.k} className={`grid grid-cols-6 items-center gap-2 rounded-lg p-1 sm:grid-cols-[110px_1fr_100px_100px_150px_40px] ${o.status === 'error' ? 'bg-red-50' : ''}`}>
                  <input className="inp-num order-2 col-span-2 sm:order-none sm:col-span-1" inputMode="decimal" placeholder={ph('Rate ₹/KG', 'ரேட் ₹/கிலோ')} aria-label="Rate in rupees per kilogram" data-cell={`${ri}-0`} value={r.rate} onChange={(e) => setCell(r.k, 'rate', e.target.value)} onKeyDown={(e) => onKey(e, ri, 0)} />
                  <VegetableInput value={r.name} vegetables={vegs} placeholder={ph('Search vegetables in English or Tamil', 'தமிழ் அல்லது ஆங்கிலத்தில் தேடவும்')}
                    cell={`${ri}-1`} onChange={(value) => setCell(r.k, 'name', value)} onKeyDown={(e) => onKey(e, ri, 1)} />
                  <input className="inp-num order-3 col-span-2 sm:order-none sm:col-span-1" inputMode="decimal" placeholder={ph('Weight (KG)', 'எடை (KG)')} aria-label="Weight in kilograms" data-cell={`${ri}-2`} value={r.weight} onChange={(e) => setCell(r.k, 'weight', e.target.value)} onKeyDown={(e) => onKey(e, ri, 2)} />
                  <input className="inp-num order-4 col-span-2 sm:order-none sm:col-span-1" inputMode="decimal" placeholder={ph('Bags', 'மூடை')} aria-label="Bags" data-cell={`${ri}-3`} value={r.bags} onChange={(e) => setCell(r.k, 'bags', e.target.value)} onKeyDown={(e) => onKey(e, ri, 3)} />
                  <div className="order-5 col-span-5 rounded-lg bg-brand-50 px-3 py-2.5 text-right text-base font-semibold tabular-nums text-brand-900 sm:order-none sm:col-span-1" title={o.message}>
                    {o.status === 'ok' ? fmtNum(o.amount) : o.status === 'error' ? <span className="text-red-600">{o.message}</span> : <span className="text-stone-300">0.00</span>}
                  </div>
                  <button className="order-6 rounded-lg p-2 text-xl text-red-500 hover:bg-red-50" onClick={() => delRow(r.k)} aria-label="Delete row" title="Delete row">🗑</button>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button className="btn-ghost" onClick={() => addRow(`${rows.length}-0`)}>＋ <T en="Add Row" ta="வரிசை சேர்" /></button>
            <button className="btn-ghost" onClick={() => { for (let i = 0; i < 5; i++) addRow(); }}>＋5</button>
            <span className="text-xs text-stone-500"><T en="Tip: press Enter to move to the next box" ta="Enter அழுத்தி அடுத்த கட்டத்துக்குச் செல்லவும்" /></span>
          </div>
          <div className="mt-4"><Field label={<T en="Notes (optional)" ta="குறிப்பு" />}><input className="inp" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} /></Field></div>
        </div>

        <aside className="card h-fit space-y-3 p-4 lg:sticky lg:top-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-stone-50 p-3"><div className="text-xs text-stone-500"><T en="Total Weight" ta="மொத்த எடை" /></div><div className="text-lg font-bold tabular-nums">{fmtQty(calc.totalWeight, 3)}</div></div>
            <div className="rounded-lg bg-stone-50 p-3"><div className="text-xs text-stone-500"><T en="Total Bags" ta="மொத்த மூடை" /></div><div className="text-lg font-bold tabular-nums">{fmtQty(calc.totalBags)}</div></div>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-brand-50 p-3">
            <span className="text-sm font-semibold text-brand-800"><T en="Current Bill Amount" ta="இன்றைய தொகை" /></span>
            <span className="text-xl font-bold tabular-nums text-brand-900">{fmtINR(calc.billTotal)}</span>
          </div>
          <Field label={<T en="Previous Balance (₹)" ta="முந்தைய பாக்கி" />}><input className="inp-num" inputMode="decimal" value={prev} placeholder="0.00" onChange={(e) => setPrev(cleanDecimal(e.target.value, 2, true))} /></Field>
          <Field label={<T en="Payment Received (₹)" ta="பெற்ற தொகை" />}><input className="inp-num" inputMode="decimal" value={pay} placeholder="0.00" onChange={(e) => setPay(cleanDecimal(e.target.value, 2))} /></Field>
          <div className="rounded-xl bg-brand-800 p-4 text-white">
            <div className="text-xs font-semibold uppercase tracking-wide text-brand-200"><T en="Total Balance" ta="மொத்த பாக்கி" /></div>
            <div className="mt-1 text-3xl font-extrabold tabular-nums" data-testid="total-balance">{fmtINR(calc.balance)}</div>
            <div className="mt-1 text-xs text-brand-200">= {fmtNum(calc.previous)} + {fmtNum(calc.billTotal)} − {fmtNum(calc.payment)}</div>
          </div>
          <ErrorBox msg={err || (problems.length && (calc.errors.length || custId) ? problems[0] : '')} />
          <div className="grid gap-2">
            <button className="btn-primary py-3" disabled={saving || problems.length > 0} onClick={() => save('view')}>💾 <T en="Save Bill" ta="சேமி" /></button>
            <button className="btn-gold py-3" disabled={saving || problems.length > 0} onClick={() => save('print')}>🖨 <T en="Save & Print" ta="சேமித்து அச்சிடு" /></button>
            <button className="btn-ghost" disabled={saving || validRows === 0} onClick={() => setShowPrev(true)}>👁 <T en="Preview Bill" ta="முன்னோட்டம்" /></button>
            {!editing && <button className="btn-ghost" disabled={saving || problems.length > 0} onClick={() => save('new')}><T en="Save & New Bill" ta="சேமித்து புதியது" /></button>}
          </div>
        </aside>
      </div>
      {showAdd && <CustomerModal onClose={() => setShowAdd(false)} onSaved={(c) => { setShowAdd(false); pick(c); }} />}
      {showPrev && <BillPreview data={sheet} onClose={() => setShowPrev(false)} />}
    </div>
  );
}

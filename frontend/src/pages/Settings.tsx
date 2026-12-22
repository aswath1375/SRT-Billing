import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Vegetable, api, download, errMsg } from '../lib/api';
import { ErrorBox, Field, useToast } from '../components/ui';
import { T, useLang } from '../lib/lang';

export default function Settings() {
  const toast = useToast(); const { mode, setMode } = useLang();
  const [cur, setCur] = useState(''); const [nw, setNw] = useState(''); const [perr, setPerr] = useState('');
  const [vegs, setVegs] = useState<Vegetable[]>([]); const [ta, setTa] = useState(''); const [en, setEn] = useState('');
  const [editingVegetable, setEditingVegetable] = useState<Vegetable | null>(null);
  const load = useCallback(() => { api.get('/vegetables').then((r) => setVegs(r.data)).catch(() => undefined); }, []);
  useEffect(load, [load]);

  const changePw = async (e: FormEvent) => {
    e.preventDefault(); setPerr('');
    try { await api.post('/auth/change-password', { current: cur, next: nw }); toast('Password changed'); setCur(''); setNw(''); } catch (x) { setPerr(errMsg(x)); }
  };
  const addVeg = async (e: FormEvent) => {
    e.preventDefault();
    try { await api.post('/vegetables', { name_ta: ta, name_en: en }); setTa(''); setEn(''); load(); } catch (x) { toast(errMsg(x), 'err'); }
  };
  const saveVeg = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingVegetable) return;
    try {
      await api.put(`/vegetables/${editingVegetable.id}`, { name_ta: ta, name_en: en });
      setEditingVegetable(null); setTa(''); setEn(''); load();
    } catch (x) { toast(errMsg(x), 'err'); }
  };
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-brand-800"><T en="Settings" ta="அமைப்புகள்" /></h1>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card space-y-3 p-5">
          <h2 className="font-bold text-brand-800">Language / மொழி</h2>
          <div className="flex gap-2">{([['both', 'English + தமிழ்'], ['en', 'English'], ['ta', 'தமிழ்']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setMode(k)} className={`rounded-lg px-4 py-2 text-sm font-semibold ${mode === k ? 'bg-brand-700 text-white' : 'border border-stone-300 bg-white'}`}>{l}</button>))}</div>
        </section>
        <section className="card space-y-3 p-5">
          <h2 className="font-bold text-brand-800"><T en="Backup & Export" ta="காப்புப்பிரதி" /></h2>
          <p className="text-sm text-stone-600">Download a complete copy of all customers, bills and payments. Keep it somewhere safe (e.g. Google Drive) at least once a week.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => download('/admin/backup', {}, `srt-backup-${new Date().toISOString().slice(0, 10)}.json`).catch((e) => toast(errMsg(e), 'err'))}>⬇ Full Backup (JSON)</button>
            <button className="btn-ghost" onClick={() => download('/export/bills.xlsx', {}, 'srt-all-bills.xlsx').catch((e) => toast(errMsg(e), 'err'))}>⬇ All Bills (Excel)</button>
            <button className="btn-ghost" onClick={() => download('/export/customers.xlsx', {}, 'srt-customers.xlsx').catch((e) => toast(errMsg(e), 'err'))}>⬇ Customers (Excel)</button>
          </div>
        </section>
        <form onSubmit={changePw} className="card space-y-3 p-5">
          <h2 className="font-bold text-brand-800"><T en="Change Password" ta="கடவுச்சொல் மாற்று" /></h2>
          <Field label="Current password"><input className="inp" type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></Field>
          <Field label="New password (min 8 characters)"><input className="inp" type="password" value={nw} onChange={(e) => setNw(e.target.value)} autoComplete="new-password" /></Field>
          <ErrorBox msg={perr} />
          <button className="btn-primary" disabled={!cur || nw.length < 8}>Change password</button>
        </form>
        <section className="card space-y-3 p-5">
          <h2 className="font-bold text-brand-800"><T en="Vegetable List" ta="காய்கறி பட்டியல்" /></h2>
          <form onSubmit={editingVegetable ? saveVeg : addVeg} className="flex flex-wrap gap-2">
            <input className="inp min-w-36 flex-1" placeholder="தமிழ்" value={ta} onChange={(e) => setTa(e.target.value)} />
            <input className="inp min-w-36 flex-1" placeholder="English" value={en} onChange={(e) => setEn(e.target.value)} />
            <button className="btn-primary" disabled={!ta.trim()}>{editingVegetable ? 'Save' : 'Add'}</button>
            {editingVegetable && <button type="button" className="btn-ghost" onClick={() => { setEditingVegetable(null); setTa(''); setEn(''); }}>Cancel</button>}
          </form>
          <div className="flex max-h-56 flex-wrap gap-2 overflow-auto">
            {vegs.map((v) => (
              <span key={v.id} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-sm">{v.name_ta} <span className="text-stone-500">{v.name_en}</span>
                <button type="button" className="ml-1 text-brand-700" onClick={() => { setEditingVegetable(v); setTa(v.name_ta); setEn(v.name_en); }} aria-label="Edit">✎</button>
                <button type="button" className="ml-1 text-red-500" onClick={() => api.delete(`/vegetables/${v.id}`).then(load).catch((e) => toast(errMsg(e), 'err'))} aria-label="Remove">×</button></span>))}
          </div>
        </section>
      </div>
    </div>
  );
}

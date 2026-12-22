import { FormEvent, useState } from 'react';
import { Customer, api, errMsg } from '../lib/api';
import { cleanDecimal } from '../lib/money';
import { ErrorBox, Field, Modal } from './ui';
import { T } from '../lib/lang';

export default function CustomerModal({ customer, onClose, onSaved }: { customer?: Customer; onClose: () => void; onSaved: (c: Customer) => void }) {
  const [name, setName] = useState(customer?.name ?? ''); const [village, setVillage] = useState(customer?.village ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? ''); const [opening, setOpening] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const body: Record<string, string> = { name, village, phone };
      if (!customer) body.opening_balance = opening || '0';
      const r = customer ? await api.put(`/customers/${customer.id}`, body) : await api.post('/customers', body);
      onSaved(r.data);
    } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <Modal title={customer ? <T en="Edit Customer" ta="வாடிக்கையாளர் திருத்து" /> : <T en="Add Customer" ta="புதிய வாடிக்கையாளர்" />} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label={<T en="Customer Name" ta="திரு." />}><input className="inp" value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
        <Field label={<T en="Village" ta="ஊர்" />}><input className="inp" value={village} onChange={(e) => setVillage(e.target.value)} /></Field>
        <Field label={<T en="Phone (optional)" ta="தொலைபேசி (விருப்பம்)" />}><input className="inp" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^0-9+\-\s]/g, ''))} /></Field>
        {!customer && (
          <Field label={<T en="Previous Balance (₹)" ta="முந்தைய பாக்கி" />} hint="Amount the customer already owes you today">
            <input className="inp-num" inputMode="decimal" value={opening} onChange={(e) => setOpening(cleanDecimal(e.target.value, 2, true))} placeholder="0.00" />
          </Field>
        )}
        <ErrorBox msg={err} />
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}><T en="Cancel" ta="ரத்து" /></button>
          <button className="btn-primary" disabled={busy || !name.trim()}><T en="Save" ta="சேமி" /></button>
        </div>
      </form>
    </Modal>
  );
}

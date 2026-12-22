import { FormEvent, useState } from 'react';
import { useAuth } from '../lib/auth';
import { errMsg } from '../lib/api';
import { ErrorBox, Field } from '../components/ui';
import { T } from '../lib/lang';

export default function Login() {
  const { login } = useAuth();
  const [u, setU] = useState(''); const [p, setP] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await login(u.trim(), p); } catch (x) { setErr(errMsg(x)); } finally { setBusy(false); }
  };
  return (
    <div
      className="relative flex min-h-screen items-center justify-center bg-cover bg-center p-4"
      style={{ backgroundImage: "url('/assets/srt-vegetables-logo.webp')" }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-brand-900/85 via-brand-800/70 to-black/55" />
      <form onSubmit={submit} className="relative w-full max-w-sm space-y-4 rounded-2xl border border-white/30 bg-white/90 p-6 shadow-2xl backdrop-blur-md" aria-label="SRT login">
        <div className="text-center">
          <img src="/logo.png" alt="SRT Vegetables" className="mx-auto max-h-28 w-auto max-w-[280px] object-contain" />
          <div className="mt-1 text-sm font-bold text-brand-800">SRT VEGETABLES</div>
          <div className="mt-1 text-sm text-brand-700">Gandhi Market, Oddanchatram · ஸ்ரீ முருகன் துணை</div>
        </div>
        <Field label={<T en="Username" ta="பயனர் பெயர்" />}><input className="inp" value={u} onChange={(e) => setU(e.target.value)} autoFocus autoComplete="username" required /></Field>
        <Field label={<T en="Password" ta="கடவுச்சொல்" />}>
          <div className="flex gap-2">
            <input className="inp" type={showPassword ? 'text' : 'password'} value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required />
            <button type="button" className="btn-ghost px-3" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </Field>
        <ErrorBox msg={err} />
        <button className="btn-primary w-full py-3" disabled={busy || !u || !p}><T en="Log in" ta="உள்நுழை" /></button>
      </form>
    </div>
  );
}

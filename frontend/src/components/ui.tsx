import { ReactNode, createContext, useCallback, useContext, useEffect, useState } from 'react';
import { T } from '../lib/lang';

export function Modal({ title, onClose, children, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-3 sm:p-8" onMouseDown={onClose}>
      <div className={`card w-full ${wide ? 'max-w-5xl' : 'max-w-lg'} p-5`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-brand-800">{title}</h2>
          <button className="rounded p-1 text-2xl leading-none text-stone-500 hover:bg-stone-100" onClick={onClose} aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Confirm({ title, message, onYes, onNo, busy }: { title: ReactNode; message: ReactNode; onYes: () => void; onNo: () => void; busy?: boolean }) {
  return (
    <Modal title={title} onClose={onNo}>
      <p className="mb-5 text-stone-700">{message}</p>
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onNo}><T en="Cancel" ta="ரத்து" /></button>
        <button className="btn-danger" onClick={onYes} disabled={busy}><T en="Delete" ta="நீக்கு" /></button>
      </div>
    </Modal>
  );
}

export function Field({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-stone-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-stone-500">{hint}</span>}
    </label>
  );
}

export function Stat({ label, value, tone = 'brand', sub }: { label: ReactNode; value: ReactNode; tone?: 'brand' | 'gold' | 'red'; sub?: ReactNode }) {
  const c = tone === 'gold' ? 'border-gold-500 text-gold-700' : tone === 'red' ? 'border-red-500 text-red-700' : 'border-brand-600 text-brand-800';
  return (
    <div className={`card border-l-4 p-4 ${c}`}>
      <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</div>
      <div className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">{value}</div>
      {sub && <div className="mt-1 text-xs text-stone-500">{sub}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-4 py-10 text-center text-stone-500">{children}</div>;
}
export function Spinner() {
  return <div className="px-4 py-10 text-center text-stone-500">Loading…</div>;
}
export function ErrorBox({ msg }: { msg: string }) {
  return msg ? <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{msg}</div> : null;
}

/* ---- tiny toast system ---- */
const ToastCtx = createContext<(m: string, kind?: 'ok' | 'err') => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ m: string; kind: 'ok' | 'err' } | null>(null);
  const show = useCallback((m: string, kind: 'ok' | 'err' = 'ok') => { setT({ m, kind }); setTimeout(() => setT(null), 3500); }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {t && <div role="status" className={`no-print fixed bottom-4 left-1/2 z-[60] -translate-x-1/2 rounded-lg px-4 py-3 text-sm font-semibold text-white shadow-lg ${t.kind === 'ok' ? 'bg-brand-700' : 'bg-red-600'}`}>{t.m}</div>}
    </ToastCtx.Provider>
  );
}

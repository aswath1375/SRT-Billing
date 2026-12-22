import { createContext, ReactNode, useContext, useState } from 'react';

type Mode = 'both' | 'en' | 'ta';
const Ctx = createContext<{ mode: Mode; setMode: (m: Mode) => void }>({ mode: 'both', setMode: () => undefined });

export function LangProvider({ children }: { children: ReactNode }) {
  const [mode, setM] = useState<Mode>((localStorage.getItem('srt_lang') as Mode) || 'both');
  const setMode = (m: Mode) => { localStorage.setItem('srt_lang', m); setM(m); };
  return <Ctx.Provider value={{ mode, setMode }}>{children}</Ctx.Provider>;
}
export const useLang = () => useContext(Ctx);

/** Label in English and/or Tamil depending on the language setting */
export function T({ en, ta }: { en: string; ta: string }) {
  const { mode } = useLang();
  if (mode === 'en') return <>{en}</>;
  if (mode === 'ta') return <>{ta}</>;
  return <>{en} <span className="font-normal text-stone-500">/ {ta}</span></>;
}
export function useTr() {
  const { mode } = useLang();
  return (en: string, ta: string) => (mode === 'en' ? en : mode === 'ta' ? ta : `${en} / ${ta}`);
}

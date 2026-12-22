import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { T } from '../lib/lang';
import { useAuth } from '../lib/auth';

const nav = [
  { to: '/', en: 'Dashboard', ta: 'முகப்பு', icon: '▦', end: true },
  { to: '/bills/new', en: 'New Bill', ta: 'புதிய பில்', icon: '＋' },
  { to: '/bills', en: 'Bill History', ta: 'பில் பதிவுகள்', icon: '☰', end: true },
  { to: '/customers', en: 'Customers', ta: 'வாடிக்கையாளர்கள்', icon: '☺' },
  { to: '/reports', en: 'Reports', ta: 'அறிக்கைகள்', icon: '▤' },
  { to: '/settings', en: 'Settings', ta: 'அமைப்புகள்', icon: '⚙' },
];

export default function Layout() {
  const { username, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const nav2 = useNavigate();
  const link = (n: (typeof nav)[number]) => (
    <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)}
      className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-white/15 text-white' : 'text-brand-100 hover:bg-white/10'}`}>
      <span className="w-5 text-center text-lg">{n.icon}</span><span><T en={n.en} ta={n.ta} /></span>
    </NavLink>
  );
  return (
    <div className="min-h-screen lg:flex">
      <aside className={`no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-brand-800 p-4 transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="mb-6 border-b border-white/15 pb-4 text-center">
          <img src="/logo.png" alt="SRT Vegetables" className="mx-auto max-h-20 w-44 object-contain" />
          <div className="mt-1 text-[11px] font-semibold uppercase tracking-widest text-brand-200">Vegetable Commission Agent</div>
        </div>
        <button className="btn-gold mb-4 w-full" onClick={() => { setOpen(false); nav2('/bills/new'); }}>＋ <T en="Create Bill" ta="பில் உருவாக்கு" /></button>
        <nav className="flex-1 space-y-1">{nav.map(link)}</nav>
        <div className="mt-4 border-t border-white/15 pt-3 text-sm text-brand-100">
          <div className="mb-2 truncate">👤 {username}</div>
          <button className="btn w-full bg-white/10 text-white hover:bg-white/20" onClick={logout}><T en="Log out" ta="வெளியேறு" /></button>
        </div>
      </aside>
      {open && <div className="no-print fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <button className="rounded-lg border border-stone-300 px-3 py-1.5 text-xl" onClick={() => setOpen(true)} aria-label="Menu">☰</button>
          <div className="font-serif text-xl font-bold italic text-brand-800">SRT <span className="text-base">&amp; Co.</span></div>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6"><Outlet /></main>
      </div>
    </div>
  );
}

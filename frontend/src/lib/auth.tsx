import { ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';

interface AuthState { username: string | null; ready: boolean; login: (u: string, p: string) => Promise<void>; logout: () => void }
const Ctx = createContext<AuthState>({ username: null, ready: false, login: async () => undefined, logout: () => undefined });
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [username, setUser] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const out = () => setUser(null);
    window.addEventListener('srt-logout', out);
    if (getToken()) api.get('/auth/me').then((r) => setUser(r.data.username)).catch(() => setToken(null)).finally(() => setReady(true));
    else setReady(true);
    return () => window.removeEventListener('srt-logout', out);
  }, []);
  const login = async (u: string, p: string) => {
    const r = await api.post('/auth/login', { username: u, password: p });
    setToken(r.data.token); setUser(r.data.username);
  };
  const logout = () => { setToken(null); setUser(null); };
  return <Ctx.Provider value={{ username, ready, login, logout }}>{children}</Ctx.Provider>;
}

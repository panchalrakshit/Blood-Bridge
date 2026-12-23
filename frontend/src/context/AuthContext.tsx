import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { api, API_URL, tokenStore } from '../lib/api';
import type { User } from '../lib/types';
import { useToast } from './ToastContext';

interface AuthState {
  user: User | null; loading: boolean; notifTick: number;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: any) => Promise<User | null>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (u: User | null) => void;
}
const Ctx = createContext<AuthState>(null as any);
export const useAuth = () => useContext(Ctx);

function extractAuth(d: any): { user: User | null; access?: string; refresh?: string } {
  return { user: d?.user ?? (d?.email ? d : null), access: d?.accessToken || d?.token, refresh: d?.refreshToken };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifTick, setNotifTick] = useState(0);
  const socketRef = useRef<Socket | null>(null);
  const { toast } = useToast();

  const refreshUser = useCallback(async () => {
    if (!tokenStore.access) { setUser(null); return; }
    const me = await api.get('/api/auth/me');
    setUser(me?.user ?? me);
  }, []);

  useEffect(() => {
    (async () => { try { await refreshUser(); } catch { tokenStore.clear(); setUser(null); } finally { setLoading(false); } })();
    const onUnauth = () => setUser(null);
    window.addEventListener('bb:unauthorized', onUnauth);
    return () => window.removeEventListener('bb:unauthorized', onUnauth);
  }, [refreshUser]);

  // Socket.IO realtime notifications
  useEffect(() => {
    socketRef.current?.disconnect(); socketRef.current = null;
    if (!user || !tokenStore.access) return;
    const socket = io(API_URL, { auth: { token: tokenStore.access }, transports: ['websocket', 'polling'] });
    socketRef.current = socket;
    socket.on('notification', (n: any) => {
      toast(n?.title ? `${n.title}${n.message ? ` — ${n.message}` : ''}` : (n?.message || 'You have a new notification'), 'info');
      setNotifTick((t) => t + 1);
    });
    return () => { socket.disconnect(); };
  }, [user?.id, toast]);

  const login = useCallback(async (email: string, password: string) => {
    const d = await api.post('/api/auth/login', { email, password });
    const { user: u, access, refresh } = extractAuth(d);
    tokenStore.set(access, refresh);
    let finalUser = u;
    if (!finalUser) { const me = await api.get('/api/auth/me'); finalUser = me?.user ?? me; }
    setUser(finalUser); setNotifTick((t) => t + 1);
    return finalUser as User;
  }, []);

  const register = useCallback(async (payload: any) => {
    const d = await api.post('/api/auth/register', payload);
    const { user: u, access, refresh } = extractAuth(d);
    if (access) { tokenStore.set(access, refresh); const fu = u ?? await api.get('/api/auth/me'); setUser(fu?.user ?? fu); return fu?.user ?? fu; }
    // No tokens returned: try logging in with the same credentials.
    try { return await login(payload.email, payload.password); } catch { return u; }
  }, [login]);

  const logout = useCallback(async () => {
    try { await api.post('/api/auth/logout', { refreshToken: tokenStore.refresh }); } catch { /* ignore */ }
    tokenStore.clear(); setUser(null); socketRef.current?.disconnect();
  }, []);

  return <Ctx.Provider value={{ user, loading, notifTick, login, register, logout, refreshUser, setUser }}>{children}</Ctx.Provider>;
}

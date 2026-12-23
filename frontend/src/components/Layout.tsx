import { useCallback, useEffect, useRef, useState, ReactNode } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Droplet, Sun, Moon, Bell, Menu, X, LayoutDashboard, User as UserIcon, LogOut, CheckCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { asArray, fmtDate } from '../lib/utils';
import type { NotificationItem } from '../lib/types';

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-extrabold tracking-tight" aria-label="BloodBridge home">
      <motion.span animate={{ scale: [1, 1.15, 1] }} transition={{ repeat: Infinity, duration: 1.6, ease: 'easeInOut' }}
        className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blood to-crimson text-white shadow-glow"><Droplet size={20} fill="currentColor"/></motion.span>
      <span className="text-lg">Blood<span className="text-blood">Bridge</span></span>
    </Link>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const toggle = () => {
    const next = !dark; setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('bb-theme', next ? 'dark' : 'light');
  };
  return <button onClick={toggle} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className="btn-ghost !p-2.5">{dark ? <Sun size={17}/> : <Moon size={17}/>}</button>;
}

function NotificationBell() {
  const { notifTick } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    try { setItems(asArray(await api.get('/api/notifications'))); } catch { /* silent: bell is non-critical */ }
  }, []);
  useEffect(() => { load(); }, [load, notifTick]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close); return () => document.removeEventListener('mousedown', close);
  }, []);
  const unread = items.filter((n) => !(n.read ?? n.isRead)).length;
  const markOne = async (id: string) => {
    setItems((xs) => xs.map((n) => n.id === id ? { ...n, read: true, isRead: true } : n));
    try { await api.patch(`/api/notifications/${id}/read`); } catch { toast('Could not mark as read', 'error'); load(); }
  };
  const markAll = async () => {
    setItems((xs) => xs.map((n) => ({ ...n, read: true, isRead: true })));
    try { await api.patch('/api/notifications/read-all'); toast('All notifications marked read'); } catch { toast('Could not mark all as read', 'error'); load(); }
  };
  return (
    <div className="relative" ref={ref}>
      <button aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} className="btn-ghost relative !p-2.5" onClick={() => { setOpen(!open); if (!open) load(); }}>
        <Bell size={17}/>{unread > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-blood px-1 text-[10px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
            className="card absolute right-0 z-[120] mt-2 w-[min(92vw,360px)] overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-white/10">
              <span className="font-bold">Notifications</span>
              <button className="flex items-center gap-1 text-xs font-semibold text-blood hover:underline" onClick={markAll}><CheckCheck size={14}/> Mark all read</button>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {items.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-500">No notifications yet.</p>}
              {items.map((n) => {
                const read = n.read ?? n.isRead;
                return (
                  <button key={n.id} onClick={() => markOne(n.id)} className={`block w-full px-4 py-3 text-left transition hover:bg-blood/5 ${read ? 'opacity-60' : ''}`}>
                    <div className="flex items-start gap-2">{!read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blood"/>}
                      <div><p className="text-sm font-semibold">{n.title || 'Notification'}</p>
                      {n.message && <p className="text-sm text-slate-500 dark:text-slate-400">{n.message}</p>}
                      <p className="mt-0.5 text-xs text-slate-400">{fmtDate(n.createdAt)}</p></div></div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const linkCls = ({ isActive }: { isActive: boolean }) => `rounded-lg px-3 py-2 text-sm font-semibold transition ${isActive ? 'bg-blood/10 text-blood' : 'hover:bg-slate-500/10'}`;

export default function Layout() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const doLogout = async () => { await logout(); setMenu(false); toast('Logged out. See you soon.'); navigate('/'); };
  const links = (
    <>
      <NavLink to="/" end className={linkCls} onClick={() => setMenu(false)}>Home</NavLink>
      <NavLink to="/requests" className={linkCls} onClick={() => setMenu(false)}>Requests</NavLink>
      <NavLink to="/organizations" className={linkCls} onClick={() => setMenu(false)}>Organizations</NavLink>
      {user && <NavLink to="/dashboard" className={linkCls} onClick={() => setMenu(false)}><span className="inline-flex items-center gap-1.5"><LayoutDashboard size={15}/> Dashboard</span></NavLink>}
    </>
  );
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-[100] border-b border-slate-200/60 bg-white/70 backdrop-blur-xl dark:border-white/10 dark:bg-navy/70">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">{links}</nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {user ? (<>
              <NotificationBell />
              <Link to="/profile" className="btn-ghost hidden !px-3 sm:inline-flex" aria-label="Profile"><UserIcon size={16}/><span className="max-w-28 truncate">{user.name}</span></Link>
              <button onClick={doLogout} className="btn-ghost hidden !px-3 md:inline-flex"><LogOut size={16}/> Logout</button>
            </>) : (<>
              <Link to="/login" className="btn-ghost hidden sm:inline-flex">Log in</Link>
              <Link to="/register" className="btn-primary hidden sm:inline-flex">Register</Link>
            </>)}
            <button className="btn-ghost !p-2.5 md:hidden" aria-label="Toggle menu" onClick={() => setMenu(!menu)}>{menu ? <X size={18}/> : <Menu size={18}/>}</button>
          </div>
        </div>
        <AnimatePresence>
          {menu && (
            <motion.nav initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden md:hidden" aria-label="Mobile">
              <div className="flex flex-col gap-1 px-4 pb-4">
                {links}
                {user ? (<>
                  <Link to="/profile" className={linkCls({ isActive: false })} onClick={() => setMenu(false)}>Profile & settings</Link>
                  <button onClick={doLogout} className="rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-slate-500/10">Logout</button>
                </>) : (<>
                  <Link to="/login" className={linkCls({ isActive: false })} onClick={() => setMenu(false)}>Log in</Link>
                  <Link to="/register" className="btn-primary mt-1" onClick={() => setMenu(false)}>Register</Link>
                </>)}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-slate-200/60 dark:border-white/10">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
          <div><Logo /><p className="mt-3 text-sm text-slate-500">Connecting donors, patients, hospitals and blood banks — in real time, when every minute matters.</p></div>
          <div><h4 className="mb-3 font-bold">Platform</h4><ul className="space-y-2 text-sm text-slate-500">
            <li><Link className="hover:text-blood" to="/requests">Blood requests</Link></li>
            <li><Link className="hover:text-blood" to="/organizations">Hospitals & blood banks</Link></li>
            <li><Link className="hover:text-blood" to="/register">Become a donor</Link></li></ul></div>
          <div><h4 className="mb-3 font-bold">Account</h4><ul className="space-y-2 text-sm text-slate-500">
            <li><Link className="hover:text-blood" to="/login">Log in</Link></li>
            <li><Link className="hover:text-blood" to="/register">Register</Link></li>
            <li><Link className="hover:text-blood" to="/dashboard">Dashboard</Link></li></ul></div>
          <div><h4 className="mb-3 font-bold">Emergency</h4><p className="text-sm text-slate-500">In a life-threatening emergency, call your local emergency number or go to the nearest hospital first. BloodBridge supports — never replaces — clinical care.</p></div>
        </div>
        <div className="border-t border-slate-200/60 py-4 text-center text-xs text-slate-400 dark:border-white/10">
          © {new Date().getFullYear()} BloodBridge. Availability and eligibility shown here are guidance only — final clinical decisions rest with treating medical professionals and licensed blood banks.
        </div>
      </footer>
    </div>
  );
}

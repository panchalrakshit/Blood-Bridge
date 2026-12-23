import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { EmptyState, Skeleton } from '../components/ui';

export function useFetch<T = any>(path: string, deps: any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try { setData(await api.get(path)); setError(''); }
    catch (e: any) { setError(e.message); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { data, error, reload: load, setData };
}

export function useAction() {
  const { toast } = useToast();
  const [busy, setBusy] = useState('');
  const run = async (key: string, fn: () => Promise<any>, ok?: string, after?: () => void | Promise<void>) => {
    setBusy(key);
    try { const r = await fn(); if (ok) toast(ok); if (after) await after(); return r; }
    catch (e: any) { toast(e.message || 'Action failed', 'error'); throw e; }
    finally { setBusy(''); }
  };
  return { busy, run };
}

export function Panel({ title, sub, children, action }: any) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-lg font-bold">{title}</h2>{sub && <p className="text-sm text-slate-500">{sub}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function AsyncList({ data, error, empty, children, skeletonH = 'h-28' }: any) {
  if (data === null && !error) return <div className="space-y-3"><Skeleton className={skeletonH} /><Skeleton className={skeletonH} /></div>;
  if (error) return <EmptyState title="Could not load" hint={error} />;
  if (Array.isArray(data) && data.length === 0) return <EmptyState title={empty || 'Nothing here yet'} />;
  return children;
}

export function BusyBtn({ busy, className = 'btn-primary', children, ...props }: any) {
  return <button disabled={busy || props.disabled} className={className} {...props}>{busy ? <Loader2 className="animate-spin" size={16}/> : null}{children}</button>;
}

export function DashHeader({ title, sub }: { title: string; sub: string }) {
  return <div className="mb-8"><p className="text-xs font-bold uppercase tracking-[.25em] text-blood">Dashboard</p>
    <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
    <p className="mt-2 text-slate-500 dark:text-slate-400">{sub}</p></div>;
}

import { ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, X, Inbox } from 'lucide-react';
import { titleCase } from '../lib/utils';

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500"><Loader2 className="animate-spin text-blood" size={20}/>{label}</div>;
}
export function Skeleton({ className = 'h-24' }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-2xl bg-slate-200/70 dark:bg-white/10 ${className}`} />;
}
export function SkeletonGrid({ n = 6 }: { n?: number }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: n }).map((_, i) => <Skeleton key={i} className="h-36" />)}</div>;
}
export function EmptyState({ title = 'Nothing here yet', hint }: { title?: string; hint?: string }) {
  return <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center"><Inbox className="text-slate-400" size={36}/><p className="font-semibold">{title}</p>{hint && <p className="text-sm text-slate-500">{hint}</p>}</div>;
}
export function StatCard({ icon, label, value, sub }: { icon: ReactNode; label: string; value: ReactNode; sub?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="card p-5">
      <div className="mb-3 inline-flex rounded-xl bg-blood/10 p-2.5 text-blood">{icon}</div>
      <div className="text-3xl font-extrabold tracking-tight">{value}</div>
      <div className="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">{label}</div>
      {sub && <div className="mt-1 text-xs text-slate-400">{sub}</div>}
    </motion.div>
  );
}
const BADGE: Record<string, string> = {
  CRITICAL: 'bg-blood text-white pulse-ring', HIGH: 'bg-orange-500/15 text-orange-600 ring-orange-500/40 dark:text-orange-300',
  MEDIUM: 'bg-amber-500/15 text-amber-600 ring-amber-500/40 dark:text-amber-300', LOW: 'bg-emerald-500/15 text-emerald-600 ring-emerald-500/40 dark:text-emerald-300',
  OPEN: 'bg-cyanx/15 text-cyan-700 ring-cyanx/40 dark:text-cyanx', MATCHED: 'bg-violet-500/15 text-violet-600 ring-violet-500/40 dark:text-violet-300',
  FULFILLED: 'bg-emerald-500/15 text-emerald-600 ring-emerald-500/40 dark:text-emerald-300',
  CANCELLED: 'bg-slate-500/15 text-slate-500 ring-slate-400/40', EXPIRED: 'bg-slate-500/15 text-slate-500 ring-slate-400/40',
  PENDING: 'bg-amber-500/15 text-amber-600 ring-amber-500/40 dark:text-amber-300', ACCEPTED: 'bg-emerald-500/15 text-emerald-600 ring-emerald-500/40 dark:text-emerald-300',
  CONFIRMED: 'bg-emerald-500/15 text-emerald-600 ring-emerald-500/40 dark:text-emerald-300', COMPLETED: 'bg-emerald-500/15 text-emerald-600 ring-emerald-500/40 dark:text-emerald-300',
  REJECTED: 'bg-blood/15 text-blood ring-blood/40', DECLINED: 'bg-blood/15 text-blood ring-blood/40',
};
export function Badge({ value }: { value?: string }) {
  if (!value) return null;
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ring-1 ${BADGE[value] || 'bg-slate-500/15 text-slate-500 ring-slate-400/40'}`}>{titleCase(value)}</span>;
}
export function GroupBadge({ group }: { group?: string }) {
  return <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blood to-crimson text-sm font-extrabold text-white shadow-glow">{group || '?'}</span>;
}
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[150] flex items-end justify-center bg-navy/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} onClick={(e) => e.stopPropagation()}
            className="card max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-b-none p-6 sm:rounded-b-2xl" role="dialog" aria-modal="true" aria-label={title}>
            <div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-bold">{title}</h3>
              <button aria-label="Close" className="btn-ghost !p-2" onClick={onClose}><X size={16}/></button></div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return <div><label className="label">{label}</label>{children}{error && <p className="err">{error}</p>}</div>;
}
export function SectionTitle({ kicker, title, sub }: { kicker?: string; title: string; sub?: string }) {
  return <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mx-auto mb-10 max-w-2xl text-center">
    {kicker && <p className="mb-2 text-xs font-bold uppercase tracking-[.25em] text-blood">{kicker}</p>}
    <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h2>
    {sub && <p className="mt-3 text-slate-500 dark:text-slate-400">{sub}</p>}
  </motion.div>;
}

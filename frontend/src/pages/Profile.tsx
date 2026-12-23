import { useEffect, useState } from 'react';
import { Save, ShieldCheck, BadgeCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BLOOD_GROUPS } from '../lib/types';
import { isValidPhone, titleCase } from '../lib/utils';
import { Field, GroupBadge } from '../components/ui';
import { BusyBtn, DashHeader, Panel } from './dashboardShared';

export default function Profile() {
  const { user, setUser, refreshUser } = useAuth();
  const { toast } = useToast();
  const [f, setF] = useState<any>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (user) setF({
      name: user.name || '', phone: user.phone || '', city: user.city || '',
      bloodGroup: user.bloodGroup || 'O+', organizationName: user.organizationName || '',
      available: !!user.available, weightKg: user.weightKg ?? '',
      lastDonationDate: (user.lastDonationDate || '').slice(0, 10),
    });
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!user) return null;
  const set = (k: string, v: any) => { setF((s: any) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })); };
  const isDonor = user.role === 'DONOR';
  const isOrg = user.role === 'HOSPITAL' || user.role === 'BLOOD_BANK';
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!String(f.name || '').trim()) errs.name = 'Name is required.';
    if (f.phone && !isValidPhone(f.phone)) errs.phone = 'Enter a valid phone number.';
    if (f.weightKg !== '' && (Number(f.weightKg) < 30 || Number(f.weightKg) > 300)) errs.weightKg = 'Enter a realistic weight in kg.';
    if (f.lastDonationDate && new Date(f.lastDonationDate).getTime() > Date.now()) errs.lastDonationDate = 'Last donation cannot be in the future.';
    setErrors(errs); if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const payload: any = { name: f.name.trim(), phone: f.phone || undefined, city: f.city || undefined };
      if (isDonor || user.role === 'PATIENT') payload.bloodGroup = f.bloodGroup;
      if (isOrg) payload.organizationName = f.organizationName || undefined;
      if (isDonor) {
        payload.available = f.available;
        payload.weightKg = f.weightKg === '' ? undefined : Number(f.weightKg);
        payload.lastDonationDate = f.lastDonationDate ? new Date(f.lastDonationDate).toISOString() : undefined;
      }
      const d = await api.patch('/api/profile', payload);
      setUser({ ...user, ...(d?.user ?? d ?? {}), ...payload });
      await refreshUser().catch(() => {});
      toast('Profile updated');
    } catch (err: any) { toast(err.message || 'Update failed', 'error'); }
    finally { setBusy(false); }
  };
  const inp = (k: string) => `input ${errors[k] ? 'input-error' : ''}`;
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <DashHeader title="Profile & settings" sub="Keep your details current so matching works when it matters." />
      <div className="card mb-6 flex flex-wrap items-center gap-4 p-6">
        <GroupBadge group={user.bloodGroup || user.name?.[0]?.toUpperCase()} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-lg font-extrabold">{user.name}{user.verified && <BadgeCheck size={18} className="text-cyanx" aria-label="Verified" />}</p>
          <p className="truncate text-sm text-slate-500">{user.email} · {titleCase(user.role)}{user.city ? ` · ${user.city}` : ''}</p>
        </div>
        <span className="glass flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold"><ShieldCheck size={14} className="text-emerald-500"/> {user.verified ? 'Verified account' : 'Verification pending'}</span>
      </div>
      <Panel title="Edit profile">
        <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" error={errors.name}><input className={inp('name')} value={f.name || ''} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Phone" error={errors.phone}><input className={inp('phone')} value={f.phone || ''} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="City"><input className="input" value={f.city || ''} onChange={(e) => set('city', e.target.value)} /></Field>
          {(isDonor || user.role === 'PATIENT') && (
            <Field label="Blood group"><select className="input" value={f.bloodGroup || 'O+'} onChange={(e) => set('bloodGroup', e.target.value)}>{BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}</select></Field>
          )}
          {isOrg && <Field label="Organization name"><input className="input" value={f.organizationName || ''} onChange={(e) => set('organizationName', e.target.value)} /></Field>}
          {isDonor && (<>
            <Field label="Weight (kg)" error={errors.weightKg}><input type="number" min={30} max={300} className={inp('weightKg')} value={f.weightKg ?? ''} onChange={(e) => set('weightKg', e.target.value)} placeholder="e.g. 68" /></Field>
            <Field label="Last donation date" error={errors.lastDonationDate}><input type="date" className={inp('lastDonationDate')} value={f.lastDonationDate || ''} onChange={(e) => set('lastDonationDate', e.target.value)} /></Field>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-500/5 px-4 py-3 sm:col-span-2">
              <span className="text-sm font-semibold">Available for donation alerts</span>
              <button type="button" role="switch" aria-checked={!!f.available} aria-label="Toggle availability" onClick={() => set('available', !f.available)}
                className={`relative h-8 w-14 shrink-0 rounded-full transition ${f.available ? 'bg-gradient-to-r from-blood to-crimson' : 'bg-slate-300 dark:bg-white/15'}`}>
                <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${f.available ? 'left-7' : 'left-1'}`} />
              </button>
            </div>
          </>)}
          <BusyBtn busy={busy} type="submit" className="btn-primary sm:col-span-2 !py-3"><Save size={16}/> Save changes</BusyBtn>
        </form>
      </Panel>
    </div>
  );
}

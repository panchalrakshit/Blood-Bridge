import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapPin, Clock, Building2, Loader2, Siren } from 'lucide-react';
import { Badge, GroupBadge, Field } from './ui';
const LocationPicker = lazy(() => import('./Maps').then((m) => ({ default: m.LocationPicker })));
import { BLOOD_GROUPS, COMPONENTS, URGENCIES, BloodRequest } from '../lib/types';
import { fmtDate, titleCase, validateRequest } from '../lib/utils';

export function RequestCard({ r, action }: { r: BloodRequest; action?: React.ReactNode }) {
  return (
    <motion.article layout initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="card flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3"><GroupBadge group={r.bloodGroup} />
          <div><h3 className="font-bold leading-tight">{r.patientName}</h3>
            <p className="text-sm text-slate-500">{titleCase(r.component)} · {r.unitsNeeded} unit{r.unitsNeeded === 1 ? '' : 's'}</p></div></div>
        <div className="flex flex-col items-end gap-1.5"><Badge value={r.urgency} /><Badge value={r.status} /></div>
      </div>
      <ul className="space-y-1 text-sm text-slate-500 dark:text-slate-400">
        {r.hospitalName && <li className="flex items-center gap-1.5"><Building2 size={14}/>{r.hospitalName}</li>}
        {r.city && <li className="flex items-center gap-1.5"><MapPin size={14}/>{r.city}</li>}
        {r.neededBy && <li className="flex items-center gap-1.5"><Clock size={14}/>Needed by {fmtDate(r.neededBy)}</li>}
      </ul>
      {r.notes && <p className="line-clamp-2 text-sm text-slate-500">{r.notes}</p>}
      <div className="mt-auto flex gap-2 pt-1">
        <Link to={`/requests/${r.id}`} className="btn-ghost flex-1 !py-2">View details</Link>
        {action}
      </div>
    </motion.article>
  );
}

export interface RequestFormValues { patientName: string; bloodGroup: string; component: string; unitsNeeded: number; urgency: string; hospitalName: string; city: string; lat: number | null; lng: number | null; neededBy: string; notes: string; }

export function RequestForm({ initial, onSubmit, submitLabel = 'Create request' }: {
  initial?: Partial<RequestFormValues>;
  onSubmit: (v: RequestFormValues) => Promise<void>;
  submitLabel?: string;
}) {
  const [f, setF] = useState<RequestFormValues>({
    patientName: '', bloodGroup: 'O+', component: 'WHOLE_BLOOD', unitsNeeded: 1, urgency: 'HIGH',
    hospitalName: '', city: 'Ahmedabad', lat: null, lng: null, neededBy: '', notes: '', ...initial,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof RequestFormValues, v: any) => { setF((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateRequest(f); setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try { await onSubmit(f); } finally { setBusy(false); }
  };
  const inp = (k: string) => `input ${errors[k] ? 'input-error' : ''}`;
  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <Field label="Patient name" error={errors.patientName}><input className={inp('patientName')} value={f.patientName} onChange={(e) => set('patientName', e.target.value)} placeholder="e.g. Priya Sharma" /></Field>
      <Field label="Hospital name" error={errors.hospitalName}><input className={inp('hospitalName')} value={f.hospitalName} onChange={(e) => set('hospitalName', e.target.value)} placeholder="e.g. Civil Hospital" /></Field>
      <Field label="Blood group" error={errors.bloodGroup}><select className={inp('bloodGroup')} value={f.bloodGroup} onChange={(e) => set('bloodGroup', e.target.value)}>{BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}</select></Field>
      <Field label="Component" error={errors.component}><select className={inp('component')} value={f.component} onChange={(e) => set('component', e.target.value)}>{COMPONENTS.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></Field>
      <Field label="Units needed" error={errors.unitsNeeded}><input type="number" min={1} max={50} className={inp('unitsNeeded')} value={f.unitsNeeded} onChange={(e) => set('unitsNeeded', Number(e.target.value))} /></Field>
      <Field label="Urgency"><select className="input" value={f.urgency} onChange={(e) => set('urgency', e.target.value)}>{URGENCIES.map((u) => <option key={u} value={u}>{titleCase(u)}</option>)}</select></Field>
      <Field label="City" error={errors.city}><input className={inp('city')} value={f.city} onChange={(e) => set('city', e.target.value)} /></Field>
      <Field label="Needed by" error={errors.neededBy}><input type="datetime-local" className={inp('neededBy')} value={f.neededBy} onChange={(e) => set('neededBy', e.target.value)} /></Field>
      <div className="sm:col-span-2"><label className="label">Hospital location (map)</label>
        <Suspense fallback={<div className="h-[240px] animate-pulse rounded-xl bg-slate-200/70 dark:bg-white/10" />}><LocationPicker lat={f.lat} lng={f.lng} onPick={(lat, lng) => setF((s) => ({ ...s, lat, lng }))} /></Suspense></div>
      <div className="sm:col-span-2"><Field label="Notes (optional)"><textarea rows={3} className="input" value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Ward, contact person at hospital, anything donors should know…" /></Field></div>
      <button type="submit" disabled={busy} className="btn-primary sm:col-span-2">{busy ? <Loader2 className="animate-spin" size={17}/> : <Siren size={17}/>} {submitLabel}</button>
    </form>
  );
}

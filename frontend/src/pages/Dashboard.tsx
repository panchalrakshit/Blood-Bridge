import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HeartPulse, CalendarPlus, CalendarX2, Droplets, CheckCircle2, AlertTriangle, Siren, Building2, MapPin, Clock, HandHeart, Plus } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { asArray, eligibility, fmtDate, fmtDay, titleCase } from '../lib/utils';
import { Badge, EmptyState, Field, Modal, StatCard } from '../components/ui';
import { RequestCard, RequestForm, RequestFormValues } from '../components/RequestBits';
import { Bars, ChartCard, Donut } from '../components/Charts';
import { AsyncList, BusyBtn, DashHeader, Panel, useAction, useFetch } from './dashboardShared';
import { BloodBankDash, AdminDash } from './DashboardOrg';
import type { Organization } from '../lib/types';

export default function Dashboard() {
  const { user } = useAuth();
  if (!user) return null;
  switch (user.role) {
    case 'DONOR': return <DonorDash />;
    case 'PATIENT': return <PatientDash />;
    case 'HOSPITAL': return <HospitalDash />;
    case 'BLOOD_BANK': return <BloodBankDash />;
    case 'ADMIN': return <AdminDash />;
    default: return <PatientDash />;
  }
}

/* ---------------- DONOR ---------------- */
function DonorDash() {
  const { user, setUser } = useAuth();
  const { toast } = useToast();
  const { busy, run } = useAction();
  const nearby = useFetch('/api/donor/nearby-requests');
  const appts = useFetch('/api/appointments');
  const donations = useFetch('/api/donations');
  const [bookOpen, setBookOpen] = useState(false);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [form, setForm] = useState({ organizationId: '', scheduledAt: '', notes: '' });
  const [formErr, setFormErr] = useState<Record<string, string>>({});

  useEffect(() => { if (bookOpen) api.get('/api/public/organizations').then((d) => setOrgs(asArray(d))).catch(() => setOrgs([])); }, [bookOpen]);

  const elig = eligibility(user?.weightKg, user?.lastDonationDate);
  const donationList = asArray(donations.data);
  const toggleAvailable = async () => {
    const next = !user?.available;
    try {
      const d = await run('avail', () => api.patch('/api/profile', { available: next }), next ? 'You are now available for donation alerts' : 'Availability paused');
      setUser({ ...user!, ...(d?.user ?? d ?? {}), available: next });
    } catch { /* toasted */ }
  };
  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.scheduledAt) errs.scheduledAt = 'Pick a date and time.';
    else if (new Date(form.scheduledAt).getTime() < Date.now()) errs.scheduledAt = 'Appointment must be in the future.';
    setFormErr(errs); if (Object.keys(errs).length) return;
    try {
      await run('book', () => api.post('/api/appointments', {
        organizationId: form.organizationId,
        date: new Date(form.scheduledAt).toISOString(),
        timeSlot: new Date(form.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        notes: form.notes || undefined,
      }), 'Appointment booked', appts.reload);
      setBookOpen(false); setForm({ organizationId: '', scheduledAt: '', notes: '' });
    } catch { /* toasted */ }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <DashHeader title={`Hello, ${user?.name?.split(' ')[0]}`} sub={`Donor dashboard · ${user?.bloodGroup || ''} ${user?.city ? `· ${user.city}` : ''}`} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<Droplets size={20}/>} label="Your blood group" value={user?.bloodGroup || '—'} sub={user?.available ? 'Available for alerts' : 'Currently unavailable'} />
        <StatCard icon={<HeartPulse size={20}/>} label="Total donations" value={donations.data === null ? '…' : donationList.length} />
        <StatCard icon={<Siren size={20}/>} label="Nearby compatible requests" value={nearby.data === null ? '…' : asArray(nearby.data).length} />
        <StatCard icon={<CheckCircle2 size={20}/>} label="Eligibility (guideline)" value={elig.eligible ? 'Eligible' : 'Wait'} sub={elig.nextEligible ? `Next eligible ${fmtDay(elig.nextEligible)}` : undefined} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Panel title="Availability">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-slate-500">Get real-time alerts for compatible requests near you.</p>
              <button role="switch" aria-checked={!!user?.available} aria-label="Toggle availability" disabled={busy === 'avail'} onClick={toggleAvailable}
                className={`relative h-8 w-14 shrink-0 rounded-full transition ${user?.available ? 'bg-gradient-to-r from-blood to-crimson' : 'bg-slate-300 dark:bg-white/15'}`}>
                <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${user?.available ? 'left-7' : 'left-1'}`} />
              </button>
            </div>
            <p className="mt-3 text-sm font-bold">{user?.available ? '🟢 Available — thank you!' : '⚪ Paused'}</p>
          </Panel>
          <Panel title="Eligibility check" sub="Guideline only — screening at the centre decides.">
            {elig.eligible
              ? <p className="flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400"><CheckCircle2 size={18}/> You look eligible to donate.</p>
              : <ul className="space-y-2 text-sm text-amber-600 dark:text-amber-400">{elig.reasons.map((r) => <li key={r} className="flex gap-2"><AlertTriangle size={16} className="mt-0.5 shrink-0"/>{r}</li>)}</ul>}
            <ul className="mt-4 space-y-1 text-sm text-slate-500">
              <li>Weight: {user?.weightKg ? `${user.weightKg} kg` : 'not set'} <Link to="/profile" className="font-semibold text-blood hover:underline">update</Link></li>
              <li>Last donation: {user?.lastDonationDate ? fmtDay(user.lastDonationDate) : 'not recorded'}{elig.daysSince != null ? ` (${elig.daysSince} days ago)` : ''}</li>
            </ul>
          </Panel>
          <Panel title="Donation history">
            <AsyncList data={donations.data === null ? null : donationList} error={donations.error} empty="No donations recorded yet — your first could save three lives.">
              <ul className="space-y-2">{donationList.map((d: any) => (
                <li key={d.id} className="glass flex items-center justify-between rounded-xl px-4 py-3 text-sm">
                  <span className="flex items-center gap-2"><Droplets size={16} className="text-blood"/>{titleCase(d.component || 'WHOLE_BLOOD')} · {d.units || 1} unit{(d.units || 1) === 1 ? '' : 's'}</span>
                  <span className="text-slate-500">{fmtDay(d.donatedAt || d.date || d.createdAt)}</span>
                </li>))}</ul>
            </AsyncList>
          </Panel>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <Panel title="Nearby compatible requests" sub="Matched to your blood group and location.">
            <AsyncList data={nearby.data === null ? null : asArray(nearby.data)} error={nearby.error} empty="No nearby compatible requests right now. We'll alert you when one opens.">
              <div className="grid gap-4 md:grid-cols-2">
                {asArray(nearby.data).map((r: any) => (
                  <RequestCard key={r.id} r={r} action={r.status === 'OPEN' ? (
                    <BusyBtn busy={busy === r.id} className="btn-primary flex-1 !py-2"
                      onClick={() => run(r.id, () => api.post(`/api/requests/${r.id}/respond`, {}), 'Response sent — thank you!', nearby.reload).catch(() => {})}>
                      <HandHeart size={15}/> Respond
                    </BusyBtn>) : undefined} />
                ))}
              </div>
            </AsyncList>
          </Panel>
          <Panel title="My appointments" action={<button className="btn-primary !py-2" onClick={() => setBookOpen(true)}><CalendarPlus size={16}/> Book donation</button>}>
            <AsyncList data={appts.data === null ? null : asArray(appts.data)} error={appts.error} empty="No appointments yet. Book a donation slot at a nearby centre.">
              <ul className="space-y-2">{asArray(appts.data).map((a: any) => (
                <li key={a.id} className="glass flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm">
                  <Building2 size={16} className="text-cyanx"/>
                  <div className="min-w-0 flex-1"><p className="font-bold">{a.organizationName || a.organization?.name || 'Donation centre'}</p>
                    <p className="text-slate-500">{fmtDate(a.scheduledAt || a.date || a.appointmentDate)}</p></div>
                  <Badge value={a.status || 'PENDING'} />
                  {!['CANCELLED', 'COMPLETED'].includes(a.status) && (
                    <BusyBtn busy={busy === a.id} className="btn-ghost !px-3 !py-1.5 !text-xs !text-blood"
                      onClick={() => { if (window.confirm('Cancel this appointment?')) run(a.id, () => api.patch(`/api/appointments/${a.id}/cancel`), 'Appointment cancelled', appts.reload).catch(() => {}); }}>
                      <CalendarX2 size={14}/> Cancel
                    </BusyBtn>)}
                </li>))}</ul>
            </AsyncList>
          </Panel>
        </div>
      </div>

      <Modal open={bookOpen} onClose={() => setBookOpen(false)} title="Book a donation appointment">
        <form onSubmit={book} noValidate className="space-y-4">
          <Field label="Centre (hospital / blood bank)">
            <select className="input" value={form.organizationId} onChange={(e) => setForm({ ...form, organizationId: e.target.value })}>
              <option value="">Any nearby centre</option>
              {orgs.map((o) => <option key={o.id} value={o.id}>{o.name}{o.city ? ` — ${o.city}` : ''} ({titleCase(o.type)})</option>)}
            </select>
          </Field>
          <Field label="Date & time" error={formErr.scheduledAt}><input type="datetime-local" className={`input ${formErr.scheduledAt ? 'input-error' : ''}`} value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} /></Field>
          <Field label="Notes (optional)"><textarea rows={2} className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
          <BusyBtn busy={busy === 'book'} className="btn-primary w-full !py-3" type="submit"><CalendarPlus size={16}/> Book appointment</BusyBtn>
        </form>
      </Modal>
    </div>
  );
}

/* ---------------- PATIENT / HOSPITAL shared request management ---------------- */
function MyRequests({ title }: { title: string }) {
  const mine = useFetch('/api/requests?mine=true');
  const { busy, run } = useAction();
  const list = asArray(mine.data);
  const active = list.filter((r: any) => ['OPEN', 'MATCHED'].includes(r.status));
  const history = list.filter((r: any) => !['OPEN', 'MATCHED'].includes(r.status));
  const cancelBtn = (r: any) => ['OPEN', 'MATCHED'].includes(r.status) ? (
    <BusyBtn busy={busy === r.id} className="btn-ghost flex-1 !py-2 !text-blood"
      onClick={() => { if (window.confirm('Cancel this request?')) run(r.id, () => api.patch(`/api/requests/${r.id}/cancel`), 'Request cancelled', mine.reload).catch(() => {}); }}>Cancel</BusyBtn>
  ) : undefined;
  return (
    <>
      <Panel title={title} sub="Track status, matches and donor responses from each request page.">
        <AsyncList data={mine.data === null ? null : active} error={mine.error} empty="No active requests. Create one and nearby donors will be alerted.">
          <div className="grid gap-4 md:grid-cols-2">{active.map((r: any) => <RequestCard key={r.id} r={r} action={cancelBtn(r)} />)}</div>
        </AsyncList>
      </Panel>
      {history.length > 0 && (
        <Panel title="History">
          <div className="grid gap-4 md:grid-cols-2">{history.map((r: any) => <RequestCard key={r.id} r={r} />)}</div>
        </Panel>
      )}
    </>
  );
}

function CreateRequestPanel({ onCreated }: { onCreated: () => void }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const submit = async (v: RequestFormValues) => {
    try {
      await api.post('/api/requests', {
        patientName: v.patientName, bloodGroup: v.bloodGroup, component: v.component,
        unitsNeeded: v.unitsNeeded, urgency: v.urgency, hospitalName: v.hospitalName, city: v.city,
        lat: v.lat ?? undefined, lng: v.lng ?? undefined,
        neededBy: v.neededBy ? new Date(v.neededBy).toISOString() : undefined, notes: v.notes || undefined,
      });
      toast('Request created — compatible donors are being alerted.');
      setOpen(false); onCreated();
    } catch (e: any) { toast(e.message || 'Could not create request', 'error'); throw e; }
  };
  return (
    <Panel title="Need blood urgently?" sub="Post a request and matched donors near the hospital get an instant alert."
      action={<button className="btn-primary !py-2" onClick={() => setOpen(!open)}><Plus size={16}/> {open ? 'Close form' : 'New request'}</button>}>
      {open ? <RequestForm onSubmit={submit} /> : <p className="text-sm text-slate-500">Tap “New request”, pin the hospital on the map, and we handle the matching.</p>}
    </Panel>
  );
}

function PatientDash() {
  const { user } = useAuth();
  const [tick, setTick] = useState(0);
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <DashHeader title={`Hello, ${user?.name?.split(' ')[0]}`} sub={`Patient dashboard${user?.bloodGroup ? ` · ${user.bloodGroup}` : ''} — we hope you recover quickly.`} />
      <div className="space-y-6">
        <CreateRequestPanel onCreated={() => setTick(tick + 1)} />
        <div key={tick}><MyRequests title="My requests" /></div>
      </div>
    </div>
  );
}

/* ---------------- HOSPITAL ---------------- */
function HospitalDash() {
  const { user } = useAuth();
  const [tick, setTick] = useState(0);
  const availability = useFetch('/api/public/availability');
  const analytics = useFetch('/api/analytics/overview');
  const incoming = useFetch('/api/appointments/incoming');
  const { busy, run } = useAction();
  const a = analytics.data || {};
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <DashHeader title={user?.organizationName || user?.name || 'Hospital'} sub={`Hospital dashboard${user?.city ? ` · ${user.city}` : ''}${user?.verified ? ' · Verified ✓' : ' · Verification pending'}`} />
      <div className="space-y-6">
        <CreateRequestPanel onCreated={() => setTick(tick + 1)} />
        <div key={tick}><MyRequests title="Hospital requests" /></div>
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard title="Blood availability across network (units)"><Bars data={asArray(availability.data).map((x: any) => ({ name: x.bloodGroup, value: x.units }))} /></ChartCard>
          <ChartCard title="Requests by status"><Donut data={a.requestsByStatus || a.byStatus} /></ChartCard>
          <ChartCard title="Requests by blood group"><Bars data={a.requestsByGroup || a.byGroup} color="#20D9E8" /></ChartCard>
          <ChartCard title="Inventory by blood group"><Bars data={a.inventoryByGroup} color="#FF365D" /></ChartCard>
        </div>
        {analytics.error && <p className="text-sm text-slate-500">Analytics unavailable: {analytics.error}</p>}
        <Panel title="Incoming donation appointments" sub="Donors who booked at your hospital.">
          <AsyncList data={incoming.data === null ? null : asArray(incoming.data)} error={incoming.error} empty="No incoming appointments.">
            <ul className="space-y-2">{asArray(incoming.data).map((ap: any) => (
              <li key={ap.id} className="glass flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm">
                <div className="min-w-0 flex-1"><p className="font-bold">{ap.donor?.name || ap.user?.name || ap.name || 'Donor'}{ap.donor?.bloodGroup ? ` · ${ap.donor.bloodGroup}` : ''}</p>
                  <p className="flex items-center gap-1 text-slate-500"><Clock size={13}/>{fmtDate(ap.scheduledAt || ap.date || ap.appointmentDate)}{ap.notes ? ` · ${ap.notes}` : ''}</p></div>
                <Badge value={ap.status || 'PENDING'} />
                <div className="flex gap-2">
                  {['PENDING'].includes(ap.status || 'PENDING') && <>
                    <BusyBtn busy={busy === ap.id + 'c'} className="btn-primary !px-3 !py-1.5 !text-xs" onClick={() => run(ap.id + 'c', () => api.patch(`/api/appointments/${ap.id}`, { status: 'CONFIRMED' }), 'Appointment confirmed', incoming.reload).catch(() => {})}>Confirm</BusyBtn>
                    <BusyBtn busy={busy === ap.id + 'r'} className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => run(ap.id + 'r', () => api.patch(`/api/appointments/${ap.id}`, { status: 'REJECTED' }), 'Appointment declined', incoming.reload).catch(() => {})}>Decline</BusyBtn>
                  </>}
                  {ap.status === 'CONFIRMED' && <BusyBtn busy={busy === ap.id + 'd'} className="btn-cyan !px-3 !py-1.5 !text-xs" onClick={() => run(ap.id + 'd', () => api.patch(`/api/appointments/${ap.id}`, { status: 'COMPLETED' }), 'Marked completed', incoming.reload).catch(() => {})}>Complete</BusyBtn>}
                </div>
              </li>))}</ul>
          </AsyncList>
        </Panel>
        <p className="flex items-center gap-2 text-sm text-slate-500"><MapPin size={15}/> Find partner blood banks on the <Link to="/organizations" className="font-bold text-blood hover:underline">organizations map</Link>.</p>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Search, RefreshCw, HandHeart, XCircle, Check, X, MapPin, Clock, Building2, Loader2, ArrowLeft, ShieldCheck } from 'lucide-react';
import { api, qs } from '../lib/api';
import { BLOOD_GROUPS, REQUEST_STATUSES, BloodRequest } from '../lib/types';
import { asArray, fmtDate, titleCase } from '../lib/utils';
import { Badge, EmptyState, GroupBadge, SkeletonGrid, Spinner } from '../components/ui';
import { RequestCard } from '../components/RequestBits';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function RequestsBoard() {
  const [items, setItems] = useState<BloodRequest[] | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('OPEN'); const [group, setGroup] = useState(''); const [search, setSearch] = useState('');
  const load = useCallback(async () => {
    setItems(null); setError('');
    try { setItems(asArray(await api.get(`/api/requests${qs({ status, bloodGroup: group })}`))); }
    catch (e: any) { setError(e.message); setItems([]); }
  }, [status, group]);
  useEffect(() => { load(); }, [load]);
  const filtered = useMemo(() => (items || []).filter((r) =>
    !search || [r.patientName, r.hospitalName, r.city, r.bloodGroup].join(' ').toLowerCase().includes(search.toLowerCase())), [items, search]);
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-[.25em] text-blood">Public board</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Blood requests</h1>
          <p className="mt-2 text-slate-500">Real needs, right now. Open a request to see matches or respond as a donor.</p></div>
        <button onClick={load} className="btn-ghost"><RefreshCw size={16}/> Refresh</button>
      </div>
      <div className="card mb-6 grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
          <input className="input !pl-9" placeholder="Search patient, hospital, city…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search requests" /></div>
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>{REQUEST_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </select>
        <select className="input" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Filter by blood group">
          <option value="">All blood groups</option>{BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>
      {items === null ? <SkeletonGrid /> :
        error ? <EmptyState title="Could not load requests" hint={error} /> :
        filtered.length === 0 ? <EmptyState title="No requests match" hint="Try widening the filters — or check back soon, needs change fast." /> :
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{filtered.map((r) => <RequestCard key={r.id} r={r} />)}</div>}
    </div>
  );
}

export function RequestDetail() {
  const { id } = useParams();
  const { user } = useAuth(); const { toast } = useToast();
  const [r, setR] = useState<BloodRequest | null>(null);
  const [error, setError] = useState(''); const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    try { const d = await api.get(`/api/requests/${id}`); setR(d?.request ?? d); }
    catch (e: any) { setError(e.message); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (error) return <div className="mx-auto max-w-3xl px-4 py-16"><EmptyState title="Request not available" hint={error} /><div className="mt-4 text-center"><Link to="/requests" className="btn-ghost"><ArrowLeft size={16}/> Back to board</Link></div></div>;
  if (!r) return <Spinner label="Loading request…" />;

  const ownerId = r.requesterId || r.userId || r.ownerId || r.requester?.id;
  const isOwner = !!user && !!ownerId && user.id === ownerId;
  const matches: any[] = asArray(r.matches);
  const responses: any[] = asArray(r.responses);
  const act = async (key: string, fn: () => Promise<any>, ok: string) => {
    setBusy(key);
    try { await fn(); toast(ok); await load(); }
    catch (e: any) { toast(e.message || 'Action failed', 'error'); }
    finally { setBusy(''); }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Link to="/requests" className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-blood hover:underline"><ArrowLeft size={16}/> Back to board</Link>
      <div className="card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4"><GroupBadge group={r.bloodGroup} />
            <div><h1 className="text-2xl font-extrabold tracking-tight">{r.patientName}</h1>
              <p className="text-slate-500">{titleCase(r.component)} · {r.unitsNeeded} unit{r.unitsNeeded === 1 ? '' : 's'} needed</p></div></div>
          <div className="flex gap-2"><Badge value={r.urgency} /><Badge value={r.status} /></div>
        </div>
        <ul className="mt-6 grid gap-3 text-sm text-slate-500 dark:text-slate-400 sm:grid-cols-2">
          {r.hospitalName && <li className="flex gap-2"><Building2 size={16} className="text-blood"/>{r.hospitalName}</li>}
          {r.city && <li className="flex gap-2"><MapPin size={16} className="text-blood"/>{r.city}{r.lat != null && r.lng != null ? ` (${r.lat}, ${r.lng})` : ''}</li>}
          {r.neededBy && <li className="flex gap-2"><Clock size={16} className="text-blood"/>Needed by {fmtDate(r.neededBy)}</li>}
          {r.createdAt && <li className="flex gap-2"><Clock size={16} className="text-blood"/>Posted {fmtDate(r.createdAt)}</li>}
        </ul>
        {r.notes && <p className="mt-5 rounded-xl bg-slate-500/5 p-4 text-sm leading-relaxed">{r.notes}</p>}

        {/* Donor respond */}
        {user?.role === 'DONOR' && r.status === 'OPEN' && (
          <div className="mt-6 border-t border-slate-200 pt-6 dark:border-white/10">
            <h2 className="mb-2 font-bold">Can you help?</h2>
            <textarea rows={2} className="input" placeholder="Optional message to the requester (no contact details needed)…" value={message} onChange={(e) => setMessage(e.target.value)} />
            <button disabled={busy === 'respond'} className="btn-primary mt-3"
              onClick={() => act('respond', () => api.post(`/api/requests/${r.id}/respond`, { message: message || undefined }), 'Response sent — thank you, hero!')}>
              {busy === 'respond' ? <Loader2 className="animate-spin" size={16}/> : <HandHeart size={16}/>} I can donate
            </button>
          </div>
        )}
        {!user && r.status === 'OPEN' && (
          <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-200 pt-6 dark:border-white/10">
            <Link to="/login" className="btn-primary"><HandHeart size={16}/> Log in to respond</Link>
            <Link to="/register" className="btn-ghost">Register as donor</Link>
          </div>
        )}

        {/* Owner actions */}
        {isOwner && (r.status === 'OPEN' || r.status === 'MATCHED') && (
          <div className="mt-6 border-t border-slate-200 pt-6 dark:border-white/10">
            <button disabled={busy === 'cancel'} className="btn-ghost !text-blood"
              onClick={() => { if (window.confirm('Cancel this request? Donors who responded will be notified.')) act('cancel', () => api.patch(`/api/requests/${r.id}/cancel`), 'Request cancelled'); }}>
              {busy === 'cancel' ? <Loader2 className="animate-spin" size={16}/> : <XCircle size={16}/>} Cancel request
            </button>
          </div>
        )}

        {/* Matches (no contact info by design) */}
        <div className="mt-8">
          <h2 className="flex items-center gap-2 font-bold"><ShieldCheck size={17} className="text-cyanx"/> Compatible donor matches ({matches.length})</h2>
          <p className="mt-1 text-xs text-slate-400">For privacy, match lists never show donor contact details.</p>
          {matches.length === 0 ? <p className="mt-3 text-sm text-slate-500">No matched donors yet — matching continues as donors come online.</p> : (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {matches.map((m: any, i: number) => (
                <li key={m.id || m.donorId || i} className="glass flex items-center gap-3 rounded-xl px-4 py-3">
                  <GroupBadge group={m.bloodGroup || m.donor?.bloodGroup} />
                  <div className="text-sm"><p className="font-bold">{m.name || m.donor?.name || 'Matched donor'}</p>
                    <p className="text-slate-500">{[m.city || m.donor?.city, m.distanceKm != null ? `${Number(m.distanceKm).toFixed(1)} km away` : null, m.available === false ? 'Currently unavailable' : 'Available'].filter(Boolean).join(' · ')}</p></div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Responses */}
        <div className="mt-8">
          <h2 className="font-bold">Donor responses ({responses.length})</h2>
          {responses.length === 0 ? <p className="mt-3 text-sm text-slate-500">No responses yet.</p> : (
            <ul className="mt-3 space-y-2">
              {responses.map((resp: any) => (
                <li key={resp.id} className="glass flex flex-wrap items-center gap-3 rounded-xl px-4 py-3">
                  <GroupBadge group={resp.bloodGroup || resp.donor?.bloodGroup} />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-bold">{resp.name || resp.donor?.name || 'Donor'} <span className="ml-1"><Badge value={resp.status || 'PENDING'} /></span></p>
                    {resp.message && <p className="truncate text-slate-500">{resp.message}</p>}
                    <p className="text-xs text-slate-400">{fmtDate(resp.createdAt)}</p>
                  </div>
                  {isOwner && (resp.status === 'PENDING' || !resp.status) && (
                    <div className="flex gap-2">
                      <button disabled={!!busy} className="btn-primary !px-3 !py-1.5 !text-xs" onClick={() => act(resp.id, () => api.patch(`/api/requests/${r.id}/responses/${resp.id}`, { status: 'ACCEPTED' }), 'Response accepted')}><Check size={14}/> Accept</button>
                      <button disabled={!!busy} className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => act(resp.id, () => api.patch(`/api/requests/${r.id}/responses/${resp.id}`, { status: 'REJECTED' }), 'Response declined')}><X size={14}/> Decline</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

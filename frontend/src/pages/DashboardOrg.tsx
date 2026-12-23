import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PackagePlus, Pencil, Send, AlertTriangle, Droplets, Users, Siren, CheckCircle2, Building2, ScrollText, Search } from 'lucide-react';
import { api, qs } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { asArray, expiryState, fmtDate, fmtDay, titleCase } from '../lib/utils';
import { BLOOD_GROUPS, COMPONENTS, ROLES } from '../lib/types';
import { Badge, EmptyState, Field, GroupBadge, Modal, StatCard } from '../components/ui';
import { Bars, ChartCard, Donut, Trend } from '../components/Charts';
import { RequestCard } from '../components/RequestBits';
import { AsyncList, BusyBtn, DashHeader, Panel, useAction, useFetch } from './dashboardShared';

/* ---------------- BLOOD BANK ---------------- */
export function BloodBankDash() {
  const { user } = useAuth();
  const inventory = useFetch('/api/inventory');
  const alerts = useFetch('/api/inventory/alerts');
  const dispatches = useFetch('/api/inventory/dispatches');
  const openRequests = useFetch('/api/requests?status=OPEN');
  const analytics = useFetch('/api/analytics/overview');
  const { busy, run } = useAction();
  const [edit, setEdit] = useState<any | null>(null); // null=closed, {}=add, item=edit
  const [form, setForm] = useState({ bloodGroup: 'O+', component: 'WHOLE_BLOOD', units: 1, expiryDate: '' });
  const [formErr, setFormErr] = useState<Record<string, string>>({});
  const [issue, setIssue] = useState({ requestId: '', bloodGroup: 'O+', component: 'WHOLE_BLOOD', units: 1 });
  const [issueErr, setIssueErr] = useState<Record<string, string>>({});

  const items = asArray(inventory.data);
  const totalUnits = items.reduce((s: number, i: any) => s + Number(i.units || 0), 0);
  const expiring = items.filter((i: any) => ['soon', 'expired'].includes(expiryState(i.expiryDate || i.expiresAt))).length;

  const openEdit = (item?: any) => {
    setForm(item ? { bloodGroup: item.bloodGroup, component: item.component, units: item.units, expiryDate: (item.expiryDate || item.expiresAt || '').slice(0, 10) }
      : { bloodGroup: 'O+', component: 'WHOLE_BLOOD', units: 1, expiryDate: '' });
    setFormErr({}); setEdit(item || {});
  };
  const saveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (Number(form.units) < 0) errs.units = 'Units cannot be negative.';
    if (form.expiryDate && new Date(form.expiryDate).getTime() < Date.now() - 86400000) errs.expiryDate = 'Expiry date is in the past.';
    setFormErr(errs); if (Object.keys(errs).length) return;
    const payload = { bloodGroup: form.bloodGroup, component: form.component, units: Number(form.units), expiryDate: form.expiryDate ? new Date(form.expiryDate).toISOString() : undefined };
    try {
      if (edit?.id) await run('save', () => api.patch(`/api/inventory/${edit.id}`, payload), 'Inventory updated', inventory.reload);
      else await run('save', () => api.post('/api/inventory', payload), 'Stock added', inventory.reload);
      setEdit(null);
    } catch { /* toasted */ }
  };
  const doIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (Number(issue.units) < 1) errs.units = 'Issue at least 1 unit.';
    setIssueErr(errs); if (Object.keys(errs).length) return;
    try {
      await run('issue', () => api.post('/api/inventory/issue', {
        requestId: issue.requestId || undefined, bloodGroup: issue.bloodGroup, component: issue.component, units: Number(issue.units),
      }), 'Units issued & dispatch recorded', async () => { await Promise.all([inventory.reload(), dispatches.reload(), alerts.reload()]); });
      setIssue({ requestId: '', bloodGroup: 'O+', component: 'WHOLE_BLOOD', units: 1 });
    } catch { /* toasted */ }
  };
  const expiryBadge = (item: any) => {
    const st = expiryState(item.expiryDate || item.expiresAt);
    if (st === 'expired') return <span className="rounded-full bg-blood px-2 py-0.5 text-[11px] font-bold text-white">Expired</span>;
    if (st === 'soon') return <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-600 ring-1 ring-amber-500/50 dark:text-amber-300">Expires soon</span>;
    if (st === 'ok') return <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-600 ring-1 ring-emerald-500/40 dark:text-emerald-300">Fresh</span>;
    return <span className="text-xs text-slate-400">No expiry set</span>;
  };
  const a = analytics.data || {};

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <DashHeader title={user?.organizationName || user?.name || 'Blood bank'} sub={`Blood bank dashboard${user?.city ? ` · ${user.city}` : ''}${user?.verified ? ' · Verified ✓' : ' · Verification pending'}`} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<Droplets size={20}/>} label="Units in stock" value={inventory.data === null ? '…' : totalUnits} />
        <StatCard icon={<AlertTriangle size={20}/>} label="Expiring / expired batches" value={inventory.data === null ? '…' : expiring} />
        <StatCard icon={<Siren size={20}/>} label="Open requests nearby" value={openRequests.data === null ? '…' : asArray(openRequests.data).length} />
        <StatCard icon={<Send size={20}/>} label="Dispatches recorded" value={dispatches.data === null ? '…' : asArray(dispatches.data).length} />
      </div>
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Panel title="Inventory" sub="Stock by group & component, with expiry tracking."
              action={<button className="btn-primary !py-2" onClick={() => openEdit()}><PackagePlus size={16}/> Add stock</button>}>
              <AsyncList data={inventory.data === null ? null : items} error={inventory.error} empty="No inventory yet — add your first stock batch.">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400 dark:border-white/10">
                      <th className="py-2 pr-3">Group</th><th className="py-2 pr-3">Component</th><th className="py-2 pr-3">Units</th><th className="py-2 pr-3">Expiry</th><th className="py-2"> </th></tr></thead>
                    <tbody>{items.map((i: any) => (
                      <tr key={i.id} className="border-b border-slate-100 dark:border-white/5">
                        <td className="py-2.5 pr-3"><span className="font-extrabold text-blood">{i.bloodGroup}</span></td>
                        <td className="py-2.5 pr-3">{titleCase(i.component)}</td>
                        <td className="py-2.5 pr-3 font-bold">{i.units}</td>
                        <td className="py-2.5 pr-3"><span className="mr-2">{fmtDay(i.expiryDate || i.expiresAt)}</span>{expiryBadge(i)}</td>
                        <td className="py-2.5 text-right"><button className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => openEdit(i)}><Pencil size={13}/> Edit</button></td>
                      </tr>))}</tbody>
                  </table>
                </div>
              </AsyncList>
            </Panel>
          </div>
          <div className="space-y-6">
            <Panel title="Issue units" sub="Dispatch stock against a request or directly.">
              <form onSubmit={doIssue} noValidate className="space-y-3">
                <Field label="Against request (optional)">
                  <select className="input" value={issue.requestId} onChange={(e) => setIssue({ ...issue, requestId: e.target.value })}>
                    <option value="">No specific request</option>
                    {asArray(openRequests.data).map((r: any) => <option key={r.id} value={r.id}>{r.bloodGroup} · {r.patientName} · {r.hospitalName || r.city}</option>)}
                  </select>
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Group"><select className="input" value={issue.bloodGroup} onChange={(e) => setIssue({ ...issue, bloodGroup: e.target.value })}>{BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}</select></Field>
                  <Field label="Units" error={issueErr.units}><input type="number" min={1} className={`input ${issueErr.units ? 'input-error' : ''}`} value={issue.units} onChange={(e) => setIssue({ ...issue, units: Number(e.target.value) })} /></Field>
                </div>
                <Field label="Component"><select className="input" value={issue.component} onChange={(e) => setIssue({ ...issue, component: e.target.value })}>{COMPONENTS.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></Field>
                <BusyBtn busy={busy === 'issue'} type="submit" className="btn-primary w-full"><Send size={15}/> Issue units</BusyBtn>
              </form>
            </Panel>
            <Panel title="Stock alerts">
              <AsyncList data={alerts.data === null ? null : asArray(alerts.data)} error={alerts.error} empty="No alerts — stock levels look healthy.">
                <ul className="space-y-2">{asArray(alerts.data).map((al: any, i: number) => (
                  <li key={al.id || i} className="flex gap-2 rounded-xl bg-amber-500/10 px-4 py-3 text-sm ring-1 ring-amber-500/30">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-500"/>
                    <span>{al.message || `${al.bloodGroup || ''} ${titleCase(al.component || '')} — ${al.units ?? '?'} units left${al.type ? ` (${titleCase(al.type)})` : ''}`}</span>
                  </li>))}</ul>
              </AsyncList>
            </Panel>
          </div>
        </div>

        <Panel title="Incoming open requests" sub="Hospitals and patients who need units now.">
          <AsyncList data={openRequests.data === null ? null : asArray(openRequests.data)} error={openRequests.error} empty="No open requests right now.">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{asArray(openRequests.data).slice(0, 9).map((r: any) => <RequestCard key={r.id} r={r} />)}</div>
          </AsyncList>
        </Panel>

        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Recent dispatches">
            <AsyncList data={dispatches.data === null ? null : asArray(dispatches.data)} error={dispatches.error} empty="No dispatches yet.">
              <ul className="space-y-2">{asArray(dispatches.data).slice(0, 10).map((d: any) => (
                <li key={d.id} className="glass flex items-center gap-3 rounded-xl px-4 py-3 text-sm">
                  <GroupBadge group={d.bloodGroup} />
                  <div className="flex-1"><p className="font-bold">{d.units} unit{d.units === 1 ? '' : 's'} · {titleCase(d.component || '')}</p>
                    <p className="text-xs text-slate-500">{d.requestId ? `Request ${String(d.requestId).slice(0, 8)}… · ` : ''}{fmtDate(d.createdAt || d.issuedAt)}</p></div>
                  <Send size={15} className="text-cyanx"/>
                </li>))}</ul>
            </AsyncList>
          </Panel>
          <ChartCard title="Your inventory by blood group">
            <Bars data={BLOOD_GROUPS.map((g) => ({ name: g, value: items.filter((i: any) => i.bloodGroup === g).reduce((s: number, i: any) => s + Number(i.units || 0), 0) }))} />
          </ChartCard>
          <ChartCard title="Network requests by group"><Bars data={a.requestsByGroup || a.byGroup} color="#20D9E8" /></ChartCard>
          <ChartCard title="Donations by month"><Trend data={a.donationsByMonth} /></ChartCard>
        </div>
      </div>

      <Modal open={edit !== null} onClose={() => setEdit(null)} title={edit?.id ? 'Edit stock batch' : 'Add stock'}>
        <form onSubmit={saveItem} noValidate className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Blood group"><select className="input" value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}>{BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}</select></Field>
            <Field label="Units" error={formErr.units}><input type="number" min={0} className={`input ${formErr.units ? 'input-error' : ''}`} value={form.units} onChange={(e) => setForm({ ...form, units: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Component"><select className="input" value={form.component} onChange={(e) => setForm({ ...form, component: e.target.value })}>{COMPONENTS.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></Field>
          <Field label="Expiry date" error={formErr.expiryDate}><input type="date" className={`input ${formErr.expiryDate ? 'input-error' : ''}`} value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></Field>
          <BusyBtn busy={busy === 'save'} type="submit" className="btn-primary w-full !py-3">{edit?.id ? 'Save changes' : 'Add stock'}</BusyBtn>
        </form>
      </Modal>
    </div>
  );
}

/* ---------------- ADMIN ---------------- */
export function AdminDash() {
  const stats = useFetch('/api/admin/stats');
  const [roleFilter, setRoleFilter] = useState('');
  const users = useFetch(`/api/admin/users${qs({ role: roleFilter })}`, [roleFilter]);
  const requests = useFetch('/api/admin/requests');
  const audit = useFetch('/api/admin/audit-logs');
  const analytics = useFetch('/api/admin/analytics');
  const { busy, run } = useAction();
  const [search, setSearch] = useState('');
  const s = stats.data || {}; const an = analytics.data || {};
  const userList = asArray(users.data).filter((u: any) => !search || [u.name, u.email, u.city, u.organizationName].join(' ').toLowerCase().includes(search.toLowerCase()));
  const patchUser = (u: any, patch: any, ok: string) =>
    run(u.id + JSON.stringify(patch), () => api.patch(`/api/admin/users/${u.id}`, patch), ok, users.reload).catch(() => {});

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <DashHeader title="Admin console" sub="Verify organizations, monitor requests, and audit platform activity." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={<Users size={20}/>} label="Total users" value={stats.data === null ? '…' : (s.totalUsers ?? s.users ?? '—')} />
        <StatCard icon={<Droplets size={20}/>} label="Donors" value={stats.data === null ? '…' : (s.donors ?? '—')} />
        <StatCard icon={<Building2 size={20}/>} label="Organizations" value={stats.data === null ? '…' : ((s.hospitals ?? 0) + (s.bloodBanks ?? 0) || s.organizations || '—')} sub={s.hospitals != null ? `${s.hospitals} hospitals · ${s.bloodBanks ?? 0} blood banks` : undefined} />
        <StatCard icon={<Siren size={20}/>} label="Active / fulfilled requests" value={stats.data === null ? '…' : `${s.activeRequests ?? '—'} / ${s.fulfilledRequests ?? '—'}`} />
      </div>
      {stats.error && <p className="mb-4 text-sm text-blood">Stats unavailable: {stats.error}</p>}
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartCard title="Requests by status"><Donut data={an.requestsByStatus} /></ChartCard>
          <ChartCard title="Requests by blood group"><Bars data={an.requestsByGroup} color="#20D9E8" /></ChartCard>
          <ChartCard title="Donations by month"><Trend data={an.donationsByMonth} /></ChartCard>
          <ChartCard title="Inventory by blood group"><Bars data={an.inventoryByGroup} color="#FF365D" /></ChartCard>
        </div>

        <Panel title="Users" sub="Verify organizations, change roles, activate or deactivate accounts."
          action={<div className="flex gap-2">
            <div className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
              <input className="input !w-44 !py-2 !pl-8" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search users" /></div>
            <select className="input !w-40 !py-2" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Filter by role">
              <option value="">All roles</option>{ROLES.map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}
            </select></div>}>
          <AsyncList data={users.data === null ? null : userList} error={users.error} empty="No users match.">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400 dark:border-white/10">
                  <th className="py-2 pr-3">User</th><th className="py-2 pr-3">Role</th><th className="py-2 pr-3">Group / City</th><th className="py-2 pr-3">Verified</th><th className="py-2 pr-3">Active</th><th className="py-2">Actions</th></tr></thead>
                <tbody>{userList.map((u: any) => (
                  <tr key={u.id} className="border-b border-slate-100 dark:border-white/5">
                    <td className="py-2.5 pr-3"><p className="font-bold">{u.name}{u.organizationName ? ` · ${u.organizationName}` : ''}</p><p className="text-xs text-slate-400">{u.email}</p></td>
                    <td className="py-2.5 pr-3">
                      <select className="input !w-36 !py-1.5 !text-xs" value={u.role} aria-label={`Role for ${u.name}`}
                        onChange={(e) => patchUser(u, { role: e.target.value }, `Role updated for ${u.name}`)}>
                        {ROLES.map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}
                      </select></td>
                    <td className="py-2.5 pr-3">{[u.bloodGroup, u.city].filter(Boolean).join(' · ') || '—'}</td>
                    <td className="py-2.5 pr-3">{u.verified ? <span className="font-bold text-emerald-500">Yes</span> : <span className="text-slate-400">No</span>}</td>
                    <td className="py-2.5 pr-3">{u.isActive === false ? <span className="font-bold text-blood">Inactive</span> : <span className="text-emerald-500">Active</span>}</td>
                    <td className="py-2.5"><div className="flex gap-1.5">
                      <BusyBtn busy={busy.startsWith(u.id)} className="btn-cyan !px-2.5 !py-1.5 !text-xs" onClick={() => patchUser(u, { verified: !u.verified }, u.verified ? 'Verification removed' : `${u.name} verified`)}>
                        <CheckCircle2 size={13}/> {u.verified ? 'Unverify' : 'Verify'}</BusyBtn>
                      <BusyBtn busy={busy.startsWith(u.id)} className="btn-ghost !px-2.5 !py-1.5 !text-xs" onClick={() => patchUser(u, { isActive: u.isActive === false }, u.isActive === false ? 'Account activated' : 'Account deactivated')}>
                        {u.isActive === false ? 'Activate' : 'Deactivate'}</BusyBtn>
                    </div></td>
                  </tr>))}</tbody>
              </table>
            </div>
          </AsyncList>
        </Panel>

        <Panel title="All requests" sub="Platform-wide request monitor.">
          <AsyncList data={requests.data === null ? null : asArray(requests.data)} error={requests.error} empty="No requests on the platform yet.">
            <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400 dark:border-white/10">
                <th className="py-2 pr-3">Patient</th><th className="py-2 pr-3">Group</th><th className="py-2 pr-3">Units</th><th className="py-2 pr-3">Hospital / City</th><th className="py-2 pr-3">Urgency</th><th className="py-2 pr-3">Status</th><th className="py-2"> </th></tr></thead>
              <tbody>{asArray(requests.data).map((r: any) => (
                <tr key={r.id} className="border-b border-slate-100 dark:border-white/5">
                  <td className="py-2.5 pr-3 font-bold">{r.patientName}</td>
                  <td className="py-2.5 pr-3 font-extrabold text-blood">{r.bloodGroup}</td>
                  <td className="py-2.5 pr-3">{r.unitsNeeded}</td>
                  <td className="py-2.5 pr-3">{[r.hospitalName, r.city].filter(Boolean).join(' · ') || '—'}</td>
                  <td className="py-2.5 pr-3"><Badge value={r.urgency} /></td>
                  <td className="py-2.5 pr-3"><Badge value={r.status} /></td>
                  <td className="py-2.5"><Link to={`/requests/${r.id}`} className="font-semibold text-blood hover:underline">View</Link></td>
                </tr>))}</tbody>
            </table></div>
          </AsyncList>
        </Panel>

        <Panel title="Audit log" sub="Recent administrative and system actions.">
          <AsyncList data={audit.data === null ? null : asArray(audit.data)} error={audit.error} empty="No audit entries yet.">
            <ul className="space-y-2">{asArray(audit.data).slice(0, 25).map((log: any, i: number) => (
              <li key={log.id || i} className="glass flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm">
                <ScrollText size={15} className="text-cyanx"/>
                <span className="font-bold">{titleCase(log.action || log.event || 'Action')}</span>
                <span className="min-w-0 flex-1 truncate text-slate-500">{log.details || log.description || log.entity || ''}{log.actor?.name || log.user?.name ? ` · by ${log.actor?.name || log.user?.name}` : ''}</span>
                <span className="text-xs text-slate-400">{fmtDate(log.createdAt)}</span>
              </li>))}</ul>
          </AsyncList>
        </Panel>
        {asArray(requests.data).length === 0 && requests.data !== null && !requests.error && <EmptyState title="Quiet platform" hint="Requests will appear here as they are created." />}
      </div>
    </div>
  );
}

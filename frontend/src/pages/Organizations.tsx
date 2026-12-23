import { useEffect, useMemo, useState } from 'react';
import { Building2, Droplets, MapPin, BadgeCheck, Search } from 'lucide-react';
import { api, qs } from '../lib/api';
import { asArray, titleCase } from '../lib/utils';
import type { Organization } from '../lib/types';
import { EmptyState, SkeletonGrid } from '../components/ui';
import { OrgMap } from '../components/Maps';

export default function Organizations() {
  const [orgs, setOrgs] = useState<Organization[] | null>(null);
  const [type, setType] = useState(''); const [search, setSearch] = useState(''); const [error, setError] = useState('');
  useEffect(() => {
    setOrgs(null);
    api.get(`/api/public/organizations${qs({ type })}`)
      .then((d) => setOrgs(asArray(d)))
      .catch((e: any) => { setError(e.message); setOrgs([]); });
  }, [type]);
  const filtered = useMemo(() => (orgs || []).filter((o) =>
    !search || [o.name, o.city, o.address].join(' ').toLowerCase().includes(search.toLowerCase())), [orgs, search]);
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <p className="text-xs font-bold uppercase tracking-[.25em] text-blood">Network</p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">Hospitals & blood banks</h1>
      <p className="mt-2 max-w-2xl text-slate-500">Verified organizations on the BloodBridge network. Red pins are blood banks, blue pins are hospitals (map centred on Ahmedabad by default).</p>
      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3"><OrgMap orgs={filtered} height={520} /></div>
        <div className="lg:col-span-2">
          <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2">
            <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
              <input className="input !pl-9" placeholder="Search name or city…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search organizations" /></div>
            <select className="input" value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter by type">
              <option value="">All organizations</option><option value="HOSPITAL">Hospitals</option><option value="BLOOD_BANK">Blood banks</option>
            </select>
          </div>
          {orgs === null ? <SkeletonGrid n={4} /> :
            error ? <EmptyState title="Could not load organizations" hint={error} /> :
            filtered.length === 0 ? <EmptyState title="No organizations found" hint="Try a different filter or search." /> : (
              <ul className="max-h-[440px] space-y-3 overflow-y-auto pr-1">
                {filtered.map((o) => (
                  <li key={o.id} className="card flex gap-3 p-4">
                    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white ${o.type === 'BLOOD_BANK' ? 'bg-gradient-to-br from-blood to-crimson' : 'bg-gradient-to-br from-cyan-600 to-cyanx'}`}>
                      {o.type === 'BLOOD_BANK' ? <Droplets size={20}/> : <Building2 size={20}/>}
                    </div>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-bold">{o.name}{o.verified && <BadgeCheck size={16} className="shrink-0 text-cyanx" aria-label="Verified" />}</p>
                      <p className="text-sm text-slate-500">{titleCase(o.type)}{o.city ? ` · ${o.city}` : ''}</p>
                      {o.address && <p className="mt-0.5 flex items-start gap-1 text-xs text-slate-400"><MapPin size={12} className="mt-0.5 shrink-0"/>{o.address}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </div>
      </div>
    </div>
  );
}

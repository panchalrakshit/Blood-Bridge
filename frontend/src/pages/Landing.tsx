import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useInView, AnimatePresence } from 'framer-motion';
import { HeartPulse, Siren, Users, Building2, Droplets, CheckCircle2, Search, HandHeart, BellRing, ShieldCheck, Zap, MapPin, ChevronDown, Star } from 'lucide-react';
import { api } from '../lib/api';
import { BLOOD_GROUPS } from '../lib/types';
import { SectionTitle, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';

function Counter({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const start = performance.now(); const dur = 1400;
    let raf = 0;
    const tick = (t: number) => { const p = Math.min(1, (t - start) / dur); setN(Math.round(value * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [inView, value]);
  return <span ref={ref}>{n.toLocaleString()}</span>;
}

const FALLBACK_STATS = { donors: 0, hospitals: 0, bloodBanks: 0, activeRequests: 0, fulfilledRequests: 0, unitsAvailable: 0 };

export default function Landing() {
  const { user } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [statsError, setStatsError] = useState(false);
  const [availability, setAvailability] = useState<{ bloodGroup: string; units: number }[] | null>(null);
  const [faq, setFaq] = useState<number | null>(0);

  useEffect(() => {
    api.get('/api/public/stats').then(setStats).catch(() => { setStats(FALLBACK_STATS); setStatsError(true); });
    api.get('/api/public/availability').then((d) => setAvailability(Array.isArray(d) ? d : d?.items || [])).catch(() => setAvailability([]));
  }, []);
  const maxUnits = Math.max(1, ...(availability || []).map((a) => a.units || 0));
  const statItems = [
    { icon: <Users size={20}/>, label: 'Registered donors', value: stats?.donors },
    { icon: <Building2 size={20}/>, label: 'Hospitals', value: stats?.hospitals },
    { icon: <Droplets size={20}/>, label: 'Blood banks', value: stats?.bloodBanks },
    { icon: <Siren size={20}/>, label: 'Active requests', value: stats?.activeRequests },
    { icon: <CheckCircle2 size={20}/>, label: 'Requests fulfilled', value: stats?.fulfilledRequests },
    { icon: <HeartPulse size={20}/>, label: 'Units available', value: stats?.unitsAvailable },
  ];
  const faqs = [
    ['Who can donate blood?', 'Generally, healthy adults aged 18–65 weighing at least 50 kg can donate whole blood every 90 days. Final eligibility is always confirmed by medical screening at the donation centre.'],
    ['How does matching work?', 'When a request is created, BloodBridge checks blood-group compatibility (e.g. O− can give to everyone) and location, then notifies suitable available donors nearby in real time.'],
    ['Is my contact information public?', 'No. Match lists never expose donor contact details. Communication happens through responses on the request, and organizations are verified by admins.'],
    ['Can hospitals and blood banks join?', 'Yes — register with the Hospital or Blood Bank role. Blood banks manage inventory, expiry alerts and dispatches; hospitals create and track requests and appointments.'],
    ['Does BloodBridge replace emergency services?', 'Never. In a life-threatening emergency, contact emergency services or the nearest hospital first. BloodBridge is a coordination aid; clinical decisions rest with medical professionals.'],
  ];
  const testimonials = [
    { name: 'Illustrative donor story', role: 'O+ donor, Ahmedabad', text: 'I got a notification for a nearby request, responded in one tap, and donated the same evening. Knowing exactly where my blood was needed made it real.' },
    { name: 'Illustrative family story', role: 'Patient family', text: 'During a midnight emergency we posted a request and had three donor responses within the hour. The status tracking kept us calm.' },
    { name: 'Illustrative blood-bank story', role: 'Blood bank manager', text: 'Expiry alerts and one-click issuing ended our spreadsheet chaos. We finally see shortages before they become emergencies.' },
  ];

  return (
    <div className="overflow-hidden">
      {/* HERO */}
      <section className="relative">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-blood/25 blur-[120px]" />
          <div className="absolute right-0 top-40 h-80 w-80 rounded-full bg-cyanx/20 blur-[120px]" />
          <div className="absolute bottom-0 left-0 h-64 w-64 rounded-full bg-crimson/15 blur-[100px]" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-16 text-center sm:px-6 sm:pt-24">
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="glass mx-auto mb-6 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-blood">
            <span className="h-2 w-2 animate-pulse rounded-full bg-blood" /> Live donor network
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="mx-auto max-w-4xl text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
            Every drop counts.<br /><span className="bg-gradient-to-r from-blood via-crimson to-cyanx bg-clip-text text-transparent">Every minute matters.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="mx-auto mt-6 max-w-2xl text-lg text-slate-500 dark:text-slate-400">
            BloodBridge connects donors, patients, hospitals and blood banks in real time — compatible matches, live inventory, and instant alerts when someone near you needs blood.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to={user ? '/dashboard' : '/register'} className="btn-primary !px-7 !py-3.5 !text-base"><HeartPulse size={19}/> {user ? 'Go to my dashboard' : 'Register as donor'}</Link>
            <Link to={user ? '/dashboard' : '/register'} className="btn-ghost !px-7 !py-3.5 !text-base"><Siren size={19} className="text-blood"/> Emergency request</Link>
            <Link to="/requests" className="btn-cyan !px-7 !py-3.5 !text-base"><Search size={19}/> View open requests</Link>
          </motion.div>

          {/* LIVE STATS */}
          <div className="mx-auto mt-16 grid max-w-5xl grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
            {statItems.map((s, i) => (
              <motion.div key={s.label} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.07 }} className="card p-4">
                <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-blood/10 text-blood">{s.icon}</div>
                <div className="text-2xl font-extrabold">{stats === null ? '…' : <Counter value={Number(s.value || 0)} />}</div>
                <div className="mt-0.5 text-xs font-medium text-slate-500">{s.label}</div>
              </motion.div>
            ))}
          </div>
          {statsError && <p className="mt-3 text-xs text-slate-400">Live stats are temporarily unavailable — showing zeros until the server responds.</p>}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionTitle kicker="How it works" title="From request to rescue in three steps" />
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { icon: <Siren size={26}/>, t: '1 · Raise a request', d: 'A patient or hospital posts the blood group, component, units and urgency, pinned on a map.' },
            { icon: <BellRing size={26}/>, t: '2 · Donors are matched & alerted', d: 'Compatibility and distance are checked instantly; available donors nearby get a real-time notification.' },
            { icon: <HandHeart size={26}/>, t: '3 · Donate & fulfil', d: 'Donors respond, appointments are booked, blood banks issue units, and the request is tracked to fulfilment.' },
          ].map((s, i) => (
            <motion.div key={s.t} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.12 }} className="card p-7">
              <div className="mb-4 inline-flex rounded-2xl bg-gradient-to-br from-blood to-crimson p-3 text-white shadow-glow">{s.icon}</div>
              <h3 className="mb-2 text-lg font-bold">{s.t}</h3><p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">{s.d}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* AVAILABILITY */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionTitle kicker="Live inventory" title="Blood availability right now" sub="Units reported across partner blood banks. Low bars mean donors of that group are especially needed." />
        <div className="card mx-auto max-w-3xl p-6 sm:p-8">
          {availability === null ? <div className="space-y-3">{BLOOD_GROUPS.map((g) => <Skeleton key={g} className="h-8" />)}</div> :
            BLOOD_GROUPS.map((g, i) => {
              const units = availability.find((a) => a.bloodGroup === g)?.units ?? 0;
              const pct = Math.round((units / maxUnits) * 100);
              return (
                <div key={g} className="mb-4 flex items-center gap-4 last:mb-0">
                  <span className="w-10 shrink-0 text-center font-extrabold text-blood">{g}</span>
                  <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                    <motion.div initial={{ width: 0 }} whileInView={{ width: `${Math.max(pct, units ? 4 : 0)}%` }} viewport={{ once: true }} transition={{ duration: 0.9, delay: i * 0.06 }}
                      className={`h-full rounded-full ${units === 0 ? 'bg-slate-400' : pct < 25 ? 'bg-gradient-to-r from-blood to-crimson' : pct < 60 ? 'bg-gradient-to-r from-amber-500 to-orange-400' : 'bg-gradient-to-r from-emerald-500 to-cyanx'}`} />
                  </div>
                  <span className="w-20 shrink-0 text-right text-sm font-semibold">{units} unit{units === 1 ? '' : 's'}{units === 0 && <span className="block text-xs font-bold text-blood">Critical</span>}</span>
                </div>
              );
            })}
          <p className="mt-5 text-center text-xs text-slate-400">Availability is reported inventory, not a guarantee — always confirm with the blood bank or hospital.</p>
        </div>
      </section>

      {/* WHY */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionTitle kicker="Why BloodBridge" title="Built for the worst day, ready every day" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: <Zap size={22}/>, t: 'Real-time alerts', d: 'Socket-powered notifications reach matched donors the moment a request opens.' },
            { icon: <MapPin size={22}/>, t: 'Location-aware', d: 'Map pins for hospitals and blood banks; nearby compatible requests surfaced first.' },
            { icon: <ShieldCheck size={22}/>, t: 'Privacy-first', d: 'No public contact details in matches. Verified organizations, audited admin actions.' },
            { icon: <Droplets size={22}/>, t: 'Smart inventory', d: 'Expiry badges, low-stock alerts and dispatch tracking for blood banks.' },
          ].map((s, i) => (
            <motion.div key={s.t} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }} className="card p-6">
              <div className="mb-3 inline-flex rounded-xl bg-cyanx/15 p-2.5 text-cyan-600 dark:text-cyanx">{s.icon}</div>
              <h3 className="mb-1.5 font-bold">{s.t}</h3><p className="text-sm text-slate-500 dark:text-slate-400">{s.d}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionTitle kicker="Stories" title="What the community says" sub="Illustrative testimonials for demonstration — not statements from real, identified users." />
        <div className="grid gap-5 md:grid-cols-3">
          {testimonials.map((t, i) => (
            <motion.figure key={t.role} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }} className="card p-7">
              <div className="mb-3 flex gap-1 text-amber-400">{Array.from({ length: 5 }).map((_, j) => <Star key={j} size={16} fill="currentColor"/>)}</div>
              <blockquote className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">“{t.text}”</blockquote>
              <figcaption className="mt-4"><p className="font-bold">{t.name}</p><p className="text-xs text-slate-500">{t.role} · illustrative</p></figcaption>
            </motion.figure>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <SectionTitle kicker="FAQ" title="Questions, answered" />
        <div className="space-y-3">
          {faqs.map(([q, a], i) => (
            <div key={q} className="card overflow-hidden">
              <button className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left font-bold" onClick={() => setFaq(faq === i ? null : i)} aria-expanded={faq === i}>
                {q}<ChevronDown size={18} className={`shrink-0 transition ${faq === i ? 'rotate-180 text-blood' : ''}`}/>
              </button>
              <AnimatePresence initial={false}>
                {faq === i && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <p className="px-5 pb-5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{a}</p></motion.div>}
              </AnimatePresence>
            </div>
          ))}
        </div>
        <div className="card mt-12 bg-gradient-to-r from-blood/15 via-crimson/10 to-cyanx/15 p-8 text-center">
          <h3 className="text-2xl font-extrabold">One donation can save up to three lives.</h3>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500 dark:text-slate-400">Join the network today — set your availability, and we will only alert you when you can truly help.</p>
          <Link to={user ? '/dashboard' : '/register'} className="btn-primary mt-5 !px-7 !py-3"><HeartPulse size={18}/> {user ? 'Open dashboard' : 'Join BloodBridge'}</Link>
          <p className="mt-5 text-xs text-slate-400">Disclaimer: BloodBridge provides coordination and information only. Eligibility, compatibility confirmation, screening and all clinical decisions must be made by qualified medical professionals and licensed blood banks.</p>
        </div>
      </section>
    </div>
  );
}

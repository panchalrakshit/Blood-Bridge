import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts';

export const PALETTE = ['#E63946', '#FF365D', '#20D9E8', '#7C5CFF', '#FFB703', '#2EC4B6', '#F15BB5', '#4361EE'];
const axis = { fontSize: 12, fill: '#94a3b8' };
const tooltipStyle = { background: '#0d1730', border: '1px solid rgba(255,255,255,.15)', borderRadius: 12, color: '#fff', fontSize: 12 };

/** Normalise [{label/name/key, value/count/units}] or {A+:3} into chart rows. */
export function toRows(data: any): { name: string; value: number }[] {
  if (!data) return [];
  if (Array.isArray(data)) return data.map((d: any) => ({
    name: String(d.name ?? d.label ?? d.key ?? d.bloodGroup ?? d.status ?? d.month ?? d._id ?? '—'),
    value: Number(d.value ?? d.count ?? d.units ?? d.total ?? 0),
  }));
  if (typeof data === 'object') return Object.entries(data).map(([name, v]: any) => ({ name, value: Number(typeof v === 'object' ? (v.count ?? v.units ?? v.value ?? 0) : v) }));
  return [];
}

export function Bars({ data, color = '#E63946', height = 260 }: { data: any; color?: string; height?: number }) {
  const rows = toRows(data);
  if (!rows.length) return <p className="py-10 text-center text-sm text-slate-500">No data yet.</p>;
  return <ResponsiveContainer width="100%" height={height}><BarChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.25)" /><XAxis dataKey="name" tick={axis} /><YAxis tick={axis} allowDecimals={false} />
    <Tooltip contentStyle={tooltipStyle} /><Bar dataKey="value" fill={color} radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>;
}
export function Donut({ data, height = 260 }: { data: any; height?: number }) {
  const rows = toRows(data).filter((r) => r.value > 0);
  if (!rows.length) return <p className="py-10 text-center text-sm text-slate-500">No data yet.</p>;
  return <ResponsiveContainer width="100%" height={height}><PieChart>
    <Pie data={rows} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
      {rows.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
    </Pie><Tooltip contentStyle={tooltipStyle} /><Legend wrapperStyle={{ fontSize: 12 }} /></PieChart></ResponsiveContainer>;
}
export function Trend({ data, height = 260 }: { data: any; height?: number }) {
  const rows = toRows(data);
  if (!rows.length) return <p className="py-10 text-center text-sm text-slate-500">No data yet.</p>;
  return <ResponsiveContainer width="100%" height={height}><LineChart data={rows} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.25)" /><XAxis dataKey="name" tick={axis} /><YAxis tick={axis} allowDecimals={false} />
    <Tooltip contentStyle={tooltipStyle} /><Line type="monotone" dataKey="value" stroke="#20D9E8" strokeWidth={3} dot={{ fill: '#FF365D' }} /></LineChart></ResponsiveContainer>;
}
export function ChartCard({ title, children }: { title: string; children: any }) {
  return <div className="card p-5"><h3 className="mb-3 font-bold">{title}</h3>{children}</div>;
}

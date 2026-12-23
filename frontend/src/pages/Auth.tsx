import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Loader2, LogIn, UserPlus, KeyRound, MailCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { BLOOD_GROUPS, ROLES, Role } from '../lib/types';
import { Field } from '../components/ui';
import { isValidEmail, passwordError, titleCase, validateRegister } from '../lib/utils';

function Shell({ title, sub, children }: any) {
  return (
    <div className="relative mx-auto flex max-w-md flex-col px-4 py-14">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-10 h-64 w-64 -translate-x-1/2 rounded-full bg-blood/20 blur-[100px]" />
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="card relative p-7 sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500 dark:text-slate-400">{sub}</p>
        {children}
      </motion.div>
    </div>
  );
}
const inp = (err?: string) => `input ${err ? 'input-error' : ''}`;

const DEMO: { role: Role; email: string; label: string }[] = [
  { role: 'DONOR', email: 'donor@bloodbridge.demo', label: 'Donor' },
  { role: 'PATIENT', email: 'patient@bloodbridge.demo', label: 'Patient' },
  { role: 'HOSPITAL', email: 'hospital@bloodbridge.demo', label: 'Hospital' },
  { role: 'BLOOD_BANK', email: 'bloodbank@bloodbridge.demo', label: 'Blood bank' },
  { role: 'ADMIN', email: 'admin@bloodbridge.demo', label: 'Admin' },
];

export function Login() {
  const { login } = useAuth(); const { toast } = useToast(); const navigate = useNavigate();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const doLogin = async (em: string, pw: string) => {
    setBusy(true);
    try { const u = await login(em, pw); toast(`Welcome back, ${u.name}!`); navigate('/dashboard'); }
    catch (e: any) { toast(e.message || 'Login failed', 'error'); }
    finally { setBusy(false); }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!isValidEmail(email)) errs.email = 'Enter a valid email address.';
    if (!password) errs.password = 'Password is required.';
    setErrors(errs); if (Object.keys(errs).length) return;
    doLogin(email.trim(), password);
  };
  return (
    <Shell title="Welcome back" sub="Log in to your BloodBridge account.">
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Email" error={errors.email}><input type="email" autoComplete="email" className={inp(errors.email)} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></Field>
        <Field label="Password" error={errors.password}><input type="password" autoComplete="current-password" className={inp(errors.password)} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" /></Field>
        <div className="text-right"><Link to="/forgot-password" className="text-sm font-semibold text-blood hover:underline">Forgot password?</Link></div>
        <button disabled={busy} className="btn-primary w-full !py-3">{busy ? <Loader2 className="animate-spin" size={17}/> : <LogIn size={17}/>} Log in</button>
      </form>
      <div className="mt-7 border-t border-slate-200 pt-5 dark:border-white/10">
        <p className="mb-1 flex items-center gap-1.5 text-sm font-bold"><Sparkles size={15} className="text-cyanx"/> Demo accounts</p>
        <p className="mb-3 text-xs text-slate-500">One tap fills and logs in with a seeded demo account (password <code className="font-semibold">Demo@1234</code>). For demonstration only.</p>
        <div className="flex flex-wrap gap-2">
          {DEMO.map((d) => (
            <button key={d.role} disabled={busy} className="btn-cyan !px-3 !py-1.5 !text-xs"
              onClick={() => { setEmail(d.email); setPassword('Demo@1234'); doLogin(d.email, 'Demo@1234'); }}>{d.label} demo</button>
          ))}
        </div>
      </div>
      <p className="mt-6 text-center text-sm text-slate-500">New to BloodBridge? <Link to="/register" className="font-bold text-blood hover:underline">Create an account</Link></p>
    </Shell>
  );
}

export function Register() {
  const { register } = useAuth(); const { toast } = useToast(); const navigate = useNavigate();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', role: 'DONOR' as Role, bloodGroup: 'O+', city: 'Ahmedabad', organizationName: '' });
  const [errors, setErrors] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => { setF((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })); };
  const isOrg = f.role === 'HOSPITAL' || f.role === 'BLOOD_BANK';
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateRegister(f as any); setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const payload: any = { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim(), password: f.password, role: f.role, city: f.city.trim() || undefined };
      if (f.role === 'DONOR' || f.role === 'PATIENT') payload.bloodGroup = f.bloodGroup;
      if (isOrg) payload.organizationName = f.organizationName.trim();
      const u = await register(payload);
      toast(u ? `Welcome to BloodBridge, ${u.name}!` : 'Account created — please log in.');
      navigate(u ? '/dashboard' : '/login');
    } catch (err: any) { toast(err.message || 'Registration failed', 'error'); }
    finally { setBusy(false); }
  };
  return (
    <Shell title="Join BloodBridge" sub="Donors, patients, hospitals and blood banks — one network.">
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="I am registering as">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Role">
            {ROLES.filter((r) => r !== 'ADMIN').map((r) => (
              <button type="button" key={r} role="radio" aria-checked={f.role === r} onClick={() => set('role', r)}
                className={`rounded-xl px-3 py-2.5 text-sm font-bold ring-1 transition ${f.role === r ? 'bg-gradient-to-r from-blood to-crimson text-white ring-transparent' : 'glass hover:ring-blood/50'}`}>{titleCase(r)}</button>
            ))}
          </div>
        </Field>
        <Field label={isOrg ? 'Contact person name' : 'Full name'} error={errors.name}><input className={inp(errors.name)} value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" /></Field>
        {isOrg && <Field label="Organization name" error={errors.organizationName}><input className={inp(errors.organizationName)} value={f.organizationName} onChange={(e) => set('organizationName', e.target.value)} placeholder={f.role === 'HOSPITAL' ? 'e.g. Civil Hospital' : 'e.g. Red Cross Blood Bank'} /></Field>}
        <Field label="Email" error={errors.email}><input type="email" autoComplete="email" className={inp(errors.email)} value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label="Phone" error={errors.phone}><input type="tel" autoComplete="tel" className={inp(errors.phone)} value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+91 98765 43210" /></Field>
        {(f.role === 'DONOR' || f.role === 'PATIENT') && (
          <Field label="Blood group" error={errors.bloodGroup}>
            <div className="grid grid-cols-4 gap-2">
              {BLOOD_GROUPS.map((g) => (
                <button type="button" key={g} onClick={() => set('bloodGroup', g)} aria-pressed={f.bloodGroup === g}
                  className={`rounded-xl py-2 font-extrabold ring-1 transition ${f.bloodGroup === g ? 'bg-gradient-to-br from-blood to-crimson text-white ring-transparent' : 'glass hover:ring-blood/50'}`}>{g}</button>
              ))}
            </div>
          </Field>
        )}
        <Field label="City"><input className="input" value={f.city} onChange={(e) => set('city', e.target.value)} /></Field>
        <Field label="Password" error={errors.password}><input type="password" autoComplete="new-password" className={inp(errors.password)} value={f.password} onChange={(e) => set('password', e.target.value)} placeholder="8+ chars, upper, lower, number" /></Field>
        <button disabled={busy} className="btn-primary w-full !py-3">{busy ? <Loader2 className="animate-spin" size={17}/> : <UserPlus size={17}/>} Create account</button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">Already registered? <Link to="/login" className="font-bold text-blood hover:underline">Log in</Link></p>
    </Shell>
  );
}

export function ForgotPassword() {
  const { toast } = useToast();
  const [email, setEmail] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ message?: string; devResetToken?: string } | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(email)) { setError('Enter a valid email address.'); return; }
    setError(''); setBusy(true);
    try { const d = await api.post('/api/auth/forgot-password', { email: email.trim() }); setResult(d || {}); toast('Reset instructions requested'); }
    catch (err: any) { toast(err.message || 'Something went wrong', 'error'); }
    finally { setBusy(false); }
  };
  return (
    <Shell title="Forgot password" sub="We will send password-reset instructions to your email.">
      {result ? (
        <div className="space-y-4 text-center">
          <MailCheck className="mx-auto text-emerald-500" size={44} />
          <p className="text-sm text-slate-500">{result.message || 'If an account exists for that email, reset instructions are on their way.'}</p>
          {result.devResetToken && (
            <div className="rounded-xl bg-amber-500/10 p-4 text-left text-sm ring-1 ring-amber-500/40">
              <p className="font-bold text-amber-600 dark:text-amber-300">Development reset token</p>
              <code className="mt-1 block break-all text-xs">{result.devResetToken}</code>
              <Link to={`/reset-password?token=${encodeURIComponent(result.devResetToken)}`} className="btn-primary mt-3 w-full">Reset password now</Link>
            </div>
          )}
          <Link to="/login" className="btn-ghost w-full">Back to login</Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Email" error={error}><input type="email" className={inp(error)} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <button disabled={busy} className="btn-primary w-full !py-3">{busy ? <Loader2 className="animate-spin" size={17}/> : <KeyRound size={17}/>} Send reset link</button>
          <p className="text-center text-sm"><Link to="/login" className="font-bold text-blood hover:underline">Back to login</Link></p>
        </form>
      )}
    </Shell>
  );
}

export function ResetPassword() {
  const { toast } = useToast(); const navigate = useNavigate();
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [pw, setPw] = useState(''); const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!token.trim()) errs.token = 'Reset token is required.';
    const p = passwordError(pw); if (p) errs.password = p;
    if (pw !== confirm) errs.confirm = 'Passwords do not match.';
    setErrors(errs); if (Object.keys(errs).length) return;
    setBusy(true);
    try { await api.post('/api/auth/reset-password', { token: token.trim(), newPassword: pw }); toast('Password reset — log in with your new password.'); navigate('/login'); }
    catch (err: any) { toast(err.message || 'Reset failed', 'error'); }
    finally { setBusy(false); }
  };
  return (
    <Shell title="Reset password" sub="Choose a new password for your account.">
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Reset token" error={errors.token}><input className={inp(errors.token)} value={token} onChange={(e) => setToken(e.target.value)} /></Field>
        <Field label="New password" error={errors.password}><input type="password" autoComplete="new-password" className={inp(errors.password)} value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
        <Field label="Confirm new password" error={errors.confirm}><input type="password" autoComplete="new-password" className={inp(errors.confirm)} value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
        <button disabled={busy} className="btn-primary w-full !py-3">{busy ? <Loader2 className="animate-spin" size={17}/> : <KeyRound size={17}/>} Reset password</button>
      </form>
    </Shell>
  );
}

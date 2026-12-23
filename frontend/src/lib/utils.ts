import { BLOOD_GROUPS } from './types';

/** RBC compatibility: donor group -> recipient groups it can give to. */
export const CAN_DONATE_TO: Record<string, string[]> = {
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+'],
};
export function canDonateTo(donor: string, recipient: string): boolean {
  return (CAN_DONATE_TO[donor] || []).includes(recipient);
}
export function compatibleDonorsFor(recipient: string): string[] {
  return BLOOD_GROUPS.filter((g) => canDonateTo(g, recipient));
}
export function isValidEmail(v: string): boolean { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()); }
export function isValidPhone(v: string): boolean { return /^[+\d][\d\s-]{6,}$/.test(v.trim()); }
export function passwordError(v: string): string | null {
  if (v.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Z]/.test(v)) return 'Include at least one uppercase letter.';
  if (!/[a-z]/.test(v)) return 'Include at least one lowercase letter.';
  if (!/\d/.test(v)) return 'Include at least one number.';
  return null;
}
export function validateRegister(f: Record<string, string>): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.name?.trim()) e.name = 'Name is required.';
  if (!isValidEmail(f.email || '')) e.email = 'Enter a valid email address.';
  if (!isValidPhone(f.phone || '')) e.phone = 'Enter a valid phone number.';
  const p = passwordError(f.password || ''); if (p) e.password = p;
  if ((f.role === 'DONOR' || f.role === 'PATIENT') && !f.bloodGroup) e.bloodGroup = 'Select your blood group.';
  if ((f.role === 'HOSPITAL' || f.role === 'BLOOD_BANK') && !f.organizationName?.trim()) e.organizationName = 'Organization name is required.';
  return e;
}
export function validateRequest(f: Record<string, any>): Record<string, string> {
  const e: Record<string, string> = {};
  if (!String(f.patientName || '').trim()) e.patientName = 'Patient name is required.';
  if (!f.bloodGroup) e.bloodGroup = 'Select a blood group.';
  if (!f.component) e.component = 'Select a component.';
  if (!f.unitsNeeded || Number(f.unitsNeeded) < 1) e.unitsNeeded = 'Units needed must be at least 1.';
  if (!String(f.hospitalName || '').trim()) e.hospitalName = 'Hospital name is required.';
  if (!String(f.city || '').trim()) e.city = 'City is required.';
  if (f.neededBy && new Date(f.neededBy).getTime() < Date.now() - 60000) e.neededBy = 'Needed-by must be in the future.';
  return e;
}
/** Eligibility mirror: >=50kg and >=90 days since last whole-blood donation (illustrative guidance only). */
export function eligibility(weightKg?: number | null, lastDonationDate?: string | null, now = new Date()) {
  const reasons: string[] = [];
  if (weightKg != null && weightKg < 50) reasons.push('Weight below 50 kg guideline.');
  let daysSince: number | null = null; let nextEligible: string | null = null;
  if (lastDonationDate) {
    daysSince = Math.floor((now.getTime() - new Date(lastDonationDate).getTime()) / 86400000);
    if (daysSince < 90) { reasons.push(`Only ${daysSince} days since last donation (90-day guideline).`); nextEligible = new Date(new Date(lastDonationDate).getTime() + 90 * 86400000).toISOString(); }
  }
  return { eligible: reasons.length === 0, reasons, daysSince, nextEligible };
}
export function asArray<T = any>(data: any): T[] {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
}
export function fmtDate(v?: string | null): string {
  if (!v) return '—'; const d = new Date(v); return isNaN(d.getTime()) ? String(v) : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
export function fmtDay(v?: string | null): string {
  if (!v) return '—'; const d = new Date(v); return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString(undefined, { dateStyle: 'medium' });
}
export function titleCase(v?: string): string { return (v || '').replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()); }
export function expiryState(expiry?: string | null): 'expired' | 'soon' | 'ok' | 'unknown' {
  if (!expiry) return 'unknown'; const ms = new Date(expiry).getTime() - Date.now();
  if (ms < 0) return 'expired'; if (ms < 7 * 86400000) return 'soon'; return 'ok';
}

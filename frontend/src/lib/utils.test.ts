import { describe, expect, it } from 'vitest';
import { canDonateTo, compatibleDonorsFor, eligibility, passwordError, validateRegister, validateRequest, expiryState } from './utils';
import { BLOOD_GROUPS } from './types';

describe('blood compatibility mirror', () => {
  it('O- is the universal donor, AB+ universal recipient', () => {
    for (const g of BLOOD_GROUPS) expect(canDonateTo('O-', g)).toBe(true);
    for (const g of BLOOD_GROUPS) expect(canDonateTo(g, 'AB+')).toBe(true);
  });
  it('respects Rh factor', () => {
    expect(canDonateTo('A+', 'A-')).toBe(false);
    expect(canDonateTo('A-', 'A+')).toBe(true);
    expect(canDonateTo('AB+', 'O+')).toBe(false);
  });
  it('compatibleDonorsFor(O-) is only O-', () => {
    expect(compatibleDonorsFor('O-')).toEqual(['O-']);
    expect(compatibleDonorsFor('AB+')).toHaveLength(8);
  });
});

describe('form validation', () => {
  it('password rules', () => {
    expect(passwordError('Demo@1234')).toBeNull();
    expect(passwordError('short')).toMatch(/8 characters/);
    expect(passwordError('alllowercase1')).toMatch(/uppercase/);
  });
  it('register requires blood group for donors, org name for hospitals', () => {
    const base = { name: 'A', email: 'a@b.co', phone: '+91 9876543210', password: 'Demo@1234' };
    expect(validateRegister({ ...base, role: 'DONOR', bloodGroup: '' }).bloodGroup).toBeTruthy();
    expect(validateRegister({ ...base, role: 'HOSPITAL', organizationName: '' }).organizationName).toBeTruthy();
    expect(validateRegister({ ...base, role: 'DONOR', bloodGroup: 'O+' })).toEqual({});
    expect(validateRegister({ ...base, role: 'PATIENT', bloodGroup: 'O+', email: 'nope' }).email).toBeTruthy();
  });
  it('request validation', () => {
    expect(validateRequest({ patientName: '', bloodGroup: 'O+', component: 'RBC', unitsNeeded: 0, hospitalName: '', city: '' }))
      .toMatchObject({ patientName: expect.any(String), unitsNeeded: expect.any(String), hospitalName: expect.any(String) });
    expect(validateRequest({ patientName: 'P', bloodGroup: 'O+', component: 'RBC', unitsNeeded: 2, hospitalName: 'H', city: 'Ahmedabad' })).toEqual({});
  });
});

describe('eligibility & expiry helpers', () => {
  it('90-day rule', () => {
    const now = new Date('2026-12-23T00:00:00Z');
    expect(eligibility(70, '2026-12-01', now).eligible).toBe(false);
    expect(eligibility(70, '2026-01-01', now).eligible).toBe(true);
    expect(eligibility(45, null, now).eligible).toBe(false);
  });
  it('expiry states', () => {
    expect(expiryState(new Date(Date.now() - 1000).toISOString())).toBe('expired');
    expect(expiryState(new Date(Date.now() + 86400000).toISOString())).toBe('soon');
    expect(expiryState(new Date(Date.now() + 90 * 86400000).toISOString())).toBe('ok');
    expect(expiryState(null)).toBe('unknown');
  });
});

import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';

// Point Prisma at the separate test database BEFORE importing the app.
process.env.DATABASE_URL = 'file:./test.db';
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let app: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let prisma: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let matching: any;

const PW = 'Test@1234';
let seq = 0;
const uniqEmail = (prefix: string) => `${prefix}-${Date.now()}-${seq++}@test.demo`;

async function register(role: string, extra: Record<string, unknown> = {}) {
  const email = uniqEmail(role.toLowerCase());
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: `Test ${role}`, email, phone: '+919111111111', password: PW, role, ...extra });
  expect(res.status).toBe(201);
  return { email, token: res.body.data.accessToken as string, user: res.body.data.user, res };
}

async function makeAdmin() {
  const email = uniqEmail('admin');
  const bcrypt = (await import('bcryptjs')).default;
  const user = await prisma.user.create({
    data: {
      name: 'Test Admin', email, phone: '+919111111112',
      passwordHash: await bcrypt.hash(PW, 10), role: 'ADMIN', verified: true,
    },
  });
  const login = await request(app).post('/api/auth/login').send({ email, password: PW });
  expect(login.status).toBe(200);
  return { email, token: login.body.data.accessToken as string, user };
}

async function cleanDb() {
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.donation.deleteMany();
  await prisma.dispatch.deleteMany();
  await prisma.inventory.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.requestResponse.deleteMany();
  await prisma.match.deleteMany();
  await prisma.bloodRequest.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
}

beforeAll(async () => {
  app = (await import('../src/app')).createApp();
  prisma = (await import('../src/lib/prisma')).prisma;
  matching = await import('../src/services/matching');
});

beforeEach(cleanDb);
afterAll(async () => {
  await prisma.$disconnect();
});

describe('health & public', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });

  it('public stats/availability/organizations respond with contract shapes', async () => {
    await register('HOSPITAL', { organizationName: 'Test Hospital', city: 'Ahmedabad' });
    const stats = await request(app).get('/api/public/stats');
    expect(stats.body.data).toMatchObject({ hospitals: 1, donors: 0 });
    const availability = await request(app).get('/api/public/availability');
    expect(availability.body.data).toHaveLength(8);
    const orgs = await request(app).get('/api/public/organizations?type=HOSPITAL');
    expect(orgs.body.data[0]).toMatchObject({ name: 'Test Hospital', type: 'HOSPITAL' });
  });
});

describe('auth', () => {
  it('registers, logs in, and returns tokens + user without password hash', async () => {
    const { email, user } = await register('DONOR', { bloodGroup: 'O+', city: 'Ahmedabad' });
    expect(user.passwordHash).toBeUndefined();
    const login = await request(app).post('/api/auth/login').send({ email, password: PW });
    expect(login.status).toBe(200);
    expect(login.body.data.accessToken).toBeTruthy();
    expect(login.body.data.refreshToken).toBeTruthy();
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.data.accessToken}`);
    expect(me.body.data.email).toBe(email);
  });

  it('rejects duplicate email registration', async () => {
    const { email } = await register('PATIENT');
    const dup = await request(app).post('/api/auth/register')
      .send({ name: 'Dup', email, phone: '+919111111111', password: PW, role: 'PATIENT' });
    expect(dup.status).toBe(409);
    expect(dup.body.success).toBe(false);
  });

  it('rejects wrong password', async () => {
    const { email } = await register('PATIENT');
    const res = await request(app).post('/api/auth/login').send({ email, password: 'Wrong@1234' });
    expect(res.status).toBe(401);
  });

  it('refresh rotates tokens and logout revokes', async () => {
    const { res } = await register('PATIENT');
    const refreshToken = res.body.data.refreshToken;
    const refreshed = await request(app).post('/api/auth/refresh').send({ refreshToken });
    expect(refreshed.status).toBe(200);
    expect(refreshed.body.data.accessToken).toBeTruthy();
    // Old token no longer works after rotation.
    const reuse = await request(app).post('/api/auth/refresh').send({ refreshToken });
    expect(reuse.status).toBe(401);
    await request(app).post('/api/auth/logout').send({ refreshToken: refreshed.body.data.refreshToken });
    const afterLogout = await request(app).post('/api/auth/refresh')
      .send({ refreshToken: refreshed.body.data.refreshToken });
    expect(afterLogout.status).toBe(401);
  });

  it('forgot/reset password works with dev token outside production', async () => {
    const { email } = await register('PATIENT');
    const forgot = await request(app).post('/api/auth/forgot-password').send({ email });
    expect(forgot.status).toBe(200);
    expect(forgot.body.data.devResetToken).toBeTruthy();
    const reset = await request(app).post('/api/auth/reset-password')
      .send({ token: forgot.body.data.devResetToken, newPassword: 'NewPass@1234' });
    expect(reset.status).toBe(200);
    const login = await request(app).post('/api/auth/login').send({ email, password: 'NewPass@1234' });
    expect(login.status).toBe(200);
  });
});

describe('authorization', () => {
  it('donor gets 403 on admin routes', async () => {
    const donor = await register('DONOR', { bloodGroup: 'O+' });
    const res = await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${donor.token}`);
    expect(res.status).toBe(403);
  });

  it('patient cannot issue inventory', async () => {
    const patient = await register('PATIENT');
    const res = await request(app).post('/api/inventory/issue')
      .set('Authorization', `Bearer ${patient.token}`)
      .send({ bloodGroup: 'O+', component: 'WHOLE_BLOOD', units: 1 });
    expect(res.status).toBe(403);
  });

  it('unauthenticated requests get 401', async () => {
    const res = await request(app).get('/api/requests');
    expect(res.status).toBe(401);
  });
});

describe('compatibility matrix', () => {
  it('O- is universal donor, AB+ universal recipient', () => {
    for (const g of ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']) {
      expect(matching.isCompatible('O-', g)).toBe(true);
      expect(matching.isCompatible(g, 'AB+')).toBe(true);
    }
  });

  it('AB+ donor can only give to AB+, O+ cannot give to O-', () => {
    expect(matching.isCompatible('AB+', 'AB+')).toBe(true);
    expect(matching.isCompatible('AB+', 'O+')).toBe(false);
    expect(matching.isCompatible('O+', 'O-')).toBe(false);
    expect(matching.isCompatible('A-', 'AB+')).toBe(true);
    expect(matching.isCompatible('A+', 'A-')).toBe(false);
    expect(matching.isCompatible(null, 'O+')).toBe(false);
  });
});

describe('eligibility', () => {
  const baseDonor = {
    role: 'DONOR', available: true, isActive: true,
    dateOfBirth: new Date(Date.now() - 30 * 365.25 * 864e5), weightKg: 70, lastDonationDate: null,
  };
  it('90-day rule: donated 30 days ago is ineligible, 100 days ago eligible', () => {
    const recent = matching.checkEligibility({ ...baseDonor, lastDonationDate: new Date(Date.now() - 30 * 864e5) });
    expect(recent.eligible).toBe(false);
    expect(recent.reasons.join(' ')).toMatch(/90 days/);
    const okDonor = matching.checkEligibility({ ...baseDonor, lastDonationDate: new Date(Date.now() - 100 * 864e5) });
    expect(okDonor.eligible).toBe(true);
  });

  it('age, weight and availability are enforced when known', () => {
    expect(matching.checkEligibility({ ...baseDonor, dateOfBirth: new Date(Date.now() - 16 * 365.25 * 864e5) }).eligible).toBe(false);
    expect(matching.checkEligibility({ ...baseDonor, weightKg: 45 }).eligible).toBe(false);
    expect(matching.checkEligibility({ ...baseDonor, available: false }).eligible).toBe(false);
    expect(matching.checkEligibility({ ...baseDonor, dateOfBirth: null, weightKg: null }).eligible).toBe(true);
  });
});

async function createRequest(token: string, overrides: Record<string, unknown> = {}) {
  const res = await request(app).post('/api/requests').set('Authorization', `Bearer ${token}`).send({
    patientName: 'Test Patient', bloodGroup: 'O+', component: 'WHOLE_BLOOD', unitsNeeded: 1,
    urgency: 'HIGH', hospitalName: 'Test Hospital', city: 'Ahmedabad',
    lat: 23.0225, lng: 72.5714, neededBy: new Date(Date.now() + 864e5).toISOString(),
    ...overrides,
  });
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('matching & responses', () => {
  it('creating a request matches compatible eligible donors and notifies them', async () => {
    const donor = await register('DONOR', {
      bloodGroup: 'O-', city: 'Ahmedabad', lat: 23.03, lng: 72.58,
      dateOfBirth: '1995-01-01', weightKg: 70,
    });
    await register('DONOR', { bloodGroup: 'AB+', city: 'Ahmedabad', lat: 23.03, lng: 72.58 }); // incompatible with O+
    const patient = await register('PATIENT');
    const created = await createRequest(patient.token);
    expect(created.matchCount).toBe(1);

    const notifications = await request(app).get('/api/notifications')
      .set('Authorization', `Bearer ${donor.token}`);
    expect(notifications.body.data.length).toBeGreaterThanOrEqual(1);
    expect(notifications.body.data[0].type).toBe('BLOOD_REQUEST_MATCH');

    const detail = await request(app).get(`/api/requests/${created.id}`)
      .set('Authorization', `Bearer ${patient.token}`);
    expect(detail.body.data.matches).toHaveLength(1);
    expect(detail.body.data.matches[0].donorId).toBe(donor.user.id);
    // Privacy: no donor contact details in matches.
    expect(JSON.stringify(detail.body.data.matches)).not.toMatch(/phone|email/i);
  });

  it('donor respond updates status to MATCHED; duplicate response rejected', async () => {
    const donor = await register('DONOR', { bloodGroup: 'O+', dateOfBirth: '1995-01-01', weightKg: 70 });
    const patient = await register('PATIENT');
    const created = await createRequest(patient.token);

    const respond = await request(app).post(`/api/requests/${created.id}/respond`)
      .set('Authorization', `Bearer ${donor.token}`).send({ message: 'I can help' });
    expect(respond.status).toBe(201);

    const detail = await request(app).get(`/api/requests/${created.id}`)
      .set('Authorization', `Bearer ${patient.token}`);
    expect(detail.body.data.status).toBe('MATCHED');

    const dup = await request(app).post(`/api/requests/${created.id}/respond`)
      .set('Authorization', `Bearer ${donor.token}`).send({});
    expect(dup.status).toBe(409);
  });

  it('incompatible donor cannot respond', async () => {
    const donor = await register('DONOR', { bloodGroup: 'AB+' });
    const patient = await register('PATIENT');
    const created = await createRequest(patient.token); // O+ request
    const res = await request(app).post(`/api/requests/${created.id}/respond`)
      .set('Authorization', `Bearer ${donor.token}`).send({});
    expect(res.status).toBe(400);
  });

  it('recently-donated donor is blocked by the 90-day rule', async () => {
    const donor = await register('DONOR', { bloodGroup: 'O+' });
    await prisma.user.update({
      where: { id: donor.user.id },
      data: { lastDonationDate: new Date(Date.now() - 10 * 864e5) },
    });
    const patient = await register('PATIENT');
    const created = await createRequest(patient.token);
    const res = await request(app).post(`/api/requests/${created.id}/respond`)
      .set('Authorization', `Bearer ${donor.token}`).send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/90 days/);
  });

  it('request lifecycle: completed response fulfils request and records donation', async () => {
    const donor = await register('DONOR', { bloodGroup: 'O+', dateOfBirth: '1995-01-01', weightKg: 70 });
    const patient = await register('PATIENT');
    const created = await createRequest(patient.token, { unitsNeeded: 1 });

    const respond = await request(app).post(`/api/requests/${created.id}/respond`)
      .set('Authorization', `Bearer ${donor.token}`).send({});
    const responseId = respond.body.data.id;

    const accept = await request(app).patch(`/api/requests/${created.id}/responses/${responseId}`)
      .set('Authorization', `Bearer ${patient.token}`).send({ status: 'ACCEPTED' });
    expect(accept.status).toBe(200);

    const complete = await request(app).patch(`/api/requests/${created.id}/responses/${responseId}`)
      .set('Authorization', `Bearer ${patient.token}`).send({ status: 'COMPLETED' });
    expect(complete.status).toBe(200);
    expect(complete.body.data.request.status).toBe('FULFILLED');
    expect(complete.body.data.request.unitsFulfilled).toBe(1);

    const donations = await request(app).get('/api/donations')
      .set('Authorization', `Bearer ${donor.token}`);
    expect(donations.body.data).toHaveLength(1);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${donor.token}`);
    expect(me.body.data.lastDonationDate).toBeTruthy();

    // Completing again must not double-count.
    const again = await request(app).patch(`/api/requests/${created.id}/responses/${responseId}`)
      .set('Authorization', `Bearer ${patient.token}`).send({ status: 'COMPLETED' });
    expect(again.status).toBe(409);
  });
});

describe('inventory issue', () => {
  async function bankWithStock(units: number, expiryDays = 20) {
    const bank = await register('BLOOD_BANK', { organizationName: 'Test Bank', city: 'Ahmedabad' });
    const add = await request(app).post('/api/inventory').set('Authorization', `Bearer ${bank.token}`)
      .send({
        bloodGroup: 'O+', component: 'WHOLE_BLOOD', units,
        expiryDate: new Date(Date.now() + expiryDays * 864e5).toISOString(),
      });
    expect(add.status).toBe(201);
    return { bank, item: add.body.data };
  }

  it('issues FIFO and creates a dispatch', async () => {
    const { bank } = await bankWithStock(5);
    const res = await request(app).post('/api/inventory/issue').set('Authorization', `Bearer ${bank.token}`)
      .send({ bloodGroup: 'O+', component: 'WHOLE_BLOOD', units: 2 });
    expect(res.status).toBe(201);
    expect(res.body.data.dispatch.units).toBe(2);
    const inv = await request(app).get('/api/inventory?mine=true').set('Authorization', `Bearer ${bank.token}`);
    expect(inv.body.data[0].units).toBe(3);
  });

  it('over-issue is rejected and stock unchanged', async () => {
    const { bank } = await bankWithStock(2);
    const res = await request(app).post('/api/inventory/issue').set('Authorization', `Bearer ${bank.token}`)
      .send({ bloodGroup: 'O+', component: 'WHOLE_BLOOD', units: 5 });
    expect(res.status).toBe(409);
    const inv = await request(app).get('/api/inventory?mine=true').set('Authorization', `Bearer ${bank.token}`);
    expect(inv.body.data[0].units).toBe(2);
  });

  it('expired stock cannot be issued', async () => {
    const { bank } = await bankWithStock(5, -1); // already expired
    const res = await request(app).post('/api/inventory/issue').set('Authorization', `Bearer ${bank.token}`)
      .send({ bloodGroup: 'O+', component: 'WHOLE_BLOOD', units: 1 });
    expect(res.status).toBe(409);
  });

  it('concurrent issues never drive stock negative (one wins, one is rejected)', async () => {
    const { bank } = await bankWithStock(5);
    const issue = () => request(app).post('/api/inventory/issue')
      .set('Authorization', `Bearer ${bank.token}`)
      .send({ bloodGroup: 'O+', component: 'WHOLE_BLOOD', units: 4 });
    const [a, b] = await Promise.all([issue(), issue()]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 409]);
    const inv = await request(app).get('/api/inventory?mine=true').set('Authorization', `Bearer ${bank.token}`);
    expect(inv.body.data[0].units).toBe(1);
    expect(inv.body.data[0].units).toBeGreaterThanOrEqual(0);
  });

  it('issue against a request updates fulfilment', async () => {
    const { bank } = await bankWithStock(5);
    const patient = await register('PATIENT');
    const created = await createRequest(patient.token, { unitsNeeded: 2 });
    const res = await request(app).post('/api/inventory/issue').set('Authorization', `Bearer ${bank.token}`)
      .send({ requestId: created.id, bloodGroup: 'O+', component: 'WHOLE_BLOOD', units: 2 });
    expect(res.status).toBe(201);
    expect(res.body.data.request.status).toBe('FULFILLED');
    expect(res.body.data.request.unitsFulfilled).toBe(2);
  });
});

describe('appointments, notifications, admin, analytics', () => {
  it('appointment booking + org confirmation flow', async () => {
    const donor = await register('DONOR', { bloodGroup: 'O+' });
    const bank = await register('BLOOD_BANK', { organizationName: 'Test Bank' });
    const booked = await request(app).post('/api/appointments').set('Authorization', `Bearer ${donor.token}`)
      .send({ organizationId: bank.user.id, date: new Date(Date.now() + 864e5).toISOString(), timeSlot: '10:00-11:00' });
    expect(booked.status).toBe(201);
    const incoming = await request(app).get('/api/appointments/incoming')
      .set('Authorization', `Bearer ${bank.token}`);
    expect(incoming.body.data).toHaveLength(1);
    const confirm = await request(app).patch(`/api/appointments/${booked.body.data.id}`)
      .set('Authorization', `Bearer ${bank.token}`).send({ status: 'CONFIRMED' });
    expect(confirm.body.data.status).toBe('CONFIRMED');
  });

  it('notifications can be marked read (single + all)', async () => {
    const donor = await register('DONOR', { bloodGroup: 'O-' });
    const patient = await register('PATIENT');
    await createRequest(patient.token);
    const list = await request(app).get('/api/notifications').set('Authorization', `Bearer ${donor.token}`);
    expect(list.body.data.length).toBeGreaterThanOrEqual(1);
    const read = await request(app).patch(`/api/notifications/${list.body.data[0].id}/read`)
      .set('Authorization', `Bearer ${donor.token}`);
    expect(read.body.data.isRead).toBe(true);
    const readAll = await request(app).patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${donor.token}`);
    expect(readAll.status).toBe(200);
  });

  it('admin can verify a user and analytics shapes are returned', async () => {
    const admin = await makeAdmin();
    const hospital = await register('HOSPITAL', { organizationName: 'Verify Me Hospital' });
    const verify = await request(app).patch(`/api/admin/users/${hospital.user.id}`)
      .set('Authorization', `Bearer ${admin.token}`).send({ verified: true });
    expect(verify.status).toBe(200);
    expect(verify.body.data.verified).toBe(true);

    const analytics = await request(app).get('/api/admin/analytics')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(analytics.body.data.requestsByStatus).toHaveLength(5);
    expect(analytics.body.data.inventoryByGroup).toHaveLength(8);
    expect(Array.isArray(analytics.body.data.donationsByMonth)).toBe(true);

    const auditLogs = await request(app).get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${admin.token}`);
    expect(auditLogs.body.data.some((l: { action: string }) => l.action === 'USER_VERIFIED')).toBe(true);

    const overview = await request(app).get('/api/analytics/overview')
      .set('Authorization', `Bearer ${hospital.token}`);
    expect(overview.status).toBe(200);
    expect(overview.body.data.requestsByGroup).toHaveLength(8);
  });

  it('donor nearby-requests returns compatible open requests only', async () => {
    const donor = await register('DONOR', { bloodGroup: 'A+', lat: 23.02, lng: 72.57 });
    const patient = await register('PATIENT');
    await createRequest(patient.token, { bloodGroup: 'AB+' }); // A+ can give to AB+
    await createRequest(patient.token, { bloodGroup: 'O-' }); // A+ cannot give to O-
    const nearby = await request(app).get('/api/donor/nearby-requests')
      .set('Authorization', `Bearer ${donor.token}`);
    expect(nearby.body.data).toHaveLength(1);
    expect(nearby.body.data[0].bloodGroup).toBe('AB+');
  });
});

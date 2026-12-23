/**
 * BloodBridge DEMO seed — all data below is fictional demo data for local
 * development only. Demo password for every seeded account: Demo@1234
 *
 *   donor@bloodbridge.demo      DONOR      (O+, verified, Ahmedabad)
 *   patient@bloodbridge.demo    PATIENT
 *   hospital@bloodbridge.demo   HOSPITAL   (verified)
 *   bloodbank@bloodbridge.demo  BLOOD_BANK (verified)
 *   admin@bloodbridge.demo      ADMIN
 *
 * Re-running the seed wipes and recreates the demo dataset.
 * Run: npm run db:seed
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const DEMO_PASSWORD = 'Demo@1234';

const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const yearsAgo = (years: number) => new Date(Date.now() - years * 365.25 * 24 * 60 * 60 * 1000);

async function main() {
  // Wipe in FK-safe order (children first).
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

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const base = { passwordHash, verified: true, isActive: true };

  const admin = await prisma.user.create({
    data: { ...base, name: 'Demo Admin', email: 'admin@bloodbridge.demo', phone: '+919000000001', role: 'ADMIN', city: 'Ahmedabad' },
  });
  const donor = await prisma.user.create({
    data: {
      ...base, name: 'Demo Donor', email: 'donor@bloodbridge.demo', phone: '+919000000002',
      role: 'DONOR', bloodGroup: 'O+', city: 'Ahmedabad', address: 'Navrangpura, Ahmedabad (demo)',
      lat: 23.0225, lng: 72.5714, dateOfBirth: yearsAgo(28), weightKg: 72,
      available: true, lastDonationDate: daysFromNow(-140),
    },
  });
  const patient = await prisma.user.create({
    data: {
      ...base, name: 'Demo Patient', email: 'patient@bloodbridge.demo', phone: '+919000000003',
      role: 'PATIENT', bloodGroup: 'A+', city: 'Ahmedabad', lat: 23.03, lng: 72.58,
    },
  });
  const hospital = await prisma.user.create({
    data: {
      ...base, name: 'Demo Hospital Admin', email: 'hospital@bloodbridge.demo', phone: '+919000000004',
      role: 'HOSPITAL', organizationName: 'CityCare Hospital (Demo)', city: 'Ahmedabad',
      address: 'SG Highway, Ahmedabad (demo)', lat: 23.0395, lng: 72.5119,
    },
  });
  const bloodBank = await prisma.user.create({
    data: {
      ...base, name: 'Demo Blood Bank Admin', email: 'bloodbank@bloodbridge.demo', phone: '+919000000005',
      role: 'BLOOD_BANK', organizationName: 'Ahmedabad Central Blood Bank (Demo)', city: 'Ahmedabad',
      address: 'Paldi, Ahmedabad (demo)', lat: 23.012, lng: 72.565,
    },
  });

  // Two more hospitals and two more blood banks (3 of each in total, incl. demo).
  const hospital2 = await prisma.user.create({
    data: { ...base, name: 'Sunrise Hospital Admin', email: 'hospital2@bloodbridge.demo', phone: '+919000000006', role: 'HOSPITAL', organizationName: 'Sunrise Multispeciality Hospital (Demo)', city: 'Surat', address: 'Adajan, Surat (demo)', lat: 21.1959, lng: 72.7933 },
  });
  const hospital3 = await prisma.user.create({
    data: { ...base, verified: false, name: 'Hope Hospital Admin', email: 'hospital3@bloodbridge.demo', phone: '+919000000007', role: 'HOSPITAL', organizationName: 'Hope General Hospital (Demo)', city: 'Vadodara', address: 'Alkapuri, Vadodara (demo)', lat: 22.3072, lng: 73.1812 },
  });
  const bank2 = await prisma.user.create({
    data: { ...base, name: 'LifeLine Blood Bank Admin', email: 'bloodbank2@bloodbridge.demo', phone: '+919000000008', role: 'BLOOD_BANK', organizationName: 'LifeLine Blood Bank (Demo)', city: 'Surat', address: 'Vesu, Surat (demo)', lat: 21.1417, lng: 72.77 },
  });
  const bank3 = await prisma.user.create({
    data: { ...base, name: 'RedCross Style Blood Centre Admin', email: 'bloodbank3@bloodbridge.demo', phone: '+919000000009', role: 'BLOOD_BANK', organizationName: 'Seva Blood Centre (Demo)', city: 'Vadodara', address: 'Sayajigunj, Vadodara (demo)', lat: 22.31, lng: 73.19 },
  });

  // ~12 extra demo donors across groups/cities. A couple are unavailable or
  // recently donated so eligibility filtering is visible in the demo.
  const extraDonors: Array<Record<string, unknown>> = [
    ['Aarav Patel', 'O-', 'Ahmedabad', 23.025, 72.575, true, -200, true],
    ['Priya Shah', 'A+', 'Ahmedabad', 23.04, 72.53, true, -120, true],
    ['Rohan Mehta', 'B+', 'Ahmedabad', 23.01, 72.6, true, -95, true],
    ['Sneha Desai', 'AB+', 'Ahmedabad', 23.06, 72.56, true, null, false],
    ['Karan Joshi', 'O+', 'Gandhinagar', 23.2232, 72.65, true, -160, true],
    ['Meera Nair', 'A-', 'Surat', 21.1702, 72.8311, true, -110, true],
    ['Vikram Singh', 'B-', 'Vadodara', 22.3072, 73.1812, true, -300, true],
    ['Ananya Rao', 'AB-', 'Ahmedabad', 23.033, 72.585, true, -100, true],
    ['Dev Patel', 'O-', 'Surat', 21.19, 72.79, false, -180, true], // unavailable
    ['Isha Kapoor', 'A+', 'Ahmedabad', 23.015, 72.545, true, -30, true], // donated 30d ago: ineligible
    ['Arjun Malhotra', 'B+', 'Rajkot', 22.3039, 70.8022, true, -150, true],
    ['Kavya Reddy', 'O+', 'Ahmedabad', 23.045, 72.59, true, -400, true],
  ].map(([name, bloodGroup, city, lat, lng, available, lastDonationDays, verified], i) => ({
    name, bloodGroup, city, lat, lng, available, verified,
    email: `donor${i + 2}@bloodbridge.demo`,
    phone: `+9190000001${String(i).padStart(2, '0')}`,
    role: 'DONOR',
    dateOfBirth: yearsAgo(24 + i),
    weightKg: 58 + i * 2,
    lastDonationDate: lastDonationDays === null ? null : daysFromNow(lastDonationDays as number),
  }));
  const donors = [donor];
  for (const d of extraDonors) {
    donors.push(await prisma.user.create({ data: { ...base, verified: true, ...d } as never }));
  }

  // Inventory across groups/components for each blood bank. Some lots expire
  // soon (alerts demo); no expired lot is seeded as usable stock.
  const groups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  const banks = [bloodBank, bank2, bank3];
  for (const [bankIdx, bank] of banks.entries()) {
    for (const [gi, bloodGroup] of groups.entries()) {
      await prisma.inventory.create({
        data: {
          organizationId: bank.id, bloodGroup, component: 'WHOLE_BLOOD',
          units: 4 + ((gi * 3 + bankIdx * 2) % 14),
          expiryDate: daysFromNow(gi % 4 === 0 ? 4 : 18 + gi * 2), // some expiring < 7d
        },
      });
      await prisma.inventory.create({
        data: {
          organizationId: bank.id, bloodGroup, component: gi % 2 === 0 ? 'RBC' : 'PLASMA',
          units: 2 + ((gi + bankIdx) % 8),
          expiryDate: daysFromNow(12 + gi * 3),
        },
      });
    }
    await prisma.inventory.create({
      data: { organizationId: bank.id, bloodGroup: 'O+', component: 'PLATELETS', units: 3, expiryDate: daysFromNow(3) },
    });
    await prisma.inventory.create({
      data: { organizationId: bank.id, bloodGroup: 'AB-', component: 'RBC', units: 2, expiryDate: daysFromNow(25) },
    }); // low stock (<5) alert demo
  }

  // Requests in varied statuses.
  const openCritical = await prisma.bloodRequest.create({
    data: {
      requesterId: hospital.id, patientName: 'Demo Patient One', bloodGroup: 'O+', component: 'WHOLE_BLOOD',
      unitsNeeded: 3, unitsFulfilled: 0, urgency: 'CRITICAL', hospitalName: 'CityCare Hospital (Demo)',
      city: 'Ahmedabad', lat: 23.0395, lng: 72.5119, neededBy: daysFromNow(1), status: 'OPEN',
      notes: 'Demo request: surgery scheduled tomorrow.',
    },
  });
  const matched = await prisma.bloodRequest.create({
    data: {
      requesterId: patient.id, patientName: 'Demo Patient Two', bloodGroup: 'A+', component: 'RBC',
      unitsNeeded: 2, unitsFulfilled: 0, urgency: 'HIGH', hospitalName: 'CityCare Hospital (Demo)',
      city: 'Ahmedabad', lat: 23.03, lng: 72.58, neededBy: daysFromNow(3), status: 'MATCHED',
      notes: 'Demo request.',
    },
  });
  const fulfilled = await prisma.bloodRequest.create({
    data: {
      requesterId: hospital2.id, patientName: 'Demo Patient Three', bloodGroup: 'B+', component: 'WHOLE_BLOOD',
      unitsNeeded: 1, unitsFulfilled: 1, urgency: 'MEDIUM', hospitalName: 'Sunrise Multispeciality Hospital (Demo)',
      city: 'Surat', lat: 21.1959, lng: 72.7933, neededBy: daysFromNow(-2), status: 'FULFILLED',
      notes: 'Demo fulfilled request.',
    },
  });
  await prisma.bloodRequest.create({
    data: {
      requesterId: patient.id, patientName: 'Demo Patient Four', bloodGroup: 'AB-', component: 'PLASMA',
      unitsNeeded: 2, unitsFulfilled: 0, urgency: 'LOW', hospitalName: 'Hope General Hospital (Demo)',
      city: 'Vadodara', lat: 22.3072, lng: 73.1812, neededBy: daysFromNow(10), status: 'OPEN',
      notes: 'Demo request.',
    },
  });

  // Matches + a pending response for the matched request; donation for fulfilled.
  const aPlusDonor = donors.find((d) => d.bloodGroup === 'A+' && d.available) ?? donor;
  await prisma.match.createMany({
    data: [
      { requestId: openCritical.id, donorId: donor.id, distanceKm: 6.4, score: 82.1, status: 'NOTIFIED' },
      { requestId: matched.id, donorId: aPlusDonor.id, distanceKm: 4.2, score: 88.7, status: 'RESPONDED' },
    ],
  });
  await prisma.requestResponse.create({
    data: { requestId: matched.id, donorId: aPlusDonor.id, message: 'I can donate tomorrow morning (demo).', status: 'PENDING' },
  });
  await prisma.donation.createMany({
    data: [
      { donorId: donors[3].id, organizationId: bank2.id, requestId: fulfilled.id, bloodGroup: 'B+', component: 'WHOLE_BLOOD', units: 1, donatedAt: daysFromNow(-2) },
      { donorId: donor.id, organizationId: bloodBank.id, bloodGroup: 'O+', component: 'WHOLE_BLOOD', units: 1, donatedAt: daysFromNow(-140) },
      { donorId: donors[1].id, organizationId: bloodBank.id, bloodGroup: 'O-', component: 'RBC', units: 1, donatedAt: daysFromNow(-200) },
      { donorId: donors[6].id, organizationId: bank3.id, bloodGroup: 'B-', component: 'WHOLE_BLOOD', units: 1, donatedAt: daysFromNow(-45) },
    ],
  });

  await prisma.appointment.create({
    data: { userId: donor.id, organizationId: bloodBank.id, date: daysFromNow(5), timeSlot: '10:00-11:00', notes: 'Demo appointment', status: 'CONFIRMED' },
  });

  await prisma.notification.createMany({
    data: [
      { userId: donor.id, type: 'BLOOD_REQUEST_MATCH', title: 'Blood needed near you', message: 'O+ whole blood needed at CityCare Hospital (Demo), Ahmedabad (CRITICAL urgency). Potential match only.', relatedId: openCritical.id },
      { userId: patient.id, type: 'REQUEST_RESPONSE', title: 'A donor responded to your request', message: 'A compatible donor offered to help with your A+ request (demo).', relatedId: matched.id },
      { userId: admin.id, type: 'SYSTEM', title: 'Welcome to BloodBridge (demo)', message: 'Demo data seeded. One hospital is awaiting verification.' },
    ],
  });

  await prisma.auditLog.create({
    data: { actorId: admin.id, action: 'SEED', entity: 'System', details: JSON.stringify({ demo: true }) },
  });

  console.log('BloodBridge demo seed complete.');
  console.log(`Demo accounts (password ${DEMO_PASSWORD}):`);
  for (const email of ['donor@bloodbridge.demo', 'patient@bloodbridge.demo', 'hospital@bloodbridge.demo', 'bloodbank@bloodbridge.demo', 'admin@bloodbridge.demo']) {
    console.log(`  ${email}`);
  }
  console.log(`Seeded ${donors.length} donors, 3 hospitals, 3 blood banks, inventory, requests, donations.`);
  void hospital3;
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

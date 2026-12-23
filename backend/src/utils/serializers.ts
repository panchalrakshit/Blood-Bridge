import type { BloodRequest, User } from '@prisma/client';

/** Public/self view of a user. Never includes passwordHash. */
export function serializeUser(u: User) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    bloodGroup: u.bloodGroup,
    city: u.city,
    address: u.address,
    lat: u.lat,
    lng: u.lng,
    dateOfBirth: u.dateOfBirth,
    weightKg: u.weightKg,
    organizationName: u.organizationName,
    verified: u.verified,
    available: u.available,
    isActive: u.isActive,
    lastDonationDate: u.lastDonationDate,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

export function serializeRequest(
  r: BloodRequest & { requester?: Pick<User, 'name'> | null; _count?: { matches: number } },
  extra: { matchCount?: number; myResponse?: unknown } = {},
) {
  return {
    id: r.id,
    requesterId: r.requesterId,
    requesterName: r.requester?.name ?? null,
    patientName: r.patientName,
    bloodGroup: r.bloodGroup,
    component: r.component,
    unitsNeeded: r.unitsNeeded,
    unitsFulfilled: r.unitsFulfilled,
    urgency: r.urgency,
    hospitalName: r.hospitalName,
    city: r.city,
    lat: r.lat,
    lng: r.lng,
    neededBy: r.neededBy,
    status: r.status,
    notes: r.notes,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    matchCount: extra.matchCount ?? r._count?.matches ?? 0,
    ...(extra.myResponse !== undefined ? { myResponse: extra.myResponse } : {}),
  };
}

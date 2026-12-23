import type { BloodRequest, User } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { emitToUser } from '../lib/socket';
import { notify } from './notify';
import type { BloodGroup } from '../constants';

/**
 * Matching engine.
 *
 * DISCLAIMER: This produces *potential* matches only, using the standard
 * red-blood-cell (RBC) ABO/Rh compatibility matrix and simple eligibility
 * heuristics. It is NOT a clinical decision. Component-specific rules
 * (plasma/platelets differ), antibody screening and laboratory cross-matching
 * must always be confirmed by qualified clinical professionals before any
 * transfusion.
 */

/** Recipient groups each donor group can give RBC/whole blood to. O- is the universal donor; AB+ the universal recipient. */
export const DONOR_TO_RECIPIENTS: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+'],
};

export function isCompatible(donorGroup: string | null | undefined, recipientGroup: string): boolean {
  if (!donorGroup) return false;
  const recipients = DONOR_TO_RECIPIENTS[donorGroup as BloodGroup];
  return !!recipients && recipients.includes(recipientGroup as BloodGroup);
}

/** Donor groups compatible with a recipient group (inverse of the matrix). */
export function compatibleDonorGroups(recipientGroup: string): BloodGroup[] {
  return (Object.keys(DONOR_TO_RECIPIENTS) as BloodGroup[]).filter((d) =>
    DONOR_TO_RECIPIENTS[d].includes(recipientGroup as BloodGroup),
  );
}

export const MIN_DONATION_INTERVAL_DAYS = 90;

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
}

/**
 * Eligibility heuristics: available, active donor; age 18-65 if DOB known;
 * weight >= 50 kg if known; last donation >= 90 days ago if known.
 * Unknown fields do not disqualify (they are confirmed clinically).
 */
export function checkEligibility(
  donor: Pick<User, 'role' | 'available' | 'isActive' | 'dateOfBirth' | 'weightKg' | 'lastDonationDate'>,
  now: Date = new Date(),
): EligibilityResult {
  const reasons: string[] = [];
  if (donor.role !== 'DONOR') reasons.push('Only donors can donate');
  if (!donor.isActive) reasons.push('Account is inactive');
  if (!donor.available) reasons.push('Donor is marked unavailable');
  if (donor.dateOfBirth) {
    const ageMs = now.getTime() - new Date(donor.dateOfBirth).getTime();
    const ageYears = ageMs / (365.25 * 24 * 60 * 60 * 1000);
    if (ageYears < 18) reasons.push('Donor must be at least 18 years old');
    if (ageYears > 65) reasons.push('Donor must be at most 65 years old');
  }
  if (donor.weightKg != null && donor.weightKg < 50) {
    reasons.push('Donor must weigh at least 50 kg');
  }
  if (donor.lastDonationDate) {
    const days = (now.getTime() - new Date(donor.lastDonationDate).getTime()) / (24 * 60 * 60 * 1000);
    if (days < MIN_DONATION_INTERVAL_DAYS) {
      reasons.push(
        `At least ${MIN_DONATION_INTERVAL_DAYS} days must pass between donations (${Math.floor(days)} days so far)`,
      );
    }
  }
  return { eligible: reasons.length === 0, reasons };
}

export function haversineKm(
  lat1: number | null | undefined,
  lng1: number | null | undefined,
  lat2: number | null | undefined,
  lng2: number | null | undefined,
): number | null {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

const URGENCY_WEIGHT: Record<string, number> = { LOW: 0, MEDIUM: 5, HIGH: 10, CRITICAL: 20 };

/**
 * Score a potential match (higher is better): exact group match and verified
 * donors are preferred, nearer donors rank higher, urgency lifts all scores
 * for the request. Distance unknown = neutral penalty.
 */
export function scoreMatch(
  donor: Pick<User, 'bloodGroup' | 'verified'>,
  request: Pick<BloodRequest, 'bloodGroup' | 'urgency'>,
  distanceKm: number | null,
): number {
  let score = 50;
  if (donor.bloodGroup === request.bloodGroup) score += 20;
  if (donor.verified) score += 10;
  score += URGENCY_WEIGHT[request.urgency] ?? 0;
  score -= distanceKm == null ? 10 : Math.min(distanceKm, 100) * 0.3;
  return Math.round(score * 10) / 10;
}

export interface RankedMatch {
  donor: User;
  distanceKm: number | null;
  score: number;
}

/** Find, rank, persist and notify potential donor matches for a request. */
export async function runMatching(request: BloodRequest, limit = 50): Promise<RankedMatch[]> {
  const donorGroups = compatibleDonorGroups(request.bloodGroup);
  const candidates = await prisma.user.findMany({
    where: {
      role: 'DONOR',
      isActive: true,
      available: true,
      bloodGroup: { in: donorGroups },
      id: { not: request.requesterId },
    },
  });

  const ranked: RankedMatch[] = candidates
    .filter((d) => checkEligibility(d).eligible)
    .map((donor) => {
      const distanceKm = haversineKm(donor.lat, donor.lng, request.lat, request.lng);
      return { donor, distanceKm, score: scoreMatch(donor, request, distanceKm) };
    })
    .sort((a, b) => b.score - a.score || (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9))
    .slice(0, limit);

  for (const m of ranked) {
    await prisma.match.upsert({
      where: { requestId_donorId: { requestId: request.id, donorId: m.donor.id } },
      create: {
        requestId: request.id,
        donorId: m.donor.id,
        distanceKm: m.distanceKm,
        score: m.score,
        status: 'NOTIFIED',
      },
      update: { distanceKm: m.distanceKm, score: m.score },
    });
    await notify(
      m.donor.id,
      'BLOOD_REQUEST_MATCH',
      'Blood needed near you',
      `${request.bloodGroup} ${request.component.replace('_', ' ').toLowerCase()} needed at ${request.hospitalName}, ${request.city} (${request.urgency} urgency). This is a potential match only; please respond if you can help.`,
      request.id,
    );
    emitToUser(m.donor.id, 'request:match', {
      requestId: request.id,
      bloodGroup: request.bloodGroup,
      urgency: request.urgency,
      city: request.city,
      distanceKm: m.distanceKm,
      score: m.score,
    });
  }
  return ranked;
}

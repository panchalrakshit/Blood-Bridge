import { prisma } from '../lib/prisma';
import { BLOOD_GROUPS, REQUEST_STATUSES } from '../constants';

export interface Analytics {
  requestsByStatus: { status: string; count: number }[];
  requestsByGroup: { bloodGroup: string; count: number }[];
  donationsByMonth: { month: string; count: number; units: number }[];
  inventoryByGroup: { bloodGroup: string; units: number }[];
}

/**
 * Analytics aggregates. Pass a scope to restrict to one organisation's own
 * requests (as requester) / inventory / collections; omit for platform-wide.
 * Always returns the full shape, tolerating empty data.
 */
export async function buildAnalytics(scopeUserId?: string): Promise<Analytics> {
  const requestWhere = scopeUserId ? { requesterId: scopeUserId } : {};
  const inventoryWhere = {
    ...(scopeUserId ? { organizationId: scopeUserId } : {}),
    expiryDate: { gt: new Date() },
    units: { gt: 0 },
  };
  const donationWhere = scopeUserId
    ? { OR: [{ organizationId: scopeUserId }, { donorId: scopeUserId }] }
    : {};

  const [byStatus, byGroup, donations, inventory] = await Promise.all([
    prisma.bloodRequest.groupBy({ by: ['status'], where: requestWhere, _count: { _all: true } }),
    prisma.bloodRequest.groupBy({ by: ['bloodGroup'], where: requestWhere, _count: { _all: true } }),
    prisma.donation.findMany({ where: donationWhere, select: { donatedAt: true, units: true } }),
    prisma.inventory.groupBy({ by: ['bloodGroup'], where: inventoryWhere, _sum: { units: true } }),
  ]);

  const statusMap = new Map(byStatus.map((r) => [r.status, r._count._all]));
  const groupMap = new Map(byGroup.map((r) => [r.bloodGroup, r._count._all]));
  const inventoryMap = new Map(inventory.map((r) => [r.bloodGroup, r._sum.units ?? 0]));

  const monthMap = new Map<string, { month: string; count: number; units: number }>();
  for (const d of donations) {
    const month = `${d.donatedAt.getFullYear()}-${String(d.donatedAt.getMonth() + 1).padStart(2, '0')}`;
    const entry = monthMap.get(month) ?? { month, count: 0, units: 0 };
    entry.count += 1;
    entry.units += d.units;
    monthMap.set(month, entry);
  }

  return {
    requestsByStatus: REQUEST_STATUSES.map((status) => ({ status, count: statusMap.get(status) ?? 0 })),
    requestsByGroup: BLOOD_GROUPS.map((bloodGroup) => ({ bloodGroup, count: groupMap.get(bloodGroup) ?? 0 })),
    donationsByMonth: [...monthMap.values()].sort((a, b) => a.month.localeCompare(b.month)),
    inventoryByGroup: BLOOD_GROUPS.map((bloodGroup) => ({
      bloodGroup,
      units: inventoryMap.get(bloodGroup) ?? 0,
    })),
  };
}

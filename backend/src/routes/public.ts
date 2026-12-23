import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ok } from '../utils/http';
import { asyncHandler } from '../middleware/validate';
import { BLOOD_GROUPS } from '../constants';

const router = Router();

router.get('/health', (_req, res) => ok(res, { status: 'ok' }));

router.get(
  '/public/stats',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const [donors, hospitals, bloodBanks, activeRequests, fulfilledRequests, inventory] =
      await Promise.all([
        prisma.user.count({ where: { role: 'DONOR', isActive: true } }),
        prisma.user.count({ where: { role: 'HOSPITAL', isActive: true } }),
        prisma.user.count({ where: { role: 'BLOOD_BANK', isActive: true } }),
        prisma.bloodRequest.count({ where: { status: { in: ['OPEN', 'MATCHED'] } } }),
        prisma.bloodRequest.count({ where: { status: 'FULFILLED' } }),
        prisma.inventory.aggregate({
          where: { expiryDate: { gt: now }, units: { gt: 0 } },
          _sum: { units: true },
        }),
      ]);
    return ok(res, {
      donors,
      hospitals,
      bloodBanks,
      activeRequests,
      fulfilledRequests,
      unitsAvailable: inventory._sum.units ?? 0,
    });
  }),
);

router.get(
  '/public/availability',
  asyncHandler(async (_req, res) => {
    const grouped = await prisma.inventory.groupBy({
      by: ['bloodGroup'],
      where: { expiryDate: { gt: new Date() }, units: { gt: 0 } },
      _sum: { units: true },
    });
    const byGroup = new Map(grouped.map((g) => [g.bloodGroup, g._sum.units ?? 0]));
    return ok(
      res,
      BLOOD_GROUPS.map((bloodGroup) => ({ bloodGroup, units: byGroup.get(bloodGroup) ?? 0 })),
    );
  }),
);

const orgQuery = z.object({ type: z.enum(['HOSPITAL', 'BLOOD_BANK']).optional() });

router.get(
  '/public/organizations',
  asyncHandler(async (req, res) => {
    const parsed = orgQuery.safeParse(req.query);
    const type = parsed.success ? parsed.data.type : undefined;
    const orgs = await prisma.user.findMany({
      where: { role: type ? type : { in: ['HOSPITAL', 'BLOOD_BANK'] }, isActive: true },
      orderBy: { createdAt: 'asc' },
    });
    return ok(
      res,
      orgs.map((o) => ({
        id: o.id,
        name: o.organizationName || o.name,
        type: o.role,
        city: o.city,
        address: o.address,
        lat: o.lat,
        lng: o.lng,
        verified: o.verified,
      })),
    );
  }),
);

export default router;

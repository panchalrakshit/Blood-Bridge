import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ApiError, ok } from '../utils/http';
import { asyncHandler, validateBody } from '../middleware/validate';
import { requireAuth, requireRole } from '../middleware/auth';
import { serializeRequest, serializeUser } from '../utils/serializers';
import { buildAnalytics } from '../services/analytics';
import { audit } from '../services/audit';
import { notify } from '../services/notify';
import { ROLES } from '../constants';

const router = Router();
router.use(requireAuth, requireRole('ADMIN'));

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const [totalUsers, donors, patients, hospitals, bloodBanks, totalRequests, openRequests,
      fulfilledRequests, totalDonations, inventory, pendingVerifications] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: 'DONOR' } }),
      prisma.user.count({ where: { role: 'PATIENT' } }),
      prisma.user.count({ where: { role: 'HOSPITAL' } }),
      prisma.user.count({ where: { role: 'BLOOD_BANK' } }),
      prisma.bloodRequest.count(),
      prisma.bloodRequest.count({ where: { status: { in: ['OPEN', 'MATCHED'] } } }),
      prisma.bloodRequest.count({ where: { status: 'FULFILLED' } }),
      prisma.donation.count(),
      prisma.inventory.aggregate({ where: { expiryDate: { gt: now }, units: { gt: 0 } }, _sum: { units: true } }),
      prisma.user.count({ where: { verified: false, role: { in: ['HOSPITAL', 'BLOOD_BANK', 'DONOR'] } } }),
    ]);
    return ok(res, {
      totalUsers, donors, patients, hospitals, bloodBanks,
      totalRequests, openRequests, activeRequests: openRequests, fulfilledRequests,
      totalDonations, unitsAvailable: inventory._sum.units ?? 0, pendingVerifications,
    });
  }),
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const role = typeof req.query.role === 'string' ? req.query.role : undefined;
    const users = await prisma.user.findMany({
      where: role ? { role } : {},
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    return ok(res, users.map(serializeUser));
  }),
);

const patchUserSchema = z.object({
  verified: z.boolean().optional(),
  role: z.enum(ROLES).optional(),
  isActive: z.boolean().optional(),
});

router.patch(
  '/users/:id',
  validateBody(patchUserSchema),
  asyncHandler(async (req, res) => {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) throw new ApiError(404, 'User not found', 'NOT_FOUND');
    const data = req.body as z.infer<typeof patchUserSchema>;
    const updated = await prisma.user.update({ where: { id: target.id }, data });
    const action =
      data.verified !== undefined && data.verified !== target.verified
        ? data.verified
          ? 'USER_VERIFIED'
          : 'USER_UNVERIFIED'
        : 'ADMIN_USER_UPDATE';
    await audit(req.user!.id, action, 'User', target.id, { ...data });
    if (data.verified === true && !target.verified) {
      await notify(target.id, 'ACCOUNT_VERIFIED', 'Your account is verified',
        'An admin has verified your BloodBridge account.');
    }
    return ok(res, serializeUser(updated));
  }),
);

router.get(
  '/requests',
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const requests = await prisma.bloodRequest.findMany({
      where: status ? { status } : {},
      include: { requester: { select: { name: true } }, _count: { select: { matches: true } } },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
    return ok(res, requests.map((r) => serializeRequest(r)));
  }),
);

router.get(
  '/audit-logs',
  asyncHandler(async (_req, res) => {
    const logs = await prisma.auditLog.findMany({
      include: { actor: { select: { id: true, name: true, email: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return ok(
      res,
      logs.map((l) => ({
        id: l.id,
        actorId: l.actorId,
        actorName: l.actor?.name ?? null,
        actorEmail: l.actor?.email ?? null,
        action: l.action,
        entity: l.entity,
        entityId: l.entityId,
        details: l.details ? safeParse(l.details) : null,
        createdAt: l.createdAt,
      })),
    );
  }),
);

function safeParse(s: string): unknown {
  try { return JSON.parse(s); } catch { return s; }
}

router.get(
  '/analytics',
  asyncHandler(async (_req, res) => ok(res, await buildAnalytics())),
);

export default router;

/** GET /api/analytics/overview — hospital/blood-bank own stats (admin: platform-wide). */
export const analyticsRouter = Router();
analyticsRouter.use(requireAuth, requireRole('HOSPITAL', 'BLOOD_BANK', 'ADMIN'));
analyticsRouter.get(
  '/overview',
  asyncHandler(async (req, res) =>
    ok(res, await buildAnalytics(req.user!.role === 'ADMIN' ? undefined : req.user!.id)),
  ),
);

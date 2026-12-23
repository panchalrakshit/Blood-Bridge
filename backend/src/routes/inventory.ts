import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ApiError, ok } from '../utils/http';
import { asyncHandler, validateBody } from '../middleware/validate';
import { requireAuth, requireRole } from '../middleware/auth';
import { notify } from '../services/notify';
import { audit } from '../services/audit';
import { BLOOD_GROUPS, COMPONENTS } from '../constants';

const router = Router();
router.use(requireAuth);

function serialize(i: {
  id: string; organizationId: string; bloodGroup: string; component: string;
  units: number; expiryDate: Date; createdAt: Date;
  organization?: { name: string; organizationName: string | null } | null;
}) {
  return {
    id: i.id,
    organizationId: i.organizationId,
    organizationName: i.organization ? i.organization.organizationName || i.organization.name : null,
    bloodGroup: i.bloodGroup,
    component: i.component,
    units: i.units,
    expiryDate: i.expiryDate,
    expired: i.expiryDate <= new Date(),
    createdAt: i.createdAt,
  };
}

const orgInclude = { organization: { select: { name: true, organizationName: true } } } as const;

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { bloodGroup, component, mine } = req.query as Record<string, string | undefined>;
    const items = await prisma.inventory.findMany({
      where: {
        ...(bloodGroup ? { bloodGroup } : {}),
        ...(component ? { component } : {}),
        ...(mine === 'true' ? { organizationId: req.user!.id } : {}),
      },
      include: orgInclude,
      orderBy: [{ bloodGroup: 'asc' }, { expiryDate: 'asc' }],
    });
    return ok(res, items.map(serialize));
  }),
);

const createSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS),
  component: z.enum(COMPONENTS).default('WHOLE_BLOOD'),
  units: z.number().int().min(0).max(10000),
  expiryDate: z.coerce.date(),
});

router.post(
  '/',
  requireRole('BLOOD_BANK', 'ADMIN'),
  validateBody(createSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createSchema>;
    const item = await prisma.inventory.create({
      data: { ...body, organizationId: req.user!.id },
      include: orgInclude,
    });
    return ok(res, serialize(item), 201);
  }),
);

const issueSchema = z.object({
  requestId: z.string().optional(),
  bloodGroup: z.enum(BLOOD_GROUPS),
  component: z.enum(COMPONENTS).default('WHOLE_BLOOD'),
  units: z.number().int().min(1).max(10000),
});

function isBusyError(err: unknown): boolean {
  const msg = String((err as Error)?.message || err).toLowerCase();
  const code = (err as { code?: string })?.code;
  return (
    code === 'P2034' ||
    msg.includes('database is locked') ||
    msg.includes('database table is locked') ||
    msg.includes('write conflict') ||
    msg.includes('deadlock')
  );
}

/**
 * Issue units FIFO (earliest expiry first), non-expired only.
 *
 * Concurrency safety: everything runs in one Prisma transaction and each lot
 * is decremented with a conditional update (units >= take), so two parallel
 * issues can never drive a lot negative or double-allocate the same unit.
 * SQLite serialises writers; a busy/locked transaction is retried a few
 * times and then re-evaluates availability (the loser gets a clean 409).
 */
router.post(
  '/issue',
  requireRole('BLOOD_BANK', 'ADMIN'),
  validateBody(issueSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof issueSchema>;
    const orgId = req.user!.id;
    let lastErr: unknown;
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        const result = await prisma.$transaction(
          async (tx) => {
            const now = new Date();
            let request = null;
            if (body.requestId) {
              request = await tx.bloodRequest.findUnique({ where: { id: body.requestId } });
              if (!request) throw new ApiError(404, 'Request not found', 'NOT_FOUND');
              if (['CANCELLED', 'FULFILLED', 'EXPIRED'].includes(request.status)) {
                throw new ApiError(409, `Request is ${request.status.toLowerCase()}`, 'CONFLICT');
              }
            }
            const lots = await tx.inventory.findMany({
              where: {
                organizationId: orgId,
                bloodGroup: body.bloodGroup,
                component: body.component,
                units: { gt: 0 },
                expiryDate: { gt: now }, // expired lots are never issued
              },
              orderBy: { expiryDate: 'asc' }, // FIFO
            });
            const available = lots.reduce((sum, l) => sum + l.units, 0);
            if (available < body.units) {
              throw new ApiError(
                409,
                `Insufficient non-expired ${body.bloodGroup} ${body.component} units: ${available} available, ${body.units} requested`,
                'INSUFFICIENT_STOCK',
              );
            }
            let remaining = body.units;
            for (const lot of lots) {
              if (remaining <= 0) break;
              const take = Math.min(lot.units, remaining);
              const updated = await tx.inventory.updateMany({
                where: { id: lot.id, units: { gte: take }, expiryDate: { gt: now } },
                data: { units: { decrement: take } },
              });
              if (updated.count !== 1) {
                throw new ApiError(409, 'Inventory changed concurrently; please retry', 'CONFLICT');
              }
              remaining -= take;
            }
            const dispatch = await tx.dispatch.create({
              data: {
                organizationId: orgId,
                requestId: body.requestId ?? null,
                bloodGroup: body.bloodGroup,
                component: body.component,
                units: body.units,
              },
            });
            let updatedRequest = null;
            if (request) {
              const unitsFulfilled = Math.min(request.unitsNeeded, request.unitsFulfilled + body.units);
              updatedRequest = await tx.bloodRequest.update({
                where: { id: request.id },
                data: {
                  unitsFulfilled,
                  status: unitsFulfilled >= request.unitsNeeded ? 'FULFILLED' : 'MATCHED',
                },
              });
            }
            return { dispatch, updatedRequest };
          },
          { timeout: 15000 },
        );

        await audit(orgId, 'INVENTORY_ISSUE', 'Dispatch', result.dispatch.id, {
          bloodGroup: body.bloodGroup,
          component: body.component,
          units: body.units,
          requestId: body.requestId ?? null,
        });
        if (result.updatedRequest?.status === 'FULFILLED') {
          await audit(orgId, 'REQUEST_FULFILLED', 'BloodRequest', result.updatedRequest.id, {
            via: 'inventory-issue',
          });
          await notify(
            result.updatedRequest.requesterId,
            'REQUEST_FULFILLED',
            'Your blood request is fulfilled',
            `${body.units} unit(s) of ${body.bloodGroup} were dispatched and your request is now fulfilled.`,
            result.updatedRequest.id,
          );
        }
        return ok(res, { dispatch: result.dispatch, request: result.updatedRequest }, 201);
      } catch (err) {
        lastErr = err;
        if (err instanceof ApiError) throw err;
        if (isBusyError(err) && attempt < 5) {
          await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
          continue;
        }
        throw err;
      }
    }
    throw lastErr;
  }),
);

router.get(
  '/dispatches',
  asyncHandler(async (req, res) => {
    const dispatches = await prisma.dispatch.findMany({
      where: req.user!.role === 'ADMIN' ? {} : { organizationId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return ok(res, dispatches);
  }),
);

router.get(
  '/alerts',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const in7Days = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const items = await prisma.inventory.findMany({
      where: {
        ...(req.user!.role === 'ADMIN' ? {} : { organizationId: req.user!.id }),
        units: { gt: 0 },
        OR: [{ units: { lt: 5 } }, { expiryDate: { lte: in7Days } }],
      },
      include: orgInclude,
      orderBy: { expiryDate: 'asc' },
    });
    return ok(
      res,
      items.map((i) => ({
        ...serialize(i),
        alertType: i.expiryDate <= now ? 'EXPIRED' : i.expiryDate <= in7Days ? 'EXPIRING_SOON' : 'LOW_STOCK',
        lowStock: i.units < 5,
        expiringSoon: i.expiryDate > now && i.expiryDate <= in7Days,
      })),
    );
  }),
);

const patchSchema = z.object({
  units: z.number().int().min(0).max(10000).optional(),
  expiryDate: z.coerce.date().optional(),
});

router.patch(
  '/:id',
  requireRole('BLOOD_BANK', 'ADMIN'),
  validateBody(patchSchema),
  asyncHandler(async (req, res) => {
    const item = await prisma.inventory.findUnique({ where: { id: req.params.id } });
    if (!item) throw new ApiError(404, 'Inventory item not found', 'NOT_FOUND');
    if (item.organizationId !== req.user!.id && req.user!.role !== 'ADMIN') {
      throw new ApiError(403, 'This inventory belongs to another organisation', 'FORBIDDEN');
    }
    const updated = await prisma.inventory.update({
      where: { id: item.id },
      data: req.body as z.infer<typeof patchSchema>,
      include: orgInclude,
    });
    return ok(res, serialize(updated));
  }),
);

export default router;

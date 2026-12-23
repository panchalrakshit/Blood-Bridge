import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { ok } from '../utils/http';
import { asyncHandler } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

/** Donors see their own history; hospitals/blood banks see their collections; admin sees all. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const where =
      user.role === 'ADMIN'
        ? {}
        : user.role === 'HOSPITAL' || user.role === 'BLOOD_BANK'
          ? { OR: [{ organizationId: user.id }, { donorId: user.id }] }
          : { donorId: user.id };
    const donations = await prisma.donation.findMany({
      where,
      include: {
        donor: { select: { id: true, name: true, bloodGroup: true } },
        organization: { select: { id: true, name: true, organizationName: true } },
      },
      orderBy: { donatedAt: 'desc' },
      take: 200,
    });
    return ok(
      res,
      donations.map((d) => ({
        id: d.id,
        donorId: d.donorId,
        donorName: d.donor?.name ?? null,
        organizationId: d.organizationId,
        organizationName: d.organization
          ? d.organization.organizationName || d.organization.name
          : null,
        requestId: d.requestId,
        bloodGroup: d.bloodGroup,
        component: d.component,
        units: d.units,
        donatedAt: d.donatedAt,
        createdAt: d.createdAt,
      })),
    );
  }),
);

export default router;

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ok } from '../utils/http';
import { asyncHandler, validateBody } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';
import { serializeUser } from '../utils/serializers';
import { BLOOD_GROUPS } from '../constants';

const router = Router();

const profileSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  phone: z.string().min(7).max(20).optional(),
  city: z.string().max(100).nullable().optional(),
  address: z.string().max(300).nullable().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  bloodGroup: z.enum(BLOOD_GROUPS).nullable().optional(),
  available: z.boolean().optional(),
  weightKg: z.number().min(20).max(400).nullable().optional(),
  lastDonationDate: z.coerce.date().nullable().optional(),
  organizationName: z.string().max(200).nullable().optional(),
});

router.patch(
  '/',
  requireAuth,
  validateBody(profileSchema),
  asyncHandler(async (req, res) => {
    const data = req.body as z.infer<typeof profileSchema>;
    const user = await prisma.user.update({ where: { id: req.user!.id }, data });
    return ok(res, serializeUser(user));
  }),
);

export default router;

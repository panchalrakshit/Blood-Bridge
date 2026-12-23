import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ApiError, ok } from '../utils/http';
import { asyncHandler, validateBody } from '../middleware/validate';
import { requireAuth, requireRole } from '../middleware/auth';
import { notify } from '../services/notify';
import { APPOINTMENT_STATUSES } from '../constants';

const router = Router();
router.use(requireAuth);

function serialize(a: {
  id: string; userId: string; organizationId: string; date: Date; timeSlot: string;
  notes: string | null; status: string; createdAt: Date;
  user?: { name: string } | null; organization?: { name: string; organizationName: string | null } | null;
}) {
  return {
    id: a.id,
    userId: a.userId,
    userName: a.user?.name ?? null,
    organizationId: a.organizationId,
    organizationName: a.organization ? a.organization.organizationName || a.organization.name : null,
    date: a.date,
    timeSlot: a.timeSlot,
    notes: a.notes,
    status: a.status,
    createdAt: a.createdAt,
  };
}

const include = {
  user: { select: { name: true } },
  organization: { select: { name: true, organizationName: true } },
} as const;

// Org side — must be registered before any '/:id' style route.
router.get(
  '/incoming',
  requireRole('HOSPITAL', 'BLOOD_BANK', 'ADMIN'),
  asyncHandler(async (req, res) => {
    const appointments = await prisma.appointment.findMany({
      where: req.user!.role === 'ADMIN' ? {} : { organizationId: req.user!.id },
      include,
      orderBy: { date: 'asc' },
    });
    return ok(res, appointments.map(serialize));
  }),
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const appointments = await prisma.appointment.findMany({
      where: { userId: req.user!.id },
      include,
      orderBy: { date: 'asc' },
    });
    return ok(res, appointments.map(serialize));
  }),
);

const createSchema = z.object({
  organizationId: z.string().min(1),
  date: z.coerce.date(),
  timeSlot: z.string().min(1).max(50),
  notes: z.string().max(500).optional(),
});

router.post(
  '/',
  validateBody(createSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createSchema>;
    const org = await prisma.user.findUnique({ where: { id: body.organizationId } });
    if (!org || !['HOSPITAL', 'BLOOD_BANK'].includes(org.role)) {
      throw new ApiError(404, 'Organisation not found', 'NOT_FOUND');
    }
    const appointment = await prisma.appointment.create({
      data: { ...body, userId: req.user!.id, status: 'PENDING' },
      include,
    });
    await notify(
      org.id,
      'APPOINTMENT_BOOKED',
      'New donation appointment',
      `${req.user!.name} booked an appointment on ${body.date.toDateString()} (${body.timeSlot}).`,
      appointment.id,
    );
    return ok(res, serialize(appointment), 201);
  }),
);

router.patch(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const appointment = await prisma.appointment.findUnique({ where: { id: req.params.id } });
    if (!appointment) throw new ApiError(404, 'Appointment not found', 'NOT_FOUND');
    const isOwner = appointment.userId === req.user!.id;
    const isOrg = appointment.organizationId === req.user!.id;
    if (!isOwner && !isOrg && req.user!.role !== 'ADMIN') {
      throw new ApiError(403, 'You cannot cancel this appointment', 'FORBIDDEN');
    }
    if (appointment.status === 'CANCELLED') throw new ApiError(409, 'Appointment already cancelled', 'CONFLICT');
    const updated = await prisma.appointment.update({
      where: { id: appointment.id },
      data: { status: 'CANCELLED' },
      include,
    });
    await notify(
      isOwner ? appointment.organizationId : appointment.userId,
      'APPOINTMENT_CANCELLED',
      'Appointment cancelled',
      `The appointment on ${appointment.date.toDateString()} (${appointment.timeSlot}) was cancelled.`,
      appointment.id,
    );
    return ok(res, serialize(updated));
  }),
);

const patchSchema = z.object({ status: z.enum(APPOINTMENT_STATUSES) });

router.patch(
  '/:id',
  requireRole('HOSPITAL', 'BLOOD_BANK', 'ADMIN'),
  validateBody(patchSchema),
  asyncHandler(async (req, res) => {
    const appointment = await prisma.appointment.findUnique({ where: { id: req.params.id } });
    if (!appointment) throw new ApiError(404, 'Appointment not found', 'NOT_FOUND');
    if (appointment.organizationId !== req.user!.id && req.user!.role !== 'ADMIN') {
      throw new ApiError(403, 'This appointment belongs to another organisation', 'FORBIDDEN');
    }
    const { status } = req.body as z.infer<typeof patchSchema>;
    const updated = await prisma.appointment.update({ where: { id: appointment.id }, data: { status }, include });
    await notify(
      appointment.userId,
      'APPOINTMENT_UPDATE',
      'Appointment update',
      `Your appointment on ${appointment.date.toDateString()} (${appointment.timeSlot}) is now ${status.toLowerCase()}.`,
      appointment.id,
    );
    return ok(res, serialize(updated));
  }),
);

export default router;

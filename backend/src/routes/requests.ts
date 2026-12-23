import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ApiError, ok } from '../utils/http';
import { asyncHandler, validateBody } from '../middleware/validate';
import { requireAuth, requireRole } from '../middleware/auth';
import { serializeRequest } from '../utils/serializers';
import { checkEligibility, haversineKm, isCompatible, runMatching } from '../services/matching';
import { notify } from '../services/notify';
import { audit } from '../services/audit';
import { BLOOD_GROUPS, COMPONENTS, REQUEST_STATUSES, URGENCIES } from '../constants';

const router = Router();
router.use(requireAuth);

const listQuery = z.object({
  status: z.enum(REQUEST_STATUSES).optional(),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  mine: z
    .union([z.literal('true'), z.literal('false'), z.boolean()])
    .optional()
    .transform((v) => v === true || v === 'true'),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = listQuery.safeParse(req.query);
    const { status, bloodGroup, mine } = q.success ? q.data : { mine: false };
    const requests = await prisma.bloodRequest.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(bloodGroup ? { bloodGroup } : {}),
        ...(mine ? { requesterId: req.user!.id } : {}),
      },
      include: { requester: { select: { name: true } }, _count: { select: { matches: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    let myResponses = new Map<string, unknown>();
    if (req.user!.role === 'DONOR' && requests.length) {
      const responses = await prisma.requestResponse.findMany({
        where: { donorId: req.user!.id, requestId: { in: requests.map((r) => r.id) } },
      });
      myResponses = new Map(responses.map((r) => [r.requestId, r]));
    }
    return ok(
      res,
      requests.map((r) =>
        serializeRequest(r, {
          myResponse: req.user!.role === 'DONOR' ? (myResponses.get(r.id) ?? null) : undefined,
        }),
      ),
    );
  }),
);

const createSchema = z.object({
  patientName: z.string().min(2).max(120),
  bloodGroup: z.enum(BLOOD_GROUPS),
  component: z.enum(COMPONENTS).default('WHOLE_BLOOD'),
  unitsNeeded: z.number().int().min(1).max(50),
  urgency: z.enum(URGENCIES).default('MEDIUM'),
  hospitalName: z.string().min(2).max(200),
  city: z.string().min(2).max(100),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  neededBy: z.coerce.date(),
  notes: z.string().max(1000).optional(),
});

router.post(
  '/',
  requireRole('PATIENT', 'HOSPITAL', 'ADMIN'),
  validateBody(createSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof createSchema>;
    const request = await prisma.bloodRequest.create({
      data: { ...body, requesterId: req.user!.id, status: 'OPEN' },
      include: { requester: { select: { name: true } } },
    });
    // Matching + notifications (potential matches only — see matching.ts disclaimer).
    const matches = await runMatching(request);
    return ok(res, { ...serializeRequest(request, { matchCount: matches.length }) }, 201);
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const request = await prisma.bloodRequest.findUnique({
      where: { id: req.params.id },
      include: {
        requester: { select: { name: true } },
        matches: {
          include: { donor: { select: { id: true, name: true, bloodGroup: true } } },
          orderBy: { score: 'desc' },
        },
        responses: {
          include: { donor: { select: { id: true, name: true, bloodGroup: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!request) throw new ApiError(404, 'Request not found', 'NOT_FOUND');
    const myResponse =
      req.user!.role === 'DONOR'
        ? (request.responses.find((r) => r.donorId === req.user!.id) ?? null)
        : undefined;
    return ok(res, {
      ...serializeRequest(request, { matchCount: request.matches.length, myResponse }),
      // Privacy: donor phone/email are never exposed here.
      matches: request.matches.map((m) => ({
        id: m.id,
        donorId: m.donorId,
        donorName: m.donor.name,
        bloodGroup: m.donor.bloodGroup,
        distanceKm: m.distanceKm,
        score: m.score,
        status: m.status,
      })),
      responses: request.responses.map((r) => ({
        id: r.id,
        donorId: r.donorId,
        donorName: r.donor.name,
        bloodGroup: r.donor.bloodGroup,
        message: r.message,
        status: r.status,
        createdAt: r.createdAt,
      })),
    });
  }),
);

router.patch(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const request = await prisma.bloodRequest.findUnique({ where: { id: req.params.id } });
    if (!request) throw new ApiError(404, 'Request not found', 'NOT_FOUND');
    if (request.requesterId !== req.user!.id && req.user!.role !== 'ADMIN') {
      throw new ApiError(403, 'Only the request owner or an admin can cancel this request', 'FORBIDDEN');
    }
    if (['FULFILLED', 'CANCELLED'].includes(request.status)) {
      throw new ApiError(409, `Request is already ${request.status.toLowerCase()}`, 'CONFLICT');
    }
    const updated = await prisma.bloodRequest.update({
      where: { id: request.id },
      data: { status: 'CANCELLED' },
      include: { requester: { select: { name: true } } },
    });
    return ok(res, serializeRequest(updated));
  }),
);

const respondSchema = z.object({ message: z.string().max(500).optional() });

router.post(
  '/:id/respond',
  requireRole('DONOR'),
  validateBody(respondSchema),
  asyncHandler(async (req, res) => {
    const request = await prisma.bloodRequest.findUnique({ where: { id: req.params.id } });
    if (!request) throw new ApiError(404, 'Request not found', 'NOT_FOUND');
    if (!['OPEN', 'MATCHED'].includes(request.status)) {
      throw new ApiError(409, `Request is ${request.status.toLowerCase()} and no longer accepting responses`, 'CONFLICT');
    }
    if (!isCompatible(req.user!.bloodGroup, request.bloodGroup)) {
      throw new ApiError(
        400,
        `Your blood group (${req.user!.bloodGroup ?? 'unknown'}) is not compatible with ${request.bloodGroup}`,
        'INCOMPATIBLE',
      );
    }
    const eligibility = checkEligibility(req.user!);
    if (!eligibility.eligible) {
      throw new ApiError(400, `Not eligible to donate: ${eligibility.reasons.join('; ')}`, 'INELIGIBLE');
    }
    const existing = await prisma.requestResponse.findUnique({
      where: { requestId_donorId: { requestId: request.id, donorId: req.user!.id } },
    });
    if (existing) throw new ApiError(409, 'You have already responded to this request', 'DUPLICATE_RESPONSE');

    let response;
    try {
      response = await prisma.requestResponse.create({
        data: { requestId: request.id, donorId: req.user!.id, message: req.body.message, status: 'PENDING' },
      });
    } catch (err: unknown) {
      if ((err as { code?: string }).code === 'P2002') {
        throw new ApiError(409, 'You have already responded to this request', 'DUPLICATE_RESPONSE');
      }
      throw err;
    }
    if (request.status === 'OPEN') {
      await prisma.bloodRequest.update({ where: { id: request.id }, data: { status: 'MATCHED' } });
    }
    await prisma.match.updateMany({
      where: { requestId: request.id, donorId: req.user!.id },
      data: { status: 'RESPONDED' },
    });
    await notify(
      request.requesterId,
      'REQUEST_RESPONSE',
      'A donor responded to your request',
      `${req.user!.name} (${req.user!.bloodGroup}) offered to help with the ${request.bloodGroup} request for ${request.patientName}.`,
      request.id,
    );
    return ok(res, { ...response, requestStatus: request.status === 'OPEN' ? 'MATCHED' : request.status }, 201);
  }),
);

const responsePatchSchema = z.object({ status: z.enum(['ACCEPTED', 'REJECTED', 'COMPLETED']) });

router.patch(
  '/:id/responses/:responseId',
  validateBody(responsePatchSchema),
  asyncHandler(async (req, res) => {
    const request = await prisma.bloodRequest.findUnique({ where: { id: req.params.id } });
    if (!request) throw new ApiError(404, 'Request not found', 'NOT_FOUND');
    if (request.requesterId !== req.user!.id && req.user!.role !== 'ADMIN') {
      throw new ApiError(403, 'Only the request owner or an admin can update responses', 'FORBIDDEN');
    }
    const response = await prisma.requestResponse.findFirst({
      where: { id: req.params.responseId, requestId: request.id },
      include: { donor: true },
    });
    if (!response) throw new ApiError(404, 'Response not found', 'NOT_FOUND');
    const { status } = req.body as z.infer<typeof responsePatchSchema>;
    if (response.status === 'COMPLETED') {
      throw new ApiError(409, 'This response is already completed', 'CONFLICT');
    }

    if (status !== 'COMPLETED') {
      const updated = await prisma.requestResponse.update({ where: { id: response.id }, data: { status } });
      await notify(
        response.donorId,
        'RESPONSE_UPDATE',
        `Your donation offer was ${status.toLowerCase()}`,
        `Your offer for the ${request.bloodGroup} request at ${request.hospitalName} was ${status.toLowerCase()}.`,
        request.id,
      );
      return ok(res, updated);
    }

    // COMPLETED: record the donation, bump fulfilment, update donor history — atomically.
    const now = new Date();
    const result = await prisma.$transaction(async (tx) => {
      const fresh = await tx.bloodRequest.findUnique({ where: { id: request.id } });
      if (!fresh) throw new ApiError(404, 'Request not found', 'NOT_FOUND');
      const freshResponse = await tx.requestResponse.findUnique({ where: { id: response.id } });
      if (!freshResponse || freshResponse.status === 'COMPLETED') {
        throw new ApiError(409, 'This response is already completed', 'CONFLICT');
      }
      const unitsFulfilled = Math.min(fresh.unitsNeeded, fresh.unitsFulfilled + 1);
      const fulfilled = unitsFulfilled >= fresh.unitsNeeded;
      const updatedResponse = await tx.requestResponse.update({
        where: { id: response.id },
        data: { status: 'COMPLETED' },
      });
      const updatedRequest = await tx.bloodRequest.update({
        where: { id: request.id },
        data: { unitsFulfilled, status: fulfilled ? 'FULFILLED' : fresh.status === 'OPEN' ? 'MATCHED' : fresh.status },
      });
      const donation = await tx.donation.create({
        data: {
          donorId: response.donorId,
          requestId: request.id,
          bloodGroup: response.donor.bloodGroup ?? request.bloodGroup,
          component: request.component,
          units: 1,
          donatedAt: now,
        },
      });
      await tx.user.update({ where: { id: response.donorId }, data: { lastDonationDate: now } });
      return { updatedResponse, updatedRequest, donation, fulfilled };
    });

    await notify(
      response.donorId,
      'DONATION_COMPLETED',
      'Thank you for donating',
      `Your donation for the ${request.bloodGroup} request at ${request.hospitalName} was recorded.`,
      request.id,
    );
    if (result.fulfilled) {
      await audit(req.user!.id, 'REQUEST_FULFILLED', 'BloodRequest', request.id, {
        unitsNeeded: request.unitsNeeded,
        via: 'donor-response',
      });
      await notify(
        request.requesterId,
        'REQUEST_FULFILLED',
        'Your blood request is fulfilled',
        `The ${request.bloodGroup} request for ${request.patientName} has been fulfilled.`,
        request.id,
      );
    }
    return ok(res, {
      ...result.updatedResponse,
      request: serializeRequest(result.updatedRequest),
      donation: result.donation,
    });
  }),
);

export default router;

/** GET /api/donor/nearby-requests — compatible OPEN requests, nearest/most urgent first. */
export const donorRouter = Router();
donorRouter.use(requireAuth, requireRole('DONOR'));
donorRouter.get(
  '/nearby-requests',
  asyncHandler(async (req, res) => {
    const donor = req.user!;
    const requests = await prisma.bloodRequest.findMany({
      where: { status: { in: ['OPEN', 'MATCHED'] } },
      include: { requester: { select: { name: true } }, _count: { select: { matches: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const urgencyRank: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
    const compatible = requests
      .filter((r) => isCompatible(donor.bloodGroup, r.bloodGroup))
      .map((r) => ({ r, distanceKm: haversineKm(donor.lat, donor.lng, r.lat, r.lng) }))
      .sort(
        (a, b) =>
          (urgencyRank[a.r.urgency] ?? 9) - (urgencyRank[b.r.urgency] ?? 9) ||
          (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9),
      );
    const responses = await prisma.requestResponse.findMany({
      where: { donorId: donor.id, requestId: { in: compatible.map((c) => c.r.id) } },
    });
    const byRequest = new Map(responses.map((r) => [r.requestId, r]));
    return ok(
      res,
      compatible.map(({ r, distanceKm }) => ({
        ...serializeRequest(r, { myResponse: byRequest.get(r.id) ?? null }),
        distanceKm,
      })),
    );
  }),
);

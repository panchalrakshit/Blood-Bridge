import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from '../lib/prisma';
import { ApiError, ok } from '../utils/http';
import { asyncHandler, validateBody } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';
import { serializeUser } from '../utils/serializers';
import { hashToken, issueTokenPair, verifyRefreshToken } from '../utils/tokens';
import { sendEmail } from '../services/notifications-transport';
import { BLOOD_GROUPS, ROLES } from '../constants';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().transform((e) => e.toLowerCase()),
  phone: z.string().min(7).max(20),
  password: z.string().min(8).max(100),
  role: z.enum(ROLES),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  city: z.string().max(100).optional(),
  address: z.string().max(300).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  dateOfBirth: z.coerce.date().optional(),
  weightKg: z.number().min(20).max(400).optional(),
  organizationName: z.string().max(200).optional(),
});

router.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const body = req.body as z.infer<typeof registerSchema>;
    // Self-registering as ADMIN is not allowed; admins are created by admins/seed.
    if (body.role === 'ADMIN') throw new ApiError(403, 'Admin accounts cannot be self-registered', 'FORBIDDEN');
    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) throw new ApiError(409, 'An account with this email already exists', 'DUPLICATE_EMAIL');
    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email,
        phone: body.phone,
        passwordHash,
        role: body.role,
        bloodGroup: body.bloodGroup,
        city: body.city,
        address: body.address,
        lat: body.lat,
        lng: body.lng,
        dateOfBirth: body.dateOfBirth,
        weightKg: body.weightKg,
        organizationName: body.organizationName,
        // Donors start available; organisations start unverified until admin verifies.
        available: body.role === 'DONOR',
        verified: false,
      },
    });
    const tokens = await issueTokenPair(user);
    return ok(res, { user: serializeUser(user), ...tokens }, 201);
  }),
);

const loginSchema = z.object({
  email: z.string().email().transform((e) => e.toLowerCase()),
  password: z.string().min(1),
});

router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new ApiError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
    }
    if (!user.isActive) throw new ApiError(403, 'Account is inactive', 'INACTIVE');
    const tokens = await issueTokenPair(user);
    return ok(res, { user: serializeUser(user), ...tokens });
  }),
);

const refreshSchema = z.object({ refreshToken: z.string().min(10) });

router.post(
  '/refresh',
  validateBody(refreshSchema),
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body as z.infer<typeof refreshSchema>;
    let payload: { sub: string };
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw new ApiError(401, 'Invalid or expired refresh token', 'UNAUTHORIZED');
    }
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } });
    if (!stored || stored.revoked || stored.expiresAt < new Date() || stored.userId !== payload.sub) {
      throw new ApiError(401, 'Refresh token has been revoked or expired', 'UNAUTHORIZED');
    }
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) throw new ApiError(401, 'Account not found or inactive', 'UNAUTHORIZED');
    // Rotate: revoke the presented token, issue a fresh pair.
    await prisma.refreshToken.update({ where: { id: stored.id }, data: { revoked: true } });
    const tokens = await issueTokenPair(user);
    return ok(res, tokens);
  }),
);

router.post(
  '/logout',
  validateBody(refreshSchema),
  asyncHandler(async (req, res) => {
    const { refreshToken } = req.body as z.infer<typeof refreshSchema>;
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken) },
      data: { revoked: true },
    });
    return ok(res, { message: 'Logged out' });
  }),
);

const forgotSchema = z.object({ email: z.string().email().transform((e) => e.toLowerCase()) });

router.post(
  '/forgot-password',
  validateBody(forgotSchema),
  asyncHandler(async (req, res) => {
    const { email } = req.body as z.infer<typeof forgotSchema>;
    const user = await prisma.user.findUnique({ where: { email } });
    // Always respond the same way to avoid account enumeration.
    const message = 'If an account exists for that email, a password reset link has been sent.';
    if (!user) return ok(res, { message });
    const rawToken = crypto.randomBytes(32).toString('hex');
    await prisma.passwordResetToken.create({
      data: {
        tokenHash: hashToken(rawToken),
        userId: user.id,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    // Dev transport only (console log) — real email is blocked-by-config.
    await sendEmail(email, 'BloodBridge password reset', `Reset token: ${rawToken} (valid 1 hour)`);
    // The raw token is returned ONLY outside production so local/demo flows
    // can complete without an email provider. Never enable this in production.
    const devResetToken = process.env.NODE_ENV !== 'production' ? rawToken : undefined;
    return ok(res, devResetToken ? { message, devResetToken } : { message });
  }),
);

const resetSchema = z.object({ token: z.string().min(10), newPassword: z.string().min(8).max(100) });

router.post(
  '/reset-password',
  validateBody(resetSchema),
  asyncHandler(async (req, res) => {
    const { token, newPassword } = req.body as z.infer<typeof resetSchema>;
    const stored = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!stored || stored.used || stored.expiresAt < new Date()) {
      throw new ApiError(400, 'Reset token is invalid or expired', 'INVALID_TOKEN');
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    await prisma.$transaction([
      prisma.user.update({ where: { id: stored.userId }, data: { passwordHash } }),
      prisma.passwordResetToken.update({ where: { id: stored.id }, data: { used: true } }),
      prisma.refreshToken.updateMany({ where: { userId: stored.userId }, data: { revoked: true } }),
    ]);
    return ok(res, { message: 'Password reset successful' });
  }),
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => ok(res, serializeUser(req.user!))),
);

export default router;

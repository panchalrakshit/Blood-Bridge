import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type { User } from '@prisma/client';
import { prisma } from '../lib/prisma';

const accessSecret = () => process.env.JWT_ACCESS_SECRET || 'dev-only-change-me-access-secret';
const refreshSecret = () => process.env.JWT_REFRESH_SECRET || 'dev-only-change-me-refresh-secret';

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signAccessToken(user: Pick<User, 'id' | 'role' | 'email'>): string {
  return jwt.sign({ sub: user.id, role: user.role, email: user.email }, accessSecret(), {
    expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN || '1h') as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): { sub: string; role: string; email: string } {
  return jwt.verify(token, accessSecret()) as { sub: string; role: string; email: string };
}

/** Issue a refresh token; only its SHA-256 hash is stored. Rotated on every refresh. */
export async function issueRefreshToken(userId: string): Promise<string> {
  const jti = crypto.randomUUID();
  const token = jwt.sign({ sub: userId, jti }, refreshSecret(), {
    expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'],
  });
  const decoded = jwt.decode(token) as { exp: number };
  await prisma.refreshToken.create({
    data: { tokenHash: hashToken(token), userId, expiresAt: new Date(decoded.exp * 1000) },
  });
  return token;
}

export async function issueTokenPair(user: User): Promise<{ accessToken: string; refreshToken: string }> {
  return { accessToken: signAccessToken(user), refreshToken: await issueRefreshToken(user.id) };
}

export function verifyRefreshToken(token: string): { sub: string; jti: string } {
  return jwt.verify(token, refreshSecret()) as { sub: string; jti: string };
}

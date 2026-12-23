import { PrismaClient } from '@prisma/client';

// Single shared client. DATABASE_URL comes from .env (file:./dev.db locally,
// file:./test.db under vitest, a Postgres URL if the schema provider is switched).
export const prisma = new PrismaClient();

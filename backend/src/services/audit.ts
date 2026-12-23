import { prisma } from '../lib/prisma';

/** Record an audit entry. Never throws into the caller's flow. */
export async function audit(
  actorId: string | null,
  action: string,
  entity?: string,
  entityId?: string,
  details?: Record<string, unknown>,
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: { actorId, action, entity, entityId, details: details ? JSON.stringify(details) : null },
    });
  } catch (err) {
    console.error('[audit] failed to record', action, err);
  }
}

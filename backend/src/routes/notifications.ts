import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError, ok } from '../utils/http';
import { asyncHandler } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return ok(res, notifications);
  }),
);

// Registered before '/:id/read' so 'read-all' is not captured as an id.
router.patch(
  '/read-all',
  asyncHandler(async (req, res) => {
    const result = await prisma.notification.updateMany({
      where: { userId: req.user!.id, isRead: false },
      data: { isRead: true },
    });
    return ok(res, { message: 'All notifications marked as read', updated: result.count });
  }),
);

router.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const notification = await prisma.notification.findFirst({
      where: { id: req.params.id, userId: req.user!.id },
    });
    if (!notification) throw new ApiError(404, 'Notification not found', 'NOT_FOUND');
    const updated = await prisma.notification.update({
      where: { id: notification.id },
      data: { isRead: true },
    });
    return ok(res, updated);
  }),
);

export default router;

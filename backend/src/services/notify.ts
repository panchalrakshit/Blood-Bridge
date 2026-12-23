import { prisma } from '../lib/prisma';
import { emitToUser } from '../lib/socket';

/** Create an in-app notification and push it over Socket.IO to the user's room. */
export async function notify(
  userId: string,
  type: string,
  title: string,
  message: string,
  relatedId?: string,
) {
  const notification = await prisma.notification.create({
    data: { userId, type, title, message, relatedId },
  });
  emitToUser(userId, 'notification', notification);
  return notification;
}

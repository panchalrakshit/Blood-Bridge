import type { Server as HttpServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import jwt from 'jsonwebtoken';

let io: SocketServer | null = null;

export function initSocket(server: HttpServer): SocketServer {
  const origins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:3000')
    .split(',')
    .map((s) => s.trim());
  io = new SocketServer(server, { cors: { origin: origins, credentials: true } });

  io.use((socket, next) => {
    const token =
      (socket.handshake.auth && socket.handshake.auth.token) ||
      (typeof socket.handshake.query.token === 'string' ? socket.handshake.query.token : undefined);
    if (!token) return next(new Error('Authentication required'));
    try {
      const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET || 'dev-only-change-me-access-secret') as {
        sub: string;
      };
      (socket.data as { userId: string }).userId = payload.sub;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = (socket.data as { userId?: string }).userId;
    if (userId) socket.join(`user:${userId}`);
  });

  return io;
}

/** Emit to one user's room. No-op when sockets are not running (e.g. tests). */
export function emitToUser(userId: string, event: string, payload: unknown): void {
  if (io) io.to(`user:${userId}`).emit(event, payload);
}

export function getIo(): SocketServer | null {
  return io;
}

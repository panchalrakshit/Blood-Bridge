import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import publicRouter from './routes/public';
import authRouter from './routes/auth';
import profileRouter from './routes/profile';
import requestsRouter, { donorRouter } from './routes/requests';
import appointmentsRouter from './routes/appointments';
import inventoryRouter from './routes/inventory';
import notificationsRouter from './routes/notifications';
import donationsRouter from './routes/donations';
import adminRouter, { analyticsRouter } from './routes/admin';
import { ApiError } from './utils/http';

export function createApp() {
  const app = express();
  const isTest = process.env.NODE_ENV === 'test';

  app.use(helmet());
  const origins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:3000')
    .split(',')
    .map((s) => s.trim());
  app.use(
    cors({
      origin: (origin, cb) => {
        // Allow non-browser clients (curl/supertest) and configured origins;
        // in local dev also allow any localhost port.
        if (!origin || origins.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
          cb(null, true);
        } else {
          cb(null, false);
        }
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 1000,
      standardHeaders: true,
      legacyHeaders: false,
      skip: () => isTest,
    }),
  );
  app.use(
    '/api/auth',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 200,
      standardHeaders: true,
      legacyHeaders: false,
      skip: () => isTest,
      message: { success: false, error: 'Too many authentication attempts, please try again later' },
    }),
  );

  app.use('/api', publicRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/profile', profileRouter);
  app.use('/api/requests', requestsRouter);
  app.use('/api/donor', donorRouter);
  app.use('/api/appointments', appointmentsRouter);
  app.use('/api/inventory', inventoryRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/donations', donationsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/analytics', analyticsRouter);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ success: false, error: 'Route not found', code: 'NOT_FOUND' });
  });

  // Central error handler: { success:false, error:"message", code:"..." }
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      return res.status(err.status).json({ success: false, error: err.message, code: err.code });
    }
    const code = (err as { code?: string })?.code;
    if (code === 'P2002') {
      return res.status(409).json({ success: false, error: 'A record with these details already exists', code: 'DUPLICATE' });
    }
    if (code === 'P2025') {
      return res.status(404).json({ success: false, error: 'Record not found', code: 'NOT_FOUND' });
    }
    if ((err as { type?: string })?.type === 'entity.parse.failed') {
      return res.status(400).json({ success: false, error: 'Invalid JSON body', code: 'VALIDATION_ERROR' });
    }
    console.error('[error]', err);
    return res.status(500).json({ success: false, error: 'Internal server error', code: 'INTERNAL' });
  });

  return app;
}

export default createApp;

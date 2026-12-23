import type { Response } from 'express';

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = 'ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * Success envelope: { success: true, data }.
 * When data is a plain object its fields are also mirrored at the top level
 * (e.g. GET /api/health -> { success:true, data:{status:"ok"}, status:"ok" })
 * so simple clients can read either shape.
 */
export function ok(res: Response, data: unknown, status = 200): Response {
  const body: Record<string, unknown> = { success: true, data };
  if (data && typeof data === 'object' && !Array.isArray(data) && !(data instanceof Date)) {
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
      if (!(k in body)) body[k] = v;
    }
  }
  return res.status(status).json(body);
}

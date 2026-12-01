import type { RequestHandler } from 'express';
import type { AdminRole, AdminUser } from '@prisma/client';
import { HttpError } from '../utils/httpError.js';
import { resolveSession, SESSION_COOKIE } from '../services/auth.service.js';

declare module 'express-serve-static-core' {
  interface Locals {
    admin?: AdminUser;
  }
}

/**
 * CSRF defence for the cookie-authenticated admin API: every request must carry a custom header.
 * Browsers cannot add custom headers cross-origin without a CORS preflight, which our CORS allow-list rejects.
 * (The session cookie is also SameSite=Strict.)
 */
export const requireAdminHeader: RequestHandler = (req, _res, next) => {
  if (req.get('x-requested-with') !== 'ght-admin') return next(new HttpError(403, 'Forbidden'));
  next();
};

export const requireAdmin: RequestHandler = async (req, res, next) => {
  try {
    const user = await resolveSession(req.cookies?.[SESSION_COOKIE]);
    if (!user) return next(new HttpError(401, 'Your session has expired. Please sign in again.'));
    res.locals.admin = user;
    res.set('Cache-Control', 'no-store');
    next();
  } catch (err) {
    next(err);
  }
};

export const requireRole =
  (...roles: AdminRole[]): RequestHandler =>
  (_req, res, next) => {
    if (!res.locals.admin || !roles.includes(res.locals.admin.role)) return next(new HttpError(403, 'You do not have permission to do this.'));
    next();
  };

import type { RequestHandler } from 'express';
import { HttpError } from '../utils/httpError.js';

const MIN_FILL_MS = 2_000; // humans need more than 2s to fill a form
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const LINK_RE = /(https?:\/\/|www\.)/gi;

/**
 * Lightweight, privacy-friendly spam protection for public forms:
 *  1. Honeypot — hidden field `_hp` must be empty.
 *  2. Timing   — `_ts` (ms epoch when the form was rendered) must be ≥2s and ≤24h old.
 *  3. Content  — reject free-text fields stuffed with links.
 * Both meta fields are removed from the body before validation.
 */
export const spamGuard =
  (textFields: string[] = ['message']): RequestHandler =>
  (req, _res, next) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const honeypot = body._hp;
    const ts = Number(body._ts);
    delete body._hp;
    delete body._ts;

    if (typeof honeypot === 'string' && honeypot.trim() !== '') {
      return next(new HttpError(400, 'Submission rejected.'));
    }
    const age = Date.now() - ts;
    if (!Number.isFinite(ts) || age < MIN_FILL_MS || age > MAX_AGE_MS) {
      return next(new HttpError(400, 'Submission rejected. Please reload the page and try again.'));
    }
    for (const field of textFields) {
      const v = body[field];
      if (typeof v === 'string' && (v.match(LINK_RE)?.length ?? 0) > 2) {
        return next(new HttpError(400, 'Please remove links from your message.'));
      }
    }
    next();
  };

import rateLimit, { type Options } from 'express-rate-limit';
import { isProd } from '../config/env.js';

// Stricter limits in production; generous in development so local testing is not blocked.
const prodOr = (prod: number, dev: number) => (isProd ? prod : dev);

const base: Partial<Options> = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again in a few minutes.' },
};

/** Applied to every /api route. */
export const apiLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: prodOr(300, 2000) });

/** Contact, volunteer, newsletter and event registration submissions. */
export const formLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: prodOr(8, 200) });

/** Payment order creation / verification. */
export const paymentLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: prodOr(30, 300) });

/** Receipt lookups (references are unguessable, this limits enumeration further). */
export const receiptLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: prodOr(40, 300) });

/** Razorpay webhooks (server-to-server; generous so bursts of retries are never dropped). */
export const webhookLimiter = rateLimit({ ...base, windowMs: 60 * 1000, limit: prodOr(600, 2000) });

/** Donation status checks (the status page polls while a payment is being confirmed). */
export const statusLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: prodOr(180, 2000) });

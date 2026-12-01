import { z } from 'zod';

/** Trim, collapse whitespace and strip control characters. */
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();

export const text = (min: number, max: number, label: string) =>
  z
    .string({ error: `${label} is required` })
    .transform(clean)
    .pipe(z.string().min(min, `${label} must be at least ${min} characters`).max(max, `${label} must be at most ${max} characters`));

export const optionalText = (max: number, label: string) =>
  z
    .string()
    .transform(clean)
    .pipe(z.string().max(max, `${label} must be at most ${max} characters`))
    .optional()
    .transform((v) => (v ? v : undefined));

export const name = text(2, 120, 'Full name').refine((v) => /^[\p{L}\p{M}][\p{L}\p{M}'’.\- ]*$/u.test(v), {
  message: 'Please enter a valid name',
});

export const email = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .max(190)
  .pipe(z.email('Please enter a valid email address'));

/** Accepts international numbers; requires 10–15 digits. Indian numbers may omit +91. */
export const phone = z
  .string({ error: 'Mobile number is required' })
  .trim()
  .refine((v) => /^\+?[\d\s\-()]{10,20}$/.test(v), 'Please enter a valid mobile number')
  .transform((v) => v.replace(/[^\d+]/g, ''))
  .refine((v) => {
    const digits = v.replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15;
  }, 'Please enter a valid mobile number');

export const optionalPhone = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined))
  .pipe(phone.optional());

export const idOrSlug = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .max(140)
    .regex(/^[a-z0-9-]+$/i, 'Invalid identifier'),
});

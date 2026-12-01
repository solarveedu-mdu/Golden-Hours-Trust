import { z } from 'zod';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '@/services/api';

/**
 * Client-side validation mirrors the backend rules for instant feedback.
 * The server re-validates everything — these schemas are a UX convenience, not a security control.
 */
export const nameField = z
  .string()
  .trim()
  .min(2, 'Please enter your full name')
  .max(120, 'Name is too long')
  .regex(/^[\p{L}\p{M}][\p{L}\p{M}'’.\- ]*$/u, 'Please enter a valid name');

export const emailField = z.string().trim().max(190).email('Please enter a valid email address');

export const phoneField = z
  .string()
  .trim()
  .regex(/^\+?[\d\s\-()]{10,20}$/, 'Please enter a valid mobile number')
  .refine((v) => {
    const d = v.replace(/\D/g, '');
    return d.length >= 10 && d.length <= 15;
  }, 'Please enter a valid mobile number');

export const optionalPhoneField = z.union([z.literal(''), phoneField]).optional();

/** Copy server-side field errors (422 responses) onto the form. Returns a general message for anything else. */
export function applyServerErrors<T extends FieldValues>(err: unknown, setError: UseFormSetError<T>): string {
  if (err instanceof ApiError) {
    const entries = Object.entries(err.fields);
    for (const [field, message] of entries) setError(field as Path<T>, { type: 'server', message });
    return entries.length ? 'Please check the highlighted fields.' : err.message;
  }
  return 'Something went wrong. Please try again.';
}

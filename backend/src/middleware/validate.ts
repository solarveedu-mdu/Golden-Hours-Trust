import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { HttpError } from '../utils/httpError.js';

type Source = 'body' | 'query' | 'params';

/**
 * Validate (and coerce/strip) a request part with a Zod schema.
 * The parsed value is stored on `res.locals[source]` (Express 5 makes req.query read-only).
 */
export const validate =
  (schema: ZodType, source: Source = 'body'): RequestHandler =>
  (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const fields: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || '_';
        if (!fields[key]) fields[key] = issue.message;
      }
      return next(new HttpError(422, 'Please check the highlighted fields.', { fields }));
    }
    res.locals[source] = result.data;
    next();
  };

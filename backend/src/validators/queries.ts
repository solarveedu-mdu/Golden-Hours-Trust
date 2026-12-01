import { z } from 'zod';

const bool = z
  .enum(['true', 'false'])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === 'true'));
const limit = z.coerce.number().int().min(1).max(100).optional();
const search = z.string().trim().max(80).optional();
const slug = z.string().trim().max(120).regex(/^[a-z0-9-]+$/i).optional();

export const causesQuery = z.object({ category: z.string().trim().max(60).optional(), search, featured: bool, limit });

export const projectsQuery = z.object({
  status: z.enum(['UPCOMING', 'ACTIVE', 'COMPLETED']).optional(),
  cause: slug,
  featured: bool,
  search,
  limit,
});

export const eventsQuery = z.object({ when: z.enum(['upcoming', 'past', 'all']).default('all'), limit });

export const galleryQuery = z.object({
  category: z.string().trim().max(60).optional(),
  type: z.enum(['IMAGE', 'VIDEO']).optional(),
  project: slug,
  event: slug,
  limit,
});

export const listQuery = z.object({ limit });

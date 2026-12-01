import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { notFound } from '../utils/httpError.js';
import { parseJson } from '../utils/json.js';
import { getOrganization, serializeOrganization } from '../services/organization.service.js';
import {
  serializeCause,
  serializeCauseDetail,
  serializeEvent,
  serializeEventDetail,
  serializeGallery,
  serializeProject,
  serializeProjectDetail,
  serializeStory,
  serializeTestimonial,
} from '../services/content.service.js';
import type { causesQuery, eventsQuery, galleryQuery, listQuery, projectsQuery } from '../validators/queries.js';
import { env, paymentsConfigured } from '../config/env.js';
import { getDonationPurposes } from '../services/donation.service.js';

/** `:id` route params accept either a numeric ID or an SEO slug. */
const byIdOrSlug = (raw: string) => (/^\d+$/.test(raw) ? { id: Number(raw) } : { slug: raw.toLowerCase() });

/**
 * Content is editable in the admin, so browsers must revalidate on every load (`no-cache`).
 * Express sends an ETag with every JSON response, so unchanged data returns a tiny 304 — fast,
 * and admin changes are visible immediately. `seconds` is kept as the CDN cache hint.
 */
const cacheFor = (res: Response, seconds: number) => res.set('Cache-Control', `public, no-cache, s-maxage=${Math.min(seconds, 30)}`);

// ───────── Organisation ─────────

export async function getOrganizationHandler(_req: Request, res: Response) {
  const org = await getOrganization();
  if (!org) throw notFound('Organisation');
  const [team, settings, seo] = await Promise.all([
    prisma.teamMember.findMany({ where: { organizationId: org.id, isPublished: true, isPlaceholder: false }, orderBy: [{ isFounder: 'desc' }, { sortOrder: 'asc' }] }),
    prisma.siteSetting.findMany({ where: { isPublic: true } }),
    prisma.seoSetting.findMany(),
  ]);
  cacheFor(res, 120);
  res.json({
    success: true,
    data: {
      ...serializeOrganization(org),
      team: team.map((m) => ({
        id: m.id,
        name: m.name,
        role: m.role,
        bio: m.bio,
        photoUrl: m.photoUrl,
        isFounder: m.isFounder,
        isPlaceholder: m.isPlaceholder,
        section: m.section,
        socialLinks: { instagram: m.instagramUrl, linkedin: m.linkedinUrl, facebook: m.facebookUrl, x: m.xUrl },
      })),
      settings: {
        ...Object.fromEntries(settings.map((s) => [s.key, publicSetting(s.key, parseJson<unknown>(s.value, s.value))])),
        donation_purposes: await getDonationPurposes(),
      },
      // Server-enforced donation limits (the form mirrors them for instant feedback).
      donationLimits: { min: env.DONATION_MIN_AMOUNT, max: env.DONATION_MAX_AMOUNT, currency: 'INR' },
      paymentMode: env.RAZORPAY_MODE,
      // false until Razorpay API keys are configured on the server (the donate form then explains instead of failing).
      paymentsAvailable: paymentsConfigured,
      // Per-page SEO overrides managed in the admin panel.
      seo: Object.fromEntries(seo.map((s) => [s.path, { title: s.title, description: s.description, ogImage: s.ogImage, noindex: s.noindex }])),
    },
  });
}

/**
 * Unverified figures are never published: the verification flag stays in MySQL for admins,
 * but the public API withholds the numbers until an admin marks them verified.
 */
function publicSetting(key: string, value: unknown): unknown {
  const v = value as { verified?: boolean; items?: unknown[]; areas?: Record<string, unknown>[] } | null;
  if (key === 'impact_stats' && v && !v.verified) return { verified: false, items: [] };
  if (key === 'impact_areas' && v && !v.verified) {
    return { verified: false, areas: (v.areas ?? []).map(({ value: _hidden, ...area }) => ({ ...area, value: null })) };
  }
  return value;
}

// ───────── Causes ─────────

export async function listCauses(_req: Request, res: Response) {
  const q = res.locals.query as z.infer<typeof causesQuery>;
  const where: Prisma.CauseWhereInput = {
    isActive: true,
    ...(q.category ? { category: q.category } : {}),
    ...(q.featured !== undefined ? { isFeatured: q.featured } : {}),
    ...(q.search ? { OR: [{ title: { contains: q.search } }, { shortDescription: { contains: q.search } }] } : {}),
  };
  const causes = await prisma.cause.findMany({ where, orderBy: { sortOrder: 'asc' }, take: q.limit });
  cacheFor(res, 120);
  res.json({ success: true, data: causes.map(serializeCause) });
}

export async function getCause(req: Request, res: Response) {
  const cause = await prisma.cause.findFirst({ where: { ...byIdOrSlug(String(req.params.id)), isActive: true } });
  if (!cause) throw notFound('Cause');
  const [projects, stories] = await Promise.all([
    prisma.project.findMany({
      where: { causeId: cause.id, isPublished: true },
      include: { cause: { select: { slug: true, title: true } } },
      orderBy: [{ status: 'asc' }, { startDate: 'desc' }],
      take: 6,
    }),
    prisma.successStory.findMany({ where: { causeId: cause.id, isPublished: true, consentObtained: true, isSample: false }, take: 3 }),
  ]);
  cacheFor(res, 120);
  res.json({
    success: true,
    data: { ...serializeCauseDetail(cause), relatedProjects: projects.map(serializeProject), successStories: stories.map(serializeStory) },
  });
}

// ───────── Projects ─────────

export async function listProjects(_req: Request, res: Response) {
  const q = res.locals.query as z.infer<typeof projectsQuery>;
  const where: Prisma.ProjectWhereInput = {
    isPublished: true,
    ...(q.status ? { status: q.status } : {}),
    ...(q.featured !== undefined ? { isFeatured: q.featured } : {}),
    ...(q.cause ? { cause: { slug: q.cause } } : {}),
    ...(q.search
      ? { OR: [{ title: { contains: q.search } }, { summary: { contains: q.search } }, { location: { contains: q.search } }] }
      : {}),
  };
  const projects = await prisma.project.findMany({
    where,
    include: { cause: { select: { slug: true, title: true } } },
    orderBy: [{ isFeatured: 'desc' }, { startDate: 'desc' }],
    take: q.limit,
  });
  cacheFor(res, 120);
  res.json({ success: true, data: projects.map(serializeProject) });
}

export async function getProject(req: Request, res: Response) {
  const project = await prisma.project.findFirst({
    where: { ...byIdOrSlug(String(req.params.id)), isPublished: true },
    include: { cause: { select: { slug: true, title: true } }, gallery: { where: { isPublished: true }, orderBy: { sortOrder: 'asc' } } },
  });
  if (!project) throw notFound('Project');
  const related = await prisma.project.findMany({
    where: { isPublished: true, id: { not: project.id }, ...(project.causeId ? { causeId: project.causeId } : {}) },
    include: { cause: { select: { slug: true, title: true } } },
    take: 3,
  });
  cacheFor(res, 120);
  res.json({
    success: true,
    data: { ...serializeProjectDetail(project), gallery: project.gallery.map(serializeGallery), related: related.map(serializeProject) },
  });
}

// ───────── Events ─────────

async function spotsTaken(eventIds: number[]) {
  if (!eventIds.length) return new Map<number, number>();
  const rows = await prisma.eventRegistration.groupBy({
    by: ['eventId'],
    where: { eventId: { in: eventIds }, status: 'CONFIRMED' },
    _sum: { attendees: true },
  });
  return new Map(rows.map((r) => [r.eventId, r._sum.attendees ?? 0]));
}

export async function listEvents(_req: Request, res: Response) {
  const q = res.locals.query as z.infer<typeof eventsQuery>;
  const now = new Date();
  const where: Prisma.EventWhereInput = {
    isPublished: true,
    ...(q.when === 'upcoming' ? { OR: [{ endDate: { gte: now } }, { endDate: null, startDate: { gte: now } }] } : {}),
    ...(q.when === 'past' ? { OR: [{ endDate: { lt: now } }, { endDate: null, startDate: { lt: now } }] } : {}),
  };
  const events = await prisma.event.findMany({ where, orderBy: { startDate: q.when === 'past' ? 'desc' : 'asc' }, take: q.limit });
  const taken = await spotsTaken(events.filter((e) => e.capacity !== null).map((e) => e.id));
  cacheFor(res, 60);
  res.json({ success: true, data: events.map((e) => serializeEvent({ ...e, spotsTaken: taken.get(e.id) ?? 0 })) });
}

export async function getEvent(req: Request, res: Response) {
  const event = await prisma.event.findFirst({
    where: { ...byIdOrSlug(String(req.params.id)), isPublished: true },
    include: { gallery: { where: { isPublished: true }, orderBy: { sortOrder: 'asc' } } },
  });
  if (!event) throw notFound('Event');
  const taken = await spotsTaken([event.id]);
  res.set('Cache-Control', 'no-cache');
  res.json({
    success: true,
    data: { ...serializeEventDetail({ ...event, spotsTaken: taken.get(event.id) ?? 0 }), gallery: event.gallery.map(serializeGallery) },
  });
}

// ───────── Gallery, testimonials, stories ─────────

export async function listGallery(_req: Request, res: Response) {
  const q = res.locals.query as z.infer<typeof galleryQuery>;
  const where: Prisma.GalleryWhereInput = {
    isPublished: true,
    ...(q.category ? { category: q.category } : {}),
    ...(q.type ? { type: q.type } : {}),
    ...(q.project ? { project: { slug: q.project } } : {}),
    ...(q.event ? { event: { slug: q.event } } : {}),
  };
  const [items, categories] = await Promise.all([
    prisma.gallery.findMany({ where, orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }], take: q.limit }),
    prisma.gallery.findMany({ where: { isPublished: true }, distinct: ['category'], select: { category: true }, orderBy: { category: 'asc' } }),
  ]);
  cacheFor(res, 120);
  res.json({ success: true, data: items.map(serializeGallery), meta: { categories: categories.map((c) => c.category) } });
}

export async function listTestimonials(_req: Request, res: Response) {
  const q = res.locals.query as z.infer<typeof listQuery>;
  const rows = await prisma.testimonial.findMany({
    where: { isPublished: true, consentObtained: true, isSample: false },
    orderBy: [{ sortOrder: 'asc' }, { id: 'desc' }],
    take: q.limit,
  });
  cacheFor(res, 120);
  res.json({ success: true, data: rows.map(serializeTestimonial) });
}

export async function listSuccessStories(_req: Request, res: Response) {
  const q = res.locals.query as z.infer<typeof listQuery>;
  const rows = await prisma.successStory.findMany({
    where: { isPublished: true, consentObtained: true, isSample: false },
    include: { cause: { select: { slug: true, title: true } } },
    orderBy: { id: 'desc' },
    take: q.limit,
  });
  cacheFor(res, 120);
  res.json({ success: true, data: rows.map(serializeStory) });
}

// ───────── CMS pages ─────────

/** Page sections for the public site. `?preview=1` includes unpublished sections for signed-in admins. */
export async function getPage(req: Request, res: Response) {
  const page = String(req.params.page);
  if (!/^[a-z-]{2,40}$/.test(page)) throw notFound('Page');
  let preview = false;
  if (req.query.preview === '1') {
    const { resolveSession, SESSION_COOKIE } = await import('../services/auth.service.js');
    preview = Boolean(await resolveSession(req.cookies?.[SESSION_COOKIE]));
  }
  const sections = await prisma.pageSection.findMany({ where: { page, ...(preview ? {} : { isPublished: true }) }, orderBy: { sortOrder: 'asc' } });
  res.set('Cache-Control', preview ? 'no-store' : 'public, no-cache');
  res.json({
    success: true,
    data: {
      page,
      preview,
      sections: sections.map((s) => ({ key: s.key, title: s.title, subtitle: s.subtitle, body: s.body, image: s.image, ctaLabel: s.ctaLabel, ctaUrl: s.ctaUrl, isPublished: s.isPublished })),
    },
  });
}

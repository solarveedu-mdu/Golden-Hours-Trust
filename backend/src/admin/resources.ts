import { z } from 'zod';
import type { AdminUser, Cause, ContactEnquiry, Donation, Donor, Event, Gallery, NewsletterSubscriber, PageSection, Project, SeoSetting, SuccessStory, TeamMember, Testimonial, Volunteer } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { parseJson, toJson } from '../utils/json.js';
import { hashPassword, PASSWORD_HINT, PASSWORD_RULE } from '../utils/password.js';
import { destroyUserSessions } from '../services/auth.service.js';
import { clearOrganizationCache } from '../services/organization.service.js';
import type { ResourceConfig } from './crud.js';

// ───────── Field helpers ─────────

const str = (min: number, max: number, label: string) =>
  z.string({ error: `${label} is required` }).trim().min(min, min <= 1 ? `${label} is required` : `${label} must be at least ${min} characters`).max(max, `${label} is too long`);
/** Optional text: '' and null become null. */
const optStr = (max: number) =>
  z
    .union([z.string().trim().max(max, 'Too long'), z.null()])
    .optional()
    .transform((v) => (v === '' ? null : v));
/** Image/media URL: https URLs or files uploaded through the admin (/uploads/...). */
const mediaUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^https:\/\/[^\s]+$/i.test(v) || /^\/uploads\/[\w.-]+$/.test(v), 'Use an https:// URL or upload an image');
const optMedia = z
  .union([mediaUrl, z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' ? null : v));
const slug = z
  .union([z.string().trim().max(140).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens'), z.literal('')])
  .optional();
const list = (label: string) => z.array(z.string().trim().min(1, `${label} cannot be empty`).max(300)).max(30);
const optInt = (min: number, max: number) =>
  z
    .union([z.coerce.number().int().min(min).max(max), z.literal(''), z.null()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? (v === undefined ? undefined : null) : v));
const optDate = z
  .union([z.coerce.date(), z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' ? null : v));
const optId = z
  .union([z.coerce.number().int().positive(), z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' ? null : v));

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120) || 'item';

/** Fill a unique slug when empty (title-based, suffixed on collision). */
async function ensureSlug(
  model: { findFirst: (a: { where: Record<string, unknown> }) => Promise<unknown> },
  data: Record<string, unknown>,
  existing?: { id: number; slug: string },
) {
  if (data.slug === '' || (data.slug === undefined && !existing)) {
    const base = slugify(String(data.title ?? existing?.slug ?? 'item'));
    let candidate = base;
    for (let i = 2; await model.findFirst({ where: { slug: candidate, ...(existing ? { id: { not: existing.id } } : {}) } }); i++) candidate = `${base}-${i}`;
    data.slug = candidate;
  } else if (data.slug === undefined) {
    delete data.slug;
  }
}

const contains = (field: string) => (q: string) => ({ [field]: { contains: q } });
const bool = (field: string) => (v: string) => (v === 'true' || v === 'false' ? { [field]: v === 'true' } : undefined);
const oneOf = (field: string, values: readonly string[]) => (v: string) => (values.includes(v) ? { [field]: v } : undefined);
const dateFrom = (field: string) => (v: string) => (Number.isNaN(Date.parse(v)) ? undefined : { [field]: { gte: new Date(v) } });
const dateTo = (field: string) => (v: string) => {
  if (Number.isNaN(Date.parse(v))) return undefined;
  const d = new Date(v);
  d.setHours(23, 59, 59, 999);
  return { [field]: { lte: d } };
};
const intEq = (field: string) => (v: string) => (/^\d+$/.test(v) ? { [field]: Number(v) } : undefined);

// ───────── Causes ─────────

export const CAUSE_ICONS = ['GraduationCap', 'HeartPulse', 'Utensils', 'Sparkles', 'Baby', 'Leaf', 'Users', 'Heart'] as const;

export const causes: ResourceConfig<Cause> = {
  delegate: () => prisma.cause,
  schema: z.object({
    title: str(3, 150, 'Title'),
    slug,
    category: str(2, 60, 'Category'),
    icon: z.enum(CAUSE_ICONS).default('Heart'),
    shortDescription: str(10, 400, 'Short description'),
    description: str(20, 20000, 'Description'),
    objectives: list('Objective').default([]),
    activities: list('Activity').default([]),
    coverImage: mediaUrl,
    isFeatured: z.boolean().default(false),
    isActive: z.boolean().default(true),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  }),
  search: (q) => [contains('title')(q), contains('category')(q), contains('shortDescription')(q)],
  sortable: ['sortOrder', 'title', 'category', 'updatedAt', 'createdAt'],
  defaultSort: ['sortOrder', 'asc'],
  filters: { category: (v) => ({ category: v }), isActive: bool('isActive') },
  allow: { reorder: true },
  async toDb(d, { existing }) {
    await ensureSlug(prisma.cause, d, existing);
    if (Array.isArray(d.objectives)) d.objectives = toJson(d.objectives);
    if (Array.isArray(d.activities)) d.activities = toJson(d.activities);
    return d;
  },
  serialize: (c) => ({ ...c, objectives: parseJson<string[]>(c.objectives, []), activities: parseJson<string[]>(c.activities, []) }),
};

// ───────── Projects ─────────

export const projects: ResourceConfig<Project & { cause?: { title: string } | null }> = {
  delegate: () => prisma.project,
  schema: z.object({
    title: str(3, 180, 'Title'),
    slug,
    summary: str(10, 400, 'Summary'),
    description: str(20, 20000, 'Description'),
    location: str(2, 160, 'Location'),
    image: mediaUrl,
    startDate: optDate,
    endDate: optDate,
    budget: z
      .union([z.coerce.number().min(0).max(1e12), z.literal(''), z.null()])
      .optional()
      .transform((v) => (v === '' ? null : v)),
    progress: z.coerce.number().int().min(0).max(100).default(0),
    beneficiaries: optInt(0, 1e9),
    status: z.enum(['UPCOMING', 'ACTIVE', 'COMPLETED']).default('UPCOMING'),
    isFeatured: z.boolean().default(false),
    isPublished: z.boolean().default(true),
    isSample: z.boolean().default(false),
    causeId: optId,
  }),
  search: (q) => [contains('title')(q), contains('location')(q), contains('summary')(q)],
  sortable: ['startDate', 'title', 'progress', 'status', 'updatedAt', 'createdAt'],
  defaultSort: ['updatedAt', 'desc'],
  filters: { status: oneOf('status', ['UPCOMING', 'ACTIVE', 'COMPLETED']), causeId: intEq('causeId'), isPublished: bool('isPublished') },
  include: { cause: { select: { id: true, title: true } } },
  async toDb(d, { existing }) {
    await ensureSlug(prisma.project, d, existing);
    const start = (d.startDate ?? existing?.startDate) as Date | null | undefined;
    const end = (d.endDate ?? existing?.endDate) as Date | null | undefined;
    if (start && end && end < start) throw new HttpError(422, 'End date must be after the start date.', { fields: { endDate: 'End date must be after the start date' } });
    return d;
  },
  serialize: (p) => ({ ...p, budget: p.budget === null ? null : Number(p.budget) }),
};

// ───────── Events ─────────

export const events: ResourceConfig<Event & { _count?: { registrations: number } }> = {
  delegate: () => prisma.event,
  schema: z.object({
    title: str(3, 180, 'Title'),
    slug,
    summary: str(10, 400, 'Summary'),
    description: str(20, 20000, 'Description'),
    image: mediaUrl,
    startDate: z.coerce.date({ error: 'Start date is required' }),
    endDate: optDate,
    location: str(2, 200, 'Location'),
    venue: optStr(200),
    capacity: optInt(1, 100000),
    registrationOpen: z.boolean().default(true),
    isPublished: z.boolean().default(true),
    isSample: z.boolean().default(false),
  }),
  search: (q) => [contains('title')(q), contains('location')(q)],
  sortable: ['startDate', 'title', 'createdAt', 'updatedAt'],
  defaultSort: ['startDate', 'desc'],
  filters: {
    when: (v) => (v === 'upcoming' ? { startDate: { gte: new Date() } } : v === 'past' ? { startDate: { lt: new Date() } } : undefined),
    isPublished: bool('isPublished'),
  },
  include: { _count: { select: { registrations: true } } },
  async toDb(d, { existing }) {
    await ensureSlug(prisma.event, d, existing);
    const start = (d.startDate ?? existing?.startDate) as Date | undefined;
    const end = (d.endDate ?? existing?.endDate) as Date | null | undefined;
    if (start && end && end < start) throw new HttpError(422, 'End must be after the start.', { fields: { endDate: 'End must be after the start' } });
    return d;
  },
};

// ───────── Gallery ─────────

export const gallery: ResourceConfig<Gallery> = {
  delegate: () => prisma.gallery,
  schema: z.object({
    title: str(2, 180, 'Title'),
    description: optStr(500),
    alt: str(3, 255, 'Alt text'),
    type: z.enum(['IMAGE', 'VIDEO']).default('IMAGE'),
    category: str(2, 60, 'Category'),
    url: mediaUrl,
    thumbnailUrl: optMedia,
    cloudinaryPublicId: optStr(255),
    width: optInt(1, 20000),
    height: optInt(1, 20000),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
    isPublished: z.boolean().default(true),
    isSample: z.boolean().default(false),
    projectId: optId,
    eventId: optId,
  }),
  search: (q) => [contains('title')(q), contains('category')(q), contains('alt')(q)],
  sortable: ['sortOrder', 'title', 'category', 'createdAt'],
  defaultSort: ['sortOrder', 'asc'],
  filters: { type: oneOf('type', ['IMAGE', 'VIDEO']), category: (v) => ({ category: v }), isPublished: bool('isPublished') },
  allow: { reorder: true },
};

// ───────── Testimonials & stories (consent enforced) ─────────

function enforceConsent(d: Record<string, unknown>, existing?: { isPublished: boolean; consentObtained: boolean; isSample: boolean }) {
  const published = (d.isPublished ?? existing?.isPublished) as boolean;
  const consent = (d.consentObtained ?? existing?.consentObtained) as boolean;
  const sample = (d.isSample ?? existing?.isSample) as boolean;
  if (published && !consent && !sample) {
    throw new HttpError(422, 'Consent must be recorded before publishing.', { fields: { consentObtained: 'Record consent before publishing' } });
  }
}

export const testimonials: ResourceConfig<Testimonial> = {
  delegate: () => prisma.testimonial,
  schema: z.object({
    quote: str(10, 2000, 'Quote'),
    name: optStr(120),
    isAnonymous: z.boolean().default(false),
    role: optStr(120),
    location: optStr(120),
    photoUrl: optMedia,
    photoConsent: z.boolean().default(false),
    consentObtained: z.boolean().default(false),
    isPublished: z.boolean().default(false),
    isSample: z.boolean().default(false),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  }),
  search: (q) => [contains('quote')(q), contains('name')(q), contains('location')(q)],
  sortable: ['sortOrder', 'createdAt', 'name'],
  defaultSort: ['sortOrder', 'asc'],
  filters: { isPublished: bool('isPublished') },
  allow: { reorder: true },
  toDb(d, { existing }) {
    enforceConsent(d, existing);
    return d;
  },
};

export const successStories: ResourceConfig<SuccessStory & { cause?: { title: string } | null }> = {
  delegate: () => prisma.successStory,
  schema: z.object({
    title: str(3, 180, 'Title'),
    slug,
    beneficiaryName: optStr(120),
    isAnonymous: z.boolean().default(true),
    location: optStr(120),
    summary: str(10, 400, 'Summary'),
    story: str(20, 20000, 'Story'),
    photoUrl: optMedia,
    photoConsent: z.boolean().default(false),
    consentObtained: z.boolean().default(false),
    isPublished: z.boolean().default(false),
    isSample: z.boolean().default(false),
    causeId: optId,
  }),
  search: (q) => [contains('title')(q), contains('summary')(q), contains('location')(q)],
  sortable: ['createdAt', 'title', 'updatedAt'],
  defaultSort: ['createdAt', 'desc'],
  filters: { isPublished: bool('isPublished'), causeId: intEq('causeId') },
  include: { cause: { select: { id: true, title: true } } },
  async toDb(d, { existing }) {
    enforceConsent(d, existing);
    await ensureSlug(prisma.successStory, d, existing);
    return d;
  },
};

// ───────── Team ─────────

const TEAM_SECTIONS = ['LEADERSHIP', 'BOARD', 'TRAINER', 'COORDINATOR'] as const;
/** Optional https profile link (Instagram, LinkedIn…). */
const optSocial = z
  .union([z.string().trim().max(300).regex(/^https:\/\/\S+$/i, 'Use a full https:// link'), z.literal(''), z.null()])
  .optional()
  .transform((v) => (v === '' ? null : v));

export const team: ResourceConfig<TeamMember> = {
  delegate: () => prisma.teamMember,
  schema: z.object({
    name: str(2, 150, 'Name'),
    role: str(2, 150, 'Role'),
    bio: optStr(2000),
    photoUrl: optMedia,
    isFounder: z.boolean().default(false),
    section: z.enum(TEAM_SECTIONS).default('LEADERSHIP'),
    instagramUrl: optSocial,
    linkedinUrl: optSocial,
    facebookUrl: optSocial,
    xUrl: optSocial,
    isPlaceholder: z.boolean().default(false),
    sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
    isPublished: z.boolean().default(true),
  }),
  search: (q) => [contains('name')(q), contains('role')(q)],
  filters: { section: oneOf('section', TEAM_SECTIONS), isPublished: bool('isPublished') },
  sortable: ['sortOrder', 'name', 'createdAt'],
  defaultSort: ['sortOrder', 'asc'],
  allow: { reorder: true },
  async toDb(d, { existing }) {
    if (!existing) {
      const org = await prisma.organization.findFirst({ select: { id: true }, orderBy: { id: 'asc' } });
      if (!org) throw new HttpError(400, 'Create the organisation profile first.');
      d.organizationId = org.id;
      d.isPlaceholder = false; // people added by an admin are real
    } else if (existing.isPlaceholder) {
      // Editing a seeded placeholder card with real details (name or photo) makes it a real profile,
      // so it appears on the About page. Leftover placeholder bio text is cleared.
      const renamed = typeof d.name === 'string' && d.name.trim() !== existing.name;
      const photo = typeof d.photoUrl === 'string' && d.photoUrl !== existing.photoUrl;
      if (renamed || photo) {
        d.isPlaceholder = false;
        const bio = (typeof d.bio === 'string' ? d.bio : existing.bio) ?? '';
        if (/^placeholder/i.test(bio.trim())) d.bio = null;
      }
    }
    return d;
  },
  afterWrite: clearOrganizationCache,
};

// ───────── SEO ─────────

export const seo: ResourceConfig<SeoSetting> = {
  delegate: () => prisma.seoSetting,
  schema: z.object({
    path: z
      .string()
      .trim()
      .max(160)
      .regex(/^\/[a-z0-9\-/]*$/, 'Path must start with / and contain lowercase letters, numbers, / or -'),
    title: str(3, 70, 'Title'),
    description: str(20, 320, 'Description'),
    ogImage: optMedia,
    noindex: z.boolean().default(false),
  }),
  search: (q) => [contains('path')(q), contains('title')(q)],
  sortable: ['path', 'updatedAt'],
  defaultSort: ['path', 'asc'],
  afterWrite: clearOrganizationCache,
};

// ───────── CMS page sections ─────────

export const pageSections: ResourceConfig<PageSection> = {
  delegate: () => prisma.pageSection,
  updateSchema: z.object({
    title: optStr(255),
    subtitle: optStr(2000),
    body: optStr(10000),
    image: optMedia,
    ctaLabel: optStr(80),
    ctaUrl: z
      .union([z.string().trim().max(255).regex(/^(\/[\w\-/?=&#.]*|https:\/\/\S+)$/, 'Use a site path like /donate or an https:// URL'), z.literal(''), z.null()])
      .optional()
      .transform((v) => (v === '' ? null : v)),
    isPublished: z.boolean().optional(),
  }),
  sortable: ['sortOrder'],
  defaultSort: ['sortOrder', 'asc'],
  filters: { pageName: (v) => ({ page: v }) },
  allow: { create: false, delete: false, update: true, reorder: true },
};

// ───────── Admin users (super admin only) ─────────

const passwordField = z.string().regex(PASSWORD_RULE, PASSWORD_HINT);

export const adminUsers: ResourceConfig<AdminUser> = {
  delegate: () => prisma.adminUser,
  roles: ['SUPER_ADMIN'],
  schema: z.object({
    name: str(2, 120, 'Name'),
    email: z.string().trim().toLowerCase().max(190).pipe(z.email('Enter a valid email')),
    role: z.enum(['SUPER_ADMIN', 'EDITOR']).default('EDITOR'),
    isActive: z.boolean().default(true),
    password: passwordField,
  }),
  updateSchema: z.object({
    name: str(2, 120, 'Name').optional(),
    email: z.string().trim().toLowerCase().max(190).pipe(z.email('Enter a valid email')).optional(),
    role: z.enum(['SUPER_ADMIN', 'EDITOR']).optional(),
    isActive: z.boolean().optional(),
    password: z.union([passwordField, z.literal('')]).optional(),
  }),
  search: (q) => [contains('name')(q), contains('email')(q)],
  sortable: ['name', 'email', 'createdAt', 'lastLoginAt'],
  defaultSort: ['createdAt', 'asc'],
  async toDb(d, { existing, res }) {
    const me = res.locals.admin!;
    if (existing && existing.id === me.id && (d.isActive === false || d.role === 'EDITOR')) {
      throw new HttpError(400, 'You cannot deactivate or demote your own account.');
    }
    if (existing?.role === 'SUPER_ADMIN' && (d.role === 'EDITOR' || d.isActive === false)) {
      const supers = await prisma.adminUser.count({ where: { role: 'SUPER_ADMIN', isActive: true } });
      if (supers <= 1) throw new HttpError(400, 'At least one active super admin is required.');
    }
    if (typeof d.password === 'string' && d.password) {
      d.passwordHash = await hashPassword(d.password);
      if (existing) await destroyUserSessions(existing.id); // force re-login after a reset
    }
    delete d.password;
    if (existing && d.isActive === false) await destroyUserSessions(existing.id);
    return d;
  },
  async beforeDelete(row, { res }) {
    if (row.id === res.locals.admin!.id) throw new HttpError(400, 'You cannot delete your own account.');
    if (row.role === 'SUPER_ADMIN' && (await prisma.adminUser.count({ where: { role: 'SUPER_ADMIN', isActive: true } })) <= 1) {
      throw new HttpError(400, 'At least one active super admin is required.');
    }
  },
  serialize: ({ passwordHash: _omit, ...u }) => u,
};

// ───────── Submissions ─────────

type DonationRow = Donation & { donor: Donor; cause: { title: string } | null };

const DONATION_STATUSES = ['PENDING', 'CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED', 'PARTIALLY_REFUNDED'];

/**
 * Only Razorpay TEST-mode records (and rows from the removed development mock) may be deleted.
 * Live-mode donations are financial records — even unpaid ones are kept, because a delayed
 * payment or webhook must always find its donation.
 */
export function isDeletableDonation(d: Pick<Donation, 'gatewayMode' | 'paymentGateway'>) {
  return d.gatewayMode === 'TEST' || d.paymentGateway === 'mock';
}

export const donations: ResourceConfig<DonationRow> = {
  delegate: () => prisma.donation,
  search: (q) => [
    { donationReference: { contains: q } },
    { gatewayPaymentId: { contains: q } },
    { gatewayOrderId: { contains: q } },
    { receiptNumber: { contains: q } },
    { donor: { fullName: { contains: q } } },
    { donor: { email: { contains: q } } },
  ],
  sortable: ['createdAt', 'amount', 'capturedAt', 'paymentStatus'],
  defaultSort: ['createdAt', 'desc'],
  filters: {
    paymentStatus: oneOf('paymentStatus', DONATION_STATUSES),
    // "successful" = captured at some point (incl. refunded), "open" = awaiting confirmation
    group: (v) =>
      v === 'successful'
        ? { paymentStatus: { in: ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'] } }
        : v === 'open'
          ? { paymentStatus: { in: ['PENDING', 'CREATED', 'AUTHORIZED'] } }
          : undefined,
    paymentMethod: (v) => (/^[a-z_]{2,30}$/.test(v) ? { paymentMethod: v } : undefined),
    gatewayMode: oneOf('gatewayMode', ['TEST', 'LIVE']),
    purpose: (v) => ({ purpose: v }),
    from: dateFrom('createdAt'),
    to: dateTo('createdAt'),
  },
  include: { donor: true, cause: { select: { title: true } }, _count: { select: { refunds: true } } },
  // Statuses come only from Razorpay (verify / webhook / reconcile). There is no manual edit.
  allow: { create: false, update: false, delete: true },
  serialize: (d) => ({ ...d, amount: Number(d.amount), amountRefunded: Number(d.amountRefunded), idempotencyKey: undefined, requestFingerprint: undefined, deletable: isDeletableDonation(d) }),
  async beforeDelete(row, { res }) {
    if (res.locals.admin?.role !== 'SUPER_ADMIN') throw new HttpError(403, 'Only super admins can delete donations.');
    if (!isDeletableDonation(row)) {
      throw new HttpError(400, 'Live-mode donations are financial records and cannot be deleted. Use a refund in Razorpay if money must be returned.');
    }
  },
  // Remove the donor too if this was their last donation (keeps the donor list clean).
  async afterDelete(row) {
    const left = await prisma.donation.count({ where: { donorId: row.donorId } });
    if (left === 0) await prisma.donor.delete({ where: { id: row.donorId } }).catch(() => undefined);
  },
  csv: {
    filename: 'donations',
    columns: [
      { header: 'Donation reference', value: (d) => d.donationReference },
      { header: 'Receipt No.', value: (d) => d.receiptNumber },
      { header: 'Payment status', value: (d) => d.paymentStatus },
      { header: 'Mode', value: (d) => d.gatewayMode },
      { header: 'Amount (INR)', value: (d) => Number(d.amount).toFixed(2) },
      { header: 'Refunded (INR)', value: (d) => Number(d.amountRefunded).toFixed(2) },
      { header: 'Net (INR)', value: (d) => (['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(d.paymentStatus) ? (Number(d.amount) - Number(d.amountRefunded)).toFixed(2) : '0.00') },
      { header: 'Currency', value: (d) => d.currency },
      { header: 'Purpose', value: (d) => d.purpose },
      { header: 'Cause', value: (d) => d.cause?.title },
      { header: 'Donor name', value: (d) => d.donor.fullName },
      { header: 'Donor email', value: (d) => d.donor.email },
      { header: 'Donor mobile', value: (d) => d.donor.mobile },
      { header: 'Anonymous', value: (d) => (d.anonymous ? 'Yes' : 'No') },
      { header: 'Gateway', value: (d) => d.paymentGateway },
      { header: 'Gateway order ID', value: (d) => d.gatewayOrderId },
      { header: 'Gateway payment ID', value: (d) => d.gatewayPaymentId },
      { header: 'Method', value: (d) => d.paymentMethod },
      { header: 'Failure reason', value: (d) => d.failureReason },
      { header: 'Created', value: (d) => d.createdAt },
      { header: 'Captured at', value: (d) => d.capturedAt },
    ],
  },
};

export const donors: ResourceConfig<Donor> = {
  delegate: () => prisma.donor,
  search: (q) => [contains('fullName')(q), contains('email')(q), contains('mobile')(q)],
  sortable: ['createdAt', 'fullName', 'email'],
  defaultSort: ['createdAt', 'desc'],
  include: { _count: { select: { donations: { where: { paymentStatus: { in: ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'] } } } } } },
  allow: { create: false, update: false, delete: false },
};

export const volunteers: ResourceConfig<Volunteer> = {
  delegate: () => prisma.volunteer,
  updateSchema: z.object({ status: z.enum(['RECEIVED', 'CONTACTED', 'ACCEPTED', 'DECLINED']) }),
  search: (q) => [contains('fullName')(q), contains('email')(q), contains('city')(q), contains('referenceId')(q)],
  sortable: ['createdAt', 'fullName', 'city', 'status'],
  defaultSort: ['createdAt', 'desc'],
  filters: { status: oneOf('status', ['RECEIVED', 'CONTACTED', 'ACCEPTED', 'DECLINED']), from: dateFrom('createdAt'), to: dateTo('createdAt') },
  allow: { create: false },
  serialize: (v) => ({ ...v, skills: parseJson<string[]>(v.skills, []), interests: parseJson<string[]>(v.interests, []) }),
  csv: {
    filename: 'volunteers',
    columns: [
      { header: 'Reference ID', value: (v) => v.referenceId },
      { header: 'Status', value: (v) => v.status },
      { header: 'Name', value: (v) => v.fullName },
      { header: 'Email', value: (v) => v.email },
      { header: 'Phone', value: (v) => v.phone },
      { header: 'City', value: (v) => v.city },
      { header: 'Occupation', value: (v) => v.occupation },
      { header: 'Skills', value: (v) => parseJson<string[]>(v.skills, []).join('; ') },
      { header: 'Interests', value: (v) => parseJson<string[]>(v.interests, []).join('; ') },
      { header: 'Availability', value: (v) => v.availability },
      { header: 'Applied', value: (v) => v.createdAt },
    ],
  },
};

export const enquiries: ResourceConfig<ContactEnquiry> = {
  delegate: () => prisma.contactEnquiry,
  updateSchema: z.object({ status: z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED']) }),
  search: (q) => [contains('fullName')(q), contains('email')(q), contains('subject')(q), contains('referenceId')(q)],
  sortable: ['createdAt', 'fullName', 'status'],
  defaultSort: ['createdAt', 'desc'],
  filters: { status: oneOf('status', ['NEW', 'IN_PROGRESS', 'RESOLVED']) },
  allow: { create: false },
};

export const newsletter: ResourceConfig<NewsletterSubscriber> = {
  delegate: () => prisma.newsletterSubscriber,
  updateSchema: z.object({ status: z.enum(['SUBSCRIBED', 'UNSUBSCRIBED']) }),
  search: (q) => [contains('email')(q)],
  sortable: ['subscribedAt', 'email', 'status'],
  defaultSort: ['subscribedAt', 'desc'],
  filters: { status: oneOf('status', ['SUBSCRIBED', 'UNSUBSCRIBED']) },
  allow: { create: false },
  serialize: ({ unsubscribeToken: _t, ...s }) => s,
  csv: {
    filename: 'newsletter-subscribers',
    columns: [
      { header: 'Email', value: (s) => s.email },
      { header: 'Status', value: (s) => s.status },
      { header: 'Source', value: (s) => s.source },
      { header: 'Subscribed', value: (s) => s.subscribedAt },
    ],
  },
};

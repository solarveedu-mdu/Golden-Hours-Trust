import express, { Router, type Request, type Response } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { v2 as cloudinary } from 'cloudinary';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { env, isProd } from '../config/env.js';
import { HttpError, notFound } from '../utils/httpError.js';
import { parseJson, toJson } from '../utils/json.js';
import { hashPassword, PASSWORD_HINT, PASSWORD_RULE, verifyPassword } from '../utils/password.js';
import { requireAdmin, requireAdminHeader } from '../middleware/adminAuth.js';
import { authenticate, createSession, destroySession, destroyUserSessions, publicAdmin, resolveSession, SESSION_COOKIE } from '../services/auth.service.js';
import { clearOrganizationCache } from '../services/organization.service.js';
import { isCloudinaryEnabled } from '../services/media.service.js';
import { resourceRouter, sendCsv } from './crud.js';
import { breakdowns, donationTotals, monthlyRevenue, periodRevenue, yearlyRevenue } from '../services/analytics.service.js';
import { adminRefundDonation, adminSyncDonation, CAPTURED_STATES, clearDonationSettingsCache, getDonationPurposes, renderDonationReceipt } from '../services/donation.service.js';
import { gatewayMode, paymentsConfigured } from '../config/env.js';
import * as R from './resources.js';

export const admin = Router();

admin.use(requireAdminHeader, express.json({ limit: '200kb' }));

const zodFail = (e: z.ZodError) => {
  const fields: Record<string, string> = {};
  for (const i of e.issues) fields[i.path.join('.') || '_'] ??= i.message;
  return new HttpError(422, 'Please check the highlighted fields.', { fields });
};
const parse = <T>(schema: z.ZodType<T>, data: unknown): T => {
  const r = schema.safeParse(data);
  if (!r.success) throw zodFail(r.error);
  return r.data;
};

// ─────────────────────────── Authentication ───────────────────────────

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isProd ? 10 : 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { success: false, message: 'Too many sign-in attempts. Please wait 15 minutes and try again.' },
});

const cookieOpts = () => ({
  httpOnly: true,
  secure: isProd,
  sameSite: 'strict' as const,
  path: '/',
  maxAge: env.ADMIN_SESSION_HOURS * 3600_000,
});

admin.post('/auth/login', loginLimiter, async (req, res) => {
  const { email, password } = parse(z.object({ email: z.string().trim().max(190), password: z.string().max(200) }), req.body);
  const user = await authenticate(email, password);
  if (!user) throw new HttpError(401, 'Incorrect email or password.');
  const { token } = await createSession(user.id, { ip: req.ip, userAgent: req.get('user-agent') });
  res.cookie(SESSION_COOKIE, token, cookieOpts());
  res.json({ success: true, data: publicAdmin(user) });
});

admin.post('/auth/logout', async (req, res) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (token) await destroySession(token);
  res.clearCookie(SESSION_COOKIE, { ...cookieOpts(), maxAge: undefined });
  res.json({ success: true });
});

/** Session probe used by the admin app on load: 200 with null when signed out (avoids noisy 401s). */
admin.get('/auth/session', async (req, res) => {
  const user = await resolveSession(req.cookies?.[SESSION_COOKIE]);
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: user ? publicAdmin(user) : null });
});

// Everything below requires a valid admin session.
admin.use(requireAdmin);

admin.get('/auth/me', (_req, res) => res.json({ success: true, data: publicAdmin(res.locals.admin!) }));

admin.put('/auth/password', async (req, res) => {
  const b = parse(z.object({ currentPassword: z.string().max(200), newPassword: z.string().regex(PASSWORD_RULE, PASSWORD_HINT) }), req.body);
  const me = res.locals.admin!;
  if (!(await verifyPassword(b.currentPassword, me.passwordHash))) throw new HttpError(422, 'Current password is incorrect.', { fields: { currentPassword: 'Incorrect password' } });
  await prisma.adminUser.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(b.newPassword) } });
  await destroyUserSessions(me.id, req.cookies?.[SESSION_COOKIE]); // sign out other devices
  res.json({ success: true, message: 'Password updated.' });
});

// ─────────────────────────── Dashboard ───────────────────────────

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

admin.get('/dashboard', async (_req, res) => {
  const now = new Date();
  const [totals, periods, volunteers, newVolunteers, activeProjects, completedProjects, upcomingEvents, newEnquiries, subscribers, monthly, recentDonations, recentVolunteers, recentEnquiries] =
    await Promise.all([
      donationTotals(),
      periodRevenue(now),
      prisma.volunteer.count(),
      prisma.volunteer.count({ where: { status: 'RECEIVED' } }),
      prisma.project.count({ where: { status: 'ACTIVE' } }),
      prisma.project.count({ where: { status: 'COMPLETED' } }),
      prisma.event.count({ where: { startDate: { gte: now }, isPublished: true } }),
      prisma.contactEnquiry.count({ where: { status: 'NEW' } }),
      prisma.newsletterSubscriber.count({ where: { status: 'SUBSCRIBED' } }),
      monthlyRevenue(12),
      prisma.donation.findMany({
        where: { gatewayMode, paymentStatus: { in: CAPTURED_STATES } },
        orderBy: { capturedAt: 'desc' },
        take: 6,
        select: { id: true, donationReference: true, amount: true, purpose: true, capturedAt: true, anonymous: true, paymentStatus: true, donor: { select: { fullName: true } } },
      }),
      prisma.volunteer.findMany({ orderBy: { createdAt: 'desc' }, take: 6, select: { id: true, fullName: true, city: true, status: true, createdAt: true, interests: true } }),
      prisma.contactEnquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 6, select: { id: true, fullName: true, subject: true, status: true, createdAt: true } }),
    ]);

  res.json({
    success: true,
    data: {
      kpis: {
        // Verified Razorpay figures only (current mode). Net = captured - refunded.
        totalDonations: totals.netDonations,
        totalCaptured: totals.totalCaptured,
        totalRefunded: totals.totalRefunded,
        donationCount: totals.successfulCount,
        averageDonation: totals.averageDonation,
        pendingDonations: totals.pendingCount,
        pendingAmount: totals.pendingAmount,
        failedDonations: totals.failedCount,
        thisMonthDonations: periods.thisMonth.net,
        thisMonthCount: periods.thisMonth.count,
        thisYearDonations: periods.thisYear.net,
        totalDonors: totals.donorCount,
        totalVolunteers: volunteers,
        newVolunteers,
        activeProjects,
        completedProjects,
        upcomingEvents,
        newEnquiries,
        subscribers,
      },
      paymentMode: gatewayMode,
      paymentsConfigured,
      monthly,
      recentDonations: recentDonations.map((d) => ({ ...d, amount: num(d.amount), donorName: d.anonymous ? 'Anonymous' : d.donor.fullName, donor: undefined })),
      recentVolunteers: recentVolunteers.map((v) => ({ ...v, interests: parseJson<string[]>(v.interests, []) })),
      recentEnquiries,
    },
  });
});

// ─────────────────────────── Reports ───────────────────────────

admin.get('/reports', async (req, res) => {
  const months = parse(z.coerce.number().int().min(3).max(36).default(12), req.query.months ?? undefined);
  const [totals, periods, monthly, yearly, b, volunteersByStatus] = await Promise.all([
    donationTotals(),
    periodRevenue(),
    monthlyRevenue(months),
    yearlyRevenue(),
    breakdowns(),
    prisma.volunteer.groupBy({ by: ['status'], _count: true }),
  ]);
  res.json({
    success: true,
    data: {
      paymentMode: gatewayMode,
      totals,
      periods,
      monthly,
      yearly,
      ...b,
      volunteersByStatus: volunteersByStatus.map((v) => ({ status: v.status, count: v._count })),
    },
  });
});

// ─────────────────────────── Donor detail ───────────────────────────

admin.get('/donors/:id/summary', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new HttpError(400, 'Invalid ID');
  const donor = await prisma.donor.findUnique({ where: { id } });
  if (!donor) throw notFound('Donor');
  const [agg, donationsList] = await Promise.all([
    prisma.donation.aggregate({ where: { donorId: id, gatewayMode, paymentStatus: { in: CAPTURED_STATES } }, _sum: { amount: true, amountRefunded: true }, _count: true }),
    prisma.donation.findMany({
      where: { donorId: id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, donationReference: true, amount: true, paymentStatus: true, gatewayMode: true, purpose: true, createdAt: true },
    }),
  ]);
  res.json({
    success: true,
    data: {
      ...donor,
      totalGiven: Math.round((num(agg._sum.amount) - num(agg._sum.amountRefunded)) * 100) / 100,
      successfulDonations: agg._count,
      donations: donationsList.map((d) => ({ ...d, amount: num(d.amount) })),
    },
  });
});

// ─────────────────────────── Event registrations ───────────────────────────

admin.get('/events/:id/registrations', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new HttpError(400, 'Invalid ID');
  const rows = await prisma.eventRegistration.findMany({ where: { eventId: id }, orderBy: { createdAt: 'desc' }, take: 1000 });
  if (req.query.format === 'csv') {
    return sendCsv(res, `event-${id}-registrations`, [
      { header: 'Registration ID', value: (r) => r.referenceId },
      { header: 'Name', value: (r) => r.fullName },
      { header: 'Email', value: (r) => r.email },
      { header: 'Phone', value: (r) => r.phone },
      { header: 'Attendees', value: (r) => r.attendees },
      { header: 'Status', value: (r) => r.status },
      { header: 'Registered', value: (r) => r.createdAt },
    ], rows);
  }
  res.json({ success: true, data: rows });
});

admin.put('/registrations/:id', async (req, res) => {
  const id = Number(req.params.id);
  const { status } = parse(z.object({ status: z.enum(['CONFIRMED', 'CANCELLED', 'WAITLISTED']) }), req.body);
  const row = await prisma.eventRegistration.update({ where: { id }, data: { status } }).catch(() => null);
  if (!row) throw notFound('Registration');
  res.json({ success: true, data: row });
});

// ─────────────────────────── Organisation (About Us CMS) ───────────────────────────

const optText = (max: number) =>
  z
    .union([z.string().trim().max(max), z.null()])
    .optional()
    .transform((v) => (v === '' ? null : v));

const orgSchema = z.object({
  name: z.string().trim().min(2).max(150),
  tagline: optText(255),
  shortDescription: z.string().trim().min(10).max(1000),
  about: z.string().trim().min(10).max(10000),
  story: optText(20000),
  mission: z.string().trim().min(10).max(2000),
  vision: z.string().trim().min(10).max(2000),
  coreValues: z.array(z.object({ title: z.string().trim().min(1).max(80), description: z.string().trim().min(1).max(400) })).max(12),
  timeline: z.array(z.object({ year: z.string().trim().min(1).max(20), title: z.string().trim().min(1).max(120), description: z.string().trim().max(500) })).max(40),
  foundedYear: z.union([z.coerce.number().int().min(1800).max(2100), z.null(), z.literal('')]).optional().transform((v) => (v === '' ? null : v)),
  registrationType: optText(120),
  registrationNumber: optText(120),
  registrationVerified: z.boolean(),
  taxExemptionDetails: optText(2000),
  taxExemptionVerified: z.boolean(),
  pan: optText(20),
  email: z.union([z.email(), z.literal(''), z.null()]).optional().transform((v) => (v === '' ? null : v)),
  phone: optText(30),
  whatsapp: optText(30),
  addressLine: optText(255),
  city: optText(100),
  state: optText(100),
  country: z.string().trim().min(2).max(100),
  postalCode: optText(20),
  latitude: z.union([z.coerce.number().min(-90).max(90), z.null(), z.literal('')]).optional().transform((v) => (v === '' ? null : v)),
  longitude: z.union([z.coerce.number().min(-180).max(180), z.null(), z.literal('')]).optional().transform((v) => (v === '' ? null : v)),
  // Company logo: an https URL (e.g. Cloudinary) or a file uploaded through the admin (/uploads/...).
  logoUrl: z
    .union([z.string().trim().max(500).refine((v) => /^https:\/\/\S+$/i.test(v) || /^\/uploads\/[\w.-]+$/.test(v), 'Upload an image or use an https:// URL'), z.literal(''), z.null()])
    .optional()
    .transform((v) => (v === '' ? null : v)),
  socialLinks: z.partialRecord(z.enum(['facebook', 'instagram', 'x', 'youtube', 'linkedin']), z.union([z.url({ protocol: /^https$/ }), z.literal('')])).default({}),
  // Red certification strip above the navbar (ISO text + Darpan / 80G / CSR numbers).
  topBar: z
    .object({
      enabled: z.boolean(),
      text: z.string().trim().max(150).default(''),
      items: z
        .array(z.object({ label: z.string().trim().max(40), value: z.string().trim().max(80) }))
        .max(8)
        .default([])
        .transform((a) => a.filter((i) => i.label && i.value)),
    })
    .default({ enabled: false, text: '', items: [] }),
});

admin.get('/organization', async (_req, res) => {
  const org = await prisma.organization.findFirst({ orderBy: { id: 'asc' } });
  if (!org) throw notFound('Organisation');
  res.json({
    success: true,
    data: {
      ...org,
      latitude: org.latitude === null ? null : Number(org.latitude),
      longitude: org.longitude === null ? null : Number(org.longitude),
      coreValues: parseJson(org.coreValues, []),
      timeline: parseJson(org.timeline, []),
      socialLinks: parseJson(org.socialLinks, {}),
      topBar: parseJson(org.topBar, { enabled: false, text: '', items: [] }),
    },
  });
});

admin.put('/organization', async (req, res) => {
  const b = parse(orgSchema, req.body);
  const org = await prisma.organization.findFirst({ orderBy: { id: 'asc' }, select: { id: true } });
  if (!org) throw notFound('Organisation');
  if (b.registrationVerified && !b.registrationNumber) {
    throw new HttpError(422, 'Add the registration number before marking it verified.', { fields: { registrationNumber: 'Required when verified' } });
  }
  if (b.taxExemptionVerified && !b.taxExemptionDetails) {
    throw new HttpError(422, 'Add the tax-exemption details before marking them verified.', { fields: { taxExemptionDetails: 'Required when verified' } });
  }
  const social = Object.fromEntries(Object.entries(b.socialLinks).filter(([, v]) => v));
  await prisma.organization.update({
    where: { id: org.id },
    data: { ...b, coreValues: toJson(b.coreValues), timeline: toJson(b.timeline), socialLinks: toJson(social), topBar: toJson(b.topBar) },
  });
  clearOrganizationCache();
  res.json({ success: true, message: 'Organisation details saved.' });
});

// ─────────────────────────── Site settings ───────────────────────────

const statItem = z.object({ key: z.string().trim().min(1).max(40), label: z.string().trim().min(1).max(60), value: z.coerce.number().min(0).max(1e10), suffix: z.string().max(5).optional().default('') });
const SETTINGS: Record<string, z.ZodType> = {
  impact_stats: z.object({ verified: z.boolean(), note: z.string().trim().max(200).optional(), items: z.array(statItem).min(1).max(8) }),
  impact_areas: z.object({
    verified: z.boolean(),
    areas: z
      .array(z.object({ key: z.string().trim().min(1).max(40), title: z.string().trim().min(1).max(80), metric: z.string().trim().min(1).max(80), value: z.coerce.number().min(0).max(1e10), photo: z.string().trim().max(500) }))
      .max(12),
  }),
  donation_presets: z.array(z.coerce.number().int().min(env.DONATION_MIN_AMOUNT).max(env.DONATION_MAX_AMOUNT)).min(2).max(6),
  donation_purposes: z
    .array(z.string().trim().min(2).max(120))
    .min(1)
    .max(20)
    .transform((a) => [...new Set(a)]),
  branding: z.object({ showNameWithLogo: z.boolean() }),
  // “Our Events” stacked photo carousel on the Events page.
  events_showcase: z.object({
    enabled: z.boolean(),
    eyebrow: z.string().trim().max(60).default(''),
    title: z.string().trim().max(80).default(''),
    /** auto = event cover photos + gallery images; custom = the slides below. */
    source: z.enum(['auto', 'custom']),
    slides: z
      .array(
        z.object({
          image: z.string().trim().max(500).refine((v) => /^https:\/\/\S+$/i.test(v) || /^\/uploads\/[\w.-]+$/.test(v), 'Upload a photo'),
          title: z.string().trim().max(120).default(''),
          link: z
            .string()
            .trim()
            .max(300)
            .refine((v) => v === '' || v.startsWith('/') || /^https:\/\/\S+$/i.test(v), 'Use a page path like /events/… or an https:// link')
            .default(''),
        }),
      )
      .max(30)
      .default([]),
  }),
};

admin.get('/settings', async (_req, res) => {
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: Object.keys(SETTINGS) } } });
  const data: Record<string, unknown> = Object.fromEntries(rows.map((r) => [r.key, parseJson(r.value, null)]));
  data.donation_purposes ??= await getDonationPurposes();
  res.json({ success: true, data });
});

admin.put('/settings/:key', async (req, res) => {
  const key = String(req.params.key);
  const schema = SETTINGS[key];
  if (!schema) throw notFound('Setting');
  const value = parse(schema, req.body);
  await prisma.siteSetting.upsert({ where: { key }, update: { value: toJson(value) }, create: { key, value: toJson(value), isPublic: true } });
  if (key.startsWith('donation_')) clearDonationSettingsCache();
  res.json({ success: true, message: 'Settings saved.', data: value });
});

// ─────────────────────────── Uploads ───────────────────────────

const MIME: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => (MIME[file.mimetype] ? cb(null, true) : cb(new HttpError(415, 'Only JPG, PNG, WebP or AVIF images are allowed.'))),
});

/** Verify the file really is the image type it claims to be (magic bytes), not just its extension/MIME. */
function sniff(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  if (buf.subarray(4, 12).toString().startsWith('ftypavi')) return 'image/avif';
  return null;
}

admin.post(
  '/uploads',
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: 'draft-7', legacyHeaders: false }),
  (req: Request, res: Response, next) =>
    upload.single('file')(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) return next(new HttpError(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400, err.code === 'LIMIT_FILE_SIZE' ? `Image must be under ${env.MAX_UPLOAD_MB} MB.` : 'Upload failed.'));
      next(err);
    }),
  async (req, res) => {
    const file = req.file;
    if (!file) throw new HttpError(400, 'Please choose an image to upload.');
    const real = sniff(file.buffer);
    if (!real || real !== file.mimetype) throw new HttpError(415, 'The file does not appear to be a valid image.');

    if (isCloudinaryEnabled() && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET) {
      const result = await new Promise<{ secure_url: string; public_id: string; width: number; height: number }>((resolve, reject) => {
        cloudinary.uploader
          .upload_stream({ folder: 'golden-heart-trust', resource_type: 'image' }, (error, r) => (error || !r ? reject(error) : resolve(r)))
          .end(file.buffer);
      });
      return res.status(201).json({ success: true, data: { url: result.secure_url, publicId: result.public_id, width: result.width, height: result.height } });
    }

    const dir = path.resolve(env.UPLOAD_DIR);
    await mkdir(dir, { recursive: true });
    const name = `${Date.now().toString(36)}-${randomBytes(6).toString('hex')}.${MIME[real]}`;
    await writeFile(path.join(dir, name), file.buffer, { flag: 'wx' });
    res.status(201).json({ success: true, data: { url: `/uploads/${name}` } });
  },
);

// ─────────────────────────── Lookups for form selects ───────────────────────────

admin.get('/lookups', async (_req, res) => {
  const [causes, projects, events] = await Promise.all([
    prisma.cause.findMany({ select: { id: true, title: true }, orderBy: { sortOrder: 'asc' } }),
    prisma.project.findMany({ select: { id: true, title: true }, orderBy: { title: 'asc' } }),
    prisma.event.findMany({ select: { id: true, title: true }, orderBy: { startDate: 'desc' } }),
  ]);
  res.json({ success: true, data: { causes, projects, events } });
});

// ─────────────────────────── Resources ───────────────────────────

admin.use('/causes', resourceRouter(R.causes));
admin.use('/projects', resourceRouter(R.projects));
admin.use('/events', resourceRouter(R.events));
admin.use('/gallery', resourceRouter(R.gallery));
admin.use('/testimonials', resourceRouter(R.testimonials));
admin.use('/success-stories', resourceRouter(R.successStories));
admin.use('/team', resourceRouter(R.team));
admin.use('/seo', resourceRouter(R.seo));
// Homepage hero slider: slides are page sections with keys 'slide-*' that can be added/removed.
admin.post('/page-sections/slides', async (_req, res) => {
  const last = await prisma.pageSection.aggregate({ where: { page: 'home', key: { startsWith: 'slide-' } }, _max: { sortOrder: true } });
  const row = await prisma.pageSection.create({
    data: { page: 'home', key: 'slide-' + randomBytes(4).toString('hex'), label: 'Hero slide', title: 'New slide', subtitle: '', sortOrder: (last._max.sortOrder ?? 0) + 1, isPublished: false },
  });
  res.status(201).json({ success: true, message: 'Slide added (unpublished).', data: row });
});
admin.delete('/page-sections/:id', async (req, res) => {
  const row = await prisma.pageSection.findUnique({ where: { id: Number(req.params.id) || 0 } });
  if (!row) throw notFound('Section');
  if (!row.key.startsWith('slide-')) throw new HttpError(400, 'Only slider slides can be deleted. Unpublish other sections instead.');
  const remaining = await prisma.pageSection.count({ where: { page: 'home', key: { startsWith: 'slide-' } } });
  if (remaining <= 1) throw new HttpError(400, 'The slider needs at least one slide.');
  await prisma.pageSection.delete({ where: { id: row.id } });
  res.json({ success: true, message: 'Slide deleted.' });
});
admin.use('/page-sections', resourceRouter(R.pageSections));
// ─────────────────────────── Donations (payment management) ───────────────────────────
// Admins can inspect, sync from Razorpay and refund through Razorpay, but can never set a payment
// status by hand: every successful status originates from verified gateway data.

const donationId = (raw: unknown) => {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Invalid ID');
  return id;
};
const requireSuper = (res: Response, what: string) => {
  if (res.locals.admin?.role !== 'SUPER_ADMIN') throw new HttpError(403, `Only super admins can ${what}.`);
};

admin.get('/donations/:id/details', async (req, res) => {
  const d = await prisma.donation.findUnique({
    where: { id: donationId(req.params.id) },
    include: {
      donor: true,
      cause: { select: { title: true, slug: true } },
      refunds: { orderBy: { createdAt: 'desc' } },
      auditLogs: { orderBy: { createdAt: 'desc' }, take: 100 },
      webhookEvents: {
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: { id: true, gatewayEventId: true, eventType: true, processingStatus: true, attempts: true, errorMessage: true, processedAt: true, createdAt: true },
      },
    },
  });
  if (!d) throw notFound('Donation');
  const { idempotencyKey: _k, requestFingerprint: _f, ...rest } = d;
  res.json({
    success: true,
    data: {
      ...rest,
      amount: num(d.amount),
      amountRefunded: num(d.amountRefunded),
      refunds: d.refunds.map((r) => ({ ...r, amount: num(r.amount) })),
      deletable: R.isDeletableDonation(d),
      currentMode: gatewayMode,
    },
  });
});

admin.post('/donations/:id/sync', async (req, res) => {
  const d = await adminSyncDonation(donationId(req.params.id), res.locals.admin!.id);
  res.json({ success: true, message: `Synced with Razorpay. Status: ${d.paymentStatus.toLowerCase().replace('_', ' ')}.`, data: { paymentStatus: d.paymentStatus } });
});

admin.post('/donations/:id/refund', async (req, res) => {
  requireSuper(res, 'issue refunds');
  const b = parse(z.object({ amount: z.coerce.number().positive().max(10_000_000).optional(), reason: z.string().trim().max(200).optional() }), req.body ?? {});
  const d = await adminRefundDonation(donationId(req.params.id), b.amount, b.reason, res.locals.admin!.id);
  res.json({ success: true, message: 'Refund requested through Razorpay.', data: { paymentStatus: d.paymentStatus, amountRefunded: num(d.amountRefunded) } });
});

admin.get('/donations/:id/receipt.pdf', async (req, res) => {
  const { pdf, filename } = await renderDonationReceipt({ id: donationId(req.params.id) });
  res.set('Cache-Control', 'no-store');
  res.set('Content-Type', 'application/pdf');
  res.set('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(pdf);
});

// Bulk clean-up of Razorpay TEST-mode records (super admin only). Live donations are never touched.
admin.post('/donations/delete-test', async (_req, res) => {
  requireSuper(res, 'delete donations');
  const where = { OR: [{ gatewayMode: 'TEST' as const }, { paymentGateway: 'mock' }] };
  const rows = await prisma.donation.findMany({ where, select: { donorId: true } });
  const { count } = await prisma.donation.deleteMany({ where });
  const donorIds = [...new Set(rows.map((r) => r.donorId))];
  if (donorIds.length) await prisma.donor.deleteMany({ where: { id: { in: donorIds }, donations: { none: {} } } });
  res.json({ success: true, message: count ? 'Deleted ' + count + ' test donation(s).' : 'No test donations to delete.', data: { count } });
});
admin.use('/donations', resourceRouter(R.donations));
admin.use('/donors', resourceRouter(R.donors));
admin.use('/volunteers', resourceRouter(R.volunteers));
admin.use('/enquiries', resourceRouter(R.enquiries));
admin.use('/newsletter', resourceRouter(R.newsletter));
admin.use('/admin-users', resourceRouter(R.adminUsers));


// Translate Prisma "record in use" errors into friendly messages for admin deletes.
admin.use((err: unknown, _req: Request, _res: Response, next: (e?: unknown) => void) => {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
    return next(new HttpError(409, 'This item is linked to other records and cannot be deleted. Unpublish it instead.'));
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    return next(new HttpError(409, 'Another item already uses this value (e.g. slug, email or path).'));
  }
  next(err);
});

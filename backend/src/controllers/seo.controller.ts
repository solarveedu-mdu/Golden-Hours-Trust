import type { Request, Response } from 'express';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';

const STATIC_PATHS: [path: string, priority: string, freq: string][] = [
  ['/', '1.0', 'weekly'],
  ['/about', '0.8', 'monthly'],
  ['/causes', '0.9', 'weekly'],
  ['/projects', '0.9', 'weekly'],
  ['/impact', '0.7', 'monthly'],
  ['/gallery', '0.6', 'weekly'],
  ['/events', '0.8', 'weekly'],
  ['/contact', '0.6', 'yearly'],
  ['/donate', '0.9', 'monthly'],
  ['/volunteer', '0.8', 'monthly'],
  ['/privacy-policy', '0.2', 'yearly'],
  ['/terms', '0.2', 'yearly'],
];

const xmlEscape = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

/** Dynamic sitemap.xml including every published cause, project and event. */
export async function sitemap(_req: Request, res: Response) {
  const base = env.PUBLIC_SITE_URL.replace(/\/$/, '');
  const [causes, projects, events] = await Promise.all([
    prisma.cause.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
    prisma.project.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true } }),
    prisma.event.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true } }),
  ]);

  const url = (loc: string, priority: string, freq: string, lastmod?: Date) =>
    `<url><loc>${xmlEscape(base + loc)}</loc>${lastmod ? `<lastmod>${lastmod.toISOString().slice(0, 10)}</lastmod>` : ''}<changefreq>${freq}</changefreq><priority>${priority}</priority></url>`;

  const body = [
    ...STATIC_PATHS.map(([p, pr, f]) => url(p, pr, f)),
    ...causes.map((c) => url(`/causes/${c.slug}`, '0.7', 'monthly', c.updatedAt)),
    ...projects.map((p) => url(`/projects/${p.slug}`, '0.7', 'monthly', p.updatedAt)),
    ...events.map((e) => url(`/events/${e.slug}`, '0.6', 'weekly', e.updatedAt)),
  ].join('');

  res.type('application/xml').set('Cache-Control', 'public, max-age=3600');
  res.send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`);
}

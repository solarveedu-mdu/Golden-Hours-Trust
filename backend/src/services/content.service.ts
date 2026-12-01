import type { Cause, Event, Gallery, Project, SuccessStory, Testimonial } from '@prisma/client';
import { parseJson } from '../utils/json.js';
import { resolveMediaUrl } from './media.service.js';

/** Serialisers turn DB rows into stable public JSON (numbers instead of Decimals, parsed JSON, no internal flags). */

export const serializeCause = (c: Cause) => ({
  id: c.id,
  slug: c.slug,
  title: c.title,
  category: c.category,
  icon: c.icon,
  shortDescription: c.shortDescription,
  coverImage: c.coverImage,
  isFeatured: c.isFeatured,
});

export const serializeCauseDetail = (c: Cause) => ({
  ...serializeCause(c),
  description: c.description,
  objectives: parseJson<string[]>(c.objectives, []),
  activities: parseJson<string[]>(c.activities, []),
});

type ProjectWithCause = Project & { cause?: Pick<Cause, 'slug' | 'title'> | null };

/** Editorial notes left in sample content (e.g. "[Sample event — replace …]") are stripped publicly. */
const NOTE_RE = /\bsample\b|placeholder|replace (this|with)/i;
const publicText = (text: string, isSample: boolean) =>
  isSample
    ? text
        .split(/\n\s*\n/)
        .map((para) => para.split(/(?<=[.!?\]])\s+/).filter((sentence) => !NOTE_RE.test(sentence)).join(' ').trim())
        .filter(Boolean)
        .join('\n\n')
    : text;

export const serializeProject = (p: ProjectWithCause) => ({
  id: p.id,
  slug: p.slug,
  title: p.title,
  summary: p.summary,
  location: p.location,
  image: p.image,
  startDate: p.startDate,
  endDate: p.endDate,
  // Sample projects never expose figures that could read as real achievements.
  budget: p.isSample || p.budget === null ? null : Number(p.budget),
  currency: p.currency,
  progress: p.isSample ? null : p.progress,
  beneficiaries: p.isSample ? null : p.beneficiaries,
  status: p.status,
  isFeatured: p.isFeatured,
  isSample: p.isSample,
  cause: p.cause ? { slug: p.cause.slug, title: p.cause.title } : null,
});

export const serializeProjectDetail = (p: ProjectWithCause) => ({ ...serializeProject(p), description: publicText(p.description, p.isSample) });

type EventWithCount = Event & { spotsTaken?: number };

export const serializeEvent = (e: EventWithCount) => {
  const isPast = (e.endDate ?? e.startDate) < new Date();
  const spotsLeft = e.capacity === null || e.spotsTaken === undefined ? null : Math.max(0, e.capacity - e.spotsTaken);
  return {
    id: e.id,
    slug: e.slug,
    title: e.title,
    summary: e.summary,
    image: e.image,
    startDate: e.startDate,
    endDate: e.endDate,
    location: e.location,
    venue: e.venue,
    capacity: e.capacity,
    spotsLeft,
    isPast,
    registrationOpen: e.registrationOpen && !isPast && spotsLeft !== 0,
    isSample: e.isSample,
  };
};

export const serializeEventDetail = (e: EventWithCount) => ({ ...serializeEvent(e), description: publicText(e.description, e.isSample) });

export const serializeGallery = (g: Gallery) => ({
  id: g.id,
  title: g.title,
  description: g.description,
  alt: g.alt,
  type: g.type,
  category: g.category,
  url: resolveMediaUrl(g.url, g.cloudinaryPublicId, { type: g.type }),
  thumbnailUrl: g.thumbnailUrl ?? (g.type === 'IMAGE' ? resolveMediaUrl(g.url, g.cloudinaryPublicId, { width: 800 }) : null),
  width: g.width,
  height: g.height,
  isSample: g.isSample,
});

export const serializeTestimonial = (t: Testimonial) => ({
  id: t.id,
  quote: t.quote,
  name: t.isAnonymous ? null : t.name,
  isAnonymous: t.isAnonymous,
  role: t.role,
  location: t.location,
  // Photos are only returned when explicit photo consent is recorded.
  photoUrl: t.photoConsent ? t.photoUrl : null,
  isSample: t.isSample,
});

type StoryWithCause = SuccessStory & { cause?: Pick<Cause, 'slug' | 'title'> | null };

export const serializeStory = (s: StoryWithCause) => ({
  id: s.id,
  slug: s.slug,
  title: s.title,
  beneficiaryName: s.isAnonymous ? null : s.beneficiaryName,
  isAnonymous: s.isAnonymous,
  location: s.location,
  summary: s.summary,
  story: s.story,
  photoUrl: s.photoConsent ? s.photoUrl : null,
  cause: s.cause ? { slug: s.cause.slug, title: s.cause.title } : null,
  isSample: s.isSample,
});

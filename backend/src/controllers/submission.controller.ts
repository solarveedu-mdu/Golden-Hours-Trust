import type { Request, Response } from 'express';
import type { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { HttpError, notFound } from '../utils/httpError.js';
import { referenceId, token } from '../utils/ids.js';
import { toJson } from '../utils/json.js';
import { formatDateTime } from '../utils/format.js';
import { layout, notifyTeam, queueMail } from '../services/mail.service.js';
import { organizationName } from '../services/organization.service.js';
import type {
  contactSchema,
  eventRegistrationSchema,
  newsletterSchema,
  unsubscribeSchema,
  volunteerSchema,
} from '../validators/forms.js';

// ───────── Volunteers ─────────

export async function registerVolunteer(_req: Request, res: Response) {
  const b = res.locals.body as z.infer<typeof volunteerSchema>;
  const ref = referenceId('VOL');

  await prisma.volunteer.create({
    data: {
      referenceId: ref,
      fullName: b.fullName,
      email: b.email,
      phone: b.phone,
      dateOfBirth: new Date(b.dateOfBirth),
      gender: b.gender,
      address: b.address,
      city: b.city,
      occupation: b.occupation,
      skills: toJson(b.skills),
      interests: toJson(b.interests),
      availability: b.availability,
      message: b.message,
      consentAt: new Date(),
    },
  });

  const { html, text } = layout({
    title: 'Welcome to the volunteer family',
    intro: `Dear ${b.fullName}, thank you for offering your time to ${organizationName()}. We have received your volunteer application and a member of our team will contact you soon.`,
    rows: [
      ['Application reference', ref],
      ['Areas of interest', b.interests.join(', ')],
      ['Availability', b.availability],
    ],
    outro: 'Please quote your reference ID in any correspondence about your application.',
  });
  queueMail({ to: b.email, subject: `Volunteer application received (${ref})`, html, text });
  notifyTeam(
    `New volunteer application ${ref}`,
    [
      ['Name', b.fullName],
      ['Email', b.email],
      ['Mobile', b.phone],
      ['City', b.city],
      ['Occupation', b.occupation],
      ['Skills', b.skills.join(', ')],
      ['Interests', b.interests.join(', ')],
      ['Availability', b.availability],
    ],
    b.email,
  );

  res.status(201).json({ success: true, message: 'Thank you! Your volunteer application has been received.', data: { referenceId: ref } });
}

// ───────── Contact ─────────

export async function submitContact(_req: Request, res: Response) {
  const b = res.locals.body as z.infer<typeof contactSchema>;
  const ref = referenceId('ENQ');
  await prisma.contactEnquiry.create({ data: { referenceId: ref, ...b } });

  const { html, text } = layout({
    title: 'We have received your message',
    intro: `Dear ${b.fullName}, thank you for contacting ${organizationName()}. Our team will get back to you as soon as possible.`,
    rows: [
      ['Reference', ref],
      ['Subject', b.subject],
    ],
  });
  queueMail({ to: b.email, subject: `We received your message (${ref})`, html, text });
  notifyTeam(
    `Contact enquiry: ${b.subject}`,
    [
      ['Reference', ref],
      ['Name', b.fullName],
      ['Email', b.email],
      ['Mobile', b.phone ?? '—'],
      ['Subject', b.subject],
      ['Message', b.message],
    ],
    b.email,
  );

  res.status(201).json({ success: true, message: 'Thank you! Your message has been sent.', data: { referenceId: ref } });
}

// ───────── Newsletter ─────────

export async function subscribeNewsletter(_req: Request, res: Response) {
  const b = res.locals.body as z.infer<typeof newsletterSchema>;
  const existing = await prisma.newsletterSubscriber.findUnique({ where: { email: b.email } });

  if (existing?.status === 'SUBSCRIBED') {
    // Same response as a new subscription — avoids revealing who is on the list.
    return res.status(200).json({ success: true, message: 'Thank you for subscribing!' });
  }

  const sub = existing
    ? await prisma.newsletterSubscriber.update({
        where: { id: existing.id },
        data: { status: 'SUBSCRIBED', subscribedAt: new Date(), unsubscribedAt: null, source: b.source },
      })
    : await prisma.newsletterSubscriber.create({ data: { email: b.email, unsubscribeToken: token(24), source: b.source } });

  const { html, text } = layout({
    title: 'Thank you for subscribing',
    intro: 'You will now receive occasional updates about our work, upcoming events and ways to help. We never share your email address.',
    cta: { label: 'Unsubscribe at any time', url: `${env.PUBLIC_SITE_URL}/newsletter/unsubscribe?token=${sub.unsubscribeToken}` },
  });
  queueMail({ to: b.email, subject: `Welcome to the ${organizationName()} newsletter`, html, text });

  res.status(201).json({ success: true, message: 'Thank you for subscribing!' });
}

export async function unsubscribeNewsletter(_req: Request, res: Response) {
  const b = res.locals.body as z.infer<typeof unsubscribeSchema>;
  const result = await prisma.newsletterSubscriber.updateMany({
    where: { unsubscribeToken: b.token },
    data: { status: 'UNSUBSCRIBED', unsubscribedAt: new Date() },
  });
  if (result.count === 0) throw new HttpError(404, 'This unsubscribe link is invalid or has expired.');
  res.json({ success: true, message: 'You have been unsubscribed.' });
}

// ───────── Event registration ─────────

export async function registerForEvent(req: Request, res: Response) {
  const b = res.locals.body as z.infer<typeof eventRegistrationSchema>;
  const raw = String(req.params.id);
  const where = /^\d+$/.test(raw) ? { id: Number(raw) } : { slug: raw.toLowerCase() };

  const ref = referenceId('EVT');
  const event = await prisma.$transaction(async (tx) => {
    const ev = await tx.event.findFirst({ where: { ...where, isPublished: true } });
    if (!ev) throw notFound('Event');
    if ((ev.endDate ?? ev.startDate) < new Date()) throw new HttpError(400, 'This event has already taken place.');
    if (!ev.registrationOpen) throw new HttpError(400, 'Registration for this event is closed.');

    const dup = await tx.eventRegistration.findUnique({ where: { eventId_email: { eventId: ev.id, email: b.email } } });
    if (dup) throw new HttpError(409, 'You have already registered for this event with this email address.');

    if (ev.capacity !== null) {
      const agg = await tx.eventRegistration.aggregate({ where: { eventId: ev.id, status: 'CONFIRMED' }, _sum: { attendees: true } });
      const left = ev.capacity - (agg._sum.attendees ?? 0);
      if (left < b.attendees) {
        throw new HttpError(409, left > 0 ? `Only ${left} spot(s) left for this event.` : 'Sorry, this event is fully booked.');
      }
    }

    await tx.eventRegistration.create({
      data: { referenceId: ref, eventId: ev.id, fullName: b.fullName, email: b.email, phone: b.phone, attendees: b.attendees, message: b.message },
    });
    return ev;
  });

  const { html, text } = layout({
    title: 'Your registration is confirmed',
    intro: `Dear ${b.fullName}, thank you for registering for "${event.title}". We look forward to seeing you!`,
    rows: [
      ['Registration ID', ref],
      ['Event', event.title],
      ['Date', formatDateTime(event.startDate)],
      ['Location', [event.venue, event.location].filter(Boolean).join(', ')],
      ['Attendees', String(b.attendees)],
    ],
    cta: { label: 'View event details', url: `${env.PUBLIC_SITE_URL}/events/${event.slug}` },
  });
  queueMail({ to: b.email, subject: `Registration confirmed: ${event.title}`, html, text });
  notifyTeam(`Event registration: ${event.title}`, [
    ['Registration ID', ref],
    ['Name', b.fullName],
    ['Email', b.email],
    ['Mobile', b.phone],
    ['Attendees', String(b.attendees)],
  ]);

  res.status(201).json({ success: true, message: 'You are registered! A confirmation email is on its way.', data: { referenceId: ref } });
}

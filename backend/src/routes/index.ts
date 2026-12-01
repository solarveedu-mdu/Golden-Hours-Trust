import { Router } from 'express';
import * as content from '../controllers/content.controller.js';
import * as donations from '../controllers/donation.controller.js';
import * as submissions from '../controllers/submission.controller.js';
import { validate } from '../middleware/validate.js';
import { spamGuard } from '../middleware/spamGuard.js';
import { formLimiter, paymentLimiter, receiptLimiter, statusLimiter } from '../middleware/rateLimiters.js';
import { idOrSlug } from '../validators/common.js';
import { causesQuery, eventsQuery, galleryQuery, listQuery, projectsQuery } from '../validators/queries.js';
import {
  accessTokenQuery,
  contactSchema,
  createOrderSchema,
  eventRegistrationSchema,
  newsletterSchema,
  referenceParamsSchema,
  unsubscribeSchema,
  verifyPaymentSchema,
  volunteerSchema,
} from '../validators/forms.js';

/**
 * Public API. Read endpoints expose published content only; write endpoints only create
 * submissions (donations, volunteers, enquiries, subscriptions, registrations).
 * Content management lives in the authenticated admin API (src/admin/routes.ts, mounted at /api/admin).
 */
export const api = Router();

api.get('/health', (_req, res) => res.json({ success: true, status: 'ok', time: new Date().toISOString() }));

// Organisation & CMS pages
api.get('/organization', content.getOrganizationHandler);
api.get('/pages/:page', content.getPage);

// Causes
api.get('/causes', validate(causesQuery, 'query'), content.listCauses);
api.get('/causes/:id', validate(idOrSlug, 'params'), content.getCause);

// Projects
api.get('/projects', validate(projectsQuery, 'query'), content.listProjects);
api.get('/projects/:id', validate(idOrSlug, 'params'), content.getProject);

// Donations (Razorpay). Statuses are never accepted from the browser.
api.post('/donations/create-order', paymentLimiter, validate(createOrderSchema), donations.createOrder);
api.post('/donations/verify-payment', paymentLimiter, validate(verifyPaymentSchema), donations.verifyPayment);
api.get('/donations/status/:reference', statusLimiter, validate(referenceParamsSchema, 'params'), validate(accessTokenQuery, 'query'), donations.getStatus);
api.post('/donations/:reference/checkout', paymentLimiter, validate(referenceParamsSchema, 'params'), donations.retryCheckout);
api.get('/donations/receipt/:reference', receiptLimiter, validate(referenceParamsSchema, 'params'), validate(accessTokenQuery, 'query'), donations.getReceipt);
// (POST /webhooks/razorpay is mounted in app.ts with a raw body parser.)

// Volunteers
api.post('/volunteers', formLimiter, spamGuard(['message']), validate(volunteerSchema), submissions.registerVolunteer);

// Events
api.get('/events', validate(eventsQuery, 'query'), content.listEvents);
api.get('/events/:id', validate(idOrSlug, 'params'), content.getEvent);
api.post(
  '/events/:id/register',
  formLimiter,
  validate(idOrSlug, 'params'),
  spamGuard(['message']),
  validate(eventRegistrationSchema),
  submissions.registerForEvent,
);

// Gallery, testimonials, success stories
api.get('/gallery', validate(galleryQuery, 'query'), content.listGallery);
api.get('/testimonials', validate(listQuery, 'query'), content.listTestimonials);
api.get('/success-stories', validate(listQuery, 'query'), content.listSuccessStories);

// Contact
api.post('/contact', formLimiter, spamGuard(['message', 'subject']), validate(contactSchema), submissions.submitContact);

// Newsletter
api.post('/newsletter', formLimiter, spamGuard([]), validate(newsletterSchema), submissions.subscribeNewsletter);
api.post('/newsletter/unsubscribe', formLimiter, validate(unsubscribeSchema), submissions.unsubscribeNewsletter);

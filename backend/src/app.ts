import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { admin } from './admin/routes.js';
import { corsOrigins, env, isProd } from './config/env.js';
import { api } from './routes/index.js';
import { webhook } from './controllers/donation.controller.js';
import { sitemap } from './controllers/seo.controller.js';
import { apiLimiter, webhookLimiter } from './middleware/rateLimiters.js';
import { errorHandler, notFoundHandler, requireJson } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY > 0) app.set('trust proxy', env.TRUST_PROXY);

  // Secure HTTP headers. The API serves JSON/PDF/XML only, so a strict CSP is safe here.
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      crossOriginResourcePolicy: { policy: 'same-site' },
      hsts: isProd,
    }),
  );

  app.use(
    cors({
      origin(origin, cb) {
        // Allow same-origin / server-to-server requests (no Origin header) and configured origins.
        if (!origin || corsOrigins.includes(origin)) return cb(null, true);
        cb(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'X-Requested-With'],
      credentials: true,
      exposedHeaders: ['Content-Disposition'],
      maxAge: 600,
    }),
  );

  app.use(compression());
  app.use(cookieParser());

  // Images uploaded through the admin panel when Cloudinary is not configured.
  app.use(
    '/uploads',
    express.static(path.resolve(env.UPLOAD_DIR), {
      maxAge: '30d',
      immutable: true,
      index: false,
      setHeaders: (res) => {
        res.set('X-Content-Type-Options', 'nosniff');
        res.set('Content-Security-Policy', "default-src 'none'");
      },
    }),
  );

  // Razorpay webhook needs the exact raw body for signature verification — mounted before express.json().
  // /api/donations/webhook is kept as an alias for dashboards configured with the earlier URL.
  const rawJson = express.raw({ type: () => true, limit: '256kb' });
  app.post('/api/webhooks/razorpay', webhookLimiter, rawJson, webhook);
  app.post('/api/donations/webhook', webhookLimiter, rawJson, webhook);

  // Authenticated admin API (session cookie + CSRF header). Mounted before the public JSON-only stack
  // because it accepts multipart image uploads.
  app.use('/api/admin', apiLimiter, admin);

  app.use('/api', apiLimiter, requireJson, express.json({ limit: '50kb' }), api);
  app.get('/sitemap.xml', sitemap);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

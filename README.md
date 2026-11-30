# Golden Heart Trust — Public NGO Website

The website and admin dashboard for **Golden Heart Trust**: a React + Vite + TypeScript frontend and a Node.js + Express + Prisma REST API on MySQL. It supports Razorpay donations with server-side verification and PDF receipts, volunteer registration, event registration, a contact form, a newsletter and a Cloudinary-ready gallery.

A secure **admin dashboard at `/admin`** manages every page's content, the homepage slider and section order, causes, projects, events, gallery, stories, team, SEO, donations, donors, volunteers, enquiries, newsletter subscribers, reports, admin users and settings. All dashboard figures come live from MySQL (see [Admin dashboard](#admin-dashboard)).

---

## Contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Local setup](#local-setup)
5. [Environment variables](#environment-variables)
6. [Payments (Razorpay)](#payments-razorpay)
7. [Email, Cloudinary, Maps & WhatsApp](#email-cloudinary-maps--whatsapp)
8. [API reference](#api-reference)
9. [Security](#security)
10. [SEO & accessibility](#seo--accessibility)
11. [Testing](#testing)
12. [Production deployment](#production-deployment)
13. [Admin dashboard](#admin-dashboard)
14. [Managing content](#managing-content)
15. [Before going live: content checklist](#before-going-live-content-checklist)

---

## Features

**Pages:** Home (14 sections), About Us, Our Causes (search and category filter) and cause details, Our Projects (active / upcoming / completed) and project details with a gallery, Our Impact, Gallery (photos and videos, masonry/grid, lightbox, fullscreen), Events (upcoming/past) and event details with registration, Contact (form, map, WhatsApp, social links), Donate, Donation status (successful / failed / processing / refunded) page, Volunteer, Privacy Policy, Terms, Newsletter unsubscribe, and a 404 page.

**Workflows:**
- Donations through real Razorpay Checkout (test or live mode, never simulated). The server creates the order, verifies the signature and confirms with the Razorpay API before a payment counts as captured. Signed, deduplicated webhooks and background reconciliation cover closed tabs and delayed confirmations, and refunds are tracked. Each captured donation gets a unique reference, a sequential receipt number, a confirmation email with the PDF receipt, and a token-protected receipt link.
- Volunteer applications, contact enquiries and event registrations (with capacity and duplicate checks). Each one is saved to MySQL, gets a reference ID, and sends a confirmation email plus a team notification.
- Newsletter sign-up, and unsubscribe through a token link that requires an explicit click.

**Design and motion:** a single brand system: Deep Forest `#123B2A`, Dark Green `#0A241A`, Emerald `#176B4D`, Luxury Gold `#D4AF65`, Champagne `#E8D5A5`, Warm Ivory `#FAF8F2` and Soft Cream `#F1EBDD`, defined as Tailwind theme tokens and CSS variables in `frontend/src/index.css`. Type is Cormorant Garamond and Manrope (self-hosted) on a fluid `clamp()` scale. Framer Motion provides:
- the homepage hero slider (crossfade, Ken Burns zoom, staggered headline reveal, progress indicators, swipe, pause/play)
- word-by-word text reveals, scroll-triggered and staggered reveals, parallax and image curtain reveals
- 3D-tilt cause cards, the cause marquee, the rotating values badge and animated counters
- page transitions, the animated mobile drawer, lightbox transitions and button micro-interactions

All motion uses transform and opacity, and respects `prefers-reduced-motion`.

**Data honesty:** there are no invented achievements, testimonials, registration numbers or contact details. Development placeholder content is flagged `isSample` and shows a visible **Sample** badge. Registration and tax-exemption details only appear once they are marked *verified* in the database. Impact charts only render when the figures are marked *verified*.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS v4, Framer Motion, React Router, Axios, React Hook Form, Zod, Lucide |
| Backend | Node.js, Express 5, TypeScript, Prisma ORM 6, Zod, Nodemailer, PDFKit, Helmet, express-rate-limit |
| Database | MySQL 8+ (also tested on MariaDB 10.4) |
| Integrations | Razorpay, Cloudinary, Google Maps embed, WhatsApp click-to-chat, SMTP email |

## Project structure

```
├── frontend/
│   ├── public/                 robots.txt, favicon, og-image
│   └── src/
│       ├── assets/             page imagery (placeholders — replace)
│       ├── components/         UI kit (Button, Img, Motion, Seo, Breadcrumbs, cards, Lightbox, forms…)
│       ├── context/            Organization provider (site-wide org data)
│       ├── hooks/              useApi, counters, spam guard, Razorpay loader…
│       ├── layouts/            RootLayout, Navbar, Footer
│       ├── pages/              one file per route
│       ├── sections/           homepage and shared page sections
│       ├── services/api.ts     typed API client
│       ├── types/              shared TypeScript types
│       └── utils/              formatting, responsive image helpers
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       15 models: Organization, TeamMember, Cause, Project, Donation, Donor,
│   │   │                       Volunteer, Event, EventRegistration, Gallery, Testimonial,
│   │   │                       SuccessStory, ContactEnquiry, NewsletterSubscriber, SiteSetting
│   │   ├── migrations/
│   │   └── seed.ts             development data (clearly marked samples)
│   ├── src/
│   │   ├── config/             env validation, Prisma client
│   │   ├── controllers/        content, donations, submissions, sitemap
│   │   ├── middleware/         validation, spam guard, rate limits, errors
│   │   ├── routes/             public API routes
│   │   ├── services/           payments, donations, receipts (PDF), mail, media (Cloudinary)
│   │   ├── utils/              ids, formatting, JSON helpers
│   │   └── validators/         Zod schemas
│   └── tests/api.test.ts       integration tests
├── deploy/                     nginx.conf, PM2 ecosystem file
└── README.md
```

## Local setup

**Prerequisites:** Node.js 20 or later, and MySQL 8+ (or MariaDB 10.4+, for example XAMPP).

### 1. Database

```sql
CREATE DATABASE golden_heart_trust CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- Only needed for `prisma migrate dev`:
CREATE DATABASE golden_heart_trust_shadow;
```

### 2. Backend

```bash
cd backend
cp .env.example .env              # then edit DATABASE_URL etc.
npm install
npx prisma migrate deploy         # or `npx prisma migrate dev` while changing the schema
npm run db:seed                   # development sample data
npm run dev                       # http://localhost:5000
```

Donations always go through real Razorpay. There is no simulated payment mode. For development, put Razorpay **test-mode** keys (`rzp_test_…`) in `backend/.env` with `RAZORPAY_MODE=test`, then run `npm run payments:check`. Without keys, the donate form reports that online donations are temporarily unavailable. See [docs/PAYMENTS.md](docs/PAYMENTS.md).

### 3. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev                       # http://localhost:5173 (proxies /api → :5000)
```

## Environment variables

**Backend (`backend/.env`):** see `backend/.env.example` for the full annotated list.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | `mysql://user:password@host:3306/golden_heart_trust` |
| `CORS_ORIGINS` | Comma-separated frontend origins allowed to call the API |
| `PUBLIC_SITE_URL` | Public site URL, used in emails, the sitemap and receipt links |
| `TRUST_PROXY` | Number of reverse proxies in front of the API (`1` behind Nginx), for correct client IPs in rate limiting |
| `RAZORPAY_MODE` | `test` or `live`. It must match the key prefix (`rzp_test_` / `rzp_live_`). `NODE_ENV=production` requires `live`. |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Razorpay API keys. The secret never leaves the server. |
| `RAZORPAY_WEBHOOK_SECRET` | Secret of the Razorpay webhook pointed at `/api/webhooks/razorpay` (required in production) |
| `RECEIPT_SIGNING_SECRET` | Signs donors' status and receipt links (32+ random characters, required in production) |
| `DONATION_MIN_AMOUNT` / `DONATION_MAX_AMOUNT` | Server-enforced donation limits in INR |
| `PAYMENT_RECONCILE_INTERVAL_MINUTES` / `PAYMENT_ORDER_EXPIRY_HOURS` | Background re-check of pending payments with Razorpay; expiry for unpaid orders |
| `SMTP_*`, `MAIL_FROM`, `NOTIFY_EMAIL` | Email delivery. If `SMTP_HOST` is empty, emails are logged to the console instead of sent. |
| `CLOUDINARY_*` | Optional. Builds optimised Cloudinary URLs for gallery items that store a public ID; with API key and secret set, admin uploads go to Cloudinary. |
| `ADMIN_SESSION_HOURS` | Admin sign-in lifetime (sliding), default 8 |
| `UPLOAD_DIR`, `MAX_UPLOAD_MB` | Local upload folder (used when Cloudinary is not configured) and size limit |
| `SEED_ADMIN_NAME` / `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Creates the first super admin on `npm run db:seed`. Remove the password after first use. |

**Frontend (`frontend/.env`):** `VITE_API_URL` (leave empty when the API is served on the same domain under `/api`) and `VITE_SITE_URL` (used for canonical and Open Graph URLs).

## Payments (Razorpay)

The full guide, covering test-mode setup, going live, webhooks, statuses and the manual test checklist, is in **[docs/PAYMENTS.md](docs/PAYMENTS.md)**. In short:

1. `POST /api/donations/create-order` validates the request on the server and saves a `PENDING` donation with an idempotency key. It then creates the real Razorpay order (amount in paise, INR) and stores the order ID (`CREATED`).
2. The official Razorpay Checkout opens for that order (UPI, cards, net banking, wallets, whatever the merchant account enables).
3. `POST /api/donations/verify-payment` checks the HMAC signature, then fetches the payment from the Razorpay API and checks the order, amount, currency and status. `authorized` payments are captured by the server. Only a **captured** payment becomes `CAPTURED`, which is the sole successful state.
4. Signed **webhooks** (`/api/webhooks/razorpay`) and a background **reconciliation** job resolve closed tabs, network failures and delayed confirmations. Each webhook event is processed once.
5. Refunds (from the admin panel through the Razorpay API, or from the Razorpay Dashboard) arrive through webhooks and move donations to `PARTIALLY_REFUNDED` or `REFUNDED`. Net totals subtract refunds.
6. Receipts and confirmation emails exist only for captured donations. Status and receipt links need a signed access token.
7. Card numbers, CVV, UPI PINs and bank credentials never reach the server.

**Tax exemption:** the donate page, the success page, emails and PDF receipts all state that tax exemption applies only if the trust holds a valid approval. Once an approval exists, set `taxExemptionVerified = true` and `taxExemptionDetails` on the `Organization` row. The receipts and pages then show those details instead.

## Email, Cloudinary, Maps & WhatsApp

- **Email:** set the SMTP variables (for example Google Workspace, Zoho or Amazon SES). The site sends confirmations for donations (with the PDF attached), volunteer applications, enquiries, event registrations and newsletter sign-ups. It also sends team notifications to `NOTIFY_EMAIL`.
- **Cloudinary:** upload photos to Cloudinary and store either the full delivery URL (`Gallery.url`) or the public ID (`Gallery.cloudinaryPublicId`, used when `CLOUDINARY_CLOUD_NAME` is set). The frontend automatically adds `f_auto,q_auto,w_…` transforms and responsive `srcset` for Cloudinary URLs.
- **Google Maps:** the contact page embeds a map automatically once the organisation's address or latitude/longitude is set. No API key is needed.
- **WhatsApp:** set `Organization.whatsapp` (for example `+91 9XXXXXXXXX`) to show the floating WhatsApp button and the contact-page card.

## API reference

All responses use the shape `{ success, data?, message?, details? }`. Every `:id` parameter accepts a numeric ID or a slug.

| Method | Endpoint | Notes |
|---|---|---|
| GET | `/api/organization` | Organisation profile, team, public settings (impact stats, donation presets) |
| GET | `/api/causes` | `?category=&search=&featured=&limit=` |
| GET | `/api/causes/:id` | Includes objectives, activities, related projects and stories |
| GET | `/api/projects` | `?status=ACTIVE\|UPCOMING\|COMPLETED&cause=&featured=&search=&limit=` |
| GET | `/api/projects/:id` | Includes gallery and related projects |
| POST | `/api/donations/create-order` | Validates, saves a pending donation and creates the Razorpay order. Idempotent per `idempotencyKey`. |
| POST | `/api/donations/verify-payment` | Signature check plus Razorpay API confirmation (order, amount, currency, captured). 200 = captured, 202 = pending. |
| GET | `/api/donations/status/:reference?token=` | Verified status from the database. Re-checks Razorpay while the donation is still open. |
| POST | `/api/donations/:reference/checkout` | `{ token }`: reopens checkout on the same order (retry, never a second donation) |
| GET | `/api/donations/receipt/:reference?token=` | PDF receipt, captured donations only |
| POST | `/api/webhooks/razorpay` | Razorpay webhook: raw-body HMAC check, deduplicated by event ID (`/api/donations/webhook` is an alias) |
| POST | `/api/volunteers` | Validated, spam-guarded, rate limited |
| GET | `/api/events` | `?when=upcoming\|past\|all&limit=` |
| GET | `/api/events/:id` | Includes spots left and gallery |
| POST | `/api/events/:id/register` | Capacity, duplicate and past-event checks |
| GET | `/api/gallery` | `?category=&type=IMAGE\|VIDEO&project=&event=&limit=` |
| GET | `/api/testimonials` | Published and consented only |
| GET | `/api/success-stories` | Published and consented only |
| POST | `/api/contact` | Validated, spam-guarded, rate limited |
| POST | `/api/newsletter` | Subscribe (idempotent) |
| POST | `/api/newsletter/unsubscribe` | `{ token }` |
| GET | `/sitemap.xml` | Dynamic sitemap including all causes, projects and events |
| GET | `/api/health` | Health check |

## Security

- **Validation:** strict Zod validation on every request body, query and route parameter (unknown fields are stripped), plus matching client-side validation for user experience.
- **Database:** Prisma's parameterised queries protect against SQL injection. The few raw analytics queries use Prisma's tagged templates, which are parameterised too.
- **HTTP hardening:** Helmet security headers (strict CSP on the API), a CORS allow-list, and a JSON body size limit. Write endpoints only accept `application/json`, so file and multipart uploads are rejected outright.
- **Rate limiting:** stricter limits on forms (8 per 15 minutes per IP in production), payments and receipt lookups.
- **Spam protection:** a hidden honeypot field, a minimum form-fill time, and rejection of link-stuffed messages.
- **Payments:** checkout and webhook signature verification, independent confirmation with the Razorpay API, an amount fixed on the server, compare-and-set status transitions with an audit log, idempotent order creation, verification and webhooks, and no browser-supplied statuses. The Razorpay secret is never exposed to the browser.
- **Privacy:** reference IDs are random and unguessable (about 49 bits). Receipt lookups mask the donor's email. Volunteer forms collect only what is needed and record consent. Testimonials and stories are only served with consent, and photos only with separate photo consent.
- **Secrets:** environment variables are validated at startup, `.env` files are git-ignored, and the server refuses to start in production without live Razorpay keys, a webhook secret and a receipt-signing secret. It also refuses to start whenever test and live credentials are mixed.

## SEO & accessibility

- Unique title, meta description, canonical URL, Open Graph and Twitter Card tags on every page (rendered with React 19 metadata hoisting), plus a branded `og-image.jpg`.
- Structured data: `NGO` organisation (verified fields only), `BreadcrumbList` on inner pages, and `Event` on real (non-sample) events.
- `robots.txt` and a dynamic `sitemap.xml`. Donation result and unsubscribe pages are marked `noindex`.
- Semantic landmarks, a skip-to-content link, labelled form controls with `aria-invalid` and `aria-describedby`, visible focus rings, a keyboard-navigable lightbox and drawer (Esc and arrow keys), alt text on content images, and AA-contrast text colours.
- Performance: route-level code splitting, responsive `srcset` images, lazy loading, and vendor chunking.

> The frontend is a single-page app. Google renders JavaScript, so the per-page metadata is indexed. If you also need fully static HTML for other crawlers or link-preview bots, add a prerender step (for example `vite-plugin-prerender` or a prerender service) in front of Nginx.

## Testing

```bash
# Backend integration tests (needs a migrated + seeded DB; uses isolated test-only settings from tests/setup.ts)
cd backend && npm test

# Optional: also check the adapter against Razorpay's real test environment
RAZORPAY_SANDBOX_KEY_ID=rzp_test_xxx RAZORPAY_SANDBOX_KEY_SECRET=xxx npm test

# Type checks and production builds
cd backend && npm run build
cd frontend && npm run build
```

The backend suite has 68 tests in three files, plus an optional Razorpay sandbox suite.

`tests/payments.test.ts` covers the 12 payment scenarios: success, failure, closed checkout, duplicate verify and idempotency, invalid signature, wrong amount and currency, wrong order, duplicate and failed webhooks, delayed webhooks and reconciliation, refunds and net totals, network failures, and production configuration. It also covers token-protected status and receipt access. Razorpay's REST API is replaced there by a test-only double (`tests/helpers/razorpayDouble.ts`) that the server refuses outside `NODE_ENV=test`.

`tests/api.test.ts` covers:
- public content endpoints and validation
- volunteer, contact, newsletter and event registration flows
- spam guards and upload refusal on public endpoints

`tests/admin.test.ts` covers:
- the CSRF header, session cookie flags and logout revocation
- generic login errors and role enforcement, plus hidden password hashes
- server-side pagination, sorting and search
- create, update, publish and delete
- the consent rule, CMS preview isolation, CSV export and fake-image upload rejection

**Browser checks:**
- **Public site:** every page checked in Chrome at 320, 360, 375, 390, 414, 768, 1024, 1280 and 1440 px for horizontal overflow and console errors. The donation, volunteer, contact, event, newsletter, gallery-lightbox and mobile-navigation flows were run end to end.
- **Admin:** every module at 390, 768 and 1440 px, plus sign-in, create, edit, toggle, delete, CMS slide editing, section hiding with preview, status changes, server-side search and logout.

**Lighthouse** (mobile emulation, production build, local machine; scores vary between runs):

| Category | Scores |
|---|---|
| Accessibility | 98–100 |
| Best Practices | 100 |
| SEO | 100 |
| CLS | 0–0.09 |
| Performance | about 50–73 |

Performance is limited mainly by client-side rendering under Lighthouse's simulated slow 4G and CPU throttling. To reach 90+, add build-time prerendering or server-side rendering of the public pages, so HTML paints before JavaScript loads. The site is already structured for it, and real-device performance on broadband or 4G is noticeably better than the simulation.

## Production deployment

A typical setup is a single Linux server (or VPS) running Nginx, Node.js 20+, MySQL 8 and PM2.

1. **Database:** create the database and a dedicated user with privileges on that database only.
2. **Backend:**
   ```bash
   cd backend
   cp .env.example .env   # NODE_ENV=production, RAZORPAY_MODE=live + live keys, RAZORPAY_WEBHOOK_SECRET, RECEIPT_SIGNING_SECRET, real DATABASE_URL, SMTP, PUBLIC_SITE_URL, CORS_ORIGINS, TRUST_PROXY=1
   npm ci
   npx prisma generate
   npx prisma migrate deploy
   npm run build
   ADMIN_PASSWORD='AStrongPassword1' npm run admin:create -- --email you@yourdomain.org --name "Your Name"
   pm2 start ../deploy/ecosystem.config.cjs && pm2 save
   ```
   Do **not** run the development seed in production unless you have replaced the sample content. Load real content instead (see below).
3. **Frontend:**
   ```bash
   cd frontend
   echo "VITE_SITE_URL=https://www.example.org" > .env.production
   npm ci && npm run build      # outputs frontend/dist
   ```
4. **Nginx:** adapt `deploy/nginx.conf` (domain, paths, TLS via certbot). It serves `frontend/dist`, proxies `/api`, `/uploads` and `/sitemap.xml` to the API (with a larger body limit for admin image uploads), sets security headers including a CSP that allows Razorpay, Google Maps, Unsplash and Cloudinary, and enables the SPA fallback.
5. Update the domain in `frontend/public/robots.txt`, then register the Razorpay webhook at `https://<domain>/api/webhooks/razorpay` and run `npm run payments:check` (see docs/PAYMENTS.md).
6. **Alternatives:** the frontend can be hosted on any static host (Netlify, Vercel, Cloudflare Pages) with an SPA rewrite to `index.html`, with `/api` and `/uploads` proxied to the API on the **same domain**. The admin session cookie is `SameSite=Strict`, so the admin requires the site and API to share a site.

## Admin dashboard

Open **`/admin`** (for example http://localhost:5173/admin).

### First admin account

The first super admin is created from environment variables. No credentials are hard-coded.

```bash
# backend/.env
SEED_ADMIN_NAME="Your Name"
SEED_ADMIN_EMAIL=you@yourdomain.org
SEED_ADMIN_PASSWORD=ChooseAStrongPassword1     # ≥10 chars, upper + lower case + number

cd backend && npm run db:seed                  # creates the admin only if it does not exist
# or, any time (also resets a forgotten password):
ADMIN_PASSWORD='NewStrongPassword1' npm run admin:create -- --email you@yourdomain.org --name "Your Name"
```

Remove `SEED_ADMIN_PASSWORD` from `.env` once the account exists. Further admins are added in **Admin → Admin Users**.

> The local development database was seeded with `admin@example.org` / `GoldenHeart2026!` (set in `backend/.env`). Change or remove this account before deploying.

### Modules

| Area | What you can do |
|---|---|
| **Dashboard** | Live KPIs from verified payments only: net donations (captured − refunds), successful transactions, average, this month and year, refunded, pending and failed counts, plus volunteers, active/completed projects, upcoming events, new enquiries, subscribers. Also a monthly donations chart, cumulative trend, and recent donations, volunteers and enquiries. |
| **Website CMS** | Edit the header (eyebrow, heading, text, image) of every public page, with a preview link for each. |
| **Homepage** | Add, edit, reorder, show or hide **hero slider** slides. Drag (or use the arrows) to reorder homepage sections, show or hide them, and edit headings, text, images and buttons. **Preview** shows hidden content to signed-in admins only (`/?preview=1`). |
| **About Us** | Story, mission, vision, core values, timeline, contact details, map coordinates, WhatsApp, social links, and registration and tax-exemption details (published only when marked verified). |
| **Causes, Projects, Events, Gallery, Testimonials, Success Stories, Team** | Full create, edit and delete; publish/unpublish switches; reorder; drag-and-drop image upload with preview; event registrations (status and CSV export). Testimonials and stories cannot be published without recorded consent. |
| **Donations, Donors** | Search by donor, reference, order or payment ID; filters for payment status, method, mode, purpose and date range; detail panel with gateway IDs, refunds, webhook history and audit trail; Sync with Razorpay; refunds through Razorpay (super admin); receipt download; CSV export. No manual status changes. |
| **Volunteers, Contact Enquiries, Newsletter** | Status workflow, detail panels, reply-by-email, delete with confirmation, CSV export. |
| **SEO Settings** | Per-path title, description, social image and noindex overrides, applied on the live site. |
| **Reports** | Captured, refunded and net totals, monthly, yearly and financial-year revenue, average donation, pending and failed counts, payment methods, net donations by month, trend, by purpose, payment outcomes, volunteer pipeline, top donors, CSV exports. |
| **Admin Users** *(super admin only)* | Add editors or super admins, reset passwords, deactivate accounts. You cannot lock yourself out or remove the last super admin. |
| **Settings** | Impact statistics and impact areas (with a *verified* switch), donation preset amounts, donation purposes, change your password. |

### Security model

- **Authentication:** passwords are hashed with scrypt. Sign-in creates a server-side session (only a SHA-256 hash is stored in `AdminSession`), delivered as an `httpOnly`, `SameSite=Strict` cookie (`Secure` in production) with an 8-hour sliding expiry (`ADMIN_SESSION_HOURS`).
- **Session control:** logout and password changes revoke sessions immediately. Deactivated users are signed out.
- **CSRF and abuse:** every admin request must carry an `X-Requested-With: ght-admin` header, which cross-site pages cannot send without a CORS preflight that the allow-list rejects. Sign-in is rate limited, and failed logins return the same generic message whether or not the email exists.
- **Roles:** Editors manage content and submissions; only Super admins manage admin users.
- **Uploads:** only JPG, PNG, WebP or AVIF; type is verified by file signature (magic bytes), not just extension; limited to `MAX_UPLOAD_MB`. Files go to Cloudinary when configured, otherwise to `backend/uploads/` with random names.
- **Hardening:** sort fields are whitelisted, page size is capped, and CSV exports are protected against spreadsheet formula injection. The admin UI is `noindex` and its code is a separate bundle that public visitors never download.

### Performance

- Every admin screen is lazy-loaded.
- Lists use server-side pagination, filtering, sorting and debounced search.
- TanStack Query provides caching, keeps the previous page visible while the next one loads, and invalidates cached data after each change. Publish toggles and section reordering update optimistically.
- Skeleton loaders are shown throughout.
- Database indexes cover every list and filter path.

## Managing content

Normal content editing needs **no code changes**: use the admin dashboard. The seed file (`backend/prisma/seed.ts`) only provides development sample data. It is idempotent, never overwrites CMS edits, and never deletes visitor submissions.

Useful flags (all editable in the admin):
- **Published / Active:** shows or hides an item on the website.
- **Sample content:** shows a visible "Sample" badge. Switch it off for real content.
- **Consent recorded / Photo consent:** required before testimonials, stories or photos appear.
- **Registration verified / Tax exemption verified** (About Us): publishes those details on the site and on receipts.
- **Figures are verified** (Settings): removes the sample badges and enables the impact charts.

Visitor submissions are also emailed to `NOTIFY_EMAIL`.
- [ ] Add the real founding story, timeline, founder and team (names, roles, photos — with consent).
- [ ] Add the verified address, phone, WhatsApp number, official email and social links.
- [ ] Add registration details and set `registrationVerified` only after checking them against official documents.
- [ ] Set tax-exemption details and `taxExemptionVerified` **only** if a valid approval exists.
- [ ] Replace or remove all `isSample` projects, events, gallery items and placeholder testimonials and stories.
- [ ] Replace the sample impact figures with verified data (or remove them).
- [ ] Have the Privacy Policy and Terms reviewed (they are templates).
- [ ] Complete Razorpay KYC and activation, switch to `RAZORPAY_MODE=live` with live keys, configure the live webhook, run `npm run payments:check`, set up SMTP and make one small real donation (then refund it if you like). See docs/PAYMENTS.md.
- [ ] Update the domain in `robots.txt`, `VITE_SITE_URL` and `PUBLIC_SITE_URL`.
#   G o l d e n - H o u r s - T r u s t  
 
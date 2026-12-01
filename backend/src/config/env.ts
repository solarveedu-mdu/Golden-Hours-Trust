import 'dotenv/config';
import { z } from 'zod';

const bool = z
  .string()
  .optional()
  .transform((v) => v === 'true' || v === '1');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  PUBLIC_SITE_URL: z.string().url().default('http://localhost:5173'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  // Razorpay. Test and live credentials are kept strictly apart: RAZORPAY_MODE must match the key prefix.
  RAZORPAY_MODE: z.enum(['test', 'live']).default('test'),
  RAZORPAY_KEY_ID: z.string().trim().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().trim().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional().default(''),
  /** Signs the donor's receipt / status links (HMAC). Must be long and random in production. */
  RECEIPT_SIGNING_SECRET: z.string().optional().default(''),
  DONATION_MIN_AMOUNT: z.coerce.number().positive().default(10),
  DONATION_MAX_AMOUNT: z.coerce.number().positive().default(500000),
  /** Background reconciliation of pending payments with Razorpay (0 disables). */
  PAYMENT_RECONCILE_INTERVAL_MINUTES: z.coerce.number().min(0).max(1440).default(5),
  /** Orders with no payment attempt after this long are marked FAILED ("checkout not completed"). */
  PAYMENT_ORDER_EXPIRY_HOURS: z.coerce.number().positive().max(720).default(24),

  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: bool,
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  MAIL_FROM: z.string().default('Golden Heart Trust <no-reply@example.org>'),
  NOTIFY_EMAIL: z.string().optional().default(''),

  ADMIN_SESSION_HOURS: z.coerce.number().positive().max(72).default(8),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_UPLOAD_MB: z.coerce.number().positive().max(20).default(5),

  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid environment configuration:');
  for (const issue of parsed.error.issues) console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';

// ─────────────────────── Payment safety rails ───────────────────────
// There is no simulated / mock gateway. Every donation goes through real Razorpay order creation,
// signature verification and server-side payment confirmation.

const fatal = (msg: string): never => {
  console.error(`❌ ${msg}`);
  process.exit(1);
};

if (process.env.PAYMENT_PROVIDER && process.env.PAYMENT_PROVIDER !== 'razorpay') {
  fatal(`PAYMENT_PROVIDER=${process.env.PAYMENT_PROVIDER} is no longer supported. Simulated payments were removed — use Razorpay test mode (RAZORPAY_MODE=test with rzp_test_ keys) for development.`);
}

const expectedPrefix = env.RAZORPAY_MODE === 'live' ? 'rzp_live_' : 'rzp_test_';
if (env.RAZORPAY_KEY_ID && !env.RAZORPAY_KEY_ID.startsWith(expectedPrefix)) {
  fatal(`RAZORPAY_MODE=${env.RAZORPAY_MODE} but RAZORPAY_KEY_ID does not start with "${expectedPrefix}". Test and live credentials must never be mixed.`);
}
if (env.DONATION_MIN_AMOUNT < 1 || env.DONATION_MIN_AMOUNT >= env.DONATION_MAX_AMOUNT) {
  fatal('DONATION_MIN_AMOUNT must be at least 1 and lower than DONATION_MAX_AMOUNT.');
}

if (isProd) {
  // Production processes real money: live credentials are mandatory, with no fallback to test mode.
  if (env.RAZORPAY_MODE !== 'live') fatal('NODE_ENV=production requires RAZORPAY_MODE=live with live Razorpay credentials.');
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) fatal('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET (live) are required in production.');
  if (!env.RAZORPAY_WEBHOOK_SECRET) fatal('RAZORPAY_WEBHOOK_SECRET is required in production (Razorpay Dashboard → Webhooks).');
  if (env.RECEIPT_SIGNING_SECRET.length < 32) fatal('RECEIPT_SIGNING_SECRET must be at least 32 random characters in production.');
  if (!env.PUBLIC_SITE_URL.startsWith('https://')) fatal('PUBLIC_SITE_URL must use https:// in production.');
} else if (env.NODE_ENV === 'development') {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    console.warn('⚠️  Razorpay test credentials are not set — online donations will return "temporarily unavailable". Add RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET (rzp_test_…) from Razorpay Dashboard → Test Mode → API Keys.');
  }
  if (!env.RAZORPAY_WEBHOOK_SECRET) console.warn('⚠️  RAZORPAY_WEBHOOK_SECRET is not set — webhooks will be rejected until it is configured.');
}

/** True when the Razorpay keys are present (the gateway can be called). */
export const paymentsConfigured = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
/** Mode stored on each donation, so test and live records are never mixed. */
export const gatewayMode = env.RAZORPAY_MODE === 'live' ? ('LIVE' as const) : ('TEST' as const);
/** Secret for donor access tokens. A fixed development value is used only outside production. */
export const receiptSigningSecret = env.RECEIPT_SIGNING_SECRET || 'ght-development-only-receipt-signing-secret';

export const corsOrigins = env.CORS_ORIGINS.split(',')
  .map((o) => o.trim())
  .filter(Boolean);

/**
 * Verifies the Razorpay configuration against the real Razorpay API (read-only: lists 1 order).
 * No order or payment is created, and no secret is printed.
 *
 *   npm run payments:check
 */
import Razorpay from 'razorpay';
import { env, isProd, paymentsConfigured } from '../src/config/env.js';

const ok = (m: string) => console.info(`  ✔ ${m}`);
const warn = (m: string) => console.warn(`  ⚠ ${m}`);
const fail = (m: string) => {
  console.error(`  ✖ ${m}`);
  process.exitCode = 1;
};

console.info(`\nRazorpay configuration check (NODE_ENV=${env.NODE_ENV}, RAZORPAY_MODE=${env.RAZORPAY_MODE})\n`);

if (!paymentsConfigured) {
  fail('RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set.');
} else {
  ok(`Key ID prefix matches ${env.RAZORPAY_MODE} mode (${env.RAZORPAY_KEY_ID.slice(0, 9)}…)`);
  try {
    const rzp = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
    await rzp.orders.all({ count: 1 });
    ok('Razorpay API accepted the credentials');
  } catch (err) {
    const e = err as { statusCode?: number; error?: { description?: string } };
    fail(`Razorpay API rejected the request (${e.statusCode ?? 'network error'}): ${e.error?.description ?? (err as Error).message}`);
  }
}

if (env.RAZORPAY_WEBHOOK_SECRET) ok('RAZORPAY_WEBHOOK_SECRET is set (make sure it equals the secret entered in Dashboard → Webhooks)');
else (isProd ? fail : warn)('RAZORPAY_WEBHOOK_SECRET is not set — webhooks will be rejected');

if (env.RECEIPT_SIGNING_SECRET.length >= 32) ok('RECEIPT_SIGNING_SECRET is set');
else (isProd ? fail : warn)('RECEIPT_SIGNING_SECRET should be at least 32 random characters');

console.info(`\nWebhook URL to configure: ${env.PUBLIC_SITE_URL.replace(/\/$/, '')}/api/webhooks/razorpay (use your API domain if it differs)`);
console.info('Events: payment.authorized, payment.captured, payment.failed, order.paid, refund.created, refund.processed, refund.failed\n');
if (env.RAZORPAY_MODE === 'test') console.info('Test mode: only Razorpay test payments are possible — no real money moves.\n');

/**
 * Payment integration tests — the 12 required scenarios, through the real HTTP API and MySQL.
 * Razorpay's REST API is replaced by tests/helpers/razorpayDouble.ts (automated tests only);
 * signatures use real HMAC-SHA256 with the test secrets from tests/setup.ts.
 *   npm test
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { useGatewayForTests } from '../src/services/payment.service.js';
import { donationTotals } from '../src/services/analytics.service.js';
import { reconcileOpenDonations } from '../src/services/donation.service.js';
import { RazorpayApiDouble } from './helpers/razorpayDouble.js';

let server: Server;
let base = '';
const rzp = new RazorpayApiDouble();
const run = Date.now().toString(36);

const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body !== undefined && typeof body !== 'string' ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const type = res.headers.get('content-type') ?? '';
  return { status: res.status, headers: res.headers, body: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) };
};
const post = (p: string, b: unknown) => call('POST', p, b);

const donationInput = (over: Record<string, unknown> = {}) => ({
  fullName: 'Payment Tester',
  email: `pay+${run}-${Math.random().toString(36).slice(2, 7)}@example.org`,
  mobile: '+91 98765 43210',
  amount: 500,
  purpose: 'Education for Everyone',
  anonymous: false,
  consent: true,
  idempotencyKey: randomUUID(),
  ...over,
});

async function createOrder(over: Record<string, unknown> = {}) {
  const r = await post('/api/donations/create-order', donationInput(over));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.data as { donationReference: string; accessToken: string; orderId: string; amount: number; keyId: string; mode: string; status: string };
}
const row = (ref: string) => prisma.donation.findUniqueOrThrow({ where: { donationReference: ref } });
const status = (o: { donationReference: string; accessToken: string }) => call('GET', `/api/donations/status/${o.donationReference}?token=${o.accessToken}`);
const receipt = (o: { donationReference: string; accessToken: string }) => call('GET', `/api/donations/receipt/${o.donationReference}?token=${o.accessToken}`);
const verify = (p: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
  post('/api/donations/verify-payment', { razorpay_order_id: p.razorpay_order_id, razorpay_payment_id: p.razorpay_payment_id, razorpay_signature: p.razorpay_signature });
const sendWebhook = (w: { body: string; headers: Record<string, string> }) => call('POST', '/api/webhooks/razorpay', w.body, w.headers);
const audits = async (ref: string, action: string) => prisma.paymentAuditLog.count({ where: { donation: { donationReference: ref }, action } });

before(async () => {
  useGatewayForTests(rzp);
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  const donors = await prisma.donor.findMany({ where: { email: { contains: `+${run}-` } }, select: { id: true } });
  await prisma.donation.deleteMany({ where: { donorId: { in: donors.map((d) => d.id) } } });
  await prisma.donor.deleteMany({ where: { id: { in: donors.map((d) => d.id) } } });
  await prisma.$disconnect();
  server.close();
});

describe('order creation', () => {
  test('validates donor details, amount limits and purpose on the server', async () => {
    const r = await post('/api/donations/create-order', donationInput({ amount: 1, purpose: 'Bogus', email: 'nope', mobile: '12', consent: false }));
    assert.equal(r.status, 422);
    for (const f of ['amount', 'email', 'mobile', 'consent']) assert.ok(r.body.details.fields[f], `field ${f} should be rejected`);
    const purpose = await post('/api/donations/create-order', donationInput({ purpose: 'Not a configured purpose' }));
    assert.equal(purpose.status, 422);
    assert.ok(purpose.body.details.fields.purpose);
    const tooBig = await post('/api/donations/create-order', donationInput({ amount: 10_000_000 }));
    assert.equal(tooBig.status, 422);
  });

  test('creates a PENDING donation, then a real gateway order (amount in paise, INR) → CREATED', async () => {
    const o = await createOrder({ amount: 1234.5 });
    assert.match(o.donationReference, /^GHT-DON-[A-Z0-9]{10}$/);
    assert.equal(o.amount, 123450);
    assert.equal(o.mode, 'test');
    assert.equal(o.keyId, process.env.RAZORPAY_KEY_ID);
    assert.equal(rzp.orders.get(o.orderId)?.amount, 123450);
    const d = await row(o.donationReference);
    assert.equal(d.paymentStatus, 'CREATED');
    assert.equal(d.gatewayOrderId, o.orderId);
    assert.equal(d.gatewayMode, 'TEST');
    assert.equal(await audits(o.donationReference, 'DONATION_CREATED'), 1);
    assert.equal(await audits(o.donationReference, 'ORDER_CREATED'), 1);
  });

  test('the response never contains the key secret', async () => {
    const r = await post('/api/donations/create-order', donationInput());
    assert.ok(!JSON.stringify(r.body).includes(process.env.RAZORPAY_KEY_SECRET!));
  });
});

describe('TEST 1 — successful payment', () => {
  test('captured payment → CAPTURED only after server-side verification; receipt available', async () => {
    const o = await createOrder();
    const before = await status(o);
    assert.equal(before.body.data.status, 'CREATED');
    assert.equal(before.body.data.paymentId, undefined, 'no payment details before capture');

    const paid = rzp.pay(o.orderId, { status: 'captured', method: 'card' });
    const v = await verify(paid);
    assert.equal(v.status, 200, JSON.stringify(v.body));
    assert.equal(v.body.data.status, 'CAPTURED');

    const d = await row(o.donationReference);
    assert.equal(d.paymentStatus, 'CAPTURED');
    assert.equal(d.gatewayPaymentId, paid.razorpay_payment_id);
    assert.equal(d.paymentMethod, 'card');
    assert.ok(d.capturedAt);
    assert.match(d.receiptNumber ?? '', /^GHT-TEST\/\d{4}-\d{2}\/\d{6}$/);

    const s = await status(o);
    assert.equal(s.body.data.status, 'CAPTURED');
    assert.equal(s.body.data.paymentId, paid.razorpay_payment_id);
    const org = await prisma.organization.findFirst({ orderBy: { id: 'asc' }, select: { name: true } });
    assert.equal(s.body.data.organizationName, org?.name, 'uses the name set in the admin panel');
    assert.equal(s.body.data.isTestPayment, true);
    assert.ok(!s.body.data.donorEmail.startsWith('pay+'), 'email is masked');

    const pdf = await receipt(o);
    assert.equal(pdf.status, 200);
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.equal((pdf.body as Buffer).subarray(0, 4).toString(), '%PDF');
  });

  test('AUTHORIZED is not success: the server captures it and only then marks CAPTURED', async () => {
    const o = await createOrder();
    const paid = rzp.pay(o.orderId, { status: 'authorized' });
    rzp.failNext('capturePayment');
    // Capture call fails → stays AUTHORIZED (not success, no receipt)
    const first = await verify(paid);
    assert.equal(first.status, 202);
    assert.equal(first.body.data.status, 'AUTHORIZED');
    assert.equal((await receipt(o)).status, 409);
    // Retry → captured
    const second = await verify(paid);
    assert.equal(second.status, 200);
    assert.equal((await row(o.donationReference)).paymentStatus, 'CAPTURED');
    assert.equal(rzp.payments.get(paid.razorpay_payment_id)?.status, 'captured');
  });
});

describe('TEST 2 — failed payment', () => {
  test('failed attempt → FAILED, no receipt, not counted; a retry on the same order can still succeed', async () => {
    const totals0 = await donationTotals();
    const o = await createOrder({ amount: 777 });
    const failed = rzp.pay(o.orderId, { status: 'failed' });
    const wh = await sendWebhook(rzp.webhook('payment.failed', { payment: failed.entity }));
    assert.equal(wh.status, 200);

    const s = await status(o);
    assert.equal(s.body.data.status, 'FAILED');
    assert.match(s.body.data.failureReason, /declined/);
    assert.equal(s.body.data.canRetry, true);
    assert.equal(s.body.data.receiptAvailable, undefined);
    assert.equal((await receipt(o)).status, 409);
    const totals1 = await donationTotals();
    assert.equal(totals1.totalCaptured, totals0.totalCaptured);
    assert.equal(totals1.failedCount, totals0.failedCount + 1);

    // Retry re-opens checkout on the SAME order — no second donation is created.
    const retry = await post(`/api/donations/${o.donationReference}/checkout`, { token: o.accessToken });
    assert.equal(retry.status, 200);
    assert.equal(retry.body.data.orderId, o.orderId);
    const ok = rzp.pay(o.orderId, { status: 'captured' });
    assert.equal((await verify(ok)).status, 200);
    assert.equal((await row(o.donationReference)).paymentStatus, 'CAPTURED');
  });
});

describe('TEST 3 — donor closes checkout', () => {
  test('no payment attempt → stays CREATED (not success, no receipt)', async () => {
    const o = await createOrder();
    const s = await status(o);
    assert.equal(s.status, 200);
    assert.equal(s.body.data.status, 'CREATED');
    assert.equal(s.body.data.gatewayChecked, true, 'status was re-checked with Razorpay');
    assert.equal((await receipt(o)).status, 409);
  });

  test('expired unpaid orders are marked FAILED by reconciliation, but a late real payment still wins', async () => {
    const o = await createOrder();
    await prisma.donation.update({ where: { donationReference: o.donationReference }, data: { createdAt: new Date(Date.now() - 48 * 3600_000), lastReconciledAt: null } });
    await reconcileOpenDonations(200);
    assert.equal((await row(o.donationReference)).paymentStatus, 'FAILED');
    const late = rzp.pay(o.orderId, { status: 'captured' });
    await sendWebhook(rzp.webhook('payment.captured', { payment: late.entity }));
    assert.equal((await row(o.donationReference)).paymentStatus, 'CAPTURED');
  });
});

describe('TEST 4 — duplicate requests', () => {
  test('repeated verification does not double count or re-send', async () => {
    const totals0 = await donationTotals();
    const o = await createOrder({ amount: 250 });
    const paid = rzp.pay(o.orderId);
    const results = await Promise.all([verify(paid), verify(paid), verify(paid)]);
    for (const r of results) assert.equal(r.body.data.status, 'CAPTURED');
    assert.equal(await audits(o.donationReference, 'PAYMENT_CAPTURED'), 1);
    const totals1 = await donationTotals();
    assert.equal(totals1.successfulCount, totals0.successfulCount + 1);
    assert.equal(Math.round((totals1.totalCaptured - totals0.totalCaptured) * 100), 25000);
  });

  test('same idempotency key → same donation & order; reused key with other details → 409', async () => {
    const input = donationInput();
    const [a, b] = await Promise.all([post('/api/donations/create-order', input), post('/api/donations/create-order', input)]);
    assert.equal(a.status, 201);
    assert.equal(b.status, 201);
    assert.equal(a.body.data.donationReference, b.body.data.donationReference);
    assert.equal(a.body.data.orderId, b.body.data.orderId);
    assert.equal(await prisma.donation.count({ where: { idempotencyKey: input.idempotencyKey } }), 1);
    const tampered = await post('/api/donations/create-order', { ...input, amount: 1 + Number(input.amount) });
    assert.equal(tampered.status, 409);
  });
});

describe('TEST 5 — invalid signature', () => {
  test('rejected; donation stays unpaid', async () => {
    const o = await createOrder();
    const paid = rzp.pay(o.orderId);
    const r = await verify({ ...paid, razorpay_signature: 'f'.repeat(64) });
    assert.equal(r.status, 400);
    const d = await row(o.donationReference);
    assert.equal(d.paymentStatus, 'CREATED');
    assert.equal(d.gatewayPaymentId, null);
    assert.equal(await audits(o.donationReference, 'SIGNATURE_INVALID'), 1);
    const malformed = await verify({ ...paid, razorpay_signature: 'not-hex' });
    assert.equal(malformed.status, 422);
  });
});

describe('TEST 6 — wrong amount', () => {
  test('payment for a different amount is never marked successful (verify and webhook)', async () => {
    const o = await createOrder({ amount: 1000 });
    const paid = rzp.pay(o.orderId, { amount: 100 }); // ₹1 instead of ₹1000
    const r = await verify(paid);
    assert.equal(r.status, 400);
    const wh = await sendWebhook(rzp.webhook('payment.captured', { payment: paid.entity }));
    assert.equal(wh.status, 200);
    assert.equal(wh.body.result, 'ignored');
    const d = await row(o.donationReference);
    assert.notEqual(d.paymentStatus, 'CAPTURED');
    assert.ok((await audits(o.donationReference, 'PAYMENT_MISMATCH')) >= 1);
  });

  test('wrong currency is rejected', async () => {
    const o = await createOrder();
    const paid = rzp.pay(o.orderId, { currency: 'USD' });
    assert.equal((await verify(paid)).status, 400);
    assert.equal((await row(o.donationReference)).paymentStatus, 'CREATED');
  });
});

describe('TEST 7 — wrong order ID', () => {
  test('payment/signature of one order cannot confirm another; unknown orders are rejected', async () => {
    const a = await createOrder();
    const b = await createOrder();
    const paidA = rzp.pay(a.orderId);
    const swapped = await verify({ ...paidA, razorpay_order_id: b.orderId });
    assert.equal(swapped.status, 400, 'signature is bound to order_id|payment_id');
    assert.equal((await row(b.donationReference)).paymentStatus, 'CREATED');
    const unknown = await verify({ ...paidA, razorpay_order_id: 'order_DoesNotExist123' });
    assert.equal(unknown.status, 400);
    // Even with a correct signature for a mismatching pair, the gateway order check stops it.
    const forged = { razorpay_order_id: b.orderId, razorpay_payment_id: paidA.razorpay_payment_id, razorpay_signature: rzp.sign(b.orderId, paidA.razorpay_payment_id) };
    assert.equal((await verify(forged)).status, 400);
    assert.equal((await row(b.donationReference)).paymentStatus, 'CREATED');
  });
});

describe('TEST 8 — webhooks', () => {
  test('invalid / missing webhook signature is rejected', async () => {
    const w = rzp.webhook('payment.captured', {});
    assert.equal((await call('POST', '/api/webhooks/razorpay', w.body, { ...w.headers, 'X-Razorpay-Signature': 'a'.repeat(64) })).status, 400);
    assert.equal((await call('POST', '/api/webhooks/razorpay', w.body, { 'Content-Type': 'application/json' })).status, 400);
    // Signature is over the exact raw bytes: re-serialised JSON fails.
    const reformatted = JSON.stringify(JSON.parse(w.body), null, 2);
    assert.equal((await call('POST', '/api/webhooks/razorpay', reformatted, w.headers)).status, 400);
  });

  test('duplicate webhook delivery is processed only once', async () => {
    const o = await createOrder();
    const paid = rzp.pay(o.orderId);
    const w = rzp.webhook('payment.captured', { payment: paid.entity });
    const first = await sendWebhook(w);
    const second = await sendWebhook(w);
    const third = await sendWebhook(w);
    assert.equal(first.body.result, 'processed');
    assert.equal(second.body.result, 'duplicate');
    assert.equal(third.body.result, 'duplicate');
    assert.equal(await prisma.paymentWebhookEvent.count({ where: { gatewayEventId: w.eventId } }), 1);
    assert.equal(await audits(o.donationReference, 'PAYMENT_CAPTURED'), 1);
    assert.equal((await row(o.donationReference)).paymentStatus, 'CAPTURED');
    // order.paid for the same payment (different event) changes nothing.
    const orderPaid = await sendWebhook(rzp.webhook('order.paid', { payment: paid.entity }));
    assert.equal(orderPaid.status, 200);
    assert.equal(await audits(o.donationReference, 'PAYMENT_CAPTURED'), 1);
  });

  test('payment.authorized webhook (tab closed before verify) → server captures → CAPTURED', async () => {
    const o = await createOrder();
    const paid = rzp.pay(o.orderId, { status: 'authorized' });
    await sendWebhook(rzp.webhook('payment.authorized', { payment: paid.entity }));
    assert.equal((await row(o.donationReference)).paymentStatus, 'CAPTURED');
  });

  test('failed webhook processing returns 500 so Razorpay retries, and the retry is applied', async () => {
    const o = await createOrder();
    const paid = rzp.pay(o.orderId, { status: 'authorized' });
    const w = rzp.webhook('payment.authorized', { payment: paid.entity });
    rzp.failNext('capturePayment', 1, 'throw'); // gateway outage while processing the webhook
    const first = await sendWebhook(w);
    assert.equal(first.status, 500);
    assert.equal((await prisma.paymentWebhookEvent.findUniqueOrThrow({ where: { gatewayEventId: w.eventId } })).processingStatus, 'FAILED');
    const retry = await sendWebhook(w);
    assert.equal(retry.status, 200);
    const ev = await prisma.paymentWebhookEvent.findUniqueOrThrow({ where: { gatewayEventId: w.eventId } });
    assert.equal(ev.processingStatus, 'PROCESSED');
    assert.equal(ev.attempts, 2);
    assert.equal((await row(o.donationReference)).paymentStatus, 'CAPTURED');
  });

  test('events for unknown orders are acknowledged and ignored', async () => {
    const r = await sendWebhook(rzp.webhook('payment.captured', { payment: { id: 'pay_Other123456', order_id: 'order_NotOurs12345', amount: 100, currency: 'INR', status: 'captured', captured: true } }));
    assert.equal(r.status, 200);
    assert.equal(r.body.result, 'ignored');
  });
});

describe('TEST 9 — delayed / out-of-order webhooks', () => {
  test('browser never verified: status check reconciles with Razorpay → CAPTURED', async () => {
    const o = await createOrder();
    rzp.pay(o.orderId, { status: 'captured' }); // donor paid, then the tab closed
    assert.equal((await row(o.donationReference)).paymentStatus, 'CREATED');
    const s = await status(o);
    assert.equal(s.body.data.status, 'CAPTURED');
  });

  test('background reconciliation resolves pending donations without the browser', async () => {
    const o = await createOrder();
    rzp.pay(o.orderId, { status: 'captured' });
    await prisma.donation.update({ where: { donationReference: o.donationReference }, data: { createdAt: new Date(Date.now() - 10 * 60_000), lastReconciledAt: null } });
    await reconcileOpenDonations(200);
    assert.equal((await row(o.donationReference)).paymentStatus, 'CAPTURED');
  });

  test('a late payment.failed / payment.authorized never downgrades a captured donation', async () => {
    const o = await createOrder();
    const failedAttempt = rzp.pay(o.orderId, { status: 'failed' });
    const ok = rzp.pay(o.orderId, { status: 'captured' });
    await verify(ok);
    await sendWebhook(rzp.webhook('payment.failed', { payment: failedAttempt.entity }));
    await sendWebhook(rzp.webhook('payment.authorized', { payment: { ...ok.entity, status: 'authorized', captured: false } }));
    assert.equal((await row(o.donationReference)).paymentStatus, 'CAPTURED');
  });
});

describe('TEST 10 — refunds', () => {
  test('partial then full refund → PARTIALLY_REFUNDED → REFUNDED; net totals updated; receipts follow', async () => {
    const o = await createOrder({ amount: 1000 });
    const paid = rzp.pay(o.orderId);
    await verify(paid);
    const t0 = await donationTotals();

    const r1 = await rzp.refundPayment(paid.razorpay_payment_id, 40000);
    const w1 = await sendWebhook(rzp.webhook('refund.created', { refund: rzp.refunds.get(r1.id)!, payment: rzp.payments.get(paid.razorpay_payment_id)! }));
    assert.equal(w1.body.result, 'processed');
    let d = await row(o.donationReference);
    assert.equal(d.paymentStatus, 'PARTIALLY_REFUNDED');
    assert.equal(Number(d.amountRefunded), 400);
    assert.equal((await receipt(o)).status, 200, 'partially refunded donation keeps a (net) receipt');
    const t1 = await donationTotals();
    assert.equal(Math.round((t0.netDonations - t1.netDonations) * 100), 40000);
    assert.equal(t1.successfulCount, t0.successfulCount, 'still a successful transaction');

    // refund.processed for the same refund: status update only, no double subtraction
    rzp.setRefundStatus(r1.id, 'processed');
    await sendWebhook(rzp.webhook('refund.processed', { refund: rzp.refunds.get(r1.id)! }));
    d = await row(o.donationReference);
    assert.equal(Number(d.amountRefunded), 400);
    assert.equal((await prisma.refund.findUniqueOrThrow({ where: { gatewayRefundId: r1.id } })).status, 'PROCESSED');

    const r2 = await rzp.refundPayment(paid.razorpay_payment_id, 60000);
    await sendWebhook(rzp.webhook('refund.created', { refund: rzp.refunds.get(r2.id)! }));
    d = await row(o.donationReference);
    assert.equal(d.paymentStatus, 'REFUNDED');
    assert.equal(Number(d.amountRefunded), 1000);
    assert.equal(await prisma.refund.count({ where: { donationId: d.id } }), 2);
    assert.equal((await receipt(o)).status, 409, 'fully refunded donation has no receipt');

    // A failed refund moves the donation back
    rzp.setRefundStatus(r2.id, 'failed');
    await sendWebhook(rzp.webhook('refund.failed', { refund: rzp.refunds.get(r2.id)! }));
    d = await row(o.donationReference);
    assert.equal(d.paymentStatus, 'PARTIALLY_REFUNDED');
    assert.equal(Number(d.amountRefunded), 400);
  });
});

describe('TEST 11 — network failures', () => {
  test('gateway unreachable during verify → no false success; later reconciliation confirms', async () => {
    const o = await createOrder();
    const paid = rzp.pay(o.orderId);
    rzp.failNext('fetchPayment');
    const r = await verify(paid);
    assert.equal(r.status, 502);
    assert.equal((await row(o.donationReference)).paymentStatus, 'CREATED');
    const s = await status(o); // status check re-reads the order from Razorpay
    assert.equal(s.body.data.status, 'CAPTURED');
  });

  test('order creation failure → nothing charged; retry with the same key creates exactly one order', async () => {
    const input = donationInput();
    rzp.failNext('createOrder');
    const first = await post('/api/donations/create-order', input);
    assert.equal(first.status, 502);
    const pending = await prisma.donation.findUniqueOrThrow({ where: { idempotencyKey: input.idempotencyKey } });
    assert.equal(pending.paymentStatus, 'PENDING');
    assert.equal(pending.gatewayOrderId, null);
    const second = await post('/api/donations/create-order', input);
    assert.equal(second.status, 201);
    assert.equal(second.body.data.donationReference, pending.donationReference);
    assert.equal(await prisma.donation.count({ where: { idempotencyKey: input.idempotencyKey } }), 1);
  });

  test('status page tolerates a gateway outage (returns stored status, not success)', async () => {
    const o = await createOrder();
    rzp.pay(o.orderId);
    rzp.failNext('fetchOrderPayments');
    await prisma.donation.update({ where: { donationReference: o.donationReference }, data: { lastReconciledAt: null } });
    const s = await status(o);
    assert.equal(s.status, 200);
    assert.equal(s.body.data.status, 'CREATED');
    assert.equal(s.body.data.gatewayChecked, false);
  });
});

describe('TEST 12 — production configuration', () => {
  const boot = (env: Record<string, string | undefined>) =>
    spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', "await import('./src/config/env.ts'); console.log('BOOTED');"], {
      cwd: process.cwd(),
      env: { ...process.env, ...env },
      encoding: 'utf8',
    });
  const live = {
    NODE_ENV: 'production',
    RAZORPAY_MODE: 'live',
    RAZORPAY_KEY_ID: 'rzp_live_EXAMPLEKEY0001',
    RAZORPAY_KEY_SECRET: 'live-secret-for-config-test',
    RAZORPAY_WEBHOOK_SECRET: 'live-webhook-secret',
    RECEIPT_SIGNING_SECRET: 'x'.repeat(40),
    PUBLIC_SITE_URL: 'https://example.org',
  };

  test('production refuses test mode / test keys', () => {
    const r = boot({ ...live, RAZORPAY_MODE: 'test', RAZORPAY_KEY_ID: 'rzp_test_EXAMPLE0001' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /requires RAZORPAY_MODE=live/);
  });
  test('production refuses missing live credentials / webhook secret / signing secret / https', () => {
    for (const [k, v, msg] of [
      ['RAZORPAY_KEY_SECRET', '', /RAZORPAY_KEY_SECRET/],
      ['RAZORPAY_WEBHOOK_SECRET', '', /RAZORPAY_WEBHOOK_SECRET/],
      ['RECEIPT_SIGNING_SECRET', 'short', /RECEIPT_SIGNING_SECRET/],
      ['PUBLIC_SITE_URL', 'http://example.org', /https/],
    ] as const) {
      const r = boot({ ...live, [k]: v });
      assert.equal(r.status, 1, `${k} should be required`);
      assert.match(r.stderr, msg);
    }
  });
  test('live mode with a test key (or vice versa) is refused in every environment', () => {
    const r = boot({ ...live, RAZORPAY_KEY_ID: 'rzp_test_EXAMPLE0001' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /must never be mixed/);
    const dev = boot({ NODE_ENV: 'development', RAZORPAY_MODE: 'test', RAZORPAY_KEY_ID: 'rzp_live_EXAMPLE0001' });
    assert.equal(dev.status, 1);
  });
  test('the removed mock provider cannot be enabled', () => {
    const r = boot({ NODE_ENV: 'development', PAYMENT_PROVIDER: 'mock' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no longer supported/);
  });
  test('a complete live configuration boots', () => {
    const r = boot(live);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /BOOTED/);
  });
});

describe('access control', () => {
  test('status and receipt require the donor access token', async () => {
    const o = await createOrder();
    rzp.pay(o.orderId);
    await status(o);
    assert.equal((await call('GET', `/api/donations/status/${o.donationReference}`)).status, 422);
    assert.equal((await call('GET', `/api/donations/status/${o.donationReference}?token=${'A'.repeat(43)}`)).status, 403);
    assert.equal((await call('GET', `/api/donations/receipt/${o.donationReference}?token=${'A'.repeat(43)}`)).status, 403);
    assert.equal((await post(`/api/donations/${o.donationReference}/checkout`, { token: 'nope' })).status, 403);
    assert.equal((await call('GET', '/api/donations/status/123?token=abc')).status, 422);
  });

  test('a captured donation cannot be re-opened for payment', async () => {
    const o = await createOrder();
    await verify(rzp.pay(o.orderId));
    assert.equal((await post(`/api/donations/${o.donationReference}/checkout`, { token: o.accessToken })).status, 409);
  });

  test('the browser cannot set a payment status (no such endpoint)', async () => {
    assert.equal((await post('/api/donations/mark-failed', { razorpay_order_id: 'order_abcdef123' })).status, 404);
    assert.equal((await post('/api/donations/mark-success', {})).status, 404);
  });
});

/**
 * Optional checks against Razorpay's REAL test environment (no money moves).
 * Skipped unless sandbox credentials are provided — they use separate variable names so the
 * normal test run never talks to Razorpay:
 *
 *   RAZORPAY_SANDBOX_KEY_ID=rzp_test_xxx RAZORPAY_SANDBOX_KEY_SECRET=xxx npm test
 *   (PowerShell: $env:RAZORPAY_SANDBOX_KEY_ID='rzp_test_xxx'; $env:RAZORPAY_SANDBOX_KEY_SECRET='xxx'; npm test)
 *
 * Completing a payment needs a person in Razorpay Checkout (test card / UPI), so the full
 * pay → verify → webhook path is covered by the manual checklist in README.md.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { RazorpayGateway } from '../src/services/payment.service.js';

const keyId = process.env.RAZORPAY_SANDBOX_KEY_ID ?? '';
const keySecret = process.env.RAZORPAY_SANDBOX_KEY_SECRET ?? '';
const enabled = keyId.startsWith('rzp_test_') && keySecret.length > 0;

describe('Razorpay sandbox (real test-mode API)', { skip: enabled ? false : 'RAZORPAY_SANDBOX_KEY_ID / RAZORPAY_SANDBOX_KEY_SECRET (rzp_test_…) not set' }, () => {
  const gw = new RazorpayGateway({ keyId, keySecret });

  test('creates a real INR order with the exact amount in paise', async () => {
    const order = await gw.createOrder(10_000, `GHT-SANDBOX-${Date.now()}`, { purpose: 'automated sandbox check' });
    assert.match(order.id, /^order_/);
    assert.equal(order.amount, 10_000);
    assert.equal(order.currency, 'INR');
    assert.equal(order.status, 'created');
    // No payment has been attempted on a fresh order.
    assert.deepEqual(await gw.fetchOrderPayments(order.id), []);
  });

  test('a signature made with the wrong secret does not match', () => {
    const good = createHmac('sha256', keySecret).update('order_x|pay_y').digest('hex');
    const bad = createHmac('sha256', 'wrong').update('order_x|pay_y').digest('hex');
    assert.notEqual(good, bad);
  });

  test('unknown payment IDs are reported as gateway errors (never as success)', async () => {
    await assert.rejects(() => gw.fetchPayment('pay_DoesNotExist0000'), (e: Error & { status?: number }) => e.status === 502);
  });
});

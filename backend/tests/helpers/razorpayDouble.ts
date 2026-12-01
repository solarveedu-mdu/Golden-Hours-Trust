/**
 * TEST DOUBLE — automated tests only.
 *
 * Stands in for the Razorpay REST API inside `npm test` (installed with useGatewayForTests(), which
 * refuses to run unless NODE_ENV=test). It returns Razorpay-shaped entities so the real server code
 * paths — signature checks, amount/order/currency checks, capture, webhooks, refunds — are exercised
 * without network access. It is never bundled into the running application.
 *
 * Checkout signatures are produced exactly like Razorpay does: HMAC_SHA256(order_id|payment_id, key_secret).
 * Real end-to-end checks against Razorpay's own test environment: see tests/razorpay-sandbox.test.ts.
 */
import { createHmac, randomBytes } from 'node:crypto';
import { toGatewayPayment, toGatewayRefund, type GatewayRefund, type PaymentGateway } from '../../src/services/payment.service.js';
import { HttpError } from '../../src/utils/httpError.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type PaymentEntity = Record<string, any>;
type Op = 'createOrder' | 'fetchPayment' | 'fetchOrderPayments' | 'capturePayment' | 'refundPayment' | 'fetchRefunds';

const id = (prefix: string) => `${prefix}_${randomBytes(7).toString('hex')}`;

export class RazorpayApiDouble implements PaymentGateway {
  readonly keyId = process.env.RAZORPAY_KEY_ID!;
  orders = new Map<string, { id: string; amount: number; currency: string; receipt: string; status: string }>();
  payments = new Map<string, PaymentEntity>();
  refunds = new Map<string, PaymentEntity>();
  private failures = new Map<Op, { times: number; mode: 'throw' | 'soft' }>();
  calls: Op[] = [];

  /**
   * Make the next `times` calls of an operation fail like a network / gateway outage.
   * mode 'soft' (default for capture) mirrors the real adapter: the capture is refused and the
   * still-uncaptured payment is returned instead of an exception.
   */
  failNext(op: Op, times = 1, mode: 'throw' | 'soft' = op === 'capturePayment' ? 'soft' : 'throw') {
    this.failures.set(op, { times, mode });
  }
  private maybeFail(op: Op): 'soft' | null {
    this.calls.push(op);
    const f = this.failures.get(op);
    if (f && f.times > 0) {
      f.times--;
      if (f.mode === 'soft') return 'soft';
      throw new HttpError(502, `Simulated gateway outage (${op})`);
    }
    return null;
  }

  // ───── what Razorpay Checkout + the payer would do ─────

  /** A payer completes (or fails) a payment attempt on an order. Returns what Checkout hands to the browser. */
  pay(orderId: string, o: { status?: 'captured' | 'authorized' | 'failed' | 'created'; method?: string; amount?: number; currency?: string } = {}) {
    const order = this.orders.get(orderId);
    if (!order) throw new Error('unknown order');
    const status = o.status ?? 'captured';
    const p: PaymentEntity = {
      id: id('pay'),
      entity: 'payment',
      order_id: orderId,
      amount: o.amount ?? order.amount,
      currency: o.currency ?? order.currency,
      status,
      captured: status === 'captured',
      method: o.method ?? 'upi',
      amount_refunded: 0,
      refund_status: null,
      error_description: status === 'failed' ? 'Payment was declined by the bank' : null,
      created_at: Math.floor(Date.now() / 1000) + this.payments.size,
    };
    this.payments.set(p.id, p);
    if (status === 'captured') order.status = 'paid';
    else order.status = 'attempted';
    return { razorpay_order_id: orderId, razorpay_payment_id: p.id, razorpay_signature: this.sign(orderId, p.id), entity: p };
  }

  sign(orderId: string, paymentId: string) {
    return createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!).update(`${orderId}|${paymentId}`).digest('hex');
  }

  /** Merchant-side refund state change (e.g. Razorpay processes a pending refund). */
  setRefundStatus(refundId: string, status: 'pending' | 'processed' | 'failed') {
    const r = this.refunds.get(refundId)!;
    r.status = status;
    if (status === 'failed') {
      const p = this.payments.get(r.payment_id)!;
      p.amount_refunded -= r.amount;
      if (p.amount_refunded === 0) p.status = 'captured';
    }
    return r;
  }

  // ───── PaymentGateway (Razorpay REST API) ─────

  async createOrder(amountPaise: number, receipt: string) {
    this.maybeFail('createOrder');
    const o = { id: id('order'), amount: amountPaise, currency: 'INR', receipt, status: 'created' };
    this.orders.set(o.id, o);
    return { id: o.id, amount: o.amount, currency: o.currency, status: o.status };
  }

  async fetchPayment(paymentId: string) {
    this.maybeFail('fetchPayment');
    const p = this.payments.get(paymentId);
    if (!p) throw new HttpError(502, 'The id provided does not exist');
    return toGatewayPayment(p);
  }

  async fetchOrderPayments(orderId: string) {
    this.maybeFail('fetchOrderPayments');
    // Like Razorpay: an order created with other credentials does not exist for these keys.
    if (!this.orders.has(orderId)) throw new HttpError(502, 'The id provided does not exist');
    return [...this.payments.values()].filter((p) => p.order_id === orderId).map(toGatewayPayment);
  }

  async capturePayment(paymentId: string, amountPaise: number, currency: string) {
    const soft = this.maybeFail('capturePayment');
    const p = this.payments.get(paymentId)!;
    if (soft) return toGatewayPayment(p);
    if (p.status === 'authorized' && p.amount === amountPaise && p.currency === currency) {
      p.status = 'captured';
      p.captured = true;
      this.orders.get(p.order_id)!.status = 'paid';
    }
    return toGatewayPayment(p);
  }

  async refundPayment(paymentId: string, amountPaise: number): Promise<GatewayRefund> {
    this.maybeFail('refundPayment');
    const p = this.payments.get(paymentId)!;
    if (!p.captured || p.amount_refunded + amountPaise > p.amount) throw new HttpError(502, 'Razorpay refused the refund');
    const r = { id: id('rfnd'), entity: 'refund', payment_id: paymentId, amount: amountPaise, currency: 'INR', status: 'pending' };
    this.refunds.set(r.id, r);
    p.amount_refunded += amountPaise;
    p.status = p.amount_refunded >= p.amount ? 'refunded' : 'captured';
    return toGatewayRefund(r);
  }

  async fetchRefunds(paymentId: string) {
    this.maybeFail('fetchRefunds');
    return [...this.refunds.values()].filter((r) => r.payment_id === paymentId).map(toGatewayRefund);
  }

  // ───── Webhooks ─────

  /** Build a signed webhook delivery exactly as Razorpay sends it. */
  webhook(event: string, entities: { payment?: PaymentEntity; refund?: PaymentEntity }, eventId = id('evt')) {
    const payload: Record<string, unknown> = {};
    if (entities.payment) payload.payment = { entity: entities.payment };
    if (entities.refund) payload.refund = { entity: entities.refund };
    const body = JSON.stringify({ entity: 'event', account_id: 'acc_test', event, contains: Object.keys(payload), payload, created_at: Math.floor(Date.now() / 1000) });
    const signature = createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!).update(body).digest('hex');
    return { body, eventId, headers: { 'Content-Type': 'application/json', 'X-Razorpay-Signature': signature, 'X-Razorpay-Event-Id': eventId } };
  }
}

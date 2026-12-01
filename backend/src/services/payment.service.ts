/**
 * Razorpay gateway adapter.
 *
 * There is deliberately no simulated / mock gateway: every order, payment status and refund comes
 * from the Razorpay API (or from a webhook whose HMAC signature has been verified).
 * Official docs: https://razorpay.com/docs/payments/server-integration/nodejs/
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import Razorpay from 'razorpay';
import { env, paymentsConfigured } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

export interface GatewayOrder {
  id: string;
  amount: number; // paise
  currency: string;
  status: string; // created | attempted | paid
}

/** Normalised subset of a Razorpay payment entity. No card / UPI / bank details are kept. */
export interface GatewayPayment {
  id: string;
  orderId: string;
  amount: number; // paise
  currency: string;
  /** created | authorized | captured | refunded | failed */
  status: string;
  captured: boolean;
  method: string | null;
  amountRefunded: number; // paise
  errorDescription: string | null;
  createdAt: number | null; // unix seconds
}

export interface GatewayRefund {
  id: string;
  paymentId: string;
  amount: number; // paise
  /** pending | processed | failed */
  status: string;
}

export interface PaymentGateway {
  readonly keyId: string;
  createOrder(amountPaise: number, receipt: string, notes: Record<string, string>): Promise<GatewayOrder>;
  fetchPayment(paymentId: string): Promise<GatewayPayment>;
  fetchOrderPayments(orderId: string): Promise<GatewayPayment[]>;
  /** Capture an authorized payment (otherwise Razorpay auto-refunds it after a few days). */
  capturePayment(paymentId: string, amountPaise: number, currency: string): Promise<GatewayPayment>;
  refundPayment(paymentId: string, amountPaise: number, notes: Record<string, string>): Promise<GatewayRefund>;
  fetchRefunds(paymentId: string): Promise<GatewayRefund[]>;
}

// ─────────────────────────── Signatures ───────────────────────────

/** Constant-time HMAC-SHA256 (hex) comparison. */
export function hmacMatches(payload: string | Buffer, signature: string, secret: string): boolean {
  if (!secret || !signature) return false;
  const expected = createHmac('sha256', secret).update(payload).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Checkout signature: HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
  return hmacMatches(`${orderId}|${paymentId}`, signature, env.RAZORPAY_KEY_SECRET);
}

/** Webhook signature: HMAC_SHA256(raw request body, webhook_secret). The body must be the exact bytes received. */
export function verifyWebhookSignature(rawBody: Buffer, signature: string | undefined): boolean {
  if (!env.RAZORPAY_WEBHOOK_SECRET || !signature) return false;
  return hmacMatches(rawBody, signature, env.RAZORPAY_WEBHOOK_SECRET);
}

// ─────────────────────────── Normalisation ───────────────────────────

/* eslint-disable @typescript-eslint/no-explicit-any */
export function toGatewayPayment(p: any): GatewayPayment {
  return {
    id: String(p.id),
    orderId: String(p.order_id ?? ''),
    amount: Number(p.amount),
    currency: String(p.currency ?? 'INR'),
    status: String(p.status),
    captured: Boolean(p.captured),
    method: p.method ? String(p.method).slice(0, 30) : null,
    amountRefunded: Number(p.amount_refunded ?? 0),
    errorDescription: p.error_description ? String(p.error_description).slice(0, 200) : null,
    createdAt: typeof p.created_at === 'number' ? p.created_at : null,
  };
}

export function toGatewayRefund(r: any): GatewayRefund {
  return { id: String(r.id), paymentId: String(r.payment_id), amount: Number(r.amount), status: String(r.status) };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Log gateway errors without request bodies or credentials. */
function logGatewayError(op: string, err: unknown) {
  const e = err as { statusCode?: number; error?: { code?: string; description?: string } };
  console.error(`Razorpay ${op} failed:`, e?.statusCode ?? '', e?.error?.code ?? '', e?.error?.description ?? (err as Error)?.message ?? '');
}

// ─────────────────────────── Razorpay ───────────────────────────

export class RazorpayGateway implements PaymentGateway {
  private client: Razorpay | null = null;

  /** Defaults to the configured RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET. */
  constructor(private readonly creds?: { keyId: string; keySecret: string }) {}

  get keyId() {
    return this.creds?.keyId ?? env.RAZORPAY_KEY_ID;
  }

  private get rzp(): Razorpay {
    const keyId = this.creds?.keyId ?? env.RAZORPAY_KEY_ID;
    const keySecret = this.creds?.keySecret ?? env.RAZORPAY_KEY_SECRET;
    if (!this.creds && !paymentsConfigured) {
      throw new HttpError(503, 'Online donations are temporarily unavailable. Please contact us to donate.');
    }
    this.client ??= new Razorpay({ key_id: keyId, key_secret: keySecret });
    return this.client;
  }

  async createOrder(amountPaise: number, receipt: string, notes: Record<string, string>) {
    try {
      // Capture behaviour comes from Dashboard → Payment Capture settings; authorized payments are
      // also captured explicitly by the server (see donation.service), so both settings are safe.
      const o = await this.rzp.orders.create({ amount: amountPaise, currency: 'INR', receipt, notes });
      return { id: String(o.id), amount: Number(o.amount), currency: String(o.currency), status: String(o.status) };
    } catch (err) {
      if (err instanceof HttpError) throw err;
      logGatewayError('order creation', err);
      throw new HttpError(502, 'Could not start the payment with our payment partner. Please try again shortly.');
    }
  }

  async fetchPayment(paymentId: string) {
    try {
      return toGatewayPayment(await this.rzp.payments.fetch(paymentId));
    } catch (err) {
      if (err instanceof HttpError) throw err;
      logGatewayError('payment fetch', err);
      throw new HttpError(502, 'Could not confirm the payment with our payment partner yet. Your donation status will update automatically.');
    }
  }

  async fetchOrderPayments(orderId: string) {
    try {
      const res = await this.rzp.orders.fetchPayments(orderId);
      return (res.items ?? []).map(toGatewayPayment);
    } catch (err) {
      if (err instanceof HttpError) throw err;
      logGatewayError('order payments fetch', err);
      throw new HttpError(502, 'Could not check the payment status with our payment partner. Please try again shortly.');
    }
  }

  async capturePayment(paymentId: string, amountPaise: number, currency: string) {
    try {
      return toGatewayPayment(await this.rzp.payments.capture(paymentId, amountPaise, currency));
    } catch (err) {
      // A concurrent capture (auto-capture / webhook) may have won the race — re-read the real status.
      const current = await this.fetchPayment(paymentId);
      if (current.status === 'captured') return current;
      logGatewayError('capture', err);
      return current;
    }
  }

  async refundPayment(paymentId: string, amountPaise: number, notes: Record<string, string>) {
    try {
      return toGatewayRefund(await this.rzp.payments.refund(paymentId, { amount: amountPaise, notes }));
    } catch (err) {
      if (err instanceof HttpError) throw err;
      logGatewayError('refund', err);
      const e = err as { error?: { description?: string } };
      throw new HttpError(502, `Razorpay refused the refund${e?.error?.description ? `: ${e.error.description}` : '.'}`);
    }
  }

  async fetchRefunds(paymentId: string) {
    try {
      const res = await this.rzp.payments.fetchMultipleRefund(paymentId, { count: 100 });
      return (res.items ?? []).map(toGatewayRefund);
    } catch (err) {
      if (err instanceof HttpError) throw err;
      logGatewayError('refund list', err);
      throw new HttpError(502, 'Could not fetch refunds from Razorpay.');
    }
  }
}

let active: PaymentGateway = new RazorpayGateway();

/** The Razorpay gateway used by all payment code. */
export const gateway = (): PaymentGateway => active;

/**
 * Automated tests only (NODE_ENV=test): replace the network client with a double that returns
 * Razorpay-shaped API responses. Refused in every other environment, and not reachable over HTTP.
 */
export function useGatewayForTests(g: PaymentGateway) {
  if (env.NODE_ENV !== 'test') throw new Error('useGatewayForTests() is only available when NODE_ENV=test');
  active = g;
}

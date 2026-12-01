/**
 * Donation payment lifecycle (Razorpay).
 *
 *   PENDING ──order created──▶ CREATED ──payment authorized──▶ AUTHORIZED ──captured──▶ CAPTURED
 *      │                         │  ▲                              │                       │
 *      └──────────▶ FAILED ◀─────┘  └── retry on same order ───────┘          refunds ──▶ PARTIALLY_REFUNDED / REFUNDED
 *
 * Rules
 * - A donation only becomes CAPTURED from verified gateway data: a valid checkout signature followed by
 *   a Razorpay API read, a signed webhook, or a Razorpay API read during reconciliation.
 * - The browser never sets a status. AUTHORIZED is never treated as CAPTURED.
 * - Every transition is a compare-and-set on the current status inside a transaction, with an audit row,
 *   so concurrent verify / webhook / reconcile calls are idempotent and cannot double count.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { Prisma, type Donation, type DonationStatus } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { env, gatewayMode, receiptSigningSecret } from '../config/env.js';
import { HttpError, notFound } from '../utils/httpError.js';
import { referenceId } from '../utils/ids.js';
import { parseJson } from '../utils/json.js';
import { formatDateTime, formatINR, maskEmail } from '../utils/format.js';
import type { CreateOrderInput } from '../validators/forms.js';
import { gateway, toGatewayPayment, toGatewayRefund, verifyPaymentSignature, type GatewayPayment, type GatewayRefund } from './payment.service.js';
import { DEFAULT_ORGANIZATION_NAME, getOrganization, organizationName } from './organization.service.js';
import { layout, sendMail } from './mail.service.js';
import { renderReceiptPdf, type ReceiptData } from './receipt.service.js';


/** States in which the money was actually captured at some point (used for totals and receipts). */
export const CAPTURED_STATES: DonationStatus[] = ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'];
/** States that are not final yet and are re-checked with Razorpay. */
export const OPEN_STATES: DonationStatus[] = ['PENDING', 'CREATED', 'AUTHORIZED'];
/** A receipt is issued only while the donation is (still, at least partly) captured. */
const RECEIPT_STATES: DonationStatus[] = ['CAPTURED', 'PARTIALLY_REFUNDED'];

const ALLOWED: Record<DonationStatus, DonationStatus[]> = {
  PENDING: ['CREATED', 'FAILED'],
  CREATED: ['AUTHORIZED', 'CAPTURED', 'FAILED'],
  // A failed attempt can be followed by a successful retry on the same order, or a delayed success webhook.
  FAILED: ['AUTHORIZED', 'CAPTURED'],
  // Authorisation can expire (bank releases the hold) before capture.
  AUTHORIZED: ['CAPTURED', 'FAILED'],
  CAPTURED: ['PARTIALLY_REFUNDED', 'REFUNDED'],
  // Refund state follows the sum of non-failed refunds (a failed refund can move back).
  PARTIALLY_REFUNDED: ['REFUNDED', 'CAPTURED'],
  REFUNDED: ['PARTIALLY_REFUNDED', 'CAPTURED'],
};

export type AuditSource = 'VERIFY' | 'WEBHOOK' | 'RECONCILE' | 'ADMIN' | 'SYSTEM';

export const toPaise = (rupees: number | Prisma.Decimal) => Math.round(Number(rupees) * 100);
const fromPaise = (paise: number) => Math.round(paise) / 100;

const DEFAULT_PURPOSES = [
  'Where most needed',
  'Education for Everyone',
  'Healthcare Support',
  'Food for Everyone',
  'Women Empowerment',
  'Child Welfare',
  'Environmental Protection',
  'Community Development',
];

/** Indian financial year label (April–March), e.g. "2026-27". */
function financialYear(d: Date) {
  const y = d.getFullYear();
  const start = d.getMonth() >= 3 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

// ─────────────────────────── Donor access tokens ───────────────────────────

/**
 * Status and receipt pages need this token in addition to the reference, so a guessed or leaked
 * reference alone does not reveal donor details. It is an HMAC of the reference (nothing to store),
 * returned to the browser that created the donation and included in the confirmation email link.
 */
export function donationAccessToken(reference: string) {
  return createHmac('sha256', receiptSigningSecret).update(`donation-access:${reference}`).digest('base64url');
}

function assertAccess(reference: string, token: string | undefined) {
  const expected = Buffer.from(donationAccessToken(reference));
  const given = Buffer.from(token ?? '');
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    throw new HttpError(403, 'This donation link is invalid or incomplete. Please use the link from your confirmation email.');
  }
}

const donationLink = (reference: string) =>
  `${env.PUBLIC_SITE_URL}/donate/status?ref=${encodeURIComponent(reference)}&token=${encodeURIComponent(donationAccessToken(reference))}`;

// ─────────────────────────── Settings ───────────────────────────

let purposeCache: { at: number; value: string[] } | null = null;

/** Donation purposes are managed in Admin → Settings (falls back to the default list). */
export async function getDonationPurposes(): Promise<string[]> {
  if (purposeCache && Date.now() - purposeCache.at < 60_000) return purposeCache.value;
  const row = await prisma.siteSetting.findUnique({ where: { key: 'donation_purposes' } });
  const list = parseJson<string[]>(row?.value ?? null, DEFAULT_PURPOSES).filter((p) => typeof p === 'string' && p.trim());
  purposeCache = { at: Date.now(), value: list.length ? list : DEFAULT_PURPOSES };
  return purposeCache.value;
}
export const clearDonationSettingsCache = () => {
  purposeCache = null;
};

// ─────────────────────────── State transitions ───────────────────────────

interface TransitionOpts {
  source: AuditSource;
  action: string;
  detail?: string;
  adminId?: number;
  data?: Prisma.DonationUpdateManyMutationInput;
}

async function audit(
  donationId: number,
  o: { source: AuditSource; action: string; detail?: string; from?: DonationStatus | null; to?: DonationStatus | null; adminId?: number },
  tx: Prisma.TransactionClient = prisma,
) {
  await tx.paymentAuditLog.create({
    data: {
      donationId,
      action: o.action.slice(0, 60),
      source: o.source,
      fromStatus: o.from ?? null,
      toStatus: o.to ?? null,
      detail: o.detail?.slice(0, 500) ?? null,
      adminId: o.adminId ?? null,
    },
  });
}

/**
 * Atomically move a donation from `from` to `to` (compare-and-set). Returns false when the transition
 * is not allowed or another request changed the status first — callers re-read and decide again.
 */
async function transition(d: Pick<Donation, 'id' | 'paymentStatus'>, to: DonationStatus, o: TransitionOpts): Promise<boolean> {
  const from = d.paymentStatus;
  if (from === to || !ALLOWED[from].includes(to)) return false;
  return prisma.$transaction(async (tx) => {
    const r = await tx.donation.updateMany({ where: { id: d.id, paymentStatus: from }, data: { ...o.data, paymentStatus: to } });
    if (r.count !== 1) return false;
    await audit(d.id, { ...o, from, to }, tx);
    return true;
  });
}

const reload = (id: number) => prisma.donation.findUniqueOrThrow({ where: { id } });

// ─────────────────────────── Applying gateway data ───────────────────────────

export class PaymentMismatchError extends HttpError {
  constructor(reason: string) {
    super(400, 'Payment details did not match this donation. If money was debited, please contact us with your reference ID.', { reason });
  }
}

/** Refuse payments that do not belong to this donation's order, amount or currency. */
function assertPaymentMatches(d: Donation, p: GatewayPayment) {
  if (!d.gatewayOrderId || p.orderId !== d.gatewayOrderId) throw new PaymentMismatchError('order_mismatch');
  if (p.amount !== toPaise(d.amount)) throw new PaymentMismatchError('amount_mismatch');
  if (p.currency !== d.currency) throw new PaymentMismatchError('currency_mismatch');
}

function receiptNumberFor(d: Pick<Donation, 'id' | 'gatewayMode'>, at: Date) {
  return `GHT${d.gatewayMode === 'TEST' ? '-TEST' : ''}/${financialYear(at)}/${String(d.id).padStart(6, '0')}`;
}

/**
 * Bring a donation in line with a payment entity obtained from Razorpay (API read or signed webhook).
 * Captures authorized payments. Returns the reloaded donation.
 */
export async function applyGatewayPayment(input: Donation, p: GatewayPayment, source: AuditSource): Promise<Donation> {
  let d = input;
  try {
    assertPaymentMatches(d, p);
  } catch (err) {
    await audit(d.id, { source, action: 'PAYMENT_MISMATCH', detail: `${(err as PaymentMismatchError).details ? JSON.stringify((err as PaymentMismatchError).details) : ''} payment=${p.id}` });
    throw err;
  }

  // Once captured with one payment, other payments on the order are never applied (they would need a refund).
  if (d.gatewayPaymentId && d.gatewayPaymentId !== p.id && CAPTURED_STATES.includes(d.paymentStatus)) {
    if (p.status === 'captured') {
      console.warn(`Second captured payment on order of ${d.donationReference} — review and refund it in the Razorpay Dashboard.`);
      await audit(d.id, { source, action: 'EXTRA_PAYMENT_CAPTURED', detail: `payment=${p.id} needs manual review/refund` });
    }
    return d;
  }

  for (let attempt = 0; attempt < 3; attempt++) {
    if (p.status === 'captured') {
      if (CAPTURED_STATES.includes(d.paymentStatus)) return d;
      const now = new Date();
      const ok = await transition(d, 'CAPTURED', {
        source,
        action: 'PAYMENT_CAPTURED',
        detail: `payment=${p.id} method=${p.method ?? 'unknown'}`,
        data: {
          gatewayPaymentId: p.id,
          paymentMethod: p.method,
          capturedAt: now,
          failureReason: null,
          receiptNumber: d.receiptNumber ?? receiptNumberFor(d, now),
        },
      });
      if (ok) {
        // First time this donation is captured → send the confirmation exactly once.
        void sendDonationEmail(d.id);
        d = await reload(d.id);
        // A refund may already exist at Razorpay (e.g. delayed webhooks) — sync the amount.
        if (p.amountRefunded > 0) await syncRefundsFromGateway(d, source);
        return reload(d.id);
      }
    } else if (p.status === 'authorized') {
      if (d.paymentStatus !== 'AUTHORIZED' && !CAPTURED_STATES.includes(d.paymentStatus)) {
        await transition(d, 'AUTHORIZED', {
          source,
          action: 'PAYMENT_AUTHORIZED',
          detail: `payment=${p.id}`,
          data: { gatewayPaymentId: p.id, paymentMethod: p.method, authorizedAt: new Date(), failureReason: null },
        });
        d = await reload(d.id);
      }
      if (CAPTURED_STATES.includes(d.paymentStatus)) return d;
      // An authorization is only a hold — capture it so the donation is not auto-refunded by Razorpay.
      const captured = await gateway().capturePayment(p.id, p.amount, p.currency);
      if (captured.status !== 'captured') {
        await audit(d.id, { source, action: 'CAPTURE_PENDING', detail: `payment=${p.id} status=${captured.status}` });
        return d;
      }
      p = captured;
      continue;
    } else if (p.status === 'failed' || (p.status === 'refunded' && !p.captured)) {
      // Never overrides an authorized/captured state set by another (successful) payment attempt.
      if (d.paymentStatus === 'CREATED' || d.paymentStatus === 'PENDING' || (d.paymentStatus === 'AUTHORIZED' && d.gatewayPaymentId === p.id)) {
        const reason = p.status === 'failed' ? (p.errorDescription ?? 'Payment failed') : 'Authorisation expired before capture; the bank released the amount';
        await transition(d, 'FAILED', { source, action: 'PAYMENT_FAILED', detail: `payment=${p.id} ${reason}`, data: { failureReason: reason.slice(0, 255) } });
      }
      return reload(d.id);
    } else if (p.status === 'refunded' && p.captured) {
      // Captured then refunded: make sure the capture is recorded, then sync refunds.
      if (!CAPTURED_STATES.includes(d.paymentStatus)) {
        p = { ...p, status: 'captured' };
        continue;
      }
      await syncRefundsFromGateway(d, source);
      return reload(d.id);
    }
    // "created" (e.g. UPI collect awaiting approval) or a lost race — nothing to do / re-read and retry.
    const fresh = await reload(d.id);
    if (fresh.paymentStatus === d.paymentStatus) return fresh;
    d = fresh;
  }
  return reload(d.id);
}

// ─────────────────────────── Refunds ───────────────────────────

const REFUND_STATUS = { pending: 'PENDING', processed: 'PROCESSED', failed: 'FAILED' } as const;

/** Record / update one refund and recompute the donation's refunded amount and status. */
export async function applyGatewayRefund(input: Donation, r: GatewayRefund, source: AuditSource, adminId?: number) {
  if (r.paymentId !== input.gatewayPaymentId) throw new PaymentMismatchError('refund_payment_mismatch');
  const status = REFUND_STATUS[r.status as keyof typeof REFUND_STATUS] ?? 'PENDING';
  const existing = await prisma.refund.findUnique({ where: { gatewayRefundId: r.id } });
  if (existing && existing.donationId !== input.id) throw new PaymentMismatchError('refund_belongs_to_other_donation');
  if (!existing || existing.status !== status) {
    await prisma.refund.upsert({
      where: { gatewayRefundId: r.id },
      create: { donationId: input.id, gatewayRefundId: r.id, amount: fromPaise(r.amount), status, processedAt: status === 'PROCESSED' ? new Date() : null },
      update: { status, amount: fromPaise(r.amount), processedAt: status === 'PROCESSED' ? (existing?.processedAt ?? new Date()) : existing?.processedAt },
    });
    await audit(input.id, { source, action: `REFUND_${status}`, detail: `refund=${r.id} amount=${fromPaise(r.amount)}`, adminId });
  }
  return recomputeRefundState(input.id, source);
}

async function recomputeRefundState(donationId: number, source: AuditSource) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const d = await reload(donationId);
    if (!CAPTURED_STATES.includes(d.paymentStatus)) return d;
    const agg = await prisma.refund.aggregate({ where: { donationId, status: { in: ['PENDING', 'PROCESSED'] } }, _sum: { amount: true } });
    const refundedPaise = toPaise(agg._sum.amount ?? 0);
    const totalPaise = toPaise(d.amount);
    const target: DonationStatus = refundedPaise <= 0 ? 'CAPTURED' : refundedPaise >= totalPaise ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
    const amountRefunded = fromPaise(Math.min(refundedPaise, totalPaise));
    if (target === d.paymentStatus) {
      if (toPaise(d.amountRefunded) !== Math.min(refundedPaise, totalPaise)) await prisma.donation.update({ where: { id: d.id }, data: { amountRefunded } });
      return reload(donationId);
    }
    const ok = await transition(d, target, { source, action: 'REFUND_STATE_CHANGED', detail: `refunded=${amountRefunded}`, data: { amountRefunded } });
    if (ok) return reload(donationId);
  }
  return reload(donationId);
}

async function syncRefundsFromGateway(d: Donation, source: AuditSource) {
  if (!d.gatewayPaymentId) return;
  const refunds = await gateway().fetchRefunds(d.gatewayPaymentId);
  for (const r of refunds) await applyGatewayRefund(d, r, source);
}

// ─────────────────────────── Create order ───────────────────────────

function fingerprint(i: CreateOrderInput) {
  const canonical = JSON.stringify([i.fullName, i.email.toLowerCase(), i.mobile, Number(i.amount).toFixed(2), i.purpose, i.causeSlug ?? '', i.message ?? '', i.anonymous]);
  return createHash('sha256').update(canonical).digest('hex');
}

function checkoutPayload(d: Donation & { donor: { fullName: string; email: string; mobile: string } }) {
  return {
    donationReference: d.donationReference,
    accessToken: donationAccessToken(d.donationReference),
    status: d.paymentStatus,
    mode: d.gatewayMode === 'LIVE' ? ('live' as const) : ('test' as const),
    keyId: gateway().keyId,
    orderId: d.gatewayOrderId,
    amount: toPaise(d.amount), // paise, fixed by the server
    currency: d.currency,
    name: organizationName(),
    description: `Donation — ${d.purpose}`.slice(0, 255),
    prefill: { name: d.donor.fullName, email: d.donor.email, contact: d.donor.mobile },
  };
}

const withDonor = { donor: { select: { fullName: true, email: true, mobile: true } } } as const;

/** Create the Razorpay order for a PENDING donation (idempotent: never creates a second saved order). */
async function ensureOrder(d: Donation) {
  if (d.gatewayOrderId) return d;
  const order = await gateway()
    .createOrder(toPaise(d.amount), d.donationReference, { donationReference: d.donationReference, purpose: d.purpose.slice(0, 200) })
    .catch(async (err) => {
      await prisma.donation.update({ where: { id: d.id }, data: { failureReason: 'Gateway order creation failed — retry allowed' } });
      await audit(d.id, { source: 'SYSTEM', action: 'ORDER_CREATE_FAILED', detail: (err as Error).message });
      throw err;
    });
  if (order.amount !== toPaise(d.amount) || order.currency !== d.currency) {
    await audit(d.id, { source: 'SYSTEM', action: 'ORDER_MISMATCH', detail: `order=${order.id}` });
    throw new HttpError(502, 'The payment could not be started. Please try again.');
  }
  const ok = await prisma.$transaction(async (tx) => {
    const r = await tx.donation.updateMany({
      where: { id: d.id, paymentStatus: 'PENDING', gatewayOrderId: null },
      data: { paymentStatus: 'CREATED', gatewayOrderId: order.id, failureReason: null },
    });
    if (r.count === 1) await audit(d.id, { source: 'SYSTEM', action: 'ORDER_CREATED', from: 'PENDING', to: 'CREATED', detail: `order=${order.id}` }, tx);
    return r.count === 1;
  });
  if (!ok) {
    // A concurrent request with the same idempotency key saved its order first; this one is never used.
    const fresh = await reload(d.id);
    if (!fresh.gatewayOrderId) throw new HttpError(409, 'This donation is already being processed. Please wait a moment.');
    return fresh;
  }
  return reload(d.id);
}

export async function createDonationOrder(input: CreateOrderInput) {
  // Without gateway credentials nothing is recorded — there is no offline / simulated fallback.
  if (!gateway().keyId) throw new HttpError(503, 'Online donations are temporarily unavailable. Please contact us to donate.');
  const purposes = await getDonationPurposes();
  if (!purposes.includes(input.purpose)) throw new HttpError(422, 'Please check the highlighted fields.', { fields: { purpose: 'Please choose a donation purpose' } });

  const fp = fingerprint(input);

  // Idempotency: the same key (double click, retry after a timeout) returns the same donation and order.
  let donation = await prisma.donation.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (donation && donation.requestFingerprint !== fp) {
    throw new HttpError(409, 'This donation request was already submitted with different details. Please reload the page and try again.');
  }

  if (!donation) {
    let causeId: number | null = null;
    if (input.causeSlug) {
      const cause = await prisma.cause.findFirst({ where: { slug: input.causeSlug, isActive: true }, select: { id: true } });
      causeId = cause?.id ?? null;
    }
    const upsertDonor = () =>
      prisma.donor.upsert({
        where: { email: input.email },
        update: { fullName: input.fullName, mobile: input.mobile },
        create: { email: input.email, fullName: input.fullName, mobile: input.mobile },
      });
    // Two first-time requests for the same email can race on the unique index — the retry updates instead.
    const donor = await upsertDonor().catch((err) => {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return upsertDonor();
      throw err;
    });
    try {
      donation = await prisma.$transaction(async (tx) => {
        const created = await tx.donation.create({
          data: {
            donationReference: referenceId('DON'),
            idempotencyKey: input.idempotencyKey,
            requestFingerprint: fp,
            donorId: donor.id,
            causeId,
            amount: input.amount,
            currency: 'INR',
            purpose: input.purpose,
            message: input.message,
            anonymous: input.anonymous,
            paymentStatus: 'PENDING',
            paymentGateway: 'razorpay',
            gatewayMode,
          },
        });
        await audit(created.id, { source: 'SYSTEM', action: 'DONATION_CREATED', to: 'PENDING', detail: `amount=${input.amount}` }, tx);
        return created;
      });
    } catch (err) {
      // Two identical requests raced: the other one created the row.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        donation = await prisma.donation.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
        if (!donation || donation.requestFingerprint !== fp) throw new HttpError(409, 'Duplicate donation request.');
      } else throw err;
    }
  }

  if (donation.gatewayMode !== gatewayMode) throw new HttpError(409, 'This donation was started in a different payment mode. Please start a new donation.');
  if (donation.paymentStatus === 'PENDING') donation = await ensureOrder(donation);

  const full = await prisma.donation.findUniqueOrThrow({ where: { id: donation.id }, include: withDonor });
  return checkoutPayload(full);
}

/** Re-open checkout for an unpaid donation on its existing order (no second donation is created). */
export async function resumeCheckout(reference: string, token: string) {
  assertAccess(reference, token);
  let d = await prisma.donation.findUnique({ where: { donationReference: reference } });
  if (!d) throw notFound('Donation');
  if (d.gatewayMode !== gatewayMode) throw new HttpError(409, 'This donation belongs to a different payment mode.');
  if (d.paymentStatus === 'PENDING') d = await ensureOrder(d);
  // Make sure it was not paid in the meantime before offering checkout again.
  d = await reconcileDonation(d, 'RECONCILE', { force: true }).catch(() => d!);
  if (!['CREATED', 'FAILED'].includes(d.paymentStatus)) {
    throw new HttpError(409, `This donation can no longer be paid (status: ${d.paymentStatus.toLowerCase()}).`, { status: d.paymentStatus });
  }
  const full = await prisma.donation.findUniqueOrThrow({ where: { id: d.id }, include: withDonor });
  return checkoutPayload(full);
}

// ─────────────────────────── Verify payment (checkout handler) ───────────────────────────

export async function verifyDonationPayment(orderId: string, paymentId: string, signature: string) {
  const donation = await prisma.donation.findUnique({ where: { gatewayOrderId: orderId } });
  if (!donation) throw new HttpError(400, 'Payment verification failed: unknown order.');

  // 1) Signature — proves the order/payment pair was issued by Razorpay for our key.
  if (!verifyPaymentSignature(orderId, paymentId, signature)) {
    await audit(donation.id, { source: 'VERIFY', action: 'SIGNATURE_INVALID', detail: `payment=${paymentId}` });
    throw new HttpError(400, 'Payment verification failed. If money was debited, please contact us with your reference ID.');
  }

  // Idempotent repeat: already captured with this payment.
  if (CAPTURED_STATES.includes(donation.paymentStatus) && donation.gatewayPaymentId === paymentId) {
    return { donationReference: donation.donationReference, accessToken: donationAccessToken(donation.donationReference), status: donation.paymentStatus };
  }

  // 2) Independent confirmation with Razorpay — order, amount, currency and real status.
  const payment = await gateway().fetchPayment(paymentId);
  const updated = await applyGatewayPayment(donation, payment, 'VERIFY');
  await prisma.donation.update({ where: { id: donation.id }, data: { lastReconciledAt: new Date() } });

  return { donationReference: updated.donationReference, accessToken: donationAccessToken(updated.donationReference), status: updated.paymentStatus };
}

// ─────────────────────────── Reconciliation ───────────────────────────

/** Pick the most advanced payment attempt on an order. */
function bestPayment(payments: GatewayPayment[]) {
  const rank = (p: GatewayPayment) => (p.status === 'captured' || (p.status === 'refunded' && p.captured) ? 4 : p.status === 'authorized' ? 3 : p.status === 'created' ? 2 : 1);
  return [...payments].sort((a, b) => rank(b) - rank(a) || (b.createdAt ?? 0) - (a.createdAt ?? 0))[0];
}

/**
 * Re-read the order's payments from Razorpay and apply the real state. Resolves donations whose
 * browser flow was interrupted (closed tab, network failure) or whose webhooks are delayed.
 */
export async function reconcileDonation(d: Donation, source: AuditSource = 'RECONCILE', opts: { force?: boolean; minIntervalMs?: number } = {}) {
  if (d.gatewayMode !== gatewayMode) return d; // keys of the other mode cannot see this order
  const minInterval = opts.minIntervalMs ?? 10_000;
  if (!opts.force && d.lastReconciledAt && Date.now() - d.lastReconciledAt.getTime() < minInterval) return d;
  await prisma.donation.update({ where: { id: d.id }, data: { lastReconciledAt: new Date() } });

  if (!d.gatewayOrderId) {
    if (d.paymentStatus === 'PENDING' && Date.now() - d.createdAt.getTime() > 60 * 60_000) {
      await transition(d, 'FAILED', { source, action: 'ORDER_NEVER_CREATED', data: { failureReason: 'The payment could not be started' } });
    }
    return reload(d.id);
  }

  const payments = await gateway().fetchOrderPayments(d.gatewayOrderId);
  const best = bestPayment(payments);
  if (best && best.status !== 'created') {
    const updated = await applyGatewayPayment(d, best, source).catch(async (err) => {
      if (err instanceof PaymentMismatchError) return reload(d.id);
      throw err;
    });
    if (CAPTURED_STATES.includes(updated.paymentStatus) && opts.force) await syncRefundsFromGateway(updated, source);
    return reload(d.id);
  }
  if (!best && d.paymentStatus === 'CREATED' && Date.now() - d.createdAt.getTime() > env.PAYMENT_ORDER_EXPIRY_HOURS * 3600_000) {
    await transition(d, 'FAILED', { source, action: 'CHECKOUT_EXPIRED', data: { failureReason: 'Checkout was not completed' } });
  }
  return reload(d.id);
}

/** One reconciliation sweep over open donations (run by the background job and `npm run payments:reconcile`). */
export async function reconcileOpenDonations(limit = 25) {
  const now = Date.now();
  const rows = await prisma.donation.findMany({
    where: {
      gatewayMode,
      paymentStatus: { in: OPEN_STATES },
      createdAt: { lt: new Date(now - 2 * 60_000), gt: new Date(now - 30 * 86400_000) },
      OR: [{ lastReconciledAt: null }, { lastReconciledAt: { lt: new Date(now - 10 * 60_000) } }],
    },
    orderBy: { createdAt: 'asc' },
    take: limit,
  });
  let changed = 0;
  for (const row of rows) {
    try {
      const after = await reconcileDonation(row, 'RECONCILE', { force: true });
      if (after.paymentStatus !== row.paymentStatus) changed++;
    } catch (err) {
      console.error(`Reconciliation failed for ${row.donationReference}:`, (err as Error).message);
    }
  }
  return { checked: rows.length, changed };
}

let timer: NodeJS.Timeout | null = null;
export function startReconciler() {
  if (timer || env.PAYMENT_RECONCILE_INTERVAL_MINUTES <= 0 || env.NODE_ENV === 'test') return;
  const run = () =>
    reconcileOpenDonations().then(
      (r) => r.changed && console.info(`Payment reconciliation: ${r.changed} of ${r.checked} donation(s) updated from Razorpay.`),
      (err) => console.error('Payment reconciliation error:', (err as Error).message),
    );
  timer = setInterval(run, env.PAYMENT_RECONCILE_INTERVAL_MINUTES * 60_000);
  timer.unref();
  setTimeout(run, 15_000).unref();
}

// ─────────────────────────── Webhooks ───────────────────────────

/* eslint-disable @typescript-eslint/no-explicit-any */
interface RazorpayWebhookBody {
  event: string;
  payload?: { payment?: { entity?: any }; refund?: { entity?: any }; order?: { entity?: any } };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const PAYMENT_EVENTS = new Set(['payment.authorized', 'payment.captured', 'payment.failed', 'order.paid']);
const REFUND_EVENTS = new Set(['refund.created', 'refund.processed', 'refund.failed']);

/**
 * Process a webhook whose signature has already been verified. Idempotent per Razorpay event ID:
 * a redelivered event that was processed before is acknowledged without being applied again.
 */
export async function handleWebhookEvent(eventId: string, body: RazorpayWebhookBody): Promise<'processed' | 'duplicate' | 'ignored'> {
  const paymentEntity = body.payload?.payment?.entity;
  const refundEntity = body.payload?.refund?.entity;
  const entityId = String(refundEntity?.id ?? paymentEntity?.id ?? body.payload?.order?.entity?.id ?? '').slice(0, 64) || null;
  const eventType = String(body.event ?? 'unknown').slice(0, 60);

  const redelivery = async () => {
    const existing = await prisma.paymentWebhookEvent.findUnique({ where: { gatewayEventId: eventId } });
    if (!existing) return null;
    if (existing.processingStatus === 'PROCESSED' || existing.processingStatus === 'IGNORED') return 'duplicate' as const;
    // A previous delivery failed or crashed mid-way — process again (all steps are idempotent).
    return prisma.paymentWebhookEvent.update({ where: { id: existing.id }, data: { attempts: { increment: 1 }, errorMessage: null } });
  };

  let event = await redelivery();
  if (event === 'duplicate') return 'duplicate';
  if (!event) {
    try {
      event = await prisma.paymentWebhookEvent.create({ data: { gatewayEventId: eventId, eventType, entityId } });
    } catch (err) {
      // Two deliveries of the same event raced; the unique event ID lets only one insert win.
      if (!(err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')) throw err;
      const again = await redelivery();
      if (!again || again === 'duplicate') return 'duplicate';
      event = again;
    }
  }

  const finish = (processingStatus: 'PROCESSED' | 'IGNORED', donationId?: number, note?: string) =>
    prisma.paymentWebhookEvent.update({ where: { id: event.id }, data: { processingStatus, donationId: donationId ?? null, processedAt: new Date(), errorMessage: note ?? null } });

  try {
    if (PAYMENT_EVENTS.has(eventType) && paymentEntity?.order_id) {
      const donation = await prisma.donation.findUnique({ where: { gatewayOrderId: String(paymentEntity.order_id) } });
      if (!donation) return (await finish('IGNORED', undefined, 'No donation for this order')), 'ignored';
      try {
        await applyGatewayPayment(donation, toGatewayPayment(paymentEntity), 'WEBHOOK');
      } catch (err) {
        if (err instanceof PaymentMismatchError) return (await finish('IGNORED', donation.id, 'Payment did not match donation')), 'ignored';
        throw err;
      }
      await finish('PROCESSED', donation.id);
      return 'processed';
    }

    if (REFUND_EVENTS.has(eventType) && refundEntity?.payment_id) {
      let donation = await prisma.donation.findUnique({ where: { gatewayPaymentId: String(refundEntity.payment_id) } });
      // Refund arrived before the capture was recorded — apply the (signed) payment entity first.
      if (!donation && paymentEntity?.order_id) {
        const byOrder = await prisma.donation.findUnique({ where: { gatewayOrderId: String(paymentEntity.order_id) } });
        if (byOrder) donation = await applyGatewayPayment(byOrder, toGatewayPayment(paymentEntity), 'WEBHOOK').catch(() => null);
      }
      if (!donation || donation.gatewayPaymentId !== String(refundEntity.payment_id)) return (await finish('IGNORED', donation?.id, 'No captured donation for this payment')), 'ignored';
      await applyGatewayRefund(donation, toGatewayRefund(refundEntity), 'WEBHOOK');
      await finish('PROCESSED', donation.id);
      return 'processed';
    }

    await finish('IGNORED', undefined, 'Event type not used');
    return 'ignored';
  } catch (err) {
    await prisma.paymentWebhookEvent.update({ where: { id: event.id }, data: { processingStatus: 'FAILED', errorMessage: String((err as Error).message).slice(0, 255) } });
    throw err;
  }
}

// ─────────────────────────── Status & receipts ───────────────────────────

/** Verified status from the database (re-checked with Razorpay while it is still open). */
export async function getDonationStatus(reference: string, token: string) {
  assertAccess(reference, token);
  let d = await prisma.donation.findUnique({ where: { donationReference: reference } });
  if (!d) throw notFound('Donation');

  let gatewayChecked = false;
  if (OPEN_STATES.includes(d.paymentStatus)) {
    try {
      d = await reconcileDonation(d, 'RECONCILE');
      gatewayChecked = true;
    } catch {
      /* the stored status is still accurate; the page will retry */
    }
  }

  const full = await prisma.donation.findUniqueOrThrow({
    where: { id: d.id },
    include: { donor: { select: { fullName: true, email: true } }, cause: { select: { title: true, slug: true } } },
  });
  const org = await getOrganization();
  const captured = CAPTURED_STATES.includes(full.paymentStatus);
  return {
    donationReference: full.donationReference,
    status: full.paymentStatus,
    mode: full.gatewayMode === 'LIVE' ? 'live' : 'test',
    isTestPayment: full.gatewayMode === 'TEST',
    organizationName: org?.name ?? organizationName(),
    amount: Number(full.amount),
    amountRefunded: Number(full.amountRefunded),
    currency: full.currency,
    purpose: full.purpose,
    cause: full.cause,
    createdAt: full.createdAt,
    failureReason: full.paymentStatus === 'FAILED' ? full.failureReason : null,
    canRetry: full.gatewayMode === gatewayMode && ['CREATED', 'FAILED'].includes(full.paymentStatus),
    gatewayChecked,
    // Payment details are only returned once Razorpay has confirmed the capture.
    ...(captured
      ? {
          donorName: full.donor.fullName,
          donorEmail: maskEmail(full.donor.email),
          paymentId: full.gatewayPaymentId,
          paymentMethod: full.paymentMethod,
          capturedAt: full.capturedAt,
          receiptNumber: full.receiptNumber,
          receiptAvailable: RECEIPT_STATES.includes(full.paymentStatus),
          taxExemption: { verified: Boolean(org?.taxExemptionVerified) },
        }
      : {}),
  };
}

async function loadReceipt(where: { donationReference: string } | { id: number }) {
  const donation = await prisma.donation.findUnique({ where, include: { donor: true, cause: { select: { title: true, slug: true } } } });
  if (!donation) throw notFound('Donation');
  return donation;
}

async function buildReceiptData(d: Awaited<ReturnType<typeof loadReceipt>>): Promise<ReceiptData> {
  const org = await getOrganization();
  return {
    organizationName: org?.name ?? DEFAULT_ORGANIZATION_NAME,
    organizationAddress: org ? [org.addressLine, org.city, org.state, org.postalCode].filter(Boolean).join(', ') || null : null,
    organizationEmail: org?.email ?? null,
    organizationPan: org?.registrationVerified ? (org.pan ?? null) : null,
    registration: org?.registrationVerified ? { type: org.registrationType, number: org.registrationNumber } : null,
    taxExemption: { verified: Boolean(org?.taxExemptionVerified), details: org?.taxExemptionVerified ? org.taxExemptionDetails : null },
    receiptNumber: d.receiptNumber ?? d.donationReference,
    referenceId: d.donationReference,
    donorName: d.donor.fullName,
    donorEmail: d.donor.email,
    amount: Number(d.amount),
    amountRefunded: Number(d.amountRefunded),
    currency: d.currency,
    purpose: d.cause && d.cause.title !== d.purpose ? `${d.purpose} — ${d.cause.title}` : d.purpose,
    paymentId: d.gatewayPaymentId ?? '—',
    orderId: d.gatewayOrderId ?? '—',
    paymentMethod: d.paymentMethod,
    paidAt: d.capturedAt ?? d.updatedAt,
    isTestPayment: d.gatewayMode === 'TEST',
  };
}

/** Receipt PDF — only for donations Razorpay has captured (and not fully refunded). */
export async function renderDonationReceipt(where: { donationReference: string } | { id: number }) {
  const d = await loadReceipt(where);
  if (!RECEIPT_STATES.includes(d.paymentStatus) || !d.gatewayPaymentId || !d.capturedAt) {
    throw new HttpError(409, 'A receipt is only available for donations whose payment has been captured.');
  }
  const pdf = await renderReceiptPdf(await buildReceiptData(d));
  return { pdf, filename: `GHT-receipt-${d.donationReference}.pdf` };
}

export async function getReceiptPdf(reference: string, token: string) {
  assertAccess(reference, token);
  return renderDonationReceipt({ donationReference: reference });
}

async function sendDonationEmail(id: number) {
  try {
    const d = await loadReceipt({ id });
    if (!RECEIPT_STATES.includes(d.paymentStatus) || d.emailSentAt) return;
    const data = await buildReceiptData(d);
    const pdf = await renderReceiptPdf(data);
    const { html, text } = layout({
      title: 'Thank you for your donation',
      intro: `Dear ${d.donor.fullName}, thank you for supporting ${organizationName()}. Your payment has been confirmed by our payment partner, Razorpay. Your receipt is attached to this email.`,
      rows: [
        ['Organisation', organizationName()],
        ['Amount', formatINR(Number(d.amount))],
        ['Purpose', data.purpose],
        ['Donation reference', d.donationReference],
        ['Payment ID', data.paymentId],
        ['Receipt number', data.receiptNumber],
        ['Date', formatDateTime(data.paidAt)],
        ...(data.isTestPayment ? ([['Mode', 'TEST payment — no money was charged']] as [string, string][]) : []),
      ],
      outro: data.taxExemption.verified
        ? 'Please retain this receipt for your tax records.'
        : 'Please note: tax exemption is applicable only if the organisation holds a valid approval under the applicable law. This receipt does not state such an approval.',
      cta: { label: 'View your donation & receipt online', url: donationLink(d.donationReference) },
    });
    const sent = await sendMail({
      to: d.donor.email,
      subject: `${data.isTestPayment ? '[TEST] ' : ''}Donation receipt ${data.receiptNumber} — ${data.organizationName}`,
      html,
      text,
      attachments: [{ filename: `GHT-receipt-${d.donationReference}.pdf`, content: pdf, contentType: 'application/pdf' }],
    });
    // Conditional update: even if two sends raced, only one is recorded.
    if (sent) await prisma.donation.updateMany({ where: { id, emailSentAt: null }, data: { emailSentAt: new Date() } });
  } catch (err) {
    console.error('Failed to send donation email:', (err as Error).message);
  }
}

// ─────────────────────────── Admin operations ───────────────────────────

/** Admin "Sync with Razorpay": re-reads the gateway; it can never set a status by hand. */
export async function adminSyncDonation(id: number, adminId: number) {
  const d = await prisma.donation.findUnique({ where: { id } });
  if (!d) throw notFound('Donation');
  if (d.gatewayMode !== gatewayMode) throw new HttpError(409, `This is a ${d.gatewayMode.toLowerCase()}-mode donation; the server is running in ${gatewayMode.toLowerCase()} mode.`);
  await audit(d.id, { source: 'ADMIN', action: 'GATEWAY_SYNC_REQUESTED', adminId });
  const updated = await reconcileDonation(d, 'ADMIN', { force: true });
  if (CAPTURED_STATES.includes(updated.paymentStatus)) await syncRefundsFromGateway(updated, 'ADMIN');
  return reload(id);
}

/** Admin refund: issued through the Razorpay API; the result (and later webhooks) update the record. */
export async function adminRefundDonation(id: number, amountRupees: number | undefined, reason: string | undefined, adminId: number) {
  const d = await prisma.donation.findUnique({ where: { id } });
  if (!d) throw notFound('Donation');
  if (d.gatewayMode !== gatewayMode) throw new HttpError(409, 'This donation belongs to a different payment mode.');
  if (!['CAPTURED', 'PARTIALLY_REFUNDED'].includes(d.paymentStatus) || !d.gatewayPaymentId) throw new HttpError(409, 'Only captured donations can be refunded.');
  const remainingPaise = toPaise(d.amount) - toPaise(d.amountRefunded);
  const paise = amountRupees === undefined ? remainingPaise : toPaise(amountRupees);
  if (paise < 100 || paise > remainingPaise) throw new HttpError(422, `Refund amount must be between ₹1 and ${formatINR(remainingPaise / 100)}.`, { fields: { amount: 'Invalid refund amount' } });
  await audit(d.id, { source: 'ADMIN', action: 'REFUND_REQUESTED', detail: `amount=${paise / 100}${reason ? ` reason=${reason}` : ''}`, adminId });
  const refund = await gateway().refundPayment(d.gatewayPaymentId, paise, { donationReference: d.donationReference, ...(reason ? { reason: reason.slice(0, 200) } : {}) });
  return applyGatewayRefund(d, refund, 'ADMIN', adminId);
}

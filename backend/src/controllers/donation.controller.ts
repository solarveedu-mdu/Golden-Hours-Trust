import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';
import type { z } from 'zod';
import {
  createDonationOrder,
  getDonationStatus,
  getReceiptPdf,
  handleWebhookEvent,
  resumeCheckout,
  verifyDonationPayment,
} from '../services/donation.service.js';
import { verifyWebhookSignature } from '../services/payment.service.js';
import { env } from '../config/env.js';
import type { accessTokenQuery, createOrderSchema, referenceParamsSchema, verifyPaymentSchema } from '../validators/forms.js';

const noStore = (res: Response) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex');
};

/** POST /api/donations/create-order */
export async function createOrder(_req: Request, res: Response) {
  const input = res.locals.body as z.infer<typeof createOrderSchema>;
  noStore(res);
  res.status(201).json({ success: true, data: await createDonationOrder(input) });
}

/** POST /api/donations/verify-payment — signature + Razorpay API confirmation. */
export async function verifyPayment(_req: Request, res: Response) {
  const b = res.locals.body as z.infer<typeof verifyPaymentSchema>;
  noStore(res);
  const result = await verifyDonationPayment(b.razorpay_order_id, b.razorpay_payment_id, b.razorpay_signature);
  const captured = ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(result.status);
  // 200 only when Razorpay confirmed the capture; 202 means "received, confirmation pending".
  res.status(captured ? 200 : 202).json({
    success: true,
    message: captured ? 'Payment confirmed. Thank you for your donation!' : 'Payment received by the gateway — confirmation is pending.',
    data: result,
  });
}

/** GET /api/donations/status/:reference?token= */
export async function getStatus(_req: Request, res: Response) {
  const { reference } = res.locals.params as z.infer<typeof referenceParamsSchema>;
  const { token } = res.locals.query as z.infer<typeof accessTokenQuery>;
  noStore(res);
  res.json({ success: true, data: await getDonationStatus(reference, token) });
}

/** POST /api/donations/:reference/checkout — re-open checkout on the same order (retry). */
export async function retryCheckout(req: Request, res: Response) {
  const { reference } = res.locals.params as z.infer<typeof referenceParamsSchema>;
  noStore(res);
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  res.json({ success: true, data: await resumeCheckout(reference, token) });
}

/** GET /api/donations/receipt/:reference?token= — PDF for captured donations only. */
export async function getReceipt(_req: Request, res: Response) {
  const { reference } = res.locals.params as z.infer<typeof referenceParamsSchema>;
  const { token } = res.locals.query as z.infer<typeof accessTokenQuery>;
  noStore(res);
  const { pdf, filename } = await getReceiptPdf(reference, token);
  res.set('Content-Type', 'application/pdf');
  res.set('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(pdf);
}

/**
 * POST /api/webhooks/razorpay — mounted with express.raw() so the HMAC is computed over the exact bytes.
 * 2xx = accepted (processed, duplicate or not relevant); 400 = bad signature; 500 = Razorpay should retry.
 */
export async function webhook(req: Request, res: Response) {
  const raw = req.body as Buffer;
  if (!env.RAZORPAY_WEBHOOK_SECRET) return res.status(503).json({ success: false, message: 'Webhook secret not configured' });
  if (!Buffer.isBuffer(raw) || !verifyWebhookSignature(raw, req.get('x-razorpay-signature'))) {
    return res.status(400).json({ success: false, message: 'Invalid webhook signature' });
  }
  let body;
  try {
    body = JSON.parse(raw.toString('utf8'));
  } catch {
    return res.status(400).json({ success: false, message: 'Invalid JSON' });
  }
  // Razorpay sends a unique X-Razorpay-Event-Id per event (same ID on redelivery).
  const eventId = (req.get('x-razorpay-event-id') || `sha256:${createHash('sha256').update(raw).digest('hex').slice(0, 56)}`).slice(0, 64);
  try {
    const result = await handleWebhookEvent(eventId, body);
    res.json({ success: true, result });
  } catch (err) {
    console.error(`Webhook ${eventId} (${body?.event}) processing failed:`, (err as Error).message);
    res.status(500).json({ success: false, message: 'Processing failed; please retry' });
  }
}

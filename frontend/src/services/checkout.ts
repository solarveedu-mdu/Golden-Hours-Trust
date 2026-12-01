import { loadRazorpay, type RazorpaySuccess } from '@/hooks';
import type { CheckoutSession } from '@/types';

/** How the donor would like to pay. Only changes which option Razorpay Checkout shows first. */
export type PaymentPreference = 'upi' | 'google_pay' | 'phonepe' | 'paytm' | 'card' | 'netbanking';

/**
 * Razorpay Checkout "display config": the preferred method is shown as the first block and every
 * other method enabled on the Razorpay account stays available below it.
 * Docs: https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/configure-payment-methods/
 * UPI apps open directly on phones (intent); on a computer Razorpay shows a QR code to scan instead.
 */
function displayConfig(pref: PaymentPreference) {
  const upiApp = (app: string, name: string) => ({ name, instruments: [{ method: 'upi', flows: ['intent', 'qr'], apps: [app] }] });
  const blocks: Record<PaymentPreference, { name: string; instruments: Record<string, unknown>[] }> = {
    upi: { name: 'Pay using UPI', instruments: [{ method: 'upi' }] },
    google_pay: upiApp('google_pay', 'Pay with Google Pay'),
    phonepe: upiApp('phonepe', 'Pay with PhonePe'),
    paytm: upiApp('paytm', 'Pay with Paytm'),
    card: { name: 'Pay by card', instruments: [{ method: 'card' }] },
    netbanking: { name: 'Pay by net banking', instruments: [{ method: 'netbanking' }] },
  };
  return {
    display: {
      blocks: { preferred: blocks[pref] },
      sequence: ['block.preferred'],
      preferences: { show_default_blocks: true },
    },
  };
}

/**
 * Open the official Razorpay Checkout for an order that the server created.
 * The browser never decides whether a payment succeeded: `onPaid` only forwards Razorpay's
 * response to the server for signature + API verification, and every outcome is then read back
 * from the server's status endpoint.
 */
export async function openRazorpayCheckout(
  s: CheckoutSession,
  h: { onPaid: (r: RazorpaySuccess) => void; onDismiss: () => void },
  preference: PaymentPreference = 'upi',
) {
  if (!s.keyId || !s.orderId) throw new Error('Online payment is not available right now. Please try again later.');
  await loadRazorpay();
  const rzp = new window.Razorpay!({
    key: s.keyId,
    order_id: s.orderId,
    amount: s.amount,
    currency: s.currency,
    name: s.name,
    description: s.description,
    prefill: s.prefill,
    notes: { donationReference: s.donationReference },
    theme: { color: '#123B2A' },
    // The donor's chosen method first (UPI by default); only methods enabled on the account appear.
    config: displayConfig(preference),
    // Razorpay shows failures inside the window and lets the donor retry on the same order.
    retry: { enabled: true },
    handler: h.onPaid,
    modal: { ondismiss: h.onDismiss, confirm_close: true, escape: false },
  });
  rzp.on('payment.failed', () => {
    /* Shown by Razorpay; the server learns the real outcome from Razorpay (API / webhook). */
  });
  rzp.open();
}

export const donationStatusPath = (ref: string, token: string, from?: 'checkout' | 'closed') =>
  `/donate/status?ref=${encodeURIComponent(ref)}&token=${encodeURIComponent(token)}${from ? `&from=${from}` : ''}`;

/** Random per-attempt key so repeated submits (double click, retry after a timeout) never create a second order. */
export function newIdempotencyKey() {
  // randomUUID needs a secure context (https / localhost); getRandomValues works everywhere.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x: number) => x.toString(16).padStart(2, '0')).join('');
}

# Donations & Razorpay: setup, testing and go-live

Golden Heart Trust accepts donations only through **real Razorpay**: Test Mode for development and Live Mode for production. The site has no simulated or "mock" payment path. A donation counts as successful only when Razorpay reports the payment as **captured** and the server has verified it.

- [How a payment works](#how-a-payment-works)
- [Statuses](#statuses)
- [1. Development setup (Razorpay Test Mode)](#1-development-setup-razorpay-test-mode)
- [2. Webhooks](#2-webhooks)
- [3. Manual test checklist](#3-manual-test-checklist-razorpay-test-mode)
- [4. Going live](#4-going-live)
- [5. Day-to-day operations](#5-day-to-day-operations)
- [6. Security notes](#6-security-notes)

---

## How a payment works

```
Donor form ──► POST /api/donations/create-order
                 • validates every field on the server (amount limits, purpose list, email, mobile, consent)
                 • saves Donation = PENDING with a unique reference + idempotency key
                 • creates the Razorpay order via the Razorpay API (amount in paise, INR)
                 • stores the order ID → Donation = CREATED
               ◄── order ID, key ID, amount, prefill (never the key secret)

Official Razorpay Checkout (UPI / cards / net banking / wallets enabled on the account)

Checkout handler ──► POST /api/donations/verify-payment  { order_id, payment_id, signature }
                 • HMAC-SHA256(order_id|payment_id, key_secret) must match
                 • fetches the payment from the Razorpay API: same order, exact amount, INR
                 • authorized → the server captures it; only "captured" → Donation = CAPTURED
                 • receipt number assigned, confirmation email + PDF sent once

Razorpay ──► POST /api/webhooks/razorpay   (signed, deduplicated by event ID)
Server job ──► re-checks open donations with the Razorpay API every few minutes

Status page ──► GET /api/donations/status/:reference?token=…   (reads the database; re-checks Razorpay while open)
```

The browser never tells the server whether a payment succeeded. It only relays Razorpay's checkout response, and the server then checks it with Razorpay itself.

## Statuses

| Status | Meaning | Counts as a donation? | Receipt? |
|---|---|---|---|
| `PENDING` | Saved; the Razorpay order is not created yet (or creation failed and can be retried) | No | No |
| `CREATED` | Razorpay order exists and is waiting for payment (also the state after a donor closes checkout) | No | No |
| `AUTHORIZED` | The bank authorised the payment, but it is **not captured**. The server captures it automatically. | No | No |
| `CAPTURED` | Razorpay captured the payment | **Yes** | Yes |
| `FAILED` | The payment failed, the order could not be started, or checkout expired. A later real payment on the same order still updates it. | No | No |
| `PARTIALLY_REFUNDED` | Captured, then partly refunded | Yes (net of refund) | Yes (shows the net amount) |
| `REFUNDED` | Captured, then fully refunded | Counted as captured, net ₹0 | No |

Every change is written to `PaymentAuditLog` along with its source: verify, webhook, reconcile, admin or system. Admins can **sync** a donation with Razorpay or **refund** through Razorpay. They cannot set a status by hand.

Dashboard and report totals include only `CAPTURED`, `PARTIALLY_REFUNDED` and `REFUNDED` rows, and they subtract refunds. Totals are always scoped to the server's current mode, so test payments never appear in live figures.

---

## 1. Development setup (Razorpay Test Mode)

1. Sign in at <https://dashboard.razorpay.com> and switch to **Test Mode** (the toggle at the top).
2. Go to **Account & Settings → API Keys** and generate a test key.
3. In `backend/.env`:
   ```env
   RAZORPAY_MODE=test
   RAZORPAY_KEY_ID=rzp_test_...
   RAZORPAY_KEY_SECRET=...
   RAZORPAY_WEBHOOK_SECRET=...        # see section 2
   RECEIPT_SIGNING_SECRET=...         # 32+ random characters; keep it stable (it signs emailed links)
   ```
   You can generate a signing secret with `node -e "console.log(require('crypto').randomBytes(36).toString('base64url'))"`.
4. Check the configuration. This makes a read-only API call and creates nothing:
   ```bash
   cd backend
   npm run payments:check
   ```
5. Start the API (`npm run dev`) and the frontend (`cd ../frontend && npm run dev`), then open <http://localhost:5173/donate>. A **"Razorpay test mode"** banner confirms you are in test mode. Test receipts are numbered `GHT-TEST/…` and stamped *"RAZORPAY TEST MODE — NOT A VALID RECEIPT"*.

**Paying in test mode:** Checkout shows Razorpay's test instruments. For UPI, use `success@razorpay` (succeeds) or `failure@razorpay` (fails), as listed on Razorpay's [test UPI page](https://razorpay.com/docs/payments/payments/test-upi-details/). For cards, use the numbers on the [test card page](https://razorpay.com/docs/payments/payments/test-card-details/).

**Payment capture setting:** under Dashboard → Account & Settings → Payment Capture, automatic capture is recommended. The server captures `authorized` payments itself either way, so both settings are safe.

## 2. Webhooks

Webhooks let Razorpay confirm payments even if the donor closes the browser.

1. In Razorpay Dashboard → **Account & Settings → Webhooks → Add New Webhook** (configure Test and Live mode separately):
   - **URL:** `https://<your-api-domain>/api/webhooks/razorpay`
   - **Secret:** any long random string. Put the same value in `RAZORPAY_WEBHOOK_SECRET`.
   - **Events:** `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.created`, `refund.processed`, `refund.failed`
2. **Local development:** Razorpay cannot reach `localhost`. Expose the API with a tunnel, for example `cloudflared tunnel --url http://localhost:5000` or `ngrok http 5000`, and use that HTTPS URL in a **test-mode** webhook. Without webhooks, test payments still work: the verify call and the reconciliation job confirm them.
3. Behaviour:
   - The signature is checked over the **exact raw body**, so the route is mounted before the JSON parser.
   - Each `X-Razorpay-Event-Id` is stored in `PaymentWebhookEvent`. A redelivered event returns `200` with `"duplicate"` and changes nothing.
   - Processing errors return `500`, so Razorpay retries. A retry after a failure is processed again; every step is idempotent.
   - Events for orders that are not donations are acknowledged and marked `IGNORED`.

## 3. Manual test checklist (Razorpay Test Mode)

The automated suite (`npm test`) covers all of these against a Razorpay API double. Run them once by hand with real test keys before going live:

| # | Do this | Expect |
|---|---|---|
| 1 | Donate ₹100 and pay with `success@razorpay` or a test card | Status page: **Payment Successful** with the payment ID; email logged or sent; receipt downloads; admin shows `CAPTURED` |
| 2 | Donate and pay with `failure@razorpay` | Razorpay shows the failure. Close checkout and the status page shows **Payment Failed** with **Retry Payment** (same order); no receipt |
| 3 | Donate and close the checkout window without paying | **Payment Not Completed** with **Complete Payment**; admin shows `CREATED`; not counted |
| 4 | Pay successfully, then reload the status page and resubmit the same form | Still one donation; totals increase once |
| 5–7 | (automated) tampered signature, wrong amount or currency, swapped order IDs | Rejected with `400`; status unchanged |
| 8 | In Dashboard → Webhooks, open a delivered event and click **Resend** | Logs show `duplicate`; nothing changes |
| 9 | Pay, then close the tab during "Confirming payment…" | The donation becomes `CAPTURED` via the webhook or reconciliation, visible on the status page or in admin |
| 10 | As super admin, refund ₹50 of a ₹100 test donation (admin → Donations → details → Refund) | `PARTIALLY_REFUNDED`, net totals drop by ₹50; refunding the rest gives `REFUNDED` |
| 11 | Stop the API right after paying, then start it again | Status page shows *Processing* or *Not completed*, never success, until Razorpay confirms; reconciliation then resolves it |
| 12 | Start with `NODE_ENV=production` and test keys | The server refuses to start |

Optional automated check against Razorpay's real test API (creates one test order and no payment):

```bash
RAZORPAY_SANDBOX_KEY_ID=rzp_test_... RAZORPAY_SANDBOX_KEY_SECRET=... npm test
```

## 4. Going live

Live payments are possible only once **every** item below is done. Until then, the site must stay in test mode.

1. **Razorpay account activation:** complete KYC for the trust (PAN, registration certificate, bank account and website details) and wait for Razorpay to activate the account for live payments. Make sure the payment methods you want (UPI, cards, net banking, wallets) are enabled.
2. **Live API keys:** switch the Dashboard to **Live Mode**, then Account & Settings → API Keys → generate a key.
3. **Live webhook:** in Live Mode, add the webhook from section 2 with a **new** secret.
4. **Production environment** (`backend/.env` on the server). The server refuses to start if any of these is missing or inconsistent:
   ```env
   NODE_ENV=production
   RAZORPAY_MODE=live
   RAZORPAY_KEY_ID=rzp_live_...
   RAZORPAY_KEY_SECRET=...
   RAZORPAY_WEBHOOK_SECRET=...
   RECEIPT_SIGNING_SECRET=...   # 32+ random chars, different from development
   PUBLIC_SITE_URL=https://<your-domain>
   CORS_ORIGINS=https://<your-domain>
   TRUST_PROXY=1
   ```
   Use a **separate production database**. Never point live mode at the development database that holds test donations.
5. **HTTPS:** serve both the site and the API over TLS (see `deploy/nginx.conf` and certbot). The CSP there already allows Razorpay Checkout.
6. **Email:** configure SMTP (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`) so donors receive confirmations. Without SMTP, emails are only logged.
7. **Receipts:** in Admin → About / Organisation, fill in the address, email, PAN and registration. Mark them verified only when they match official documents. Set tax-exemption details (for example 80G) only if an approval actually exists.
8. Deploy, run `npx prisma migrate deploy`, then `npm run payments:check`.
9. **Real verification:** make one small real donation (for example ₹10) and confirm it shows `CAPTURED`, the email arrives, the receipt is correct and the webhook delivery shows `200` in the Dashboard. You can refund it afterwards from the admin panel.

Do not announce live donations until step 9 has succeeded.

## 5. Day-to-day operations

- **Pending donations** (`CREATED` / `AUTHORIZED`) are re-checked with Razorpay automatically every `PAYMENT_RECONCILE_INTERVAL_MINUTES` (default 5). To run a sweep by hand: `npm run payments:reconcile`. Unpaid orders become `FAILED` after `PAYMENT_ORDER_EXPIRY_HOURS` (default 24). A real payment that arrives later still marks the donation `CAPTURED`.
- **One donation looks wrong:** open it in Admin → Donations → **Sync with Razorpay**. The audit trail and webhook list show what happened.
- **Refunds:** issue them from the admin panel (super admin, through the Razorpay API) or from the Razorpay Dashboard. Either way, the refund webhooks update the record and the net totals.
- **Failed webhooks:** rows in `PaymentWebhookEvent` with `FAILED` status include the error. Razorpay retries automatically, and you can also resend from the Dashboard.
- **Test data:** Admin → Donations → *Delete all test donations* removes TEST-mode rows only. Live donations can never be deleted.

## 6. Security notes

- The key secret and webhook secret stay on the server. The browser receives only the key ID and order ID.
- Card numbers, CVV, UPI PINs and bank credentials never reach the server. Only Razorpay IDs, the method name (`upi`, `card`, …) and amounts are stored.
- The status and receipt endpoints need an HMAC access token bound to the donation reference. It is given to the donor's browser and included in the email link. A guessed reference alone reveals nothing.
- Logs contain no secrets and no full donor emails.
- Order creation, verification and webhooks are rate limited. The webhook route has its own higher limit.
- Changing `RECEIPT_SIGNING_SECRET` invalidates every donor link sent earlier, so set it once per environment.

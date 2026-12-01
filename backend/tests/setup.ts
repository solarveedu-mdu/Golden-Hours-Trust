/**
 * Loaded before every test file (see `npm test`). Forces an isolated, test-only payment configuration
 * so automated tests can never reach Razorpay with real (test or live) credentials or send emails.
 * Values set here take precedence over .env (dotenv does not override existing variables).
 */
process.env.NODE_ENV = 'test';
process.env.RAZORPAY_MODE = 'test';
process.env.RAZORPAY_KEY_ID = 'rzp_test_GHTAUTOMATEDTEST';
process.env.RAZORPAY_KEY_SECRET = 'automated-tests-key-secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'automated-tests-webhook-secret';
process.env.RECEIPT_SIGNING_SECRET = 'automated-tests-receipt-signing-secret-0123456789';
process.env.PAYMENT_RECONCILE_INTERVAL_MINUTES = '0';
process.env.SMTP_HOST = '';
delete process.env.PAYMENT_PROVIDER;

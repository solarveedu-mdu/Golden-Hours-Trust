/**
 * One-off reconciliation: re-checks open donations (PENDING / CREATED / AUTHORIZED) with Razorpay
 * and applies the real gateway status. The API server also runs this periodically.
 *
 *   npm run payments:reconcile
 */
import { prisma } from '../src/config/prisma.js';
import { reconcileOpenDonations } from '../src/services/donation.service.js';

let total = 0;
let changed = 0;
for (;;) {
  const r = await reconcileOpenDonations(50);
  total += r.checked;
  changed += r.changed;
  if (r.checked < 50) break;
}
console.info(`Checked ${total} open donation(s) with Razorpay; ${changed} updated.`);
await prisma.$disconnect();

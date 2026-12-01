/**
 * Donation analytics — real SQL aggregation over verified records only.
 *
 * - "Successful" = captured by Razorpay at some point (CAPTURED, PARTIALLY_REFUNDED, REFUNDED).
 * - Net = captured amount − refunded amount (pending + processed refunds).
 * - Figures are always scoped to the server's current Razorpay mode, so test payments never
 *   inflate live totals (and vice versa).
 */
import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { gatewayMode } from '../config/env.js';

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));
const CAPTURED_SQL = Prisma.sql`('CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED')`;
const OPEN_SQL = Prisma.sql`('PENDING', 'CREATED', 'AUTHORIZED')`;

export async function donationTotals(range?: { from?: Date; to?: Date }) {
  const from = range?.from ?? new Date(0);
  const to = range?.to ?? new Date('9999-12-31');
  const [row] = await prisma.$queryRaw<Record<string, unknown>[]>`
    SELECT
      COALESCE(SUM(CASE WHEN paymentStatus IN ${CAPTURED_SQL} THEN amount END), 0)          AS grossCaptured,
      COALESCE(SUM(CASE WHEN paymentStatus IN ${CAPTURED_SQL} THEN amountRefunded END), 0)  AS refunded,
      COUNT(CASE WHEN paymentStatus IN ${CAPTURED_SQL} THEN 1 END)                          AS successfulCount,
      COUNT(CASE WHEN paymentStatus = 'REFUNDED' THEN 1 END)                                AS refundedCount,
      COUNT(CASE WHEN paymentStatus = 'PARTIALLY_REFUNDED' THEN 1 END)                      AS partiallyRefundedCount,
      COUNT(CASE WHEN paymentStatus IN ${OPEN_SQL} THEN 1 END)                              AS pendingCount,
      COALESCE(SUM(CASE WHEN paymentStatus IN ${OPEN_SQL} THEN amount END), 0)              AS pendingAmount,
      COUNT(CASE WHEN paymentStatus = 'AUTHORIZED' THEN 1 END)                              AS authorizedCount,
      COUNT(CASE WHEN paymentStatus = 'FAILED' THEN 1 END)                                  AS failedCount,
      COALESCE(SUM(CASE WHEN paymentStatus = 'FAILED' THEN amount END), 0)                  AS failedAmount,
      COUNT(DISTINCT CASE WHEN paymentStatus IN ${CAPTURED_SQL} THEN donorId END)           AS donorCount
    FROM Donation
    WHERE gatewayMode = ${gatewayMode} AND paymentGateway = 'razorpay'
      AND createdAt >= ${from} AND createdAt < ${to}`;
  const gross = num(row?.grossCaptured);
  const refunded = num(row?.refunded);
  const successfulCount = num(row?.successfulCount);
  return {
    mode: gatewayMode,
    totalCaptured: gross,
    totalRefunded: refunded,
    netDonations: Math.round((gross - refunded) * 100) / 100,
    successfulCount,
    averageDonation: successfulCount ? Math.round((gross / successfulCount) * 100) / 100 : 0,
    refundedCount: num(row?.refundedCount),
    partiallyRefundedCount: num(row?.partiallyRefundedCount),
    pendingCount: num(row?.pendingCount),
    pendingAmount: num(row?.pendingAmount),
    authorizedCount: num(row?.authorizedCount),
    failedCount: num(row?.failedCount),
    failedAmount: num(row?.failedAmount),
    donorCount: num(row?.donorCount),
  };
}

/** Captured revenue for a period, by capture date (gross, refunded, net). */
async function capturedBetween(from: Date, to: Date) {
  const [row] = await prisma.$queryRaw<Record<string, unknown>[]>`
    SELECT COALESCE(SUM(amount), 0) AS gross, COALESCE(SUM(amountRefunded), 0) AS refunded, COUNT(*) AS c
    FROM Donation
    WHERE gatewayMode = ${gatewayMode} AND paymentGateway = 'razorpay'
      AND paymentStatus IN ${CAPTURED_SQL} AND capturedAt >= ${from} AND capturedAt < ${to}`;
  const gross = num(row?.gross);
  const refunded = num(row?.refunded);
  return { gross, refunded, net: Math.round((gross - refunded) * 100) / 100, count: num(row?.c) };
}

export async function periodRevenue(now = new Date()) {
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const yearStart = new Date(now.getFullYear(), 0, 1);
  const nextYear = new Date(now.getFullYear() + 1, 0, 1);
  // Indian financial year (April–March)
  const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  const fyStart = new Date(fyStartYear, 3, 1);
  const fyEnd = new Date(fyStartYear + 1, 3, 1);
  const [thisMonth, thisYear, financialYear] = await Promise.all([
    capturedBetween(monthStart, nextMonth),
    capturedBetween(yearStart, nextYear),
    capturedBetween(fyStart, fyEnd),
  ]);
  return { thisMonth, thisYear, financialYear: { ...financialYear, label: `${fyStartYear}-${String((fyStartYear + 1) % 100).padStart(2, '0')}` } };
}

/** Net captured revenue per month (by capture date), zero-filled. */
export async function monthlyRevenue(months: number) {
  const since = new Date();
  since.setMonth(since.getMonth() - (months - 1), 1);
  since.setHours(0, 0, 0, 0);
  const rows = await prisma.$queryRaw<{ m: string; gross: unknown; refunded: unknown; c: unknown }[]>`
    SELECT DATE_FORMAT(capturedAt, '%Y-%m') AS m, SUM(amount) AS gross, SUM(amountRefunded) AS refunded, COUNT(*) AS c
    FROM Donation
    WHERE gatewayMode = ${gatewayMode} AND paymentGateway = 'razorpay'
      AND paymentStatus IN ${CAPTURED_SQL} AND capturedAt >= ${since}
    GROUP BY m ORDER BY m`;
  const map = new Map(rows.map((r) => [r.m, { gross: num(r.gross), refunded: num(r.refunded), count: num(r.c) }]));
  return Array.from({ length: months }, (_, i) => {
    const d = new Date(since);
    d.setMonth(since.getMonth() + i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const v = map.get(key) ?? { gross: 0, refunded: 0, count: 0 };
    // `total` (net) is what the charts plot.
    return { month: key, total: Math.round((v.gross - v.refunded) * 100) / 100, gross: v.gross, refunded: v.refunded, count: v.count };
  });
}

/** Net captured revenue per calendar year. */
export async function yearlyRevenue() {
  const rows = await prisma.$queryRaw<{ y: unknown; gross: unknown; refunded: unknown; c: unknown }[]>`
    SELECT YEAR(capturedAt) AS y, SUM(amount) AS gross, SUM(amountRefunded) AS refunded, COUNT(*) AS c
    FROM Donation
    WHERE gatewayMode = ${gatewayMode} AND paymentGateway = 'razorpay' AND paymentStatus IN ${CAPTURED_SQL}
    GROUP BY y ORDER BY y DESC LIMIT 10`;
  return rows.map((r) => ({ year: num(r.y), gross: num(r.gross), refunded: num(r.refunded), net: Math.round((num(r.gross) - num(r.refunded)) * 100) / 100, count: num(r.c) }));
}

export async function breakdowns() {
  const [byPurpose, byStatus, byMethod, topDonors] = await Promise.all([
    prisma.$queryRaw<{ purpose: string; net: unknown; c: unknown }[]>`
      SELECT purpose, SUM(amount - amountRefunded) AS net, COUNT(*) AS c FROM Donation
      WHERE gatewayMode = ${gatewayMode} AND paymentGateway = 'razorpay' AND paymentStatus IN ${CAPTURED_SQL}
      GROUP BY purpose ORDER BY net DESC`,
    prisma.$queryRaw<{ s: string; c: unknown; amt: unknown }[]>`
      SELECT paymentStatus AS s, COUNT(*) AS c, SUM(amount) AS amt FROM Donation
      WHERE gatewayMode = ${gatewayMode} AND paymentGateway = 'razorpay'
      GROUP BY paymentStatus`,
    prisma.$queryRaw<{ method: string | null; c: unknown; net: unknown }[]>`
      SELECT paymentMethod AS method, COUNT(*) AS c, SUM(amount - amountRefunded) AS net FROM Donation
      WHERE gatewayMode = ${gatewayMode} AND paymentGateway = 'razorpay' AND paymentStatus IN ${CAPTURED_SQL}
      GROUP BY paymentMethod ORDER BY c DESC`,
    prisma.$queryRaw<{ id: number; fullName: string; email: string; total: unknown; c: unknown }[]>`
      SELECT d.id, d.fullName, d.email, SUM(n.amount - n.amountRefunded) AS total, COUNT(*) AS c
      FROM Donor d JOIN Donation n ON n.donorId = d.id
      WHERE n.gatewayMode = ${gatewayMode} AND n.paymentGateway = 'razorpay' AND n.paymentStatus IN ${CAPTURED_SQL}
      GROUP BY d.id, d.fullName, d.email ORDER BY total DESC LIMIT 10`,
  ]);
  return {
    byPurpose: byPurpose.map((p) => ({ purpose: p.purpose, total: num(p.net), count: num(p.c) })),
    byStatus: byStatus.map((s) => ({ status: s.s, count: num(s.c), amount: num(s.amt) })),
    byMethod: byMethod.map((m) => ({ method: m.method ?? 'unknown', count: num(m.c), total: num(m.net) })),
    topDonors: topDonors.map((d) => ({ id: d.id, fullName: d.fullName, email: d.email, total: num(d.total), count: num(d.c) })),
  };
}

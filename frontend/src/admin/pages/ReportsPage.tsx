import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { adminApi } from '../api';
import { BarChart, DonutChart, TrendChart } from '../components/Charts';
import { Btn, Card, Empty, fmtINR, PageHeader, Shimmer } from '../components/ui';

type Period = { gross: number; refunded: number; net: number; count: number };
interface Reports {
  paymentMode: 'TEST' | 'LIVE';
  totals: {
    totalCaptured: number;
    totalRefunded: number;
    netDonations: number;
    successfulCount: number;
    averageDonation: number;
    pendingCount: number;
    pendingAmount: number;
    failedCount: number;
    refundedCount: number;
    partiallyRefundedCount: number;
  };
  periods: { thisMonth: Period; thisYear: Period; financialYear: Period & { label: string } };
  yearly: { year: number; gross: number; refunded: number; net: number; count: number }[];
  monthly: { month: string; total: number; count: number }[];
  byPurpose: { purpose: string; total: number; count: number }[];
  byStatus: { status: string; count: number }[];
  byMethod: { method: string; count: number; total: number }[];
  volunteersByStatus: { status: string; count: number }[];
  topDonors: { id: number; fullName: string; email: string; total: number; count: number }[];
}

export default function ReportsPage() {
  const [months, setMonths] = useState(12);
  const { data, isLoading } = useQuery({ queryKey: ['reports', months], queryFn: () => adminApi.get<Reports>('/reports', { months }), staleTime: 60_000 });
  const exports: [string, string][] = [
    ['Donations', '/donations/export.csv'],
    ['Volunteers', '/volunteers/export.csv'],
    ['Newsletter', '/newsletter/export.csv'],
  ];

  return (
    <>
      <PageHeader
        title="Reports"
        description="Fundraising and engagement analysis from live data."
        actions={
          <select aria-label="Period" value={months} onChange={(e) => setMonths(Number(e.target.value))} className="min-h-11 rounded-xl border border-forest/15 bg-white px-3 text-sm">
            {[3, 6, 12, 24, 36].map((m) => (
              <option key={m} value={m}>
                Last {m} months
              </option>
            ))}
          </select>
        }
      />
      {isLoading || !data ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Shimmer key={i} className="h-72" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card title={`Donation analytics${data.paymentMode === 'TEST' ? ' (Razorpay TEST mode, not real money)' : ''}`} className="lg:col-span-2">
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              {(
                [
                  ['Total captured', fmtINR(data.totals.totalCaptured)],
                  ['Total refunded', fmtINR(data.totals.totalRefunded)],
                  ['Net donations', fmtINR(data.totals.netDonations)],
                  ['Successful transactions', String(data.totals.successfulCount)],
                  ['Average donation', fmtINR(data.totals.averageDonation)],
                  ['This month (net)', fmtINR(data.periods.thisMonth.net)],
                  ['This year (net)', fmtINR(data.periods.thisYear.net)],
                  [`FY ${data.periods.financialYear.label} (net)`, fmtINR(data.periods.financialYear.net)],
                  ['Pending', `${data.totals.pendingCount} · ${fmtINR(data.totals.pendingAmount)}`],
                  ['Failed', String(data.totals.failedCount)],
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="rounded-xl bg-ivory/70 p-3 ring-1 ring-forest/5">
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="mt-1 text-lg font-bold tabular-nums text-forest">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-muted">Only payments captured by Razorpay count as successful. Net = captured − refunds (pending + processed).</p>
          </Card>
          <Card title="Net donations by month" className="lg:col-span-2">
            <BarChart data={data.monthly} />
          </Card>
          <Card title="Yearly revenue">
            {!data.yearly.length ? (
              <Empty title="No captured donations yet" />
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-muted">
                    <th className="py-2">Year</th>
                    <th className="py-2 text-right">Captured</th>
                    <th className="py-2 text-right">Refunded</th>
                    <th className="py-2 text-right">Net</th>
                    <th className="py-2 text-right">Count</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-forest/5">
                  {data.yearly.map((y) => (
                    <tr key={y.year}>
                      <td className="py-2 font-semibold text-forest">{y.year}</td>
                      <td className="py-2 text-right tabular-nums">{fmtINR(y.gross)}</td>
                      <td className="py-2 text-right tabular-nums">{fmtINR(y.refunded)}</td>
                      <td className="py-2 text-right font-bold tabular-nums text-emerald">{fmtINR(y.net)}</td>
                      <td className="py-2 text-right tabular-nums">{y.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
          <Card title="Payment methods (successful)">
            <DonutChart data={data.byMethod.map((m) => ({ label: m.method, value: m.count }))} />
          </Card>
          <Card title="Cumulative trend">
            <TrendChart data={data.monthly} />
          </Card>
          <Card title="Donations by purpose">
            <DonutChart data={data.byPurpose.map((p) => ({ label: p.purpose, value: p.total }))} format={fmtINR} />
          </Card>
          <Card title="Payment outcomes">
            <DonutChart data={data.byStatus.map((s) => ({ label: s.status.toLowerCase(), value: s.count }))} />
          </Card>
          <Card title="Volunteer pipeline">
            <DonutChart data={data.volunteersByStatus.map((s) => ({ label: s.status.toLowerCase(), value: s.count }))} />
          </Card>
          <Card title="Top donors">
            {!data.topDonors.length ? (
              <Empty title="No completed donations yet" />
            ) : (
              <ol className="divide-y divide-forest/5">
                {data.topDonors.map((d, i) => (
                  <li key={d.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-cream text-xs font-bold text-forest">{i + 1}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-forest">{d.fullName}</span>
                        <span className="block truncate text-xs text-muted">{d.count} donations</span>
                      </span>
                    </span>
                    <span className="shrink-0 font-bold text-emerald">{fmtINR(d.total)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <Card title="Exports">
            <p className="mb-4 text-sm text-muted">Download complete records as CSV (opens in Excel or Google Sheets).</p>
            <div className="flex flex-wrap gap-2">
              {exports.map(([label, url]) => (
                <Btn key={url} variant="outline" onClick={() => void adminApi.download(url)}>
                  <Download className="h-4 w-4" aria-hidden /> {label}
                </Btn>
              ))}
            </div>
          </Card>
        </div>
      )}
    </>
  );
}

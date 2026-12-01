import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowUpRight, BadgeCheck, CalendarDays, CheckCircle2, Clock, FlaskConical, HandCoins, HandHeart, Mail, Newspaper, Sparkles, TrendingUp, Undo2, XCircle, type LucideIcon } from 'lucide-react';
import { adminApi } from '../api';
import { BarChart, TrendChart } from '../components/Charts';
import { Card, Empty, fmtDate, fmtINR, PageHeader, Pill, Shimmer } from '../components/ui';
import { useAuth } from '../auth';
import { useSiteName } from '@/context/OrganizationContext';

interface Dashboard {
  kpis: Record<string, number>;
  paymentMode: 'TEST' | 'LIVE';
  paymentsConfigured: boolean;
  monthly: { month: string; total: number; count: number }[];
  recentDonations: { id: number; donationReference: string; amount: number; purpose: string; capturedAt: string; donorName: string; paymentStatus: string }[];
  recentVolunteers: { id: number; fullName: string; city: string; status: string; createdAt: string; interests: string[] }[];
  recentEnquiries: { id: number; fullName: string; subject: string; status: string; createdAt: string }[];
}

function Kpi({ icon: Icon, label, value, sub, to, accent, i }: { icon: LucideIcon; label: string; value: string; sub?: string; to: string; accent?: boolean; i: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04, duration: 0.4 }}>
      <Link
        to={to}
        className={`group flex h-full flex-col rounded-2xl p-4 shadow-soft sm:p-5 ring-1 transition-shadow hover:shadow-lift ${accent ? 'bg-forest text-white ring-forest' : 'bg-white ring-forest/5'}`}
      >
        <div className="flex items-start justify-between">
          <span className={`grid h-10 w-10 place-items-center rounded-xl ${accent ? 'bg-gold/20 text-gold' : 'bg-cream text-gold-deep'}`}>
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <ArrowUpRight className={`h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${accent ? 'text-white/50' : 'text-muted'}`} aria-hidden />
        </div>
        <p className={`mt-3 text-[clamp(1.2rem,1rem+1.2vw,1.65rem)] font-bold tabular-nums tracking-tight ${accent ? 'text-white' : 'text-forest'}`}>{value}</p>
        <p className={`text-sm ${accent ? 'text-white/70' : 'text-muted'}`}>{label}</p>
        {sub && <p className={`mt-2 text-xs font-semibold ${accent ? 'text-gold' : 'text-emerald'}`}>{sub}</p>}
      </Link>
    </motion.div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const siteName = useSiteName();
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: () => adminApi.get<Dashboard>('/dashboard'), staleTime: 30_000 });
  const k = data?.kpis;
  const hour = new Date().getHours();

  return (
    <>
      <PageHeader title={`Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}${user ? `, ${user.name}` : ''}`} description={`Live figures from the ${siteName} database.`} />

      {data?.paymentMode === 'TEST' && (
        <div role="note" className="mb-4 flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          <FlaskConical className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <span>
            <strong>Razorpay TEST mode.</strong> Donation figures are Razorpay test transactions only, not real money.
            {!data.paymentsConfigured && ' Razorpay API keys are not configured, so online donations are currently unavailable.'}
          </span>
        </div>
      )}
      {isLoading || !k ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Shimmer key={i} className="h-36" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {/* Verified Razorpay figures only (captured payments; net of refunds). */}
          <Kpi i={0} accent icon={HandCoins} label="Net donations (captured − refunds)" value={fmtINR(k.totalDonations!)} sub={`${fmtINR(k.totalCaptured!)} captured`} to="/admin/donations" />
          <Kpi i={1} icon={BadgeCheck} label="Successful transactions" value={String(k.donationCount)} sub={`Average ${fmtINR(k.averageDonation!)}`} to="/admin/donations" />
          <Kpi i={2} icon={TrendingUp} label="This month (net)" value={fmtINR(k.thisMonthDonations!)} sub={`${fmtINR(k.thisYearDonations!)} this year`} to="/admin/reports" />
          <Kpi i={3} icon={Undo2} label="Refunded" value={fmtINR(k.totalRefunded!)} to="/admin/donations" />
          <Kpi i={4} icon={Clock} label="Pending confirmation" value={String(k.pendingDonations)} sub={k.pendingDonations ? `${fmtINR(k.pendingAmount!)} not captured yet` : undefined} to="/admin/donations" />
          <Kpi i={5} icon={XCircle} label="Failed payments" value={String(k.failedDonations)} to="/admin/donations" />
          <Kpi i={6} icon={HandHeart} label="Volunteers" value={String(k.totalVolunteers)} sub={k.newVolunteers ? `${k.newVolunteers} awaiting review` : undefined} to="/admin/volunteers" />
          <Kpi i={7} icon={Sparkles} label="Active projects" value={String(k.activeProjects)} to="/admin/projects" />
          <Kpi i={8} icon={CheckCircle2} label="Completed projects" value={String(k.completedProjects)} to="/admin/projects" />
          <Kpi i={9} icon={CalendarDays} label="Upcoming events" value={String(k.upcomingEvents)} to="/admin/events" />
          <Kpi i={10} icon={Mail} label="New enquiries" value={String(k.newEnquiries)} to="/admin/enquiries" />
          <Kpi i={11} icon={Newspaper} label="Newsletter subscribers" value={String(k.subscribers)} to="/admin/newsletter" />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card title="Monthly net donations (last 12 months)">{data ? <BarChart data={data.monthly} /> : <Shimmer className="h-60" />}</Card>
        <Card title="Donation trend (cumulative)">{data ? <TrendChart data={data.monthly} /> : <Shimmer className="h-60" />}</Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Recent donations" action={<Link to="/admin/donations" className="text-xs font-semibold text-forest hover:text-gold-deep">View all</Link>}>
          {!data ? (
            <Shimmer className="h-48" />
          ) : !data.recentDonations.length ? (
            <Empty title="No donations yet" />
          ) : (
            <ul className="divide-y divide-forest/5">
              {data.recentDonations.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-forest">{d.donorName}</p>
                    <p className="truncate text-xs text-muted">
                      {d.purpose} · {fmtDate(d.capturedAt)}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-emerald">{fmtINR(d.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Recent volunteer applications" action={<Link to="/admin/volunteers" className="text-xs font-semibold text-forest hover:text-gold-deep">View all</Link>}>
          {!data ? (
            <Shimmer className="h-48" />
          ) : !data.recentVolunteers.length ? (
            <Empty title="No applications yet" />
          ) : (
            <ul className="divide-y divide-forest/5">
              {data.recentVolunteers.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-forest">{v.fullName}</p>
                    <p className="truncate text-xs text-muted">
                      {v.city} · {v.interests.slice(0, 2).join(', ')}
                    </p>
                  </div>
                  <Pill value={v.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Recent contact enquiries" action={<Link to="/admin/enquiries" className="text-xs font-semibold text-forest hover:text-gold-deep">View all</Link>}>
          {!data ? (
            <Shimmer className="h-48" />
          ) : !data.recentEnquiries.length ? (
            <Empty title="No enquiries yet" />
          ) : (
            <ul className="divide-y divide-forest/5">
              {data.recentEnquiries.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-forest">{e.subject}</p>
                    <p className="truncate text-xs text-muted">
                      {e.fullName} · {fmtDate(e.createdAt)}
                    </p>
                  </div>
                  <Pill value={e.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

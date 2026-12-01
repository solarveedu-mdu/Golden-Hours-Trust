import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Clock, Download, Home, LifeBuoy, RefreshCw, RotateCcw, Undo2, XCircle } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { Button, ButtonLink } from '@/components/ui/Button';
import { ErrorState, Notice, Skeleton, Spinner } from '@/components/ui/Elements';
import { api, ApiError } from '@/services/api';
import { donationStatusPath, openRazorpayCheckout } from '@/services/checkout';
import { formatDate, formatINR, formatTime } from '@/utils';
import type { DonationStatusInfo } from '@/types';

const REF_RE = /^GHT-DON-[A-Z0-9]{10}$/;
const POLL_MS = 4000;
const MAX_POLLS = 15; // ~1 minute of automatic re-checks

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section className="relative min-h-screen overflow-hidden bg-gradient-to-b from-forest via-forest to-ivory pb-24 pt-header">
      <div className="grain absolute inset-0" aria-hidden />
      <div className="container-page relative max-w-3xl">{children}</div>
    </section>
  );
}

function Badge({ tone, icon: Icon }: { tone: 'ok' | 'bad' | 'wait'; icon: typeof CheckCircle2 }) {
  const cls = tone === 'ok' ? 'bg-forest text-gold shadow-gold' : tone === 'bad' ? 'bg-red-50 text-red-700' : 'bg-cream text-gold-deep';
  return (
    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 14, delay: 0.2 }} className={`mx-auto grid h-20 w-20 place-items-center rounded-full ${cls}`}>
      <Icon className="h-10 w-10" aria-hidden />
    </motion.span>
  );
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid border-y border-cream bg-ivory/60 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="border-b border-cream px-8 py-4 sm:odd:border-r">
          <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{k}</dt>
          <dd className="mt-1 break-words font-semibold text-forest">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const Support = ({ refId }: { refId: string }) => (
  <>
    please{' '}
    <Link to="/contact" className="font-semibold text-forest underline decoration-gold underline-offset-2">
      contact us
    </Link>{' '}
    and quote your reference <strong className="font-mono text-forest">{refId}</strong>
  </>
);

function TestBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return <p className="mx-auto mt-6 w-fit rounded-full bg-cream px-4 py-1.5 text-xs font-semibold text-gold-deep">Razorpay test-mode transaction — no real money was charged</p>;
}

function Success({ s, token }: { s: DonationStatusInfo; token: string }) {
  const partly = s.status === 'PARTIALLY_REFUNDED';
  const rows: [string, string][] = [
    ['Organisation', s.organizationName],
    ['Donor name', s.donorName ?? '—'],
    ['Donation reference', s.donationReference],
    ['Amount paid', formatINR(s.amount, 2)],
    ...(partly ? ([['Amount refunded', formatINR(s.amountRefunded, 2)]] as [string, string][]) : []),
    ['Payment ID', s.paymentId ?? '—'],
    ['Payment date', s.capturedAt ? `${formatDate(s.capturedAt)}, ${formatTime(s.capturedAt)}` : '—'],
    ['Payment method', s.paymentMethod ? s.paymentMethod.toUpperCase() : '—'],
    ['Purpose', s.cause && s.cause.title !== s.purpose ? `${s.purpose} — ${s.cause.title}` : s.purpose],
    ['Receipt number', s.receiptNumber ?? '—'],
    ['Receipt emailed to', s.donorEmail ?? '—'],
  ];
  return (
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} className="card overflow-hidden">
      <div className="p-10 text-center sm:p-14">
        <Badge tone="ok" icon={CheckCircle2} />
        <p className="mt-8 text-xs font-bold uppercase tracking-[0.3em] text-gold-deep">GOLDEN HEART TRUST</p>
        <h1 className="mt-2 text-5xl font-semibold">Payment Successful</h1>
        <p className="mx-auto mt-4 max-w-lg text-lg text-muted">
          Thank you for your generosity! Your payment of <strong className="text-forest">{formatINR(s.amount, 2)}</strong> was confirmed by Razorpay and verified by our
          server. A confirmation email with your receipt is on its way.
        </p>
        <TestBadge show={s.isTestPayment} />
      </div>
      <Rows rows={rows} />
      <div className="flex flex-col items-center gap-4 p-8 sm:flex-row sm:justify-center">
        {s.receiptAvailable && (
          <ButtonLink to={api.receiptPdfUrl(s.donationReference, token)} external icon={<Download className="h-4 w-4" />}>
            Download Receipt
          </ButtonLink>
        )}
        <ButtonLink to="/" variant="outline" icon={<Home className="h-4 w-4" />}>
          Back to Home
        </ButtonLink>
      </div>
      {!s.taxExemption?.verified && (
        <div className="px-8 pb-8">
          <Notice>Tax exemption is applicable only if the organisation holds a valid approval. This receipt does not state such an approval.</Notice>
        </div>
      )}
    </motion.div>
  );
}

function Failed({ s, onRetry, retrying, notStarted }: { s: DonationStatusInfo; onRetry: () => void; retrying: boolean; notStarted?: boolean }) {
  return (
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="card p-10 text-center sm:p-14">
      <Badge tone="bad" icon={XCircle} />
      <h1 className="mt-8 text-5xl font-semibold">{notStarted ? 'Payment Not Completed' : 'Payment Failed'}</h1>
      <p className="mx-auto mt-4 max-w-lg text-lg text-muted">
        {notStarted
          ? 'Razorpay has not received a payment for this donation. You can complete it now — your details are saved.'
          : 'The payment for this donation was not completed. Your donation has not been recorded as successful and no receipt was issued.'}
      </p>
      <dl className="mx-auto mt-8 max-w-md space-y-2 rounded-2xl bg-ivory/70 p-5 text-left text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Donation reference</dt>
          <dd className="font-mono font-semibold text-forest">{s.donationReference}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Amount</dt>
          <dd className="font-semibold text-forest">{formatINR(s.amount, 2)}</dd>
        </div>
        {s.failureReason && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">Reason</dt>
            <dd className="text-right font-semibold text-forest">{s.failureReason}</dd>
          </div>
        )}
      </dl>
      <p className="mx-auto mt-6 max-w-lg text-sm text-muted">
        If money was debited from your account, it will either be confirmed here automatically or returned by your bank. For help, <Support refId={s.donationReference} />.
      </p>
      <TestBadge show={s.isTestPayment} />
      <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
        {s.canRetry && (
          <Button onClick={onRetry} disabled={retrying} icon={retrying ? <Spinner /> : <RotateCcw className="h-4 w-4" />}>
            {notStarted ? 'Complete Payment' : 'Retry Payment'}
          </Button>
        )}
        <ButtonLink to="/contact" variant="outline" icon={<LifeBuoy className="h-4 w-4" />}>
          Contact Support
        </ButtonLink>
      </div>
    </motion.div>
  );
}

function Pending({ s, onRefresh, refreshing, auto }: { s: DonationStatusInfo; onRefresh: () => void; refreshing: boolean; auto: boolean }) {
  return (
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="card p-10 text-center sm:p-14">
      <Badge tone="wait" icon={Clock} />
      <h1 className="mt-8 text-5xl font-semibold">Payment Processing</h1>
      <p className="mx-auto mt-4 max-w-lg text-lg text-muted">
        We are waiting for Razorpay to confirm your payment of <strong className="text-forest">{formatINR(s.amount, 2)}</strong>. This usually takes a few seconds,
        but bank or UPI confirmations can occasionally take longer.
      </p>
      <p className="mx-auto mt-4 max-w-lg text-sm text-muted">
        Please do not pay again. Your donation will be marked successful only after confirmation, and you will receive an email when it is confirmed. Reference:{' '}
        <strong className="font-mono text-forest">{s.donationReference}</strong>
      </p>
      <TestBadge show={s.isTestPayment} />
      <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
        <Button onClick={onRefresh} disabled={refreshing} variant="outline" icon={refreshing ? <Spinner /> : <RefreshCw className="h-4 w-4" />}>
          {auto ? 'Checking automatically…' : 'Refresh status'}
        </Button>
        <ButtonLink to="/contact" variant="outline" icon={<LifeBuoy className="h-4 w-4" />}>
          Contact Support
        </ButtonLink>
      </div>
    </motion.div>
  );
}

function Refunded({ s }: { s: DonationStatusInfo }) {
  return (
    <div className="card p-10 text-center sm:p-14">
      <Badge tone="wait" icon={Undo2} />
      <h1 className="mt-8 text-5xl font-semibold">Donation Refunded</h1>
      <p className="mx-auto mt-4 max-w-lg text-lg text-muted">
        Your payment of {formatINR(s.amount, 2)} (reference <strong className="font-mono text-forest">{s.donationReference}</strong>) has been refunded through Razorpay.
        Refunds usually reach your account within 5–7 working days.
      </p>
      <TestBadge show={s.isTestPayment} />
    </div>
  );
}

function StatusView({ refId, token, from }: { refId: string; token: string; from: string | null }) {
  const navigate = useNavigate();
  const [s, setS] = useState<DonationStatusInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [polls, setPolls] = useState(0);
  const timer = useRef<number>(undefined);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.donationStatus(refId, token);
      setS(res.data);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'We could not load this donation.');
    } finally {
      setLoading(false);
    }
  }, [refId, token]);

  useEffect(() => {
    void load();
  }, [load]);

  // Coming straight from checkout, an unconfirmed payment may still be in flight — keep checking for a while.
  const inFlight = s && (['PENDING', 'AUTHORIZED'].includes(s.status) || (s.status === 'CREATED' && from === 'checkout'));
  const autoPolling = Boolean(inFlight && polls < MAX_POLLS);
  useEffect(() => {
    if (!autoPolling) return;
    timer.current = window.setTimeout(() => {
      setPolls((n) => n + 1);
      void load();
    }, POLL_MS);
    return () => window.clearTimeout(timer.current);
  }, [autoPolling, load, polls]);

  const retry = async () => {
    setRetrying(true);
    try {
      const { data: session } = await api.resumeCheckout(refId, token);
      await openRazorpayCheckout(session, {
        onPaid: async (resp) => {
          try {
            await api.verifyPayment(resp);
          } catch {
            /* the status check below re-reads Razorpay */
          }
          setPolls(0);
          navigate(donationStatusPath(refId, token, 'checkout'), { replace: true });
          void load();
        },
        onDismiss: () => {
          setRetrying(false);
          void load();
        },
      });
    } catch (e) {
      setRetrying(false);
      setError(e instanceof ApiError || e instanceof Error ? e.message : 'Could not reopen the payment window.');
      void load();
    }
  };

  if (!s && !error) return <Skeleton className="h-[480px]" />;
  if (!s) return <ErrorState message={error ?? 'We could not find this donation.'} onRetry={() => void load()} />;

  return (
    <>
      {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {s.status === 'CAPTURED' || s.status === 'PARTIALLY_REFUNDED' ? (
        <Success s={s} token={token} />
      ) : s.status === 'REFUNDED' ? (
        <Refunded s={s} />
      ) : s.status === 'FAILED' ? (
        <Failed s={s} onRetry={() => void retry()} retrying={retrying} />
      ) : s.status === 'CREATED' && !autoPolling ? (
        <Failed s={s} onRetry={() => void retry()} retrying={retrying} notStarted />
      ) : (
        <Pending s={s} onRefresh={() => void load()} refreshing={loading} auto={autoPolling} />
      )}
    </>
  );
}

export default function DonationStatusPage() {
  const [params] = useSearchParams();
  const ref = params.get('ref');
  const token = params.get('token');
  const valid = ref && REF_RE.test(ref) && token && /^[A-Za-z0-9_-]{20,64}$/.test(token);
  return (
    <>
      <Seo title="Donation status" description="Donation payment status" noindex />
      <Shell>
        {valid ? (
          <StatusView key={ref} refId={ref} token={token} from={params.get('from')} />
        ) : (
          <ErrorState message="This link is missing a valid donation reference or access token. Please use the link from your confirmation email, or contact us with your reference ID." />
        )}
      </Shell>
    </>
  );
}

/** Older /donate/success and /donate/failed links → the status page (which shows the verified result). */
export function LegacyDonationRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/donate/status${search}`} replace />;
}

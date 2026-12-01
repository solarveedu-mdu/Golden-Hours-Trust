import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, CreditCard, FlaskConical, HeartHandshake, Landmark, Lock, ShieldCheck } from 'lucide-react';
import { GooglePayIcon, PaytmIcon, PhonePeIcon, UpiIcon } from '@/components/PaymentIcons';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { Button } from '@/components/ui/Button';
import { Notice, Spinner } from '@/components/ui/Elements';
import { Reveal } from '@/components/ui/Motion';
import { Checkbox, FormAlert, Input, Select, Textarea } from '@/components/forms/Field';
import { applyServerErrors, emailField, nameField, phoneField } from '@/components/forms/schemas';
import { useOrganization, useSiteName } from '@/context/OrganizationContext';
import { type RazorpaySuccess } from '@/hooks';
import { useApi } from '@/hooks/useApi';
import { api, ApiError } from '@/services/api';
import { donationStatusPath, newIdempotencyKey, openRazorpayCheckout, type PaymentPreference } from '@/services/checkout';
import { DONATE_IMAGE } from '@/assets/images';
import { cn, formatINR } from '@/utils';
import type { CheckoutSession } from '@/types';

/** Fallbacks until the organisation settings load (the server enforces the real values). */
const DEFAULT_PURPOSES = ['Where most needed'];
const DEFAULT_PRESETS = [100, 500, 1000, 2000];

/** Payment choices shown on the form. All are handled by Razorpay; the choice only sets what Checkout shows first. */
const PAY_OPTIONS: { id: PaymentPreference; label: string; icon: React.ReactNode }[] = [
  { id: 'upi', label: 'Any UPI app', icon: <UpiIcon className="h-7 w-12" /> },
  { id: 'google_pay', label: 'Google Pay', icon: <GooglePayIcon className="h-9 w-16" /> },
  { id: 'phonepe', label: 'PhonePe', icon: <PhonePeIcon className="h-7 w-7" /> },
  { id: 'paytm', label: 'Paytm', icon: <PaytmIcon className="h-9 w-16" /> },
  { id: 'card', label: 'Debit / Credit card', icon: <CreditCard className="h-7 w-7 text-forest" /> },
  { id: 'netbanking', label: 'Net banking', icon: <Landmark className="h-7 w-7 text-forest" /> },
];

function buildSchema(min: number, max: number, purposes: string[]) {
  return z.object({
    fullName: nameField,
    email: emailField,
    mobile: phoneField,
    amount: z.coerce
      .number<string | number>({ error: 'Please enter an amount' })
      .min(min, `Minimum donation is ${formatINR(min)}`)
      .max(max, `For donations above ${formatINR(max)}, please contact us`)
      .refine((n) => Math.abs(Math.round(n * 100) - n * 100) < 1e-6, 'Use at most 2 decimal places'),
    purpose: z.string().refine((p) => purposes.includes(p), 'Please choose a purpose'),
    message: z.string().trim().max(500, 'Message is too long').optional(),
    anonymous: z.boolean(),
    consent: z.literal(true, { error: 'Please accept the terms and privacy policy to continue' }),
  });
}
type Schema = ReturnType<typeof buildSchema>;
type Values = z.input<Schema>;
type Parsed = z.output<Schema>;

export default function DonatePage() {
  const { org } = useOrganization();
  const siteName = useSiteName();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [stage, setStage] = useState<'idle' | 'creating' | 'checkout' | 'verifying'>('idle');
  const [payWith, setPayWith] = useState<PaymentPreference>('upi');
  const idempotencyKey = useRef<string | null>(null);

  const presets = org?.settings.donation_presets ?? DEFAULT_PRESETS;
  const purposes = org?.settings.donation_purposes?.length ? org.settings.donation_purposes : DEFAULT_PURPOSES;
  const min = org?.donationLimits?.min ?? 10;
  const max = org?.donationLimits?.max ?? 500000;
  const isTestMode = org?.paymentMode === 'test';
  // Explicit false only: while the organisation details are loading, the form stays usable.
  const paymentsUnavailable = org?.paymentsAvailable === false;
  const schema = useMemo(() => buildSchema(min, max, purposes), [min, max, purposes]);

  const causeSlug = params.get('cause') ?? undefined;
  const { data: cause } = useApi(causeSlug ? `cause:${causeSlug}` : null, () => api.cause(causeSlug!));

  const initialAmount = Number(params.get('amount')) || 1000;
  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors },
  } = useForm<Values, unknown, Parsed>({
    resolver: zodResolver(schema),
    defaultValues: { amount: initialAmount, purpose: purposes[0], anonymous: false, message: '' },
  });
  const amount = Number(useWatch({ control, name: 'amount' })) || 0;
  const purpose = useWatch({ control, name: 'purpose' });
  const [custom, setCustom] = useState(!presets.includes(initialAmount));

  // Any change to the form is a new donation attempt (new idempotency key).
  const allValues = useWatch({ control });
  const fingerprint = JSON.stringify(allValues);
  useEffect(() => {
    idempotencyKey.current = null;
  }, [fingerprint]);

  // Pre-select the purpose when arriving from a cause page.
  useEffect(() => {
    if (cause && purposes.includes(cause.title)) setValue('purpose', cause.title);
  }, [cause, purposes, setValue]);
  // Keep the selection valid once the admin-managed list loads.
  const purposeValid = purposes.includes(String(purpose));
  useEffect(() => {
    if (!purposeValid) setValue('purpose', purposes[0]);
  }, [purposeValid, purposes, setValue]);

  const busy = stage !== 'idle';

  /** Hand Razorpay's response to the server; whatever happens, the status page shows the verified result. */
  const onPaid = async (session: CheckoutSession, resp: RazorpaySuccess) => {
    setStage('verifying');
    try {
      await api.verifyPayment(resp);
    } catch {
      /* network or verification error — the status page re-checks with Razorpay */
    }
    navigate(donationStatusPath(session.donationReference, session.accessToken, 'checkout'), { replace: true });
  };

  const onSubmit = async (v: Parsed) => {
    if (busy) return; // duplicate submit guard
    setFormError(null);
    setStage('creating');
    idempotencyKey.current ??= newIdempotencyKey();
    let session: CheckoutSession;
    try {
      const res = await api.createDonationOrder({
        fullName: v.fullName,
        email: v.email,
        mobile: v.mobile,
        amount: v.amount,
        purpose: v.purpose,
        causeSlug,
        message: v.message || undefined,
        anonymous: v.anonymous,
        consent: v.consent,
        idempotencyKey: idempotencyKey.current,
      });
      session = res.data;
    } catch (e) {
      // Keep the key after network/5xx errors so a retry returns the same order instead of a new one.
      if (e instanceof ApiError && e.status > 0 && e.status < 500) idempotencyKey.current = null;
      setFormError(applyServerErrors(e, setError));
      setStage('idle');
      return;
    }

    if (session.status !== 'CREATED') {
      // This request was already processed (e.g. a repeated submit) — show its verified status.
      navigate(donationStatusPath(session.donationReference, session.accessToken), { replace: true });
      return;
    }

    try {
      setStage('checkout');
      await openRazorpayCheckout(
        session,
        {
          onPaid: (resp) => void onPaid(session, resp),
          onDismiss: () => navigate(donationStatusPath(session.donationReference, session.accessToken, 'closed'), { replace: true }),
        },
        payWith,
      );
    } catch (e) {
      setFormError((e as Error).message);
      setStage('idle');
    }
  };

  return (
    <>
      <Seo title="Donate" description="Make a secure online donation to Golden Heart Trust, Madurai, and support education, healthcare, food security and more across Madurai." />
      <PageHero
        cms="donate"
        eyebrow="Donate"
        title="Your kindness, multiplied."
        description="Your donation helps us reach more families across Madurai with education, healthcare, nutrition and hope."
        image={DONATE_IMAGE}
        imageAlt="Hands holding coins and a note that says make a change"
        crumbs={[{ label: 'Donate' }]}
        compact
      />

      <section className="section">
        <div className="container-page grid gap-10 lg:grid-cols-[1.5fr_1fr]">
          <Reveal className="card p-6 sm:p-12">
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-8">
              {paymentsUnavailable && (
                <FormAlert type="error">
                  Online donations are temporarily unavailable while our payment gateway is being set up. Please check back soon or use the contact
                  details on this page to donate.
                </FormAlert>
              )}
              {isTestMode && !paymentsUnavailable && (
                <div role="note" className="flex items-start gap-3 rounded-2xl border border-gold/40 bg-cream/70 p-4 text-sm text-charcoal">
                  <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-gold-deep" aria-hidden />
                  <span>
                    <strong>Razorpay test mode.</strong> Payments use Razorpay&apos;s test environment — no real money is charged and receipts are marked
                    &ldquo;test&rdquo;.
                  </span>
                </div>
              )}
              {formError && <FormAlert type="error">{formError}</FormAlert>}

              {/* Amount */}
              <fieldset>
                <legend className="font-display text-3xl font-semibold text-forest">1. Choose an amount</legend>
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {presets.map((p) => (
                    <motion.button
                      key={p}
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={() => {
                        setCustom(false);
                        setValue('amount', p, { shouldValidate: true });
                      }}
                      aria-pressed={!custom && amount === p}
                      className={cn(
                        'relative min-h-14 rounded-2xl border text-lg font-bold transition-colors',
                        !custom && amount === p ? 'border-forest bg-forest text-white shadow-soft' : 'border-forest/15 bg-white text-forest hover:border-gold',
                      )}
                    >
                      {formatINR(p)}
                    </motion.button>
                  ))}
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setCustom(true)}
                    aria-pressed={custom}
                    className={cn(
                      'col-span-2 min-h-14 rounded-2xl border text-base font-bold transition-colors sm:col-span-1',
                      custom ? 'border-forest bg-forest text-white' : 'border-forest/15 bg-white text-forest hover:border-gold',
                    )}
                  >
                    Custom
                  </motion.button>
                </div>
                <AnimatePresence initial={false}>
                  {custom && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="pt-5">
                        <Input
                          label="Custom amount (₹)"
                          type="number"
                          inputMode="decimal"
                          min={min}
                          max={max}
                          step="1"
                          required
                          hint={`Between ${formatINR(min)} and ${formatINR(max)}`}
                          error={errors.amount?.message}
                          {...register('amount')}
                        />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                {!custom && errors.amount && <p className="mt-3 text-sm text-red-700">{errors.amount.message}</p>}
              </fieldset>

              {/* Purpose */}
              <fieldset className="grid gap-5">
                <legend className="font-display text-3xl font-semibold text-forest">2. Donation purpose</legend>
                <Select label="Purpose" required options={purposes} error={errors.purpose?.message} {...register('purpose')} />
                {cause && (
                  <p className="-mt-2 text-sm text-muted">
                    You are donating towards <strong className="text-forest">{cause.title}</strong>.
                  </p>
                )}
              </fieldset>

              {/* Details */}
              <fieldset className="grid gap-5">
                <legend className="font-display text-3xl font-semibold text-forest">3. Your details</legend>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Input label="Full name" required autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
                  <Input label="Email address" type="email" required autoComplete="email" hint="Your receipt will be sent here." error={errors.email?.message} {...register('email')} />
                </div>
                <Input label="Mobile number" type="tel" required autoComplete="tel" error={errors.mobile?.message} {...register('mobile')} />
                <Textarea label="Message" rows={3} placeholder="A note for our team (optional)" error={errors.message?.message} {...register('message')} />
                <Controller
                  control={control}
                  name="anonymous"
                  render={({ field }) => (
                    <Checkbox
                      label="Make my donation anonymous — my name will not be shown publicly (your receipt will still carry your name)."
                      checked={Boolean(field.value)}
                      onChange={(e) => field.onChange(e.target.checked)}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="consent"
                  render={({ field }) => (
                    <Checkbox
                      label={
                        <>
                          I understand that tax exemption is applicable only if {siteName} holds a valid approval, and I agree to the{' '}
                          <a href="/terms" className="font-semibold text-forest underline decoration-gold underline-offset-2">
                            terms
                          </a>{' '}
                          and{' '}
                          <a href="/privacy-policy" className="font-semibold text-forest underline decoration-gold underline-offset-2">
                            privacy policy
                          </a>
                          .
                        </>
                      }
                      checked={Boolean(field.value)}
                      onChange={(e) => field.onChange(e.target.checked ? true : undefined)}
                      error={errors.consent?.message}
                    />
                  )}
                />
              </fieldset>

              {/* Payment method — only decides which option Razorpay shows first */}
              <fieldset>
                <legend className="font-display text-3xl font-semibold text-forest">4. How would you like to pay?</legend>
                <div role="radiogroup" aria-label="Payment method" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {PAY_OPTIONS.map((o) => {
                    const selected = payWith === o.id;
                    return (
                      <motion.button
                        key={o.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setPayWith(o.id)}
                        className={cn(
                          'relative flex min-h-[5.5rem] flex-col items-center justify-center gap-2 rounded-2xl border bg-white px-3 py-3 text-center transition-all',
                          selected ? 'border-forest shadow-soft ring-2 ring-forest/80' : 'border-forest/15 hover:border-gold',
                        )}
                      >
                        {selected && (
                          <span className="absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-forest text-white">
                            <Check className="h-3 w-3" aria-hidden />
                          </span>
                        )}
                        <span className="grid h-8 place-items-center" aria-hidden>
                          {o.icon}
                        </span>
                        <span className="text-sm font-semibold leading-tight text-forest">{o.label}</span>
                      </motion.button>
                    );
                  })}
                </div>
                <p className="mt-3 text-sm text-muted">
                  {payWith === 'card' || payWith === 'netbanking'
                    ? 'You will enter your details securely in the Razorpay window.'
                    : 'On your phone, the app opens directly. On a computer, scan the QR code shown by Razorpay with any UPI app.'}{' '}
                  You can still switch to any other method in the payment window.
                </p>
              </fieldset>

              {/* Final amount — confirmed before the payment window opens */}
              <div className="rounded-2xl bg-ivory p-5 ring-1 ring-forest/10" aria-live="polite">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">You will pay</p>
                <p className="mt-1 font-display text-4xl font-semibold text-forest">{amount ? formatINR(amount, 2) : '—'}</p>
                <p className="mt-1 text-sm text-muted">
                  to {siteName} · {purpose} · paid securely via Razorpay
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Accepted payment methods">
                  {[<UpiIcon key="u" className="h-4 w-7" />, <GooglePayIcon key="g" className="h-5 w-10" />, <PhonePeIcon key="p" className="h-4 w-4" />, <PaytmIcon key="t" className="h-5 w-10" />].map((icon, i) => (
                    <span key={i} className="grid h-7 place-items-center rounded-md bg-white px-2 ring-1 ring-forest/10">
                      {icon}
                    </span>
                  ))}
                  <span className="grid h-7 place-items-center rounded-md bg-white px-2 ring-1 ring-forest/10">
                    <CreditCard className="h-4 w-4 text-forest" aria-label="Cards" />
                  </span>
                  <span className="grid h-7 place-items-center rounded-md bg-white px-2 ring-1 ring-forest/10">
                    <Landmark className="h-4 w-4 text-forest" aria-label="Net banking" />
                  </span>
                </div>
              </div>

              <Button type="submit" size="lg" disabled={busy || paymentsUnavailable} className="w-full" icon={busy ? <Spinner /> : <Lock className="h-5 w-5" />}>
                {stage === 'creating'
                  ? 'Preparing secure checkout…'
                  : stage === 'verifying'
                    ? 'Confirming payment with Razorpay…'
                    : stage === 'checkout'
                      ? 'Complete payment in the Razorpay window'
                      : `Pay ${amount ? formatINR(amount, 2) : ''} securely`}
              </Button>
            </form>
          </Reveal>

          {/* Summary */}
          <aside className="lg:sticky lg:top-32 lg:self-start">
            <Reveal direction="left" className="card overflow-hidden">
              <div className="grain relative bg-forest p-8 text-white">
                <HeartHandshake className="h-9 w-9 text-gold" aria-hidden />
                <p className="mt-6 text-sm uppercase tracking-[0.2em] text-white/60">Your donation</p>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={amount}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="mt-1 font-display text-6xl font-semibold text-gold"
                  >
                    {formatINR(amount)}
                  </motion.p>
                </AnimatePresence>
              </div>
              <ul className="space-y-4 p-8 text-sm">
                <li className="flex gap-3">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-gold-deep" aria-hidden />
                  <span>Payments are processed securely by Razorpay. We never see or store your card, UPI PIN or bank details.</span>
                </li>
                <li className="flex gap-3">
                  <Lock className="h-5 w-5 shrink-0 text-gold-deep" aria-hidden />
                  <span>Your donation is confirmed only after our server verifies the payment directly with Razorpay.</span>
                </li>
                <li className="flex gap-3">
                  <HeartHandshake className="h-5 w-5 shrink-0 text-gold-deep" aria-hidden />
                  <span>Once confirmed, you will receive an email with a downloadable receipt and a unique reference ID.</span>
                </li>
              </ul>
              <div className="px-8 pb-8">
                <Notice>
                  {org?.taxExemption.verified ? (
                    <>Tax exemption: {org.taxExemption.details}</>
                  ) : (
                    <>
                      <strong>Tax exemption notice:</strong> tax benefits (such as under Section 80G) are applicable only if the organisation holds a valid
                      approval. No such approval is currently listed, so donations should not be assumed to be tax-deductible.
                    </>
                  )}
                </Notice>
              </div>
            </Reveal>
          </aside>
        </div>
      </section>
    </>
  );
}

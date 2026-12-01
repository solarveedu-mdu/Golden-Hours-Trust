import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, CheckCircle2, Clock, MapPin, Ticket, Users } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { GalleryGrid } from '@/components/GalleryGrid';
import { Button } from '@/components/ui/Button';
import { ErrorState, Notice, SectionHeading, Skeleton, Spinner } from '@/components/ui/Elements';
import { Reveal } from '@/components/ui/Motion';
import { FormAlert, Honeypot, Input, Textarea } from '@/components/forms/Field';
import { applyServerErrors, emailField, nameField, phoneField } from '@/components/forms/schemas';
import { useApi } from '@/hooks/useApi';
import { useSpamGuard } from '@/hooks';
import { api, ApiError } from '@/services/api';
import { EVENTS_HERO } from '@/assets/images';
import { formatDate, formatTime, SITE_URL } from '@/utils';
import NotFoundPage from './NotFoundPage';
import type { EventDetail } from '@/types';

const schema = z.object({
  fullName: nameField,
  email: emailField,
  phone: phoneField,
  attendees: z.coerce.number<string | number>().int().min(1, 'At least 1 attendee').max(10, 'Maximum 10 attendees'),
  message: z.string().trim().max(500).optional(),
});
type Values = z.input<typeof schema>;
type Parsed = z.output<typeof schema>;

function RegistrationForm({ event, onRegistered }: { event: EventDetail; onRegistered: () => void }) {
  const [done, setDone] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const guard = useSpamGuard();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values, unknown, Parsed>({ resolver: zodResolver(schema), defaultValues: { attendees: 1 } });

  const onSubmit = async (v: Parsed) => {
    setFormError(null);
    try {
      const res = await api.registerForEvent(event.slug, { ...v, ...guard.meta() });
      setDone(res.data.referenceId);
      onRegistered();
    } catch (e) {
      setFormError(applyServerErrors(e, setError));
    }
  };

  return (
    <AnimatePresence mode="wait">
      {done ? (
        <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="text-center" role="status">
          <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 0.1 }} className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-forest text-gold">
            <CheckCircle2 className="h-8 w-8" aria-hidden />
          </motion.span>
          <h3 className="mt-6 text-3xl font-semibold">You're registered!</h3>
          <p className="mt-3 text-muted">A confirmation email is on its way. Your registration ID is:</p>
          <p className="mt-3 inline-block rounded-full bg-cream px-5 py-2 font-mono font-bold text-forest">{done}</p>
        </motion.div>
      ) : (
        <motion.form key="form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5" exit={{ opacity: 0 }}>
          <Honeypot inputRef={guard.honeypotRef} />
          {formError && <FormAlert type="error">{formError}</FormAlert>}
          <Input label="Full name" required autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
          <Input label="Email" type="email" required autoComplete="email" error={errors.email?.message} {...register('email')} />
          <div className="grid gap-5 sm:grid-cols-[1.5fr_1fr]">
            <Input label="Mobile number" type="tel" required autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
            <Input label="Attendees" type="number" min={1} max={10} required error={errors.attendees?.message} {...register('attendees')} />
          </div>
          <Textarea label="Message" rows={3} error={errors.message?.message} {...register('message')} />
          <Button type="submit" size="lg" disabled={isSubmitting} icon={isSubmitting ? <Spinner /> : <Ticket className="h-5 w-5" />}>
            {isSubmitting ? 'Registering…' : 'Register Now'}
          </Button>
          <p className="text-xs text-muted">We only use your details to manage your registration and contact you about this event.</p>
        </motion.form>
      )}
    </AnimatePresence>
  );
}

export default function EventDetailPage() {
  const { slug = '' } = useParams();
  const { data: e, loading, error, refetch } = useApi(`event:${slug}`, () => api.event(slug));

  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />;

  const jsonLd = e && {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: e.title,
    description: e.summary,
    startDate: e.startDate,
    ...(e.endDate ? { endDate: e.endDate } : {}),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: e.venue ?? e.location, address: e.location },
    image: [e.image],
    organizer: { '@type': 'NGO', name: 'Golden Heart Trust', url: SITE_URL },
  };

  return (
    <>
      {e && <Seo title={e.title} description={e.summary} image={e.image} type="article" jsonLd={e.isSample ? undefined : (jsonLd ?? undefined)} />}
      <PageHero
        eyebrow={e?.isPast ? 'Past Event' : 'Upcoming Event'}
        title={e?.title ?? 'Loading…'}
        description={e?.summary}
        image={e?.image ?? EVENTS_HERO}
        crumbs={[{ label: 'Events', to: '/events' }, { label: e?.title ?? '…' }]}
      >
        {e && (
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-white/85">
            <span className="inline-flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-gold" aria-hidden /> {formatDate(e.startDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
            <span className="inline-flex items-center gap-2">
              <MapPin className="h-5 w-5 text-gold" aria-hidden /> {e.location}
            </span>
          </div>
        )}
      </PageHero>

      <section className="section">
        <div className="container-page">
          {loading && !e ? (
            <Skeleton className="h-96" />
          ) : error ? (
            <ErrorState onRetry={refetch} />
          ) : e ? (
            <div className="grid gap-14 lg:grid-cols-[1.5fr_1fr]">
              <div>
                <Reveal>
                  <h2 className="text-4xl font-semibold sm:text-5xl">Event details</h2>
                  <div className="prose-ght mt-6 text-lg leading-relaxed text-muted">
                    {e.description.split('\n\n').map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                  </div>
                </Reveal>
                <Reveal className="mt-10 grid gap-4 sm:grid-cols-3">
                  {[
                    { icon: CalendarDays, label: 'Date', value: formatDate(e.startDate) },
                    { icon: Clock, label: 'Time', value: `${formatTime(e.startDate)}${e.endDate ? ` – ${formatTime(e.endDate)}` : ''}` },
                    { icon: MapPin, label: 'Location', value: [e.venue, e.location].filter(Boolean).join(', ') },
                  ].map((f) => (
                    <div key={f.label} className="card p-6">
                      <f.icon className="h-6 w-6 text-gold-deep" aria-hidden />
                      <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted">{f.label}</p>
                      <p className="mt-1 font-semibold text-forest">{f.value}</p>
                    </div>
                  ))}
                </Reveal>
              </div>

              <aside id="register" className="scroll-mt-28 lg:sticky lg:top-32 lg:self-start">
                <Reveal direction="left" className="card p-8">
                  <h3 className="text-3xl font-semibold">{e.isPast ? 'This event has ended' : 'Register for this event'}</h3>
                  {e.spotsLeft !== null && !e.isPast && (
                    <p className="mt-2 flex items-center gap-2 text-sm text-muted">
                      <Users className="h-4 w-4 text-gold-deep" aria-hidden /> {e.spotsLeft} of {e.capacity} spots available
                    </p>
                  )}
                  <div className="mt-6">
                    {e.registrationOpen ? (
                      <RegistrationForm event={e} onRegistered={refetch} />
                    ) : (
                      <Notice>{e.isPast ? 'Thank you to everyone who took part. See our upcoming events to join the next one.' : 'Registration for this event is currently closed.'}</Notice>
                    )}
                  </div>
                </Reveal>
              </aside>
            </div>
          ) : null}
        </div>
      </section>

      {e && e.gallery.length > 0 && (
        <section className="section bg-cream/50">
          <div className="container-page">
            <SectionHeading eyebrow="Event Gallery" title="Highlights" />
            <div className="mt-12">
              <GalleryGrid items={e.gallery} layout="grid" />
            </div>
          </div>
        </section>
      )}
    </>
  );
}

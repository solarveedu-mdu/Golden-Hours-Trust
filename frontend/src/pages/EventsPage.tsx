import { useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarClock, History } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { EventCard } from '@/components/Cards';
import { CardGridSkeleton, EmptyState, ErrorState, SectionHeading } from '@/components/ui/Elements';
import { EventsCoverflow, isVideoUrl, type CoverflowSlide } from '@/components/EventsCoverflow';
import { useOrganization } from '@/context/OrganizationContext';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/Motion';
import { useApi } from '@/hooks/useApi';
import { api } from '@/services/api';
import { NewsletterForm } from '@/components/NewsletterForm';
import { EVENTS_HERO } from '@/assets/images';
import { cn } from '@/utils';

/**
 * “Our Events” stacked photo carousel — managed in Admin → Events → “Our Events” photo slideshow.
 * Automatic: every event cover photo, then gallery photos (max 15). Custom: the admin's own photos.
 */
function OurEventsShowcase() {
  const { org } = useOrganization();
  const cfg = org?.settings.events_showcase;
  const custom = cfg?.source === 'custom' && (cfg.slides?.length ?? 0) >= 2;
  const auto = Boolean(org) && cfg?.enabled !== false && !custom;
  const events = useApi(auto ? 'events:all' : null, () => api.events({ when: 'all' }));
  const gallery = useApi(auto ? 'gallery:images:24' : null, () => api.gallery({ type: 'IMAGE', limit: 24 }));
  if (!org || cfg?.enabled === false) return null;

  const seen = new Set<string>();
  const slides: CoverflowSlide[] = custom
    ? cfg!.slides.map((s, i) => ({ key: `c${i}-${s.image}`, src: s.image, title: s.title, href: s.link || undefined }))
    : [
        ...(events.data ?? []).filter((e) => e.image).map((e) => ({ key: `e${e.id}`, src: e.image, title: e.title, href: `/events/${e.slug}` })),
        ...(gallery.data ?? []).filter((g) => !isVideoUrl(g.url)).map((g) => ({ key: `g${g.id}`, src: g.url, title: g.title })),
      ]
        .filter((s) => !seen.has(s.src) && seen.add(s.src))
        .slice(0, 15);
  if (slides.length < (custom ? 2 : 3)) return null;

  return (
    <section className="section overflow-hidden bg-gradient-to-b from-ivory via-white to-ivory pb-12 sm:pb-16" aria-labelledby="our-events-heading">
      <div className="container-page">
        <div id="our-events-heading">
          <SectionHeading eyebrow={cfg?.eyebrow || 'Moments that matter'} title={cfg?.title || 'Our Events'} />
        </div>
        <Reveal delay={0.1}>
          <EventsCoverflow slides={slides} className="mt-12 sm:mt-16" />
        </Reveal>
      </div>
    </section>
  );
}

export default function EventsPage() {
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming');
  const { data, loading, error, refetch } = useApi(`events:${when}`, () => api.events({ when }));

  return (
    <>
      <Seo title="Events" description="Upcoming and past events by Golden Heart Trust across Madurai — health camps, plantation drives, volunteer orientations and more. Register to take part." />
      <PageHero
        cms="events"
        eyebrow="Events"
        title="Show up. Lend a hand. Make memories."
        description="Join our community events across Madurai and see the difference we make together."
        image={EVENTS_HERO}
        imageAlt="An audience gathered at an event"
        crumbs={[{ label: 'Events' }]}
      />

      <OurEventsShowcase />

      <section className="section">
        <div className="container-page">
          <Reveal>
            <div role="tablist" aria-label="Event timeframe" className="mx-auto flex w-fit rounded-full bg-white p-1.5 shadow-soft ring-1 ring-forest/5">
              {(
                [
                  { k: 'upcoming', label: 'Upcoming Events', icon: CalendarClock },
                  { k: 'past', label: 'Past Events', icon: History },
                ] as const
              ).map(({ k, label, icon: Icon }) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={when === k}
                  onClick={() => setWhen(k)}
                  className={cn('relative inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold', when === k ? 'text-white' : 'text-forest')}
                >
                  {when === k && <motion.span layoutId="events-tab" className="absolute inset-0 rounded-full bg-forest" transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }} />}
                  <Icon className="relative h-4 w-4" aria-hidden />
                  <span className="relative">{label}</span>
                </button>
              ))}
            </div>
          </Reveal>

          <div className="mt-14">
            {loading && !data ? (
              <CardGridSkeleton />
            ) : error ? (
              <ErrorState onRetry={refetch} />
            ) : !data?.length ? (
              <EmptyState
                title={when === 'upcoming' ? 'No upcoming events right now' : 'No past events yet'}
                message={when === 'upcoming' ? 'Subscribe to our newsletter to hear about new events first.' : undefined}
              >
                {when === 'upcoming' && (
                  <div className="mt-4 w-full">
                    <NewsletterForm source="events-empty" light={false} />
                  </div>
                )}
              </EmptyState>
            ) : (
              <Stagger key={when} className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                {data.map((e) => (
                  <StaggerItem key={e.id} className="h-full">
                    <EventCard event={e} />
                  </StaggerItem>
                ))}
              </Stagger>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

import { useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarClock, History } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { EventCard } from '@/components/Cards';
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/ui/Elements';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/Motion';
import { useApi } from '@/hooks/useApi';
import { api } from '@/services/api';
import { NewsletterForm } from '@/components/NewsletterForm';
import { EVENTS_HERO } from '@/assets/images';
import { cn } from '@/utils';

export default function EventsPage() {
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming');
  const { data, loading, error, refetch } = useApi(`events:${when}`, () => api.events({ when }));

  return (
    <>
      <Seo title="Events" description="Upcoming and past events by Golden Heart Trust — health camps, plantation drives, volunteer orientations and more. Register to take part." />
      <PageHero
        cms="events"
        eyebrow="Events"
        title="Show up. Lend a hand. Make memories."
        description="Join our community events and see the difference we make together."
        image={EVENTS_HERO}
        imageAlt="An audience gathered at an event"
        crumbs={[{ label: 'Events' }]}
      />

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

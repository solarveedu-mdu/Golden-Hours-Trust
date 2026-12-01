import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Quote, UserRound } from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { api } from '@/services/api';
import { SectionHeading, Skeleton } from '@/components/ui/Elements';
import { HoverZoomImage, Reveal, Stagger, StaggerItem } from '@/components/ui/Motion';
import { Img } from '@/components/ui/Img';
import { ButtonLink } from '@/components/ui/Button';
import type { SuccessStory, Testimonial } from '@/types';
import { useHomeSection } from './home/homeContent';

/** Testimonial carousel. Only consented, published testimonials are returned by the API. */
export function TestimonialsSection() {
  const c = useHomeSection('stories');
  const { data, loading } = useApi('testimonials', () => api.testimonials(10));
  const [i, setI] = useState(0);
  const items = data ?? [];
  const t: Testimonial | undefined = items[i];
  // Only real, consented testimonials are published — hide the section when there are none yet.
  if (data && !items.length) return null;

  return (
    <section className="section relative overflow-hidden bg-cream/60" aria-labelledby="stories-heading">
      <div className="container-page">
        <div id="stories-heading">
          <SectionHeading
            eyebrow="Success Stories"
            title={c?.title || 'Voices from the communities we serve'}
            description={c?.subtitle || 'Every story here is shared with the informed consent of the person involved. Names and photos are shown only with explicit permission.'}
          />
        </div>

        <div className="relative mx-auto mt-16 max-w-4xl">
          {loading && !data ? (
            <Skeleton className="h-72" />
          ) : !t ? (
            <Reveal>
              <div className="card p-12 text-center">
                <p className="text-lg text-muted">Consented stories from beneficiaries and volunteers will be shared here soon.</p>
                <ButtonLink to="/contact" variant="outline" className="mt-6">
                  Share your story
                </ButtonLink>
              </div>
            </Reveal>
          ) : (
            <Reveal>
              <div className="card relative overflow-hidden px-8 py-14 sm:px-16">
                <Quote className="absolute right-8 top-8 h-24 w-24 text-gold/15" aria-hidden />
                <AnimatePresence mode="wait">
                  <motion.figure
                    key={t.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <blockquote className="font-display text-2xl leading-snug text-forest sm:text-[2rem]">“{t.quote}”</blockquote>
                    <figcaption className="mt-10 flex items-center gap-4">
                      {t.photoUrl ? (
                        <Img src={t.photoUrl} alt={t.name ?? 'Beneficiary'} width={160} variant="team" className="h-14 w-14 rounded-full object-cover" />
                      ) : (
                        <span className="grid h-14 w-14 place-items-center rounded-full bg-forest text-gold">
                          <UserRound className="h-6 w-6" aria-hidden />
                        </span>
                      )}
                      <span>
                        <span className="block font-bold text-forest">{t.isAnonymous ? 'Anonymous' : t.name}</span>
                        <span className="text-sm text-muted">{[t.role, t.location].filter(Boolean).join(' · ')}</span>
                      </span>
                    </figcaption>
                  </motion.figure>
                </AnimatePresence>

                {items.length > 1 && (
                  <div className="mt-10 flex items-center gap-3 sm:absolute sm:bottom-14 sm:right-16 sm:mt-0">
                    <button
                      onClick={() => setI((i - 1 + items.length) % items.length)}
                      className="grid h-12 w-12 place-items-center rounded-full border border-forest/15 text-forest transition hover:bg-forest hover:text-white"
                      aria-label="Previous story"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => setI((i + 1) % items.length)}
                      className="grid h-12 w-12 place-items-center rounded-full bg-forest text-white transition hover:bg-gold hover:text-deep"
                      aria-label="Next story"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </div>
                )}
              </div>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
}

export function StoryCard({ story }: { story: SuccessStory }) {
  return (
    <article className="card card-lift group flex h-full flex-col overflow-hidden">
      {story.photoUrl && (
        <HoverZoomImage className="aspect-[16/10]">
          <Img
            src={story.photoUrl}
            alt={story.isAnonymous ? 'Beneficiary (identity protected)' : (story.beneficiaryName ?? '')}
            width={768}
            variant="story"
            sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
            className="h-full w-full object-cover"
          />
        </HoverZoomImage>
      )}
      <div className="flex flex-1 flex-col p-8">
        <div className="flex flex-wrap items-center gap-2">
          {story.cause && <span className="text-xs font-bold uppercase tracking-[0.2em] text-gold-deep">{story.cause.title}</span>}
        </div>
        <h3 className="mt-3 text-2xl font-semibold">{story.title}</h3>
        <p className="mt-3 flex-1 leading-relaxed text-muted">{story.story}</p>
        <p className="mt-6 text-sm font-semibold text-forest">
          {story.isAnonymous ? 'Name withheld to protect privacy' : story.beneficiaryName}
          {story.location && <span className="font-normal text-muted"> · {story.location}</span>}
        </p>
      </div>
    </article>
  );
}

/** Success stories section with heading — renders nothing until consented stories exist. */
export function SuccessStoriesSection() {
  const { data } = useApi('success-stories', () => api.successStories(9));
  if (!data?.length) return null;
  return (
    <section className="section">
      <div className="container-page">
        <SectionHeading eyebrow="Success Stories" title="Change, in their own words" />
        <div className="mt-14">
          <SuccessStoriesGrid />
        </div>
      </div>
    </section>
  );
}

export function SuccessStoriesGrid() {
  const { data, loading } = useApi('success-stories', () => api.successStories(9));
  if (loading && !data) return <Skeleton className="h-64" />;
  if (!data?.length) return <p className="text-center text-muted">Consented success stories will be published here soon.</p>;
  return (
    <Stagger className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
      {data.map((s) => (
        <StaggerItem key={s.id}>
          <StoryCard story={s} />
        </StaggerItem>
      ))}
    </Stagger>
  );
}

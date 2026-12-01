import { useMemo, type ReactNode } from 'react';
import { Seo } from '@/components/ui/Seo';
import { Hero } from '@/sections/home/Hero';
import {
  AboutSection,
  CausesSection,
  FeaturedProjectsSection,
  GalleryPreviewSection,
  ImpactHighlightsSection,
  ImpactStatsSection,
  MissionVisionSection,
  UpcomingEventsSection,
} from '@/sections/home/HomeSections';
import { HomeContentContext, useHomeSection } from '@/sections/home/homeContent';
import { TestimonialsSection } from '@/sections/Stories';
import { DonationCTA, VolunteerCTA } from '@/sections/CallToActions';
import { NewsletterForm } from '@/components/NewsletterForm';
import { Reveal } from '@/components/ui/Motion';
import { SectionHeading } from '@/components/ui/Elements';
import { Marquee } from '@/components/ui/Effects';
import { usePageContent } from '@/hooks/usePageContent';
import { LazySection } from '@/components/ui/LazySection';

function NewsletterSection() {
  const c = useHomeSection('newsletter');
  return (
    <section className="pb-24 sm:pb-32" aria-labelledby="newsletter-heading">
      <div className="container-page">
        <div className="card mx-auto max-w-4xl px-6 py-14 text-center sm:px-14">
          <div id="newsletter-heading">
            <SectionHeading
              eyebrow="Newsletter"
              title={c?.title || 'Good news, delivered gently'}
              description={c?.subtitle || 'Occasional updates on our work, upcoming events and ways to help. No spam — unsubscribe anytime.'}
            />
          </div>
          <Reveal delay={0.2} className="mx-auto mt-10 max-w-xl">
            <NewsletterForm source="home" light={false} />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

const CAUSES_TICKER = ['Education for everyone', 'Healthcare support', 'Food for every family', 'Women empowerment', 'Child welfare', 'A greener tomorrow', 'Stronger communities'];

/** Map of CMS section keys → components. Order and visibility come from Admin → Website CMS → Homepage. */
const SECTIONS: Record<string, () => ReactNode> = {
  impact_stats: () => (
    <>
      <ImpactStatsSection />
      <div className="border-y border-forest/10 bg-ivory py-6 text-forest">
        <Marquee items={CAUSES_TICKER} />
      </div>
    </>
  ),
  about: () => <AboutSection />,
  causes: () => <CausesSection />,
  projects: () => <FeaturedProjectsSection />,
  mission_vision: () => <MissionVisionSection />,
  impact_highlights: () => <ImpactHighlightsSection />,
  stories: () => <TestimonialsSection />,
  volunteer_cta: () => <VolunteerCTA />,
  events: () => <UpcomingEventsSection />,
  gallery: () => <GalleryPreviewSection />,
  donation_cta: () => <DonationCTA />,
  newsletter: () => <NewsletterSection />,
};
const DEFAULT_ORDER = Object.keys(SECTIONS);
const NO_SLIDES: never[] = [];

export default function HomePage() {
  const content = usePageContent('home');
  const map = useMemo(() => new Map(content.sections.map((s) => [s.key, s])), [content.sections]);
  const slides = useMemo(() => content.sections.filter((s) => s.key.startsWith('slide-') && s.image), [content.sections]);
  // Until CMS data arrives (or if the API is unreachable) render the default order.
  const order = content.loaded ? content.sections.map((s) => s.key).filter((k) => k in SECTIONS) : DEFAULT_ORDER;

  return (
    <HomeContentContext.Provider value={map}>
      <Seo
        title="Golden Heart Trust"
        description="Golden Heart Trust is a Madurai-based NGO working alongside communities across Madurai to expand access to education, healthcare, food security, women's empowerment, child welfare and environmental care. Donate or volunteer today."
      />
      {/* undefined while the CMS is loading; [] (→ default slide) if it failed or has no slides. */}
      <Hero slides={content.loaded ? slides : content.loading ? undefined : NO_SLIDES} cta={map.get('hero')} />
      {order.map((key, i) => (
        <LazySection key={key} eager={i < 2}>
          <div data-section={key}>{SECTIONS[key]!()}</div>
        </LazySection>
      ))}
    </HomeContentContext.Provider>
  );
}

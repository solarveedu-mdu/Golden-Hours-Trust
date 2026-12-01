import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Compass, Eye, HeartHandshake, Leaf, Stethoscope, Target, Users, Utensils, BookOpen } from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { api } from '@/services/api';
import { useOrganization, useSiteName } from '@/context/OrganizationContext';
import { ButtonLink } from '@/components/ui/Button';
import { Img } from '@/components/ui/Img';
import { ImageReveal, ParallaxLayer, Reveal, Stagger, StaggerItem } from '@/components/ui/Motion';
import { CardGridSkeleton, EmptyState, ErrorState, SectionHeading } from '@/components/ui/Elements';
import { CauseCard, EventCard, ProjectCard } from '@/components/Cards';
import { GalleryGrid } from '@/components/GalleryGrid';
import { ImpactCounters } from '@/sections/ImpactCounters';
import { ABOUT_IMAGE, ABOUT_IMAGE_2, MISSION_IMAGE, VISION_IMAGE } from '@/assets/images';
import { cn } from '@/utils';
import { useHomeSection } from './homeContent';
import { RotatingBadge, TiltCard } from '@/components/ui/Effects';

// ───────── 2. Impact statistics ─────────

export function ImpactStatsSection() {
  const { org } = useOrganization();
  // Hidden until an admin marks the figures as verified.
  if (org && !org.settings.impact_stats?.verified) return null;
  return (
    <section id="impact" className="grain relative scroll-mt-20 overflow-hidden bg-forest py-20 sm:py-24" aria-label="Our impact in numbers">
      <div aria-hidden className="pointer-events-none absolute -right-24 top-0 h-72 w-72 rounded-full bg-gold/15 blur-3xl" />
      <div className="container-page relative">
        <ImpactCounters />
      </div>
    </section>
  );
}

// ───────── 3. About ─────────

export function AboutSection() {
  const { org } = useOrganization();
  const siteName = useSiteName();
  const c = useHomeSection('about');
  return (
    <section className="section overflow-hidden" aria-labelledby="about-heading">
      <div className="container-page grid items-center gap-16 lg:grid-cols-2 lg:gap-24">
        <div className="relative">
          <ImageReveal from="left" className="img-hover aspect-[4/5] rounded-[28px] shadow-lift">
            <Img src={c?.image || ABOUT_IMAGE} alt="A volunteer reading with children" variant="about" sizes="(min-width:1024px) 45vw, 100vw" className="h-full w-full object-cover" />
          </ImageReveal>
          <Reveal direction="left" delay={0.3} className="absolute -bottom-10 -right-4 hidden w-1/2 sm:block lg:-right-12">
            <div className="img-hover animate-float overflow-hidden rounded-[24px] border-8 border-ivory shadow-lift motion-reduce:animate-none">
              <Img src={ABOUT_IMAGE_2} alt="Hands joined together in unity" width={600} variant="team" delay={0.5} className="aspect-square w-full object-cover" />
            </div>
          </Reveal>
          <Reveal delay={0.4} className="absolute -left-4 top-8 hidden sm:block lg:-left-12">
            <RotatingBadge text="Compassion • Integrity • Community • Hope • " />
          </Reveal>
        </div>

        <div>
          <div id="about-heading">
            <SectionHeading align="left" eyebrow={c?.subtitle || `About ${siteName}`} title={c?.title || 'Compassion in action, rooted in community.'} />
          </div>
          <Reveal delay={0.1}>
            <p className="mt-6 text-lg leading-relaxed text-muted">{org?.about ?? `${siteName} brings together volunteers, donors and local communities to address everyday challenges faced by families in need.`}</p>
          </Reveal>
          <Stagger className="mt-10 grid gap-5 sm:grid-cols-2">
            <StaggerItem className="card p-6">
              <Target className="h-7 w-7 text-gold-deep" aria-hidden />
              <h3 className="mt-4 text-2xl font-semibold">Our Mission</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{org?.mission}</p>
            </StaggerItem>
            <StaggerItem className="card p-6">
              <Eye className="h-7 w-7 text-gold-deep" aria-hidden />
              <h3 className="mt-4 text-2xl font-semibold">Our Vision</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{org?.vision}</p>
            </StaggerItem>
          </Stagger>
          <Reveal delay={0.2}>
            <ButtonLink to={c?.ctaUrl || '/about'} variant="forest" className="mt-10" icon={<ArrowRight className="h-4 w-4" />}>
              {c?.ctaLabel || 'Read More About Us'}
            </ButtonLink>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

// ───────── 4. Causes ─────────

export function CausesSection() {
  const c = useHomeSection('causes');
  const { data, loading, error, refetch } = useApi('causes:featured', () => api.causes({ featured: true, limit: 6 }));
  return (
    <section className="section bg-cream/50" aria-labelledby="causes-heading">
      <div className="container-page">
        <div id="causes-heading">
          <SectionHeading
            eyebrow="Our Causes"
            title={c?.title || 'Where your kindness goes to work'}
            description={c?.subtitle || 'Six focus areas, one purpose — helping families move from hardship to hope with dignity.'}
          />
        </div>
        <div className="mt-16">
          {loading && !data ? (
            <CardGridSkeleton count={6} />
          ) : error ? (
            <ErrorState onRetry={refetch} />
          ) : (
            <Stagger className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {data?.map((c) => (
                <StaggerItem key={c.id} className="h-full">
                  <TiltCard className="group h-full rounded-3xl">
                    <CauseCard cause={c} />
                  </TiltCard>
                </StaggerItem>
              ))}
            </Stagger>
          )}
        </div>
        <Reveal className="mt-14 text-center">
          <ButtonLink to="/causes" variant="outline" icon={<ArrowRight className="h-4 w-4" />}>
            View All Causes
          </ButtonLink>
        </Reveal>
      </div>
    </section>
  );
}

// ───────── 5. Featured projects ─────────

export function FeaturedProjectsSection() {
  const c = useHomeSection('projects');
  const { data, loading, error, refetch } = useApi('projects:featured', () => api.projects({ featured: true, limit: 6 }));
  const [tab, setTab] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const shown = useMemo(() => (data ?? []).filter((p) => tab === 'ALL' || p.status === tab).slice(0, 3), [data, tab]);

  return (
    <section className="section" aria-labelledby="projects-heading">
      <div className="container-page">
        <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
          <div id="projects-heading">
            <SectionHeading align="left" eyebrow="Featured Projects" title={c?.title || 'Real work, on the ground'} description={c?.subtitle || undefined} />
          </div>
          <Reveal>
            <div role="tablist" aria-label="Filter projects" className="flex rounded-full bg-cream p-1.5">
              {(['ALL', 'ACTIVE', 'COMPLETED'] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={cn('relative rounded-full px-5 py-2.5 text-sm font-semibold transition-colors', tab === t ? 'text-white' : 'text-forest hover:text-gold-deep')}
                >
                  {tab === t && <motion.span layoutId="proj-tab" className="absolute inset-0 rounded-full bg-forest" transition={{ type: 'spring', bounce: 0.2, duration: 0.6 }} />}
                  <span className="relative">{t === 'ALL' ? 'All' : t === 'ACTIVE' ? 'Active' : 'Completed'}</span>
                </button>
              ))}
            </div>
          </Reveal>
        </div>
        <div className="mt-14">
          {loading && !data ? (
            <CardGridSkeleton />
          ) : error ? (
            <ErrorState onRetry={refetch} />
          ) : shown.length === 0 ? (
            <EmptyState title="No projects in this category yet" />
          ) : (
            <motion.div layout className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((p) => (
                <motion.div key={p.id} layout initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
                  <ProjectCard project={p} />
                </motion.div>
              ))}
            </motion.div>
          )}
        </div>
        <Reveal className="mt-14 text-center">
          <ButtonLink to="/projects" variant="outline" icon={<ArrowRight className="h-4 w-4" />}>
            Explore All Projects
          </ButtonLink>
        </Reveal>
      </div>
    </section>
  );
}

// ───────── 6. Mission & vision ─────────

export function MissionVisionSection() {
  const { org } = useOrganization();
  const c = useHomeSection('mission_vision');
  const blocks = [
    { icon: Compass, label: 'Our Mission', text: org?.mission, img: MISSION_IMAGE, alt: 'Friends embracing at sunset' },
    { icon: Eye, label: 'Our Vision', text: org?.vision, img: VISION_IMAGE, alt: 'Hands painted together forming a heart' },
  ];

  return (
    <section className="grain relative overflow-hidden bg-deep py-24 sm:py-32" aria-labelledby="mv-heading">
      <div className="container-page relative">
        <div id="mv-heading">
          <SectionHeading light eyebrow="Mission & Vision" title={c?.title || 'A future where every life is lived with dignity'} description={c?.subtitle || undefined} />
        </div>
        <div className="mt-20 grid gap-10 lg:grid-cols-2 lg:gap-14">
          {blocks.map((b, i) => (
            <Reveal key={b.label} delay={i * 0.15}>
              <article className={cn('group relative overflow-hidden rounded-[2rem] bg-forest/60 ring-1 ring-white/10', i === 1 && 'lg:mt-24')}>
                <div className="relative aspect-[16/11] overflow-hidden">
                  <ParallaxLayer strength={7}>
                    <Img src={b.img} alt={b.alt} variant="impact" delay={i * 0.15} sizes="(min-width:1024px) 45vw, 100vw" className="img-zoom h-full w-full object-cover" />
                  </ParallaxLayer>
                  <div className="absolute inset-0 bg-gradient-to-t from-forest via-forest/20 to-transparent" />
                </div>
                <div className="relative -mt-16 p-8 sm:p-10">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gold text-deep shadow-gold">
                    <b.icon className="h-6 w-6" aria-hidden />
                  </span>
                  <h3 className="mt-6 text-3xl font-semibold text-white sm:text-4xl">{b.label}</h3>
                  <p className="mt-4 text-lg leading-relaxed text-white/75">{b.text}</p>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ───────── 7. Impact highlights ─────────

const IMPACT_AREAS = [
  { icon: Users, title: 'Community Development', text: 'Strengthening local leadership and helping families access welfare schemes.', to: '/causes/community-development' },
  { icon: BookOpen, title: 'Education Initiatives', text: 'Learning centres, school kits and mentoring that keep children learning.', to: '/causes/education-for-everyone' },
  { icon: Stethoscope, title: 'Healthcare Support', text: 'Health camps, awareness and medicine support for those who need it most.', to: '/causes/healthcare-support' },
  { icon: Utensils, title: 'Food Distribution', text: 'Nutritious meals and ration kits so no family goes to bed hungry.', to: '/causes/food-for-everyone' },
  { icon: HeartHandshake, title: 'Social Welfare', text: 'Care for the elderly, women and children facing difficult circumstances.', to: '/causes/child-welfare' },
  { icon: Leaf, title: 'Environment', text: 'Tree planting, clean-ups and eco-clubs for greener neighbourhoods.', to: '/causes/environmental-protection' },
];

export function ImpactHighlightsSection() {
  const c = useHomeSection('impact_highlights');
  return (
    <section className="section" aria-labelledby="impact-heading">
      <div className="container-page">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr] lg:gap-20">
          <div className="lg:sticky lg:top-32 lg:self-start" id="impact-heading">
            <SectionHeading
              align="left"
              eyebrow="Our Impact"
              title={c?.title || 'Change you can see, measured honestly'}
              description={c?.subtitle || 'We report our work transparently. Detailed figures are published on our impact page once they have been verified.'}
            />
            <Reveal delay={0.2}>
              <ButtonLink to="/impact" variant="forest" className="mt-10" icon={<ArrowRight className="h-4 w-4" />}>
                See Our Impact
              </ButtonLink>
            </Reveal>
          </div>
          <Stagger className="grid gap-5 sm:grid-cols-2">
            {IMPACT_AREAS.map((a) => (
              <StaggerItem key={a.title}>
                <Link to={a.to} className="card group flex h-full flex-col p-8 transition-all duration-500 hover:-translate-y-1 hover:bg-forest hover:shadow-lift">
                  <span className="grid h-14 w-14 place-items-center rounded-2xl bg-cream text-gold-deep transition-colors duration-500 group-hover:bg-gold group-hover:text-deep">
                    <a.icon className="h-6 w-6" aria-hidden />
                  </span>
                  <h3 className="mt-6 text-2xl font-semibold transition-colors duration-500 group-hover:text-white">{a.title}</h3>
                  <p className="mt-3 flex-1 leading-relaxed text-muted transition-colors duration-500 group-hover:text-white/75">{a.text}</p>
                  <ArrowUpRight className="mt-6 h-5 w-5 text-forest transition-all duration-500 group-hover:translate-x-1 group-hover:text-gold" aria-hidden />
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  );
}

// ───────── 10. Upcoming events ─────────

export function UpcomingEventsSection() {
  const c = useHomeSection('events');
  const { data, loading, error, refetch } = useApi('events:upcoming:3', () => api.events({ when: 'upcoming', limit: 3 }));
  return (
    <section className="section bg-cream/50" aria-labelledby="events-heading">
      <div className="container-page">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div id="events-heading">
            <SectionHeading align="left" eyebrow="Upcoming Events" title={c?.title || 'Join us in person'} description={c?.subtitle || undefined} />
          </div>
          <Reveal>
            <ButtonLink to="/events" variant="outline" icon={<ArrowRight className="h-4 w-4" />}>
              All Events
            </ButtonLink>
          </Reveal>
        </div>
        <div className="mt-14">
          {loading && !data ? (
            <CardGridSkeleton />
          ) : error ? (
            <ErrorState onRetry={refetch} />
          ) : !data?.length ? (
            <EmptyState title="No upcoming events right now" message="New events are announced regularly — subscribe to our newsletter to hear first." />
          ) : (
            <Stagger className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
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
  );
}

// ───────── 11. Gallery preview ─────────

export function GalleryPreviewSection() {
  const c = useHomeSection('gallery');
  const { data, loading } = useApi('gallery:IMAGE', () => api.gallery({ type: 'IMAGE' }));
  const [cat, setCat] = useState('All');
  const categories = useMemo(() => ['All', ...new Set((data ?? []).map((g) => g.category))].slice(0, 6), [data]);
  const items = useMemo(() => (data ?? []).filter((g) => cat === 'All' || g.category === cat), [data, cat]);

  return (
    <section className="section" aria-labelledby="gallery-heading">
      <div className="container-page">
        <div id="gallery-heading">
          <SectionHeading eyebrow="Gallery" title={c?.title || 'Moments that move us'} description={c?.subtitle || undefined} />
        </div>
        <Reveal className="mt-10 flex flex-wrap justify-center gap-2">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              aria-pressed={cat === c}
              className={cn(
                'rounded-full px-5 py-2.5 text-sm font-semibold transition-all',
                cat === c ? 'bg-forest text-white shadow-soft' : 'bg-white text-forest ring-1 ring-forest/10 hover:ring-gold',
              )}
            >
              {c}
            </button>
          ))}
        </Reveal>
        <div className="mt-12">{loading && !data ? <CardGridSkeleton count={6} className="h-64" /> : <GalleryGrid items={items} layout="masonry" limit={6} />}</div>
        <Reveal className="mt-14 text-center">
          <ButtonLink to="/gallery" variant="outline" icon={<ArrowRight className="h-4 w-4" />}>
            View Full Gallery
          </ButtonLink>
        </Reveal>
      </div>
    </section>
  );
}

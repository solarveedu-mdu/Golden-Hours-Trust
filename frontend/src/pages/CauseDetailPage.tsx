import { useParams } from 'react-router-dom';
import { CheckCircle2, HandHeart, HeartHandshake, Sparkles } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { ProjectCard } from '@/components/Cards';
import { ButtonLink } from '@/components/ui/Button';
import { CauseIcon, EmptyState, ErrorState, Notice, SectionHeading, Skeleton } from '@/components/ui/Elements';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/Motion';
import { StoryCard } from '@/sections/Stories';
import { useApi } from '@/hooks/useApi';
import { api, ApiError } from '@/services/api';
import { CAUSES_HERO } from '@/assets/images';
import { formatINR } from '@/utils';
import NotFoundPage from './NotFoundPage';

const QUICK_AMOUNTS = [500, 1000, 2000];

export default function CauseDetailPage() {
  const { slug = '' } = useParams();
  const { data: cause, loading, error, refetch } = useApi(`cause:${slug}`, () => api.cause(slug));

  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />;

  return (
    <>
      {cause && <Seo title={cause.title} description={cause.shortDescription} image={cause.coverImage} type="article" />}
      <PageHero
        eyebrow={cause?.category ?? 'Our Causes'}
        title={cause?.title ?? 'Loading…'}
        description={cause?.shortDescription}
        image={cause?.coverImage ?? CAUSES_HERO}
        crumbs={[{ label: 'Our Causes', to: '/causes' }, { label: cause?.title ?? '…' }]}
      >
        <ButtonLink to={`/donate?cause=${slug}`} size="lg" icon={<HeartHandshake className="h-5 w-5" />}>
          Donate to this cause
        </ButtonLink>
      </PageHero>

      <section className="section">
        <div className="container-page">
          {loading && !cause ? (
            <Skeleton className="h-96" />
          ) : error ? (
            <ErrorState onRetry={refetch} />
          ) : cause ? (
            <div className="grid gap-14 lg:grid-cols-[1.6fr_1fr]">
              <div>
                <Reveal>
                  <span className="grid h-16 w-16 place-items-center rounded-2xl bg-forest text-gold">
                    <CauseIcon name={cause.icon} className="h-7 w-7" />
                  </span>
                  <h2 className="mt-8 text-4xl font-semibold sm:text-5xl">Why this matters</h2>
                  <p className="mt-6 text-lg leading-relaxed text-muted">{cause.description}</p>
                </Reveal>

                <div className="mt-14 grid gap-8 md:grid-cols-2">
                  <Reveal className="card p-8">
                    <h3 className="text-3xl font-semibold">Objectives</h3>
                    <ul className="mt-6 space-y-4">
                      {cause.objectives.map((o) => (
                        <li key={o} className="flex gap-3 leading-relaxed text-charcoal">
                          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-gold-deep" aria-hidden /> {o}
                        </li>
                      ))}
                    </ul>
                  </Reveal>
                  <Reveal className="card bg-forest p-8 text-white" delay={0.1}>
                    <h3 className="text-3xl font-semibold text-white">Activities</h3>
                    <ul className="mt-6 space-y-4">
                      {cause.activities.map((a) => (
                        <li key={a} className="flex gap-3 leading-relaxed text-white/85">
                          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden /> {a}
                        </li>
                      ))}
                    </ul>
                  </Reveal>
                </div>
              </div>

              {/* Donation sidebar */}
              <aside className="lg:sticky lg:top-32 lg:self-start">
                <Reveal direction="left" className="card overflow-hidden">
                  <div className="bg-forest p-8 text-white">
                    <HeartHandshake className="h-8 w-8 text-gold" aria-hidden />
                    <h3 className="mt-4 text-3xl font-semibold text-white">Support this cause</h3>
                    <p className="mt-2 text-white/75">Choose an amount to continue to our secure donation page.</p>
                  </div>
                  <div className="grid gap-3 p-8">
                    {QUICK_AMOUNTS.map((a) => (
                      <ButtonLink key={a} to={`/donate?cause=${cause.slug}&amount=${a}`} variant="outline" className="w-full justify-between">
                        {formatINR(a)}
                      </ButtonLink>
                    ))}
                    <ButtonLink to={`/donate?cause=${cause.slug}`} className="w-full">
                      Other amount
                    </ButtonLink>
                    <Notice className="mt-2 text-xs">Tax exemption applies only if the trust holds a valid approval. See our About page for details.</Notice>
                  </div>
                </Reveal>
                <Reveal direction="left" delay={0.1} className="mt-6">
                  <ButtonLink to="/volunteer" variant="ghost" className="w-full" icon={<HandHeart className="h-4 w-4" />}>
                    Prefer to volunteer?
                  </ButtonLink>
                </Reveal>
              </aside>
            </div>
          ) : null}
        </div>
      </section>

      {cause && (
        <section className="section bg-cream/50">
          <div className="container-page">
            <SectionHeading eyebrow="Related Projects" title={`Projects under ${cause.title}`} />
            <div className="mt-14">
              {cause.relatedProjects.length ? (
                <Stagger className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                  {cause.relatedProjects.map((p) => (
                    <StaggerItem key={p.id} className="h-full">
                      <ProjectCard project={p} />
                    </StaggerItem>
                  ))}
                </Stagger>
              ) : (
                <EmptyState title="Projects coming soon" message="New projects under this cause will be listed here." />
              )}
            </div>
            {cause.successStories.length > 0 && (
              <div className="mt-24">
                <SectionHeading eyebrow="Stories" title="Lives touched" />
                <Stagger className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                  {cause.successStories.map((s) => (
                    <StaggerItem key={s.id}>
                      <StoryCard story={s} />
                    </StaggerItem>
                  ))}
                </Stagger>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}

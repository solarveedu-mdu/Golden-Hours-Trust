import { Link, useParams } from 'react-router-dom';
import { CalendarDays, CalendarCheck, HeartHandshake, IndianRupee, MapPin, Tag, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { ProjectCard } from '@/components/Cards';
import { GalleryGrid } from '@/components/GalleryGrid';
import { ButtonLink } from '@/components/ui/Button';
import { ErrorState, ProgressBar, SectionHeading, Skeleton, StatusBadge } from '@/components/ui/Elements';
import { Reveal, Stagger, StaggerItem } from '@/components/ui/Motion';
import { useApi } from '@/hooks/useApi';
import { api, ApiError } from '@/services/api';
import { PROJECTS_HERO } from '@/assets/images';
import { formatDate, formatINR, formatNumber } from '@/utils';
import NotFoundPage from './NotFoundPage';

function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 border-b border-cream py-4 last:border-0">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cream text-gold-deep">{icon}</span>
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</dt>
        <dd className="mt-0.5 font-semibold text-forest">{children}</dd>
      </div>
    </div>
  );
}

export default function ProjectDetailPage() {
  const { slug = '' } = useParams();
  const { data: p, loading, error, refetch } = useApi(`project:${slug}`, () => api.project(slug));

  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />;

  return (
    <>
      {p && <Seo title={p.title} description={p.summary} image={p.image} type="article" />}
      <PageHero
        eyebrow={p?.cause?.title ?? 'Our Projects'}
        title={p?.title ?? 'Loading…'}
        description={p?.summary}
        image={p?.image ?? PROJECTS_HERO}
        crumbs={[{ label: 'Our Projects', to: '/projects' }, { label: p?.title ?? '…' }]}
      >
        {p && (
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={p.status} />
          </div>
        )}
      </PageHero>

      <section className="section">
        <div className="container-page">
          {loading && !p ? (
            <Skeleton className="h-96" />
          ) : error ? (
            <ErrorState onRetry={refetch} />
          ) : p ? (
            <div className="grid gap-14 lg:grid-cols-[1.6fr_1fr]">
              <div>
                <Reveal>
                  <h2 className="text-4xl font-semibold sm:text-5xl">About this project</h2>
                  <div className="prose-ght mt-6 text-lg leading-relaxed text-muted">
                    {p.description.split('\n\n').map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                  </div>
                </Reveal>
                {p.progress !== null && (
                  <Reveal className="card mt-12 p-8">
                    <ProgressBar value={p.progress} label="Project progress" />
                  </Reveal>
                )}
              </div>

              <aside className="lg:sticky lg:top-32 lg:self-start">
                <Reveal direction="left" className="card p-8">
                  <h3 className="text-2xl font-semibold">Project facts</h3>
                  <dl className="mt-4">
                    <Fact icon={<MapPin className="h-5 w-5" />} label="Location">
                      {p.location}
                    </Fact>
                    <Fact icon={<CalendarDays className="h-5 w-5" />} label="Start date">
                      {formatDate(p.startDate)}
                    </Fact>
                    <Fact icon={<CalendarCheck className="h-5 w-5" />} label="End date">
                      {p.endDate ? formatDate(p.endDate) : 'Ongoing'}
                    </Fact>
                    {p.budget !== null && (
                      <Fact icon={<IndianRupee className="h-5 w-5" />} label="Budget">
                        {formatINR(p.budget)}
                      </Fact>
                    )}
                    <Fact icon={<Users className="h-5 w-5" />} label="Beneficiaries">
                      {p.beneficiaries ? formatNumber(p.beneficiaries) : 'To be reported'}
                    </Fact>
                    {p.cause && (
                      <Fact icon={<Tag className="h-5 w-5" />} label="Cause">
                        <Link to={`/causes/${p.cause.slug}`} className="underline decoration-gold underline-offset-4 hover:text-gold-deep">
                          {p.cause.title}
                        </Link>
                      </Fact>
                    )}
                  </dl>
                  {p.status !== 'COMPLETED' && (
                    <ButtonLink to={`/donate${p.cause ? `?cause=${p.cause.slug}` : ''}`} className="mt-6 w-full" icon={<HeartHandshake className="h-4 w-4" />}>
                      Support this project
                    </ButtonLink>
                  )}
                </Reveal>
              </aside>
            </div>
          ) : null}
        </div>
      </section>

      {p && p.gallery.length > 0 && (
        <section className="section bg-cream/50">
          <div className="container-page">
            <SectionHeading eyebrow="Project Gallery" title="Moments from the field" />
            <div className="mt-12">
              <GalleryGrid items={p.gallery} layout="grid" />
            </div>
          </div>
        </section>
      )}

      {p && p.related.length > 0 && (
        <section className="section">
          <div className="container-page">
            <SectionHeading eyebrow="More Projects" title="You may also like" />
            <Stagger className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {p.related.map((r) => (
                <StaggerItem key={r.id} className="h-full">
                  <ProjectCard project={r} />
                </StaggerItem>
              ))}
            </Stagger>
          </div>
        </section>
      )}
    </>
  );
}

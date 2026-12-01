import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { ProjectCard } from '@/components/Cards';
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/ui/Elements';
import { Reveal } from '@/components/ui/Motion';
import { useApi } from '@/hooks/useApi';
import { api } from '@/services/api';
import { VolunteerCTA } from '@/sections/CallToActions';
import { PROJECTS_HERO } from '@/assets/images';
import { cn } from '@/utils';
import type { ProjectStatus } from '@/types';

const TABS: { key: 'ALL' | ProjectStatus; label: string }[] = [
  { key: 'ALL', label: 'All Projects' },
  { key: 'ACTIVE', label: 'Active' },
  { key: 'UPCOMING', label: 'Upcoming' },
  { key: 'COMPLETED', label: 'Completed' },
];

export default function ProjectsPage() {
  const [params, setParams] = useSearchParams();
  const status = (params.get('status')?.toUpperCase() ?? 'ALL') as 'ALL' | ProjectStatus;
  const { data, loading, error, refetch } = useApi('projects:all', () => api.projects());

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: data?.length ?? 0 };
    for (const p of data ?? []) c[p.status] = (c[p.status] ?? 0) + 1;
    return c;
  }, [data]);
  const shown = useMemo(() => (data ?? []).filter((p) => status === 'ALL' || p.status === status), [data, status]);

  return (
    <>
      <Seo
        title="Our Projects"
        description="See Golden Heart Trust's active, upcoming and completed projects across Madurai — where they are, who they serve and how they are progressing."
      />
      <PageHero
        cms="projects"
        eyebrow="Our Projects"
        title="From intention to impact."
        description="Every project is planned with Madurai communities, delivered with care and reported transparently."
        image={PROJECTS_HERO}
        imageAlt="Volunteers sorting boxes of supplies"
        crumbs={[{ label: 'Our Projects' }]}
      />

      <section className="section">
        <div className="container-page">
          <Reveal>
            <div role="tablist" aria-label="Filter projects by status" className="mx-auto flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-white p-1.5 shadow-soft ring-1 ring-forest/5">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={status === t.key}
                  onClick={() => setParams(t.key === 'ALL' ? {} : { status: t.key.toLowerCase() }, { replace: true })}
                  className={cn('relative shrink-0 rounded-full px-5 py-3 text-sm font-semibold transition-colors', status === t.key ? 'text-white' : 'text-forest hover:text-gold-deep')}
                >
                  {status === t.key && <motion.span layoutId="proj-status" className="absolute inset-0 rounded-full bg-forest" transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }} />}
                  <span className="relative">
                    {t.label}
                    {data && <span className={cn('ml-2 text-xs', status === t.key ? 'text-gold' : 'text-muted')}>{counts[t.key] ?? 0}</span>}
                  </span>
                </button>
              ))}
            </div>
          </Reveal>

          <div className="mt-14">
            {loading && !data ? (
              <CardGridSkeleton count={6} />
            ) : error ? (
              <ErrorState onRetry={refetch} />
            ) : shown.length === 0 ? (
              <EmptyState title="No projects here yet" message="Check back soon — new projects are added as they begin." />
            ) : (
              <motion.div layout className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                <AnimatePresence mode="popLayout">
                  {shown.map((p) => (
                    <motion.div
                      key={p.id}
                      layout
                      initial={{ opacity: 0, y: 24 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <ProjectCard project={p} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        </div>
      </section>
      <VolunteerCTA />
    </>
  );
}

import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { CauseCard } from '@/components/Cards';
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/ui/Elements';
import { Reveal } from '@/components/ui/Motion';
import { useApi } from '@/hooks/useApi';
import { useDebounced } from '@/hooks';
import { api } from '@/services/api';
import { DonationCTA } from '@/sections/CallToActions';
import { CAUSES_HERO } from '@/assets/images';
import { cn } from '@/utils';

export default function CausesPage() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') ?? 'All';
  const search = params.get('q') ?? '';
  const debounced = useDebounced(search.trim().toLowerCase(), 200);

  // Fetch all causes once; filter client-side for instant feedback.
  const { data, loading, error, refetch } = useApi('causes:all', () => api.causes());
  const categories = useMemo(() => ['All', ...new Set((data ?? []).map((c) => c.category))], [data]);
  const filtered = useMemo(
    () =>
      (data ?? []).filter(
        (c) =>
          (category === 'All' || c.category === category) &&
          (!debounced || `${c.title} ${c.shortDescription} ${c.category}`.toLowerCase().includes(debounced)),
      ),
    [data, category, debounced],
  );

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'All') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  return (
    <>
      <Seo
        title="Our Causes"
        description="Explore the causes Golden Heart Trust supports across Madurai — education, healthcare, food distribution, women's empowerment, child welfare, environmental protection and community development."
      />
      <PageHero
        cms="causes"
        eyebrow="Our Causes"
        title="Choose a cause close to your heart."
        description="Each cause is a commitment to the people and communities of Madurai. Learn what we do, why it matters and how you can help."
        image={CAUSES_HERO}
        imageAlt="Smiling children standing together"
        crumbs={[{ label: 'Our Causes' }]}
      />

      <section className="section">
        <div className="container-page">
          <Reveal>
            <div className="card flex flex-col gap-5 p-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative lg:w-96">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
                <label htmlFor="cause-search" className="sr-only">
                  Search causes
                </label>
                <input
                  id="cause-search"
                  type="search"
                  value={search}
                  onChange={(e) => update('q', e.target.value)}
                  placeholder="Search causes…"
                  className="min-h-12 w-full rounded-full border border-forest/10 bg-ivory pl-12 pr-10 outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/20"
                />
                {search && (
                  <button onClick={() => update('q', '')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:text-forest" aria-label="Clear search">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:flex-wrap lg:justify-end lg:overflow-visible" role="group" aria-label="Filter by category">
                {categories.map((c) => (
                  <button
                    key={c}
                    onClick={() => update('category', c)}
                    aria-pressed={category === c}
                    className={cn(
                      'relative shrink-0 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors',
                      category === c ? 'text-white' : 'text-forest hover:bg-cream',
                    )}
                  >
                    {category === c && <motion.span layoutId="cause-cat" className="absolute inset-0 rounded-full bg-forest" transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }} />}
                    <span className="relative">{c}</span>
                  </button>
                ))}
              </div>
            </div>
          </Reveal>

          <p className="mt-8 text-sm text-muted" aria-live="polite">
            {data && `${filtered.length} ${filtered.length === 1 ? 'cause' : 'causes'} found`}
          </p>

          <div className="mt-6">
            {loading && !data ? (
              <CardGridSkeleton count={6} />
            ) : error ? (
              <ErrorState onRetry={refetch} />
            ) : filtered.length === 0 ? (
              <EmptyState title="No causes match your search" message="Try a different keyword or category." />
            ) : (
              <motion.div layout className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                <AnimatePresence mode="popLayout">
                  {filtered.map((c) => (
                    <motion.div
                      key={c.id}
                      layout
                      initial={{ opacity: 0, y: 24, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <CauseCard cause={c} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        </div>
      </section>
      <DonationCTA />
    </>
  );
}

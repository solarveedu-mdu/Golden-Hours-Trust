import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Grid3x3, Image as ImageIcon, LayoutDashboard, Video } from 'lucide-react';
import { Seo } from '@/components/ui/Seo';
import { PageHero } from '@/components/PageHero';
import { GalleryGrid } from '@/components/GalleryGrid';
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/ui/Elements';
import { Reveal } from '@/components/ui/Motion';
import { useApi } from '@/hooks/useApi';
import { api } from '@/services/api';
import { GALLERY_HERO } from '@/assets/images';
import { cn } from '@/utils';

type MediaTab = 'IMAGE' | 'VIDEO';

export default function GalleryPage() {
  const { data, loading, error, refetch } = useApi('gallery:all', () => api.gallery());
  const [tab, setTab] = useState<MediaTab>('IMAGE');
  const [category, setCategory] = useState('All');
  const [layout, setLayout] = useState<'masonry' | 'grid'>('masonry');

  const ofType = useMemo(() => (data ?? []).filter((g) => g.type === tab), [data, tab]);
  const categories = useMemo(() => ['All', ...new Set(ofType.map((g) => g.category))], [ofType]);
  const items = useMemo(() => ofType.filter((g) => category === 'All' || g.category === category), [ofType, category]);

  return (
    <>
      <Seo title="Gallery" description="Photos and videos from Golden Heart Trust's programmes, events and volunteer activities across Madurai." />
      <PageHero
        cms="gallery"
        eyebrow="Gallery"
        title="Moments of hope, captured."
        description="A glimpse into our programmes and events across Madurai, and the people who make them possible."
        image={GALLERY_HERO}
        imageAlt="A group of young people sitting together"
        crumbs={[{ label: 'Gallery' }]}
        compact
      />

      <section className="section">
        <div className="container-page">
          <Reveal>
            <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div role="tablist" aria-label="Media type" className="flex w-fit rounded-full bg-white p-1.5 shadow-soft ring-1 ring-forest/5">
                {(
                  [
                    { k: 'IMAGE', label: 'Photos', icon: ImageIcon },
                    { k: 'VIDEO', label: 'Videos', icon: Video },
                  ] as const
                ).map(({ k, label, icon: Icon }) => (
                  <button
                    key={k}
                    role="tab"
                    aria-selected={tab === k}
                    onClick={() => {
                      setTab(k);
                      setCategory('All');
                    }}
                    className={cn('relative inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold', tab === k ? 'text-white' : 'text-forest')}
                  >
                    {tab === k && <motion.span layoutId="media-tab" className="absolute inset-0 rounded-full bg-forest" transition={{ type: 'spring', bounce: 0.2, duration: 0.5 }} />}
                    <Icon className="relative h-4 w-4" aria-hidden />
                    <span className="relative">{label}</span>
                  </button>
                ))}
              </div>
              {tab === 'IMAGE' && (
                <div className="flex items-center gap-2" role="group" aria-label="Layout">
                  {(
                    [
                      { k: 'masonry', icon: LayoutDashboard, label: 'Masonry layout' },
                      { k: 'grid', icon: Grid3x3, label: 'Grid layout' },
                    ] as const
                  ).map(({ k, icon: Icon, label }) => (
                    <button
                      key={k}
                      onClick={() => setLayout(k)}
                      aria-pressed={layout === k}
                      aria-label={label}
                      className={cn('grid h-11 w-11 place-items-center rounded-full transition', layout === k ? 'bg-gold text-deep' : 'bg-white text-forest ring-1 ring-forest/10 hover:ring-gold')}
                    >
                      <Icon className="h-5 w-5" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  aria-pressed={category === c}
                  className={cn(
                    'rounded-full px-5 py-2.5 text-sm font-semibold transition-all',
                    category === c ? 'bg-forest text-white shadow-soft' : 'bg-white text-forest ring-1 ring-forest/10 hover:ring-gold',
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </Reveal>

          <div className="mt-12">
            {loading && !data ? (
              <CardGridSkeleton count={6} className="h-72" />
            ) : error ? (
              <ErrorState onRetry={refetch} />
            ) : items.length === 0 ? (
              <EmptyState title={tab === 'VIDEO' ? 'Videos coming soon' : 'No photos in this category yet'} icon={tab === 'VIDEO' ? Video : ImageIcon} />
            ) : (
              <GalleryGrid key={`${tab}-${layout}`} items={items} layout={tab === 'VIDEO' ? 'grid' : layout} />
            )}
          </div>
        </div>
      </section>
    </>
  );
}

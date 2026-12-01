import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Maximize2, Play } from 'lucide-react';
import { Lightbox } from './Lightbox';
import { Img } from './ui/Img';
import { cn } from '@/utils';
import type { GalleryItem } from '@/types';

/** Filterable masonry/grid gallery with animated layout changes and lightbox preview. */
export function GalleryGrid({ items, layout = 'masonry', limit }: { items: GalleryItem[]; layout?: 'masonry' | 'grid'; limit?: number }) {
  const [index, setIndex] = useState<number | null>(null);
  const shown = limit ? items.slice(0, limit) : items;

  return (
    <>
      <motion.ul layout className={cn(layout === 'masonry' ? 'columns-1 gap-5 sm:columns-2 lg:columns-3 [&>li]:mb-5' : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3')}>
        <AnimatePresence mode="popLayout">
          {shown.map((item, i) => (
            <motion.li
              key={item.id}
              layout
              // Staggered masonry entrance: tiles rise column by column as they scroll in (once).
              initial={{ opacity: 0, y: 48 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '0px 0px -8% 0px' }}
              exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.35 } }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: (i % 3) * 0.12 }}
              className="break-inside-avoid"
            >
              <button
                type="button"
                onClick={() => setIndex(i)}
                className="shine group relative block w-full overflow-hidden rounded-3xl bg-cream text-left shadow-soft"
                aria-label={`${item.category} ${item.title} — open ${item.type === 'VIDEO' ? 'video' : 'image'}`}
              >
                <Img
                  src={item.thumbnailUrl ?? item.url}
                  alt={item.alt}
                  width={800}
                  variant="gallery"
                  delay={(i % 3) * 0.12 + 0.15}
                  maxWidth={1080}
                  sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
                  className={cn(
                    'img-zoom w-full object-cover',
                    layout === 'grid' ? 'aspect-[4/3]' : i % 3 === 1 ? 'aspect-[3/4]' : 'aspect-[4/3]',
                  )}
                />
                <span className="absolute inset-0 bg-gradient-to-t from-deep/80 via-deep/10 to-transparent opacity-70 transition-opacity duration-500 group-hover:opacity-100" />
                {item.type === 'VIDEO' && (
                  <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-forest shadow-lift transition-transform group-hover:scale-110">
                    <Play className="ml-1 h-6 w-6" aria-hidden />
                  </span>
                )}
                <span className="absolute right-4 top-4 grid h-10 w-10 translate-y-2 place-items-center rounded-full bg-white/90 text-forest opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                  <Maximize2 className="h-4 w-4" aria-hidden />
                </span>
                <span className="absolute inset-x-0 bottom-0 translate-y-2 p-5 transition-transform duration-500 group-hover:translate-y-0">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.2em] text-gold">{item.category}</span>
                  <span className="mt-1 block font-display text-xl text-white">{item.title}</span>
                </span>
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
      <Lightbox items={shown} index={index} onClose={() => setIndex(null)} onIndexChange={setIndex} />
    </>
  );
}

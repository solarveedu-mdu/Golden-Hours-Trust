import { useRef, type ReactNode } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Breadcrumbs, type Crumb } from './ui/Breadcrumbs';
import { CinematicImage, TextReveal, EASE } from './ui/Motion';
import { cn } from '@/utils';
import { usePageContent } from '@/hooks/usePageContent';

/** Cinematic inner-page header with parallax background image. */
export function PageHero({
  title,
  eyebrow,
  description,
  image,
  imageAlt = '',
  crumbs,
  children,
  compact = false,
  cms,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  image: string;
  imageAlt?: string;
  crumbs: Crumb[];
  children?: ReactNode;
  compact?: boolean;
  /** CMS page key — when set, the header text/image can be edited in Admin → Website CMS. */
  cms?: string;
}) {
  const page = usePageContent(cms ?? null);
  const content = page.get('hero');
  // Hold the image until the CMS answers, so the default photo never flashes before the CMS one.
  const waiting = Boolean(cms) && !page.loaded && page.loading;
  if (cms && content) {
    title = content.title || title;
    description = content.subtitle || description;
    image = content.image || image;
    eyebrow = content.body || eyebrow;
  }
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0.3]);

  return (
    <section ref={ref} className={cn('grain relative isolate flex items-end overflow-hidden bg-deep', compact ? 'min-h-[52vh]' : 'min-h-[68vh]')}>
      <CinematicImage key={waiting ? 'waiting' : image} src={waiting ? null : image} alt={imageAlt} className="-z-10" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-deep via-deep/70 to-deep/30" aria-hidden />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-deep/70 to-transparent" aria-hidden />

      <motion.div style={{ opacity }} className="container-page pb-14 pt-header sm:pb-20">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
          <Breadcrumbs items={crumbs} />
        </motion.div>
        {eyebrow && (
          <motion.span
            className="eyebrow eyebrow-light mt-8"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.15, ease: EASE }}
          >
            {eyebrow}
          </motion.span>
        )}
        <TextReveal key={title} as="h1" text={title} animateOnMount delay={0.2} accent="text-gold-sheen" className="mt-4 max-w-4xl text-page font-semibold text-white" />
        {description && (
          <motion.p
            className="mt-6 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.5, ease: EASE }}
          >
            {description}
          </motion.p>
        )}
        {children && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.65, ease: EASE }} className="mt-8">
            {children}
          </motion.div>
        )}
      </motion.div>
    </section>
  );
}

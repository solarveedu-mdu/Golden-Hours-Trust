import { useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useTransform, type Variants } from 'framer-motion';
import { useIsMobile } from '@/hooks';
import { Img } from './Img';
import { cn, releaseInstantHero, rememberHeroImage, takeInstantHero } from '@/utils';

export const EASE = [0.22, 1, 0.36, 1] as const;
const VIEWPORT = { once: true, margin: '-80px 0px' } as const;

type Direction = 'up' | 'down' | 'left' | 'right' | 'none';
const offset = (d: Direction, n = 28) =>
  ({ up: { y: n }, down: { y: -n }, left: { x: n }, right: { x: -n }, none: {} })[d];

/** Scroll-triggered fade/slide-in for any block. */
export function Reveal({
  children,
  className,
  delay = 0,
  direction = 'up',
  as = 'div',
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  direction?: Direction;
  as?: 'div' | 'section' | 'li' | 'article' | 'span';
}) {
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={{ opacity: 0, ...offset(direction) }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.9, ease: EASE, delay }}
    >
      {children}
    </Comp>
  );
}

const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.05 } },
};
export const staggerChild: Variants = {
  hidden: { opacity: 0, y: 32 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE } },
};

/** Container whose <StaggerItem> children animate in one after another. */
export function Stagger({ children, className, as = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'ul' }) {
  const Comp = motion[as];
  return (
    <Comp className={className} variants={staggerParent} initial="hidden" whileInView="show" viewport={VIEWPORT}>
      {children}
    </Comp>
  );
}

export function StaggerItem({ children, className, as = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'li' | 'article' }) {
  const Comp = motion[as];
  return (
    <Comp className={className} variants={staggerChild}>
      {children}
    </Comp>
  );
}

/** Word-by-word masked text reveal for headlines. */
export function TextReveal({
  text,
  className,
  delay = 0,
  as = 'h2',
  animateOnMount = false,
  accent,
}: {
  text: string;
  className?: string;
  delay?: number;
  as?: 'h1' | 'h2' | 'h3' | 'p';
  animateOnMount?: boolean;
  /** Class for the final word (signature italic accent), e.g. 'text-gold-sheen' or 'text-emerald'. */
  accent?: string;
}) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  const words = text.split(' ');
  const trigger = animateOnMount ? { animate: 'show' } : { whileInView: 'show', viewport: VIEWPORT };
  return (
    <Comp className={className} initial="hidden" {...trigger} aria-label={text} variants={{ show: { transition: { staggerChildren: 0.06, delayChildren: delay } } }}>
      {words.map((w, i) => (
        <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.12em] align-bottom">
          <motion.span
            className={accent && i === words.length - 1 ? `accent-word inline-block pr-[0.06em] ${accent}` : 'inline-block'}
            variants={{
              hidden: reduce ? { opacity: 0 } : { y: '110%', rotate: 2 },
              show: { y: '0%', rotate: 0, opacity: 1, transition: { duration: 0.9, ease: EASE } },
            }}
          >
            {w}
            {i < words.length - 1 ? ' ' : ''}
          </motion.span>
        </span>
      ))}
    </Comp>
  );
}

/**
 * ImageReveal — frame that slides in from the side when it enters the viewport, then drifts gently
 * with scroll (desktop only). Pair with an `<Img variant="about">` inside for the clip wipe.
 * `float` adds a slow idle bob for secondary/accent photos.
 */
export function ImageReveal({
  children,
  className,
  from = 'left',
  strength = 8,
  float = false,
}: {
  children: ReactNode;
  className?: string;
  from?: 'left' | 'right' | 'up';
  strength?: number;
  float?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const mobile = useIsMobile();
  const still = Boolean(reduce) || mobile;
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${strength}%`, `${strength}%`]);
  const enter = from === 'up' ? { y: 50 } : { x: from === 'left' ? -60 : 60 };
  return (
    <motion.div
      ref={ref}
      className={cn('relative overflow-hidden', float && !still && 'animate-float', className)}
      initial={reduce ? { opacity: 0 } : { opacity: 0, ...(mobile ? { y: 24 } : enter) }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: mobile ? 0.7 : 1.1, ease: EASE }}
    >
      {/* Oversized track (not a zoom) so the parallax drift never exposes the frame edges. */}
      <motion.div style={still ? undefined : { y }} className={cn('absolute inset-x-0', still ? 'inset-y-0' : '-inset-y-[12%]')}>
        {children}
      </motion.div>
    </motion.div>
  );
}

/**
 * ParallaxImage — the image drifts inside a fixed frame while the page scrolls.
 * Disabled on phones and for reduced-motion users. Use inside a relatively-positioned box.
 */
export function ParallaxLayer({ children, strength = 8, className }: { children: ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const mobile = useIsMobile();
  const still = Boolean(reduce) || mobile;
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${strength}%`, `${strength}%`]);
  return (
    <div ref={ref} className={cn('absolute inset-0 overflow-hidden', className)}>
      <motion.div style={still ? undefined : { y }} className={cn('absolute inset-x-0', still ? 'inset-y-0' : '-inset-y-[12%]')}>
        {children}
      </motion.div>
    </div>
  );
}
export const ParallaxImage = ParallaxLayer;

/**
 * HoverZoomImage — frame whose image zooms to 1.06 and lifts slightly on hover,
 * with a soft overlay and optional caption reveal.
 */
export function HoverZoomImage({ children, caption, className }: { children: ReactNode; caption?: ReactNode; className?: string }) {
  return (
    <div className={cn('group/hz img-hover relative overflow-hidden', className)}>
      {children}
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-deep/60 to-transparent opacity-0 transition-opacity duration-500 group-hover/hz:opacity-100" />
      {caption && (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-3 p-5 text-white opacity-0 transition-all duration-500 group-hover/hz:translate-y-0 group-hover/hz:opacity-100">
          {caption}
        </span>
      )}
    </div>
  );
}

/**
 * CinematicImage — full-bleed banner image (page headers): slow Ken Burns settle that starts only
 * once the image has loaded, a dark veil that lifts in sync, and scroll parallax on desktop.
 */
export function CinematicImage({ src, alt, className }: { src: string | null | undefined; alt: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const mobile = useIsMobile();
  // If index.html already painted this photo from the cache on refresh, keep it exactly as it is:
  // no dark veil and no zoom animation (which made the photo jump).
  const [instant] = useState(() => takeInstantHero());
  const [ready, setReady] = useState(instant);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['0%', '22%']);
  return (
    <div ref={ref} data-hero-photo className={cn('absolute inset-0 overflow-hidden', className)}>
      <motion.div style={reduce || mobile ? undefined : { y }} className="absolute inset-0">
        <div className={cn('h-full w-full', ready && !reduce && !instant && 'animate-kenburns')}>
          {src && <Img src={src} alt={alt} priority className="h-full w-full object-cover" onReady={() => {
                setReady(true);
                rememberHeroImage(ref.current?.querySelector('img')?.currentSrc, ref.current?.offsetHeight);
                releaseInstantHero();
              }}
            />}
        </div>
      </motion.div>
      {/* Veil lifts as the image arrives, so it never pops in. */}
      <div aria-hidden className={cn('pointer-events-none absolute inset-0 bg-deep transition-opacity duration-300 ease-out', ready || !src ? 'opacity-0' : 'opacity-100')} />
    </div>
  );
}

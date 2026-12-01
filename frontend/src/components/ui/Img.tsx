import { useEffect, useRef, useState, type CSSProperties, type ImgHTMLAttributes } from 'react';
import { useReducedMotion } from 'framer-motion';
import { cn, imageSrcSet, imageUrl } from '@/utils';

/**
 * Per-section entrance effects. Every image category gets its own motion signature:
 * - `about`     — side-to-side clip wipe with a gentle settle (About photos, founder)
 * - `cause`     — framed inset reveal + scale-down (cause cards)
 * - `project`   — diagonal mask unfolding from the bottom-left corner + scale (project cards)
 * - `event`     — slide-up curtain (event cards)
 * - `impact`    — cinematic fade + slow scale (impact areas, mission/vision)
 * - `gallery`   — soft fade + scale (gallery tiles; the tile itself does the staggered rise)
 * - `story`     — slanted soft mask sweep (success stories, testimonials)
 * - `volunteer` — horizontal reveal from the right (volunteer / donate bands)
 * - `team`      — circular iris opening (team members)
 * - `fade`      — plain soft fade
 */
export type ImageEffect = 'about' | 'cause' | 'project' | 'event' | 'impact' | 'gallery' | 'story' | 'volunteer' | 'team' | 'fade';
/** Legacy names kept working. */
type LegacyVariant = 'curtain' | 'unfold' | 'iris';

interface Props extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt'> {
  src: string | null | undefined;
  /** Required: describe the image for screen readers and search engines. Use "" for decorative images. */
  alt: string;
  /** Rendered width hint used for the default `src`. */
  width?: number;
  maxWidth?: number;
  /** Above-the-fold images: load eagerly and skip the entrance animation. */
  priority?: boolean;
  /** Scroll entrance. On by default for non-priority images. */
  reveal?: boolean;
  /** Entrance effect (see ImageEffect). */
  variant?: ImageEffect | LegacyVariant;
  /** Extra entrance delay in seconds (use for staggered grids). */
  delay?: number;
  /** Called once the image has loaded (used to sync text / overlays with the image). */
  onReady?: () => void;
}

interface Preset {
  hidden: CSSProperties;
  shown: CSSProperties;
  duration: number;
}

const NONE = 'translate3d(0,0,0) scale(1)';

// Hidden → shown. Each clip pair uses the same shape function so the browser can interpolate.
// Only clip-path / opacity / transform animate — no layout properties, no heavy filters.
const PRESETS: Record<ImageEffect, Preset> = {
  about: {
    hidden: { clipPath: 'inset(0% 100% 0% 0%)', transform: 'translate3d(-4%,0,0) scale(1.12)' },
    shown: { clipPath: 'inset(0% 0% 0% 0%)', transform: NONE },
    duration: 1.35,
  },
  cause: {
    hidden: { clipPath: 'inset(10% 10% 10% 10% round 28px)', transform: 'translate3d(0,0,0) scale(1.22)', opacity: 0 },
    shown: { clipPath: 'inset(0% 0% 0% 0% round 0px)', transform: NONE, opacity: 1 },
    duration: 1.15,
  },
  project: {
    hidden: { clipPath: 'polygon(0% 100%, 0% 100%, 0% 100%, 0% 100%)', transform: 'translate3d(0,6%,0) scale(1.14)' },
    shown: { clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', transform: NONE },
    duration: 1.25,
  },
  event: {
    hidden: { clipPath: 'inset(100% 0% 0% 0%)', transform: 'translate3d(0,14%,0) scale(1.06)' },
    shown: { clipPath: 'inset(0% 0% 0% 0%)', transform: NONE },
    duration: 1.1,
  },
  impact: {
    hidden: { opacity: 0, transform: 'translate3d(0,0,0) scale(1.25)' },
    shown: { opacity: 1, transform: NONE },
    duration: 1.7,
  },
  gallery: {
    hidden: { opacity: 0, transform: 'translate3d(0,0,0) scale(1.1)' },
    shown: { opacity: 1, transform: NONE },
    duration: 1,
  },
  story: {
    hidden: { opacity: 0, clipPath: 'polygon(0% 0%, 0% 0%, -30% 100%, -30% 100%)', transform: 'translate3d(0,0,0) scale(1.08)' },
    shown: { opacity: 1, clipPath: 'polygon(0% 0%, 130% 0%, 100% 100%, -30% 100%)', transform: NONE },
    duration: 1.5,
  },
  volunteer: {
    hidden: { clipPath: 'inset(0% 0% 0% 100%)', transform: 'translate3d(6%,0,0) scale(1.08)' },
    shown: { clipPath: 'inset(0% 0% 0% 0%)', transform: NONE },
    duration: 1.4,
  },
  team: {
    hidden: { clipPath: 'circle(0% at 50% 50%)', transform: 'translate3d(0,0,0) scale(1.3)' },
    shown: { clipPath: 'circle(75% at 50% 50%)', transform: NONE },
    duration: 1.2,
  },
  fade: {
    hidden: { opacity: 0, transform: 'translate3d(0,0,0) scale(1.04)' },
    shown: { opacity: 1, transform: NONE },
    duration: 0.9,
  },
};

const LEGACY: Record<LegacyVariant, ImageEffect> = { curtain: 'event', unfold: 'project', iris: 'team' };

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

const isSmallScreen = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;

/** One-shot "has entered the viewport" flag for an element's parent (unaffected by the element's own clip-path). */
function useParentInView(ref: React.RefObject<HTMLElement | null>, rootMargin: string, enabled: boolean, src?: string | null) {
  const [hit, setHit] = useState(!enabled);
  useEffect(() => {
    if (!enabled || hit) return;
    const target = ref.current?.parentElement;
    if (!target || !('IntersectionObserver' in window)) {
      setHit(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        // Also count frames the visitor has already scrolled past (e.g. content that mounted
        // after a fast scroll), so nothing stays hidden above the viewport.
        if (entries.some((e) => e.isIntersecting || e.boundingClientRect.bottom < 0)) {
          setHit(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(target);
    return () => io.disconnect();
  }, [ref, rootMargin, enabled, hit, src]);
  return hit;
}

/**
 * AnimatedImage — responsive, lazy-loaded image with a section-specific scroll entrance.
 * The entrance runs once, and only after the image has loaded AND entered the viewport.
 * Entrance uses the `transform` property; Tailwind hover utilities (`scale-*`, `translate-*`)
 * use the separate `scale` / `translate` properties, so hover zoom composes with it.
 * Phones get a shorter, lighter version; reduced-motion users get a plain fade.
 * Missing or broken images render a neutral brand-coloured panel instead.
 */
export function Img({
  src,
  alt,
  width = 1080,
  maxWidth = 1920,
  priority,
  reveal = true,
  variant = 'fade',
  delay = 0,
  onReady,
  className,
  sizes = '100vw',
  style,
  ...rest
}: Props) {
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const reduce = useReducedMotion();
  const animate = reveal && !priority;
  // A fully clipped image never counts as "in view", so observe its parent frame.
  // `near` also starts the download ourselves (native lazy-loading skips clipped images too).
  const near = useParentInView(ref, '400px 0px 400px 0px', animate, src);
  const inView = useParentInView(ref, '0px 0px -10% 0px', animate, src);

  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  useEffect(() => {
    if (loaded) readyRef.current?.();
  }, [loaded]);

  // Cached images can finish loading before React attaches onLoad.
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) setLoaded(true);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={cn('bg-gradient-to-br from-forest-600 via-forest to-deep', className)}
      />
    );
  }

  const shown = !animate || (loaded && inView);
  let motionStyle: CSSProperties = {};
  if (animate) {
    if (reduce) {
      motionStyle = { opacity: shown ? 1 : 0, transition: 'opacity 0.5s ease' };
    } else {
      const effect = variant in LEGACY ? LEGACY[variant as LegacyVariant] : (variant as ImageEffect);
      const p = PRESETS[effect];
      const mobile = isSmallScreen();
      const dur = mobile ? p.duration * 0.75 : p.duration;
      const d = shown ? delay : 0;
      motionStyle = {
        ...(shown ? p.shown : p.hidden),
        // Hover utilities (scale / translate) keep their own smooth timing.
        transition: [
          `clip-path ${dur}s ${EASE} ${d}s`,
          `opacity ${Math.min(dur, 0.9)}s ${EASE} ${d}s`,
          `transform ${dur + 0.2}s ${EASE} ${d}s`,
          `scale 0.9s ${EASE}`,
          `translate 0.9s ${EASE}`,
        ].join(', '),
        willChange: shown ? undefined : 'transform, clip-path, opacity',
      };
    }
  }

  return (
    <img
      {...rest}
      ref={ref}
      src={imageUrl(src, width)}
      srcSet={imageSrcSet(src, maxWidth)}
      sizes={sizes}
      alt={alt}
      loading={priority || (animate && near) ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      onLoad={() => setLoaded(true)}
      onError={() => {
        setFailed(true);
        readyRef.current?.();
      }}
      className={className}
      style={{ ...motionStyle, ...style }}
    />
  );
}

/** Reusable alias matching the design-system name. */
export const AnimatedImage = Img;

/**
 * Lightweight fade-in for admin previews and thumbnails: no scroll logic, no clip-path,
 * just a quick opacity/scale settle once the file has loaded.
 */
export function FadeImg({ className, style, onLoad, ...rest }: ImgHTMLAttributes<HTMLImageElement>) {
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    setLoaded(Boolean(ref.current?.complete && ref.current.naturalWidth > 0));
  }, [rest.src]);
  return (
    <img
      ref={ref}
      {...rest}
      onLoad={(e) => {
        setLoaded(true);
        onLoad?.(e);
      }}
      className={className}
      style={{ opacity: loaded ? 1 : 0, transform: loaded ? 'none' : 'scale(1.03)', transition: `opacity 0.45s ${EASE}, transform 0.6s ${EASE}`, ...style }}
    />
  );
}

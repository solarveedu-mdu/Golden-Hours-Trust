import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { cn, imageUrl } from '@/utils';

export interface CoverflowSlide {
  key: string;
  src: string;
  title: string;
  /** Optional link (e.g. the event page). */
  href?: string;
}

/** How many photos are visible on each side of the centre one. */
const SIDE = 4;
const AUTOPLAY_MS = 3800;

/**
 * Stacked photo carousel: the active photo sits large in the centre and the others fan out
 * behind it on both sides, smaller and faded — each step slides the whole stack.
 * Auto-scrolls continuously (only the pause button or a hidden browser tab stops it; after a manual
 * click/swipe the timer simply restarts). Arrows, dots, swipe and ←/→ keys.
 */
export function EventsCoverflow({ slides, className }: { slides: CoverflowSlide[]; className?: string }) {
  const n = slides.length;
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  // Bumped on every manual move so the auto-scroll timer restarts instead of jumping right after a click.
  const [tick, setTick] = useState(0);
  const [tabHidden, setTabHidden] = useState(false);
  useEffect(() => {
    const onVis = () => setTabHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const reduce = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageW, setStageW] = useState(1000);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setStageW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [n]);

  const step = useCallback((dir: number) => setActive((a) => (((a + dir) % n) + n) % n), [n]);
  /** Manual navigation (arrows, dots, swipe, keys): move and restart the auto-scroll timer. */
  const go = useCallback(
    (dir: number) => {
      step(dir);
      setTick((t) => t + 1);
    },
    [step],
  );
  const goTo = (i: number) => {
    setActive(i);
    setTick((t) => t + 1);
  };

  // Auto-scroll: runs for everyone (reduced-motion users get instant changes instead of the spring).
  useEffect(() => {
    if (paused || tabHidden || n < 2) return;
    const t = setInterval(() => step(1), AUTOPLAY_MS);
    return () => clearInterval(t);
  }, [paused, tabHidden, n, step, tick]);

  // Centre photo: about half the stage on desktop, wider on phones, so 2–3 photos peek out on each side.
  const cardW = Math.min(stageW * (stageW < 640 ? 0.7 : stageW < 1024 ? 0.56 : 0.46), 720);
  const cardH = Math.round((cardW * 2) / 3);

  if (!n) return null;

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -50 || info.velocity.x < -400) go(1);
    else if (info.offset.x > 50 || info.velocity.x > 400) go(-1);
  };

  const current = slides[active]!;

  return (
    <div
      ref={wrapRef}
      className={cn('relative', className)}
      role="region"
      aria-roledescription="carousel"
      aria-label="Event photos"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1);
        if (e.key === 'ArrowLeft') go(-1);
      }}
    >
      {/* Stage */}
      <div ref={stageRef} className="relative mx-auto overflow-hidden [perspective:1600px]" style={{ height: cardH + 24 }}>
        {slides.map((s, i) => {
          // Shortest signed distance from the active slide (wraps around).
          let d = i - active;
          if (d > n / 2) d -= n;
          if (d < -n / 2) d += n;
          const ad = Math.abs(d);
          const visible = ad <= SIDE;
          // Each step out: shifted further, smaller, more faded, further back.
          const x = d === 0 ? 0 : Math.sign(d) * cardW * (0.4 + (ad - 1) * 0.21); // px from the centre
          const scale = 1 - ad * 0.12;
          const opacity = visible ? (d === 0 ? 1 : Math.max(0.35, 0.9 - ad * 0.14)) : 0;
          return (
            <div key={s.key} className="pointer-events-none absolute inset-0 grid place-items-center" style={{ zIndex: 50 - ad }}>
            <motion.div
              className="origin-center"
              style={{ width: cardW, height: cardH, pointerEvents: visible ? 'auto' : 'none' }}
              initial={false}
              animate={{
                x,
                scale,
                opacity,
                rotateY: reduce ? 0 : d === 0 ? 0 : -Math.sign(d) * 8,
              }}
              transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 170, damping: 26, mass: 0.9 }}
              aria-hidden={d !== 0}
            >
              <motion.button
                type="button"
                tabIndex={-1}
                onClick={() => (d === 0 ? undefined : go(d))}
                drag={d === 0 && n > 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.25}
                onDragEnd={onDragEnd}
                className={cn(
                  'relative block h-full w-full overflow-hidden rounded-2xl bg-forest shadow-lift ring-1 ring-black/5',
                  d === 0 ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
                )}
                aria-label={d === 0 ? s.title : `Show ${s.title}`}
              >
                <img
                  src={imageUrl(s.src, d === 0 ? 1400 : 700)}
                  alt={d === 0 ? s.title : ''}
                  draggable={false}
                  loading={ad <= 2 ? 'eager' : 'lazy'}
                  className="h-full w-full select-none object-cover"
                />
                {/* Soft white veil on the photos behind, like a stacked print pile */}
                <motion.span
                  aria-hidden
                  className="absolute inset-0 bg-white"
                  initial={false}
                  animate={{ opacity: d === 0 ? 0 : Math.min(0.55, 0.12 + ad * 0.1) }}
                  transition={{ duration: 0.5 }}
                />
                {d === 0 && <span aria-hidden className="absolute inset-0 rounded-2xl ring-2 ring-inset ring-transparent transition duration-500 hover:ring-gold/70" />}
              </motion.button>
            </motion.div>
            </div>
          );
        })}
      </div>

      {/* Caption + controls */}
      <div className="mt-8 flex flex-col items-center gap-5">
        <div className="min-h-[3.5rem] text-center" aria-live="polite">
          <AnimatePresence mode="wait">
            <motion.div key={current.key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35 }}>
              <p className="font-display text-xl font-semibold text-forest sm:text-2xl">{current.title}</p>
              {current.href && (
                <Link to={current.href} className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-gold-deep hover:text-forest">
                  View event <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {n > 1 && (
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => go(-1)} className="grid h-11 w-11 place-items-center rounded-full bg-white text-forest shadow-soft ring-1 ring-forest/10 transition hover:bg-forest hover:text-white" aria-label="Previous photo">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="flex max-w-[60vw] flex-wrap items-center justify-center gap-1.5 px-2">
              {slides.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={`Photo ${i + 1} of ${n}`}
                  aria-current={i === active}
                  className={cn('h-2 rounded-full transition-all duration-500', i === active ? 'w-7 bg-gold' : 'w-2 bg-forest/20 hover:bg-forest/40')}
                />
              ))}
            </div>
            <button type="button" onClick={() => go(1)} className="grid h-11 w-11 place-items-center rounded-full bg-white text-forest shadow-soft ring-1 ring-forest/10 transition hover:bg-forest hover:text-white" aria-label="Next photo">
              <ChevronRight className="h-5 w-5" />
            </button>
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="ml-1 grid h-11 w-11 place-items-center rounded-full text-forest/70 transition hover:bg-cream hover:text-forest"
                aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
              >
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Video files cannot be slideshow photos (a video saved as an image would show as a blank card). */
export const isVideoUrl = (u: string) => /\.(mp4|webm|mov|m4v)(\?|$)|\/video\/upload\//i.test(u);

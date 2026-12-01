import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowDown, ChevronLeft, ChevronRight, Compass, HeartHandshake, Pause, Play } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { EASE } from '@/components/ui/Motion';
import { imageUrl, releaseInstantHero, rememberHeroImage, takeInstantHero } from '@/utils';
import { heroSources, isHeroImageReady, markHeroImageReady, MOBILE_QUERY, preloadHeroImage } from './heroImages';
import { useIsMobile } from '@/hooks';
import { HERO_IMAGE } from '@/assets/images';
import type { PageSectionContent } from '@/services/api';
import { useSiteName } from '@/context/OrganizationContext';

const DURATION = 5000;

interface Slide {
  title: string;
  subtitle: string;
  eyebrow: string;
  image: string;
}

const FALLBACK: Slide[] = [
  {
    title: 'Together, We Can Make a Difference.',
    subtitle: 'Every act of kindness creates a better future. Join Golden Heart Trust in building stronger communities across Madurai and transforming lives.',
    eyebrow: 'Golden Heart Trust',
    image: HERO_IMAGE,
  },
];

/**
 * Cinematic, CMS-managed hero slider.
 * - Crossfade + slow Ken Burns zoom (transform/opacity only — GPU friendly)
 * - Staggered word reveal per slide, animated progress indicators
 * - Pause/play control (WCAG 2.2.2), pauses on hover/focus and when the tab is hidden
 * - Swipe on touch, arrow keys when focused; reduced-motion users get no autoplay or zoom
 */
/** Slide background: tiny blurred placeholder, then the full image fades in once decoded (no flash / pop). */
function SlideImage({ image, priority }: { image: string; priority: boolean }) {
  const s = heroSources(image);
  // Refresh: index.html already shows this photo, so show it as-is (no blur, fade or zoom-in).
  const [instant] = useState(() => priority && takeInstantHero());
  const [loaded, setLoaded] = useState(() => instant || isHeroImageReady(image));
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    // Cached images may finish before React attaches onLoad.
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
      if (priority) releaseInstantHero();
    }
  }, []);

  return (
    <div data-hero-photo className="relative h-full w-full bg-deep">
      {!loaded && <img src={s.placeholder} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl" />}
      {/* Cinematic slow zoom starts only once the photo is ready (motion-reduce: static). */}
      <picture className={`block h-full w-full ${loaded && !instant ? 'animate-hero-zoom motion-reduce:animate-none' : ''}`}>
        <source media={MOBILE_QUERY} srcSet={s.portraitSrcSet} sizes="100vw" />
        <img
          ref={imgRef}
          onLoad={(e) => {
            markHeroImageReady(image);
            setLoaded(true);
            if (priority) {
              rememberHeroImage(e.currentTarget.currentSrc, e.currentTarget.offsetHeight, '/');
              releaseInstantHero();
            }
          }}
          onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
          src={s.src}
          srcSet={s.srcSet}
          sizes="100vw"
          alt=""
          draggable={false}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          className={`relative h-full w-full select-none object-cover object-center transition-opacity duration-700 ease-out md:object-[50%_35%] ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      </picture>
    </div>
  );
}

export function Hero({ slides: cmsSlides, cta }: { slides?: PageSectionContent[]; cta?: PageSectionContent }) {
  const siteName = useSiteName();
  const reduce = useReducedMotion();
  // `undefined` = CMS still loading: show the text but hold the image, so the default photo
  // never flashes before being swapped for the CMS one.
  const pending = cmsSlides === undefined;
  const slides: Slide[] = useMemo(
    () =>
      cmsSlides?.length
        ? cmsSlides.map((s) => ({ title: s.title ?? '', subtitle: s.subtitle ?? '', eyebrow: s.ctaLabel ?? siteName, image: s.image ?? HERO_IMAGE }))
        : FALLBACK.map((s) => ({ ...s, subtitle: s.subtitle.split('Golden Heart Trust').join(siteName), eyebrow: s.eyebrow.split('Golden Heart Trust').join(siteName) })),
    [cmsSlides, siteName],
  );
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [dir, setDir] = useState(1);
  const ref = useRef<HTMLElement>(null);
  const target = useRef<number | null>(null);
  const count = slides.length;
  const i = index % count;
  const slide = slides[i]!;
  const playing = count > 1 && !paused && !userPaused && !reduce;
  const isMobile = useIsMobile();

  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const contentY = useTransform(scrollYProgress, [0, 1], ['0%', isMobile ? '12%' : '35%']);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);
  // Background drifts slower than the page (desktop only) for depth.
  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '22%']);

  // Only switch once the next image is decoded (max 2.5s wait), so the wipe never reveals an empty frame.
  const go = useCallback(
    (to: number) => {
      const next = ((to % count) + count) % count;
      if (next === i) return;
      const d = to > i || (i === count - 1 && next === 0) ? 1 : -1;
      target.current = next;
      void Promise.race([preloadHeroImage(slides[next]!.image), new Promise((r) => setTimeout(r, 2500))]).then(() => {
        if (target.current !== next) return;
        target.current = null;
        setDir(d);
        setIndex(next);
      });
    },
    [i, count, slides],
  );

  // Autoplay
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => go(i + 1), DURATION);
    return () => clearTimeout(t);
  }, [playing, i, go]);

  // Pause when the tab is hidden
  useEffect(() => {
    const onVis = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Reset if the slide list shrinks (e.g. CMS data replaces the fallback).
  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [index, count]);

  // Warm up the current, next and previous slide images.
  useEffect(() => {
    if (pending) return;
    void preloadHeroImage(slides[i]!.image, true).then(() => {
      if (count < 2) return;
      void preloadHeroImage(slides[(i + 1) % count]!.image);
      void preloadHeroImage(slides[(i - 1 + count) % count]!.image);
    });
  }, [i, count, slides, pending]);

  const words = slide.title.split(' ');

  return (
    <section
      ref={ref}
      className="relative isolate flex min-h-[100svh] items-start overflow-hidden bg-deep"
      aria-roledescription="carousel"
      aria-label="Highlights"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(i + 1);
        if (e.key === 'ArrowLeft') go(i - 1);
      }}
    >
      {/* Slides */}
      <motion.div style={isMobile || reduce ? undefined : { y: imageY }} className="absolute inset-0 -z-20">
        <AnimatePresence initial={false} custom={dir}>
          <motion.div
            key={i}
            className="absolute inset-0 overflow-hidden"
            // Directional sliding wipe: the new slide is revealed from the side it travels from.
            initial={reduce ? { opacity: 0 } : { clipPath: dir > 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)' }}
            animate={reduce ? { opacity: 1 } : { clipPath: 'inset(0% 0% 0% 0%)' }}
            // The outgoing slide stays underneath until the wipe completes, then disappears.
            exit={{ opacity: 0, transition: { delay: reduce ? 0 : 1.15, duration: 0.01 } }}
            transition={{ duration: reduce ? 0.6 : 1.15, ease: [0.77, 0, 0.18, 1] }}
            drag={count > 1 ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.15}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) go(i + 1);
              else if (info.offset.x > 60) go(i - 1);
            }}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
          >
            {/* Sliding wipe between slides + slow cinematic zoom inside each slide.
                Art direction: portrait, subject-aware crop on phones; landscape on larger screens. */}
            {!pending && <SlideImage key={slide.image} image={slide.image} priority={i === 0} />}
            {/* Gold leading edge that rides along the wipe (transform only — no layout work per frame) */}
            {!reduce && !pending && (
              <motion.div
                aria-hidden
                className="pointer-events-none absolute inset-0 will-change-transform"
                initial={{ x: dir > 0 ? '100%' : '0%', opacity: 1 }}
                animate={{ x: dir > 0 ? '0%' : '100%', opacity: 0 }}
                transition={{ x: { duration: 1.15, ease: [0.77, 0, 0.18, 1] }, opacity: { delay: 1, duration: 0.3 } }}
              >
                <span className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-transparent via-gold to-transparent" />
              </motion.div>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
      {/* Gradient overlay sweeps in alongside the headline reveal. */}
      <motion.div
        className="absolute inset-0 -z-10 bg-gradient-to-b from-deep/75 via-deep/45 to-deep/95 md:bg-gradient-to-r md:from-deep/95 md:via-deep/65 md:to-deep/10"
        aria-hidden
        initial={reduce ? false : { opacity: 0, x: '-12%' }}
        animate={{ opacity: 1, x: '0%' }}
        transition={{ duration: 1.4, ease: EASE }}
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-deep via-transparent to-deep/50" aria-hidden />
      <motion.div
        aria-hidden
        className="absolute -left-32 top-1/3 -z-10 h-[420px] w-[420px] rounded-full bg-gold/15 blur-3xl"
        animate={reduce ? undefined : { opacity: [0.6, 1, 0.6] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
      />

      <motion.div style={{ y: contentY, opacity: fade }} className="container-page relative pb-36 pt-header-hero">
        <div className="max-w-4xl" aria-live={playing ? 'off' : 'polite'}>
          <AnimatePresence mode="wait">
            <motion.div key={i} exit={{ opacity: 0, y: -24, transition: { duration: 0.4 } }}>
              <motion.span className="eyebrow eyebrow-light" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, delay: 0.05, ease: EASE }}>
                {slide.eyebrow}
              </motion.span>
              <h1 className="mt-6 min-h-[2.1em] text-hero font-semibold leading-[1.02] text-white lg:min-h-[2.08em]" aria-label={slide.title}>
                {words.map((w, wi) => (
                  <span key={wi} aria-hidden className="inline-block overflow-hidden pb-[0.1em] align-bottom">
                    <motion.span
                      // Signature accent: the final word in gold italic.
                      className={wi === words.length - 1 ? 'accent-word text-gold-sheen inline-block pr-[0.06em]' : 'inline-block'}
                      initial={reduce ? { opacity: 0 } : { y: '110%', rotate: 3 }}
                      animate={{ y: '0%', rotate: 0, opacity: 1 }}
                      transition={{ duration: 0.8, ease: EASE, delay: 0.25 + wi * 0.05 }}
                    >
                      {w}
                      {wi < words.length - 1 ? ' ' : ''}
                    </motion.span>
                  </span>
                ))}
              </h1>
              <motion.p
                className="mt-7 min-h-[4.9em] max-w-2xl text-[clamp(1.05rem,1.6vw,1.3rem)] leading-relaxed text-white/80 sm:min-h-[3.3em]"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.3 + words.length * 0.04, ease: EASE }}
              >
                {slide.subtitle}
              </motion.p>
            </motion.div>
          </AnimatePresence>

          <motion.div className="mt-10 flex flex-col gap-4 sm:flex-row" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.6, ease: EASE }}>
            <ButtonLink to={cta?.ctaUrl || '/donate'} size="lg" icon={<HeartHandshake className="h-5 w-5" />}>
              {cta?.ctaLabel || 'Donate Now'}
            </ButtonLink>
            <ButtonLink to="/about" size="lg" variant="outline-light" icon={<Compass className="h-5 w-5" />}>
              Explore More
            </ButtonLink>
          </motion.div>
        </div>
      </motion.div>

      {/* Slider controls */}
      {count > 1 && (
        <div className="container-page absolute inset-x-0 bottom-8 flex items-end justify-between gap-6">
          <div className="flex flex-1 items-center gap-3 sm:max-w-md">
            <span className="font-display text-lg text-white tabular-nums">
              {String(i + 1).padStart(2, '0')}
              <span className="text-white/40"> / {String(count).padStart(2, '0')}</span>
            </span>
            <div className="flex flex-1 gap-2" role="tablist" aria-label="Choose slide">
              {slides.map((s, si) => (
                <button key={si} role="tab" aria-selected={si === i} aria-label={`Slide ${si + 1}: ${s.title}`} onClick={() => go(si)} className="group relative h-8 flex-1">
                  <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-white/25 transition-colors group-hover:bg-white/40">
                    {si === i && (
                      <motion.span
                        key={`${i}-${playing}`}
                        className="absolute inset-y-0 left-0 bg-gold"
                        initial={{ width: playing ? '0%' : '100%' }}
                        animate={{ width: '100%' }}
                        transition={{ duration: playing ? DURATION / 1000 : 0, ease: 'linear' }}
                      />
                    )}
                    {si < i && <span className="absolute inset-0 bg-white/60" />}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* "Up next" preview card (desktop) */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.button
                key={`next-${i}`}
                onClick={() => go(i + 1)}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.5, ease: EASE, delay: 0.4 }}
                className="group mr-3 hidden items-center gap-3 rounded-2xl border border-white/15 bg-white/10 p-2 pr-5 text-left backdrop-blur-md transition-colors hover:bg-white/20 lg:flex"
                aria-label={`Next slide: ${slides[(i + 1) % count]!.title}`}
              >
                <span className="relative h-14 w-20 overflow-hidden rounded-xl">
                  <img src={imageUrl(slides[(i + 1) % count]!.image, 200)} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} className="h-full w-full object-cover transition-transform duration-700 " />
                </span>
                <span className="max-w-[12rem]">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.25em] text-gold">Up next</span>
                  <span className="mt-0.5 line-clamp-2 font-display text-sm leading-snug text-white">{slides[(i + 1) % count]!.title}</span>
                </span>
              </motion.button>
            </AnimatePresence>
            <button
              onClick={() => setUserPaused((p) => !p)}
              className="grid h-11 w-11 place-items-center rounded-full border border-white/25 text-white backdrop-blur transition hover:bg-white hover:text-forest"
              aria-label={userPaused ? 'Play slideshow' : 'Pause slideshow'}
            >
              {userPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>
            <button onClick={() => go(i - 1)} className="hidden h-11 w-11 place-items-center rounded-full border border-white/25 text-white backdrop-blur transition hover:bg-white hover:text-forest sm:grid" aria-label="Previous slide">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button onClick={() => go(i + 1)} className="hidden h-11 w-11 place-items-center rounded-full bg-gold text-deep transition hover:bg-gold-light sm:grid" aria-label="Next slide">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {count <= 1 && (
        <a href="#impact" aria-label="Scroll to our impact" className="absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-3 text-xs font-semibold uppercase tracking-[0.3em] text-white/60 hover:text-gold sm:flex">
          Scroll
          <motion.span animate={{ y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 1.8 }} className="grid h-10 w-10 place-items-center rounded-full border border-white/30">
            <ArrowDown className="h-4 w-4" />
          </motion.span>
        </a>
      )}
    </section>
  );
}

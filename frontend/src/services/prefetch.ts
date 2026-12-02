import { api } from './api';
import { prefetchApi } from '@/hooks/useApi';
import { imageSrcSet, imageUrl } from '@/utils';
import { preloadHeroImage } from '@/sections/home/heroImages';
import {
  ABOUT_IMAGE_2,
  CAUSES_HERO,
  CONTACT_HERO,
  DONATE_IMAGE,
  EVENTS_HERO,
  GALLERY_HERO,
  HERO_IMAGE,
  IMPACT_HERO,
  LEGAL_HERO,
  PROJECTS_HERO,
  VOLUNTEER_IMAGE,
} from '@/assets/images';

/**
 * Page prefetching — so moving between pages never shows an empty green or white screen.
 * - Shortly after the site loads (when the browser is idle): every page's code + CMS text.
 * - When a visitor points at / touches / focuses a link: that page's header photo as well.
 * By the time the click happens, the next page has everything it needs to appear complete.
 */

// First path segment -> [CMS page key, built-in header photo]  (keep in sync with the pages)
const PAGES: Record<string, [string | null, string]> = {
  '': ['home', HERO_IMAGE],
  about: ['about', ABOUT_IMAGE_2],
  causes: ['causes', CAUSES_HERO],
  projects: ['projects', PROJECTS_HERO],
  impact: ['impact', IMPACT_HERO],
  gallery: ['gallery', GALLERY_HERO],
  events: ['events', EVENTS_HERO],
  contact: ['contact', CONTACT_HERO],
  donate: ['donate', DONATE_IMAGE],
  volunteer: ['volunteer', VOLUNTEER_IMAGE],
  'privacy-policy': [null, LEGAL_HERO],
  terms: [null, LEGAL_HERO],
};

type Section = { key: string; image: string | null };

const warmed = new Set<string>();

/** Download a page-header photo exactly as <Img priority sizes="100vw"> will request it. */
function warmImage(src: string) {
  if (!src || warmed.has(src)) return;
  warmed.add(src);
  const img = new Image();
  img.decoding = 'async';
  img.sizes = '100vw';
  const set = imageSrcSet(src, 1920);
  if (set) img.srcset = set;
  img.src = imageUrl(src, 1080);
}

let preloadRoute: (pathname: string) => Promise<unknown> = () => Promise.resolve();
const done = new Set<string>();

/** Fetch a page's code and CMS content; with `photo`, also its header photo. */
export function prefetchPage(pathname: string, photo = false) {
  const id = `${pathname}|${photo}`;
  if (done.has(id)) return;
  done.add(id);
  const [first = '', second] = pathname.split('/').filter(Boolean);
  if (first === 'admin') return;
  void preloadRoute(pathname).catch(() => undefined);
  const page = second ? undefined : PAGES[first];
  if (!page) return;
  const [cms, fallback] = page;
  const content = cms ? prefetchApi(`page:${cms}:live`, () => api.page(cms)) : Promise.resolve(undefined);
  if (!photo) return;
  void content.then((data) => {
    const sections = (data as { sections?: Section[] } | undefined)?.sections ?? [];
    if (first === '') {
      const slide = sections.find((s) => s.key.startsWith('slide-') && s.image)?.image;
      void preloadHeroImage(slide ?? fallback);
    } else {
      warmImage(sections.find((s) => s.key === 'hero')?.image || fallback);
    }
  });
}

/** Start prefetching (called once from main.tsx). */
export function setupPrefetch(loadRoute: (pathname: string) => Promise<unknown>) {
  preloadRoute = loadRoute;
  if (new URLSearchParams(window.location.search).get('preview') === '1') return;

  // Intent: the visitor is about to click this link.
  const onIntent = (e: Event) => {
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || a.target === '_blank' || a.origin !== window.location.origin) return;
    if (a.pathname === window.location.pathname) return;
    prefetchPage(a.pathname, true);
  };
  document.addEventListener('pointerover', onIntent, { passive: true });
  document.addEventListener('touchstart', onIntent, { passive: true });
  document.addEventListener('focusin', onIntent);

  // Idle: every main page's code + CMS text (small), so even a quick click is instant.
  const idle = (cb: () => void) =>
    'requestIdleCallback' in window ? window.requestIdleCallback(cb, { timeout: 4000 }) : setTimeout(cb, 2500);
  const start = () => setTimeout(() => idle(() => Object.keys(PAGES).forEach((p) => prefetchPage(`/${p}`))), 1500);
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}

import { imageSrcSet, imageUrl, portraitUrl } from '@/utils';

export const MOBILE_QUERY = '(max-width: 767px)';

/** The exact sources the hero <picture> uses, so preloads hit the browser cache. */
export function heroSources(image: string) {
  return {
    portraitSrcSet: `${portraitUrl(image, 600, 1100)} 600w, ${portraitUrl(image, 900, 1650)} 900w, ${portraitUrl(image, 1200, 2200)} 1200w`,
    srcSet: imageSrcSet(image),
    src: imageUrl(image, 1920),
    /** Tiny blurred placeholder shown while the full image loads. */
    placeholder: imageUrl(image, 40),
  };
}

const ready = new Set<string>();
const inflight = new Map<string, Promise<void>>();

export const isHeroImageReady = (image: string) => ready.has(image);
export const markHeroImageReady = (image: string) => void ready.add(image);

/** Download + decode a hero image. Resolves (never rejects) once it can be painted without a flash. */
export function preloadHeroImage(image: string, highPriority = false): Promise<void> {
  if (!image || ready.has(image)) return Promise.resolve();
  const existing = inflight.get(image);
  if (existing) return existing;

  const s = heroSources(image);
  const mobile = typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches;
  const img = new Image();
  if (highPriority) img.fetchPriority = 'high';
  img.decoding = 'async';
  img.sizes = '100vw';
  if (mobile) img.srcset = s.portraitSrcSet;
  else if (s.srcSet) img.srcset = s.srcSet;
  img.src = s.src;

  const p = img
    .decode()
    .catch(() => undefined)
    .then(() => {
      ready.add(image);
      inflight.delete(image);
    });
  inflight.set(image, p);
  return p;
}

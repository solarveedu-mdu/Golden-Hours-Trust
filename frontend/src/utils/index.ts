/** Join class names, skipping falsy values. */
export const cn = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ');

export const SITE_URL = (import.meta.env.VITE_SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/$/, '');

export const formatINR = (amount: number, fractionDigits = 0) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: fractionDigits }).format(amount);

export const formatNumber = (n: number) => new Intl.NumberFormat('en-IN').format(n);

export const formatDate = (iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  iso ? new Intl.DateTimeFormat('en-IN', opts).format(new Date(iso)) : '—';

export const formatTime = (iso: string) => new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

export const dateParts = (iso: string) => {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString('en-IN', { day: '2-digit' }),
    month: d.toLocaleDateString('en-IN', { month: 'short' }),
    year: d.getFullYear(),
  };
};

export const STATUS_LABEL = { UPCOMING: 'Upcoming', ACTIVE: 'Active', COMPLETED: 'Completed' } as const;

/** WhatsApp click-to-chat link from a phone number in any format. */
export const whatsappLink = (number: string, text = 'Hello, I would like to know more about your work.') =>
  `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

// ───────────── Responsive image helpers (Cloudinary + Unsplash aware) ─────────────

const WIDTHS = [480, 768, 1080, 1440, 1920];

/** Return an optimised URL for the requested width. Cloudinary and Unsplash URLs get on-the-fly transforms. */
export function imageUrl(src: string, width: number): string {
  if (!src) return src;
  try {
    if (src.includes('res.cloudinary.com') && src.includes('/upload/')) {
      return src.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`);
    }
    if (src.includes('images.unsplash.com')) {
      const u = new URL(src);
      u.searchParams.set('w', String(width));
      u.searchParams.set('auto', 'format');
      u.searchParams.set('q', width > 1200 ? '75' : '80');
      return u.toString();
    }
  } catch {
    /* fall through */
  }
  return src;
}

/**
 * Portrait crop for tall mobile screens. Unsplash and Cloudinary crop around faces / the subject,
 * so landscape photos are not just cut down the middle.
 */
export function portraitUrl(src: string, width: number, height: number): string {
  if (!src) return src;
  try {
    if (src.includes('res.cloudinary.com') && src.includes('/upload/')) {
      return src.replace('/upload/', `/upload/f_auto,q_auto,c_fill,g_auto,w_${width},h_${height}/`);
    }
    if (src.includes('images.unsplash.com')) {
      const u = new URL(src);
      u.searchParams.set('w', String(width));
      u.searchParams.set('h', String(height));
      u.searchParams.set('fit', 'crop');
      u.searchParams.set('crop', 'faces,entropy');
      u.searchParams.set('auto', 'format');
      u.searchParams.set('q', '75');
      return u.toString();
    }
  } catch {
    /* fall through */
  }
  return src;
}

export function imageSrcSet(src: string, maxWidth = 1920): string | undefined {
  if (!src.includes('res.cloudinary.com') && !src.includes('images.unsplash.com')) return undefined;
  return WIDTHS.filter((w) => w <= maxWidth)
    .map((w) => `${imageUrl(src, w)} ${w}w`)
    .join(', ');
}

/**
 * Remember the exact hero photo URL a page displayed (the browser-cached file), so on the next
 * refresh index.html can paint it instantly — before any JavaScript loads.
 */
export function rememberHeroImage(url: string | undefined | null, height?: number, pathname = window.location.pathname) {
  if (!url || pathname.startsWith('/admin')) return;
  try {
    localStorage.setItem(`ght:hero:${pathname}`, JSON.stringify({ u: url, h: height ? Math.round(height) : 0, w: window.innerWidth }));
  } catch {
    /* storage full / private mode */
  }
}

/**
 * Fade out index.html's refresh splash (logo screen) once the page is ready. Waits for the brand
 * fonts and the header logo (max 1.2 s) so the page appears complete — no font swap or logo pop-in.
 */
export function releaseSplash() {
  const w = typeof window !== 'undefined' ? (window as Window & { __ghtReleaseSplash?: () => void; __ghtLogo?: string }) : null;
  const release = w?.__ghtReleaseSplash;
  if (!w || !release) return;
  w.__ghtReleaseSplash = undefined;
  const logo = w.__ghtLogo
    ? new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = img.onerror = () => resolve();
        img.src = w.__ghtLogo!;
        if (img.complete) resolve();
      })
    : Promise.resolve();
  const fonts = document.fonts?.ready ?? Promise.resolve();
  void Promise.race([Promise.all([logo, fonts]), new Promise((r) => setTimeout(r, 1200))]).then(() => requestAnimationFrame(release));
}

/** True while index.html's instant hero photo is on screen (refresh / first load only). */
export function takeInstantHero(): boolean {
  return typeof document !== 'undefined' && Boolean(document.getElementById('ght-instant-hero'));
}

/**
 * Fade out index.html's instant hero photo once the page's own hero photo has been drawn
 * (two animation frames later, so the real photo is on screen first — no gap, no flash).
 */
export function releaseInstantHero() {
  releaseSplash();
  const el = typeof document !== 'undefined' ? document.getElementById('ght-instant-hero') : null;
  if (!el || el.dataset.releasing) return;
  el.dataset.releasing = '1';
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 400);
    }),
  );
}

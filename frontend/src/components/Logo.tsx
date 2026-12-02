import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useOrganization, useSiteName } from '@/context/OrganizationContext';
import { cn, imageUrl } from '@/utils';

/** Heart emblem used until a logo is uploaded in Admin → About Us & Organisation. */
export function HeartMark({ className }: { className?: string }) {
  return (
    <span className={cn('relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-forest ring-1 ring-gold/40 transition-transform duration-500 group-hover:rotate-[-6deg]', className)}>
      <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
        <defs>
          <linearGradient id="ght-gold" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#E8CF98" />
            <stop offset="1" stopColor="#B8933F" />
          </linearGradient>
        </defs>
        <path d="M12 21s-7.5-4.6-7.5-10.2C4.5 8 6.5 6 9 6c1.4 0 2.4.7 3 1.7C12.6 6.7 13.6 6 15 6c2.5 0 4.5 2 4.5 4.8C19.5 16.4 12 21 12 21z" fill="url(#ght-gold)" />
      </svg>
    </span>
  );
}

const LOGO_SIZE = {
  sm: 'h-11 max-w-[9rem]',
  md: 'h-12 max-w-[11rem] sm:h-14 sm:max-w-[14rem]',
  lg: 'h-20 max-w-[16rem]',
} as const;
type LogoSize = keyof typeof LOGO_SIZE;

/**
 * The uploaded logo on its own — no tile or box behind it. Upload a PNG with a transparent
 * background (Admin → About Us & Organisation) so it sits cleanly on light and dark areas.
 * `w-fit` keeps it the size of the image wherever it is placed; it never stretches.
 */
export function LogoTile({ url, size = 'md', alt = '', onError }: { url: string; size?: LogoSize; alt?: string; onError?: () => void }) {
  return (
    <img
      src={imageUrl(url, 400)}
      alt={alt}
      onError={onError}
      className={cn(
        'block w-fit shrink-0 object-contain drop-shadow-[0_2px_6px_rgb(0_0_0/0.12)] transition-transform duration-500 group-hover:scale-[1.04]',
        LOGO_SIZE[size],
      )}
    />
  );
}

/** The organisation's uploaded logo, or the heart mark when none is set (or the image fails to load). */
export function LogoMark({ size = 'md' }: { size?: LogoSize }) {
  const { org, loading } = useOrganization();
  const [broken, setBroken] = useState(false);
  const logo = !broken ? org?.logoUrl : null;
  // First visit, organisation still loading: keep the space empty instead of flashing the heart
  // mark and then swapping it for the uploaded logo.
  if (!org && loading) return <span aria-hidden className={cn('block shrink-0', size === 'sm' ? 'h-11 w-9' : size === 'lg' ? 'h-20 w-16' : 'h-12 w-11 sm:h-14')} />;
  if (!logo) return <HeartMark className={size === 'sm' ? 'h-9 w-9 rounded-xl' : size === 'lg' ? 'h-16 w-16 rounded-2xl' : undefined} />;
  return <LogoTile url={logo} size={size} onError={() => setBroken(true)} />;
}

/** Splits a name for the two-line wordmark: the last word goes on the small gold line ("Golden Heart" / "TRUST"). */
export function splitSiteName(name: string) {
  const words = name.trim().split(/\s+/);
  return words.length > 1 ? { main: words.slice(0, -1).join(' '), sub: words[words.length - 1] } : { main: name, sub: '' };
}

/**
 * Organisation logo + wordmark for the website header, footer and menu.
 * Whether the name shows next to an uploaded logo is controlled in the admin (Logo & branding).
 */
export function Logo({ light = false, className, to = '/' }: { light?: boolean; className?: string; to?: string }) {
  const { org, loading } = useOrganization();
  const name = useSiteName();
  const showName = !org?.logoUrl || org.settings.branding?.showNameWithLogo !== false;
  const { main, sub } = splitSiteName(name);
  // Until the organisation has loaded, hide the default name so it doesn't switch on screen.
  const pending = !org && loading;

  return (
    <Link to={to} className={cn('group inline-flex w-fit shrink-0 items-center gap-3 whitespace-nowrap', className)} aria-label={`${name} home`}>
      <LogoMark />
      {showName && (
        <span className={cn('leading-none transition-opacity duration-300', pending && 'opacity-0')} aria-hidden>
          <span className={cn('block font-display text-[1.45rem] font-bold tracking-tight', light ? 'text-white' : 'text-forest')}>{main}</span>
          {sub && <span className={cn('mt-1 block text-[0.62rem] font-bold uppercase tracking-[0.42em]', light ? 'text-gold' : 'text-gold-deep')}>{sub}</span>}
        </span>
      )}
    </Link>
  );
}

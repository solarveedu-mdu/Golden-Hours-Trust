import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, BarChart3, ChevronDown, FolderKanban, HandHeart, Heart, HeartHandshake, Mail, Menu, Phone, X } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { ButtonLink } from '@/components/ui/Button';
import { useBodyScrollLock, useScrolled } from '@/hooks';
import { useOrganization } from '@/context/OrganizationContext';
import { cn } from '@/utils';

export const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About Us' },
  { to: '/causes', label: 'Our Causes' },
  { to: '/projects', label: 'Our Projects' },
  { to: '/impact', label: 'Our Impact' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/events', label: 'Events' },
  { to: '/contact', label: 'Contact' },
];

interface NavChild {
  to: string;
  label: string;
  description: string;
  icon: typeof Heart;
}
type NavItem = { to: string; label: string } | { label: string; children: NavChild[] };

/** Header menu: Causes, Projects and Impact are grouped under one “Our Work” dropdown. */
const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About Us' },
  {
    label: 'Our Work',
    children: [
      { to: '/causes', label: 'Our Causes', description: 'The causes we stand for', icon: Heart },
      { to: '/projects', label: 'Our Projects', description: 'Programmes on the ground', icon: FolderKanban },
      { to: '/impact', label: 'Our Impact', description: 'The difference, in numbers', icon: BarChart3 },
    ],
  },
  { to: '/gallery', label: 'Gallery' },
  { to: '/events', label: 'Events' },
  { to: '/contact', label: 'Contact' },
];

const isChildActive = (children: NavChild[], pathname: string) => children.some((c) => pathname === c.to || pathname.startsWith(`${c.to}/`));

/** Desktop dropdown: opens on hover or click, closes on Escape, outside click or navigation. */
function NavDropdown({ label, items, solid }: { label: string; items: NavChild[]; solid: boolean }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const ref = useRef<HTMLLIElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const active = isChildActive(items, pathname);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const show = () => {
    clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 140);
  };

  return (
    <li
      ref={ref}
      className="relative"
      onMouseEnter={show}
      onMouseLeave={hide}
      onBlur={(e) => !ref.current?.contains(e.relatedTarget as Node) && setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        className={cn(
          'group relative flex items-center gap-1 whitespace-nowrap px-2 py-2 text-[0.9rem] font-semibold transition-colors 2xl:px-3',
          solid ? (active || open ? 'text-forest' : 'text-charcoal/80 hover:text-forest') : active ? 'text-gold' : 'text-white/85 hover:text-white',
        )}
      >
        {label}
        <ChevronDown className={cn('h-4 w-4 transition-transform duration-300', open && 'rotate-180')} aria-hidden />
        <span
          className={cn(
            'absolute inset-x-3 -bottom-0.5 h-[2px] origin-left rounded-full bg-gold transition-transform duration-500 ease-[var(--ease-premium)]',
            active || open ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100',
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-1/2 top-full z-50 w-[19rem] -translate-x-1/2 pt-3"
          >
            {/* little pointer */}
            <span aria-hidden className="absolute left-1/2 top-1.5 h-3 w-3 -translate-x-1/2 rotate-45 rounded-sm bg-white ring-1 ring-forest/5" />
            <ul className="relative overflow-hidden rounded-2xl bg-white p-2 shadow-lift ring-1 ring-forest/10">
              {items.map((c) => (
                <li key={c.to}>
                  <NavLink
                    to={c.to}
                    className={({ isActive }) =>
                      cn('group/item flex items-center gap-3.5 rounded-xl px-3 py-3 transition-colors', isActive ? 'bg-cream' : 'hover:bg-ivory')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={cn(
                            'grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-colors',
                            isActive ? 'bg-forest text-gold' : 'bg-forest/5 text-forest group-hover/item:bg-forest group-hover/item:text-gold',
                          )}
                        >
                          <c.icon className="h-5 w-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[0.92rem] font-semibold text-forest">{c.label}</span>
                          <span className="block text-xs text-muted">{c.description}</span>
                        </span>
                        <ArrowUpRight className="h-4 w-4 text-gold-deep opacity-0 transition-all group-hover/item:translate-x-0.5 group-hover/item:opacity-100" aria-hidden />
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

function IsoBadge() {
  return (
    <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold-light to-gold text-[0.6rem] font-extrabold tracking-tight text-deep shadow-gold ring-2 ring-gold/30">
      ISO
    </span>
  );
}

/**
^ * Top strip (forest green & gold): certification text + registration numbers (Darpan / 80G / CSR…).
 * Content is managed in Admin → About Us & Organisation → Top bar; hidden when switched off.
 */
function TrustBar({ collapsed }: { collapsed: boolean }) {
  const bar = useOrganization().org?.topBar;
  if (!bar) return null;
  return (
    // On phones the strip folds away once the page is scrolled, so it never covers content.
    <div className={cn('grid border-b border-gold/25 bg-gradient-to-r from-deep via-forest to-deep text-white/90 transition-[grid-template-rows] duration-500', collapsed ? 'grid-rows-[0fr] lg:grid-rows-[1fr]' : 'grid-rows-[1fr]')}>
      <div className="min-h-0 overflow-hidden">
        <div className="container-page flex max-sm:px-3 max-w-[96rem] flex-col items-center gap-1.5 py-2 text-[0.75rem] font-medium sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-6 sm:gap-y-1 sm:py-1.5 sm:text-[0.8rem] lg:justify-between">
          {bar.text && (
            <p className="flex items-center gap-2 text-center sm:gap-2.5">
              {/ISO/i.test(bar.text) && <IsoBadge />}
              <span>{bar.text}</span>
            </p>
          )}

          {bar.items.length > 0 && (
            <>
              {/* Phones: one compact column per number — label on top, number below */}
              <ul className="flex w-full divide-x divide-gold/20 border-t border-gold/20 pt-1.5 sm:hidden" aria-label="Registration details">
                {bar.items.map((c) => (
                  <li key={c.label} className="min-w-0 flex-1 px-1 text-center leading-tight">
                    <span className="block text-[0.56rem] font-semibold uppercase tracking-wider text-white/60">{c.label}</span>
                    <span className="mt-0.5 block whitespace-nowrap text-[clamp(0.56rem,2.75vw,0.7rem)] font-bold tabular-nums text-gold-light">{c.value}</span>
                  </li>
                ))}
              </ul>
              {/* Tablet & desktop: inline */}
              <ul className="hidden flex-wrap items-center gap-x-5 gap-y-1 sm:flex" aria-label="Registration details">
                {bar.items.map((c) => (
                  <li key={c.label} className="whitespace-nowrap">
                    <span className="text-white/60">{c.label} :</span> <span className="font-semibold tracking-wide text-gold-light">{c.value}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Mobile menu: “Our Work” expands to show Causes / Projects / Impact (open by default when on one of them). */
function MobileGroup({ index, label, items }: { index: number; label: string; items: NavChild[] }) {
  const { pathname } = useLocation();
  const active = isChildActive(items, pathname);
  const [open, setOpen] = useState(active);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn('group flex min-h-[3.4rem] w-full items-center gap-4 py-2 text-left transition-colors', active ? 'text-gold' : 'text-white hover:text-gold-light')}
      >
        <span className={cn('w-6 text-[11px] font-bold tabular-nums tracking-widest', active ? 'text-gold' : 'text-white/35')}>{String(index + 1).padStart(2, '0')}</span>
        <span className="flex-1 font-display text-[1.45rem] leading-none sm:text-[1.7rem]">{label}</span>
        <ChevronDown className={cn('h-5 w-5 transition-transform duration-300', open && 'rotate-180 text-gold')} aria-hidden />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <ul className="mb-3 ml-10 space-y-1 border-l border-gold/30 pl-4">
              {items.map((c) => (
                <li key={c.to}>
                  <NavLink
                    to={c.to}
                    className={({ isActive }) =>
                      cn('flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors', isActive ? 'bg-white/10 text-gold' : 'text-white/85 hover:bg-white/5 hover:text-white')
                    }
                  >
                    <c.icon className="h-4 w-4 shrink-0 text-gold" aria-hidden />
                    <span className="text-base font-semibold">{c.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Navbar() {
  const scrolled = useScrolled(40);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const { org } = useOrganization();
  useBodyScrollLock(open);

  // Close menu on navigation / Escape; move focus into the menu and back to the toggle.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => closeRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    const toggle = toggleRef.current;
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
      toggle?.focus({ preventScroll: true });
    };
  }, [open]);

  const solid = scrolled;

  // Publish the header height (top bar + menu row, measured at the top of the page) as --header-h,
  // so heroes and pages always start below it — on every screen size.
  const headerRef = useRef<HTMLElement>(null);
  // Layout effect: measured before the first paint, so the page never starts too short and then grows.
  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const update = () => {
      if (window.scrollY > 40) return; // collapsed state while scrolling — keep the full height
      const h = `${Math.ceil(el.getBoundingClientRect().height)}px`;
      document.documentElement.style.setProperty('--header-h', h);
      try {
        // index.html applies this on the next refresh, before any JavaScript runs.
        localStorage.setItem(`ght:header-h:${window.innerWidth}`, h);
      } catch {
        /* ignore */
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <>
      <a href="#main" className="sr-only z-[200] rounded-full bg-gold px-5 py-3 font-semibold text-deep focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <motion.header
        ref={headerRef}
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow] duration-500',
          solid ? 'bg-ivory/90 shadow-[0_1px_0_rgb(18_59_42/0.08),0_10px_30px_-15px_rgb(10_36_26/0.25)] backdrop-blur-xl' : 'bg-transparent',
        )}
      >
        <TrustBar collapsed={solid} />
        <div className={cn('container-page flex max-w-[96rem] items-center justify-between gap-4 transition-[padding] duration-500 xl:gap-5', solid ? 'py-3' : 'py-5')}>
          <Logo light={!solid} />

          <nav aria-label="Main navigation" className="hidden xl:block">
            <ul className="flex items-center gap-0.5">
              {NAV_ITEMS.map((l) =>
                'children' in l ? (
                  <NavDropdown key={l.label} label={l.label} items={l.children} solid={solid} />
                ) : (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    end={l.to === '/'}
                    className={({ isActive }) =>
                      cn(
                        'group relative block whitespace-nowrap px-2 py-2 text-[0.9rem] font-semibold transition-colors 2xl:px-3',
                        solid ? (isActive ? 'text-forest' : 'text-charcoal/80 hover:text-forest') : isActive ? 'text-gold' : 'text-white/85 hover:text-white',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {l.label}
                        <span
                          className={cn(
                            'absolute inset-x-3 -bottom-0.5 h-[2px] origin-left rounded-full bg-gold transition-transform duration-500 ease-[var(--ease-premium)]',
                            isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100',
                          )}
                        />
                      </>
                    )}
                  </NavLink>
                </li>
                ),
              )}
            </ul>
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden md:block xl:hidden nav:block">
              <ButtonLink to="/volunteer" variant={solid ? 'outline' : 'outline-light'} size="sm" icon={<HandHeart className="h-4 w-4" />}>
                Become a Volunteer
              </ButtonLink>
            </span>
            <span className="hidden sm:block">
              <ButtonLink to="/donate" size="sm" icon={<HeartHandshake className="h-4 w-4" />}>
                Donate Now
              </ButtonLink>
            </span>
            <button
              ref={toggleRef}
              onClick={() => setOpen((o) => !o)}
              className={cn(
                'grid h-11 w-11 place-items-center rounded-full transition-colors xl:hidden',
                solid ? 'bg-forest text-white hover:bg-forest-700' : 'bg-white/15 text-white backdrop-blur hover:bg-white/25',
              )}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={open ? 'x' : 'menu'} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.2 }}>
                  {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>
      </motion.header>

      {/* Mobile / tablet menu: full-screen branded panel with its own header row */}
      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            className="fixed inset-0 z-[80] flex flex-col overflow-hidden bg-deep text-white xl:hidden"
            initial={{ clipPath: 'circle(0% at calc(100% - 2.75rem) 2.75rem)' }}
            animate={{ clipPath: 'circle(150% at calc(100% - 2.75rem) 2.75rem)' }}
            exit={{ clipPath: 'circle(0% at calc(100% - 2.75rem) 2.75rem)' }}
            transition={{ duration: 0.55, ease: [0.77, 0, 0.18, 1] }}
          >
            {/* Decorative glow + grain */}
            <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/15 blur-3xl" />
            <div aria-hidden className="grain pointer-events-none absolute inset-0" />

            <div className="relative flex items-center justify-between px-5 py-3 sm:px-8">
              <Logo light />
              <button
                ref={closeRef}
                onClick={() => setOpen(false)}
                className="grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white ring-1 ring-white/15 transition hover:bg-gold hover:text-deep"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav aria-label="Mobile navigation" className="relative flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-4 sm:px-8">
              <motion.ul
                initial="hidden"
                animate="show"
                variants={{ show: { transition: { staggerChildren: 0.045, delayChildren: 0.2 } } }}
                className="divide-y divide-white/10 border-y border-white/10"
              >
                {NAV_ITEMS.map((l, i) =>
                  'children' in l ? (
                    <motion.li key={l.label} variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { ease: [0.22, 1, 0.36, 1], duration: 0.5 } } }}>
                      <MobileGroup index={i} label={l.label} items={l.children} />
                    </motion.li>
                  ) : (
                  <motion.li key={l.to} variants={{ hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { ease: [0.22, 1, 0.36, 1], duration: 0.5 } } }}>
                    <NavLink
                      to={l.to}
                      end={l.to === '/'}
                      className={({ isActive }) =>
                        cn('group flex min-h-[3.4rem] items-center gap-4 py-2 transition-colors', isActive ? 'text-gold' : 'text-white hover:text-gold-light')
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className={cn('w-6 text-[11px] font-bold tabular-nums tracking-widest', isActive ? 'text-gold' : 'text-white/35')}>{String(i + 1).padStart(2, '0')}</span>
                          <span className="flex-1 font-display text-[1.45rem] leading-none sm:text-[1.7rem]">{l.label}</span>
                          <ArrowUpRight
                            className={cn('h-4 w-4 transition-all duration-300', isActive ? 'text-gold opacity-100' : 'opacity-0 group-hover:translate-x-0.5 group-hover:opacity-60')}
                            aria-hidden
                          />
                        </>
                      )}
                    </NavLink>
                  </motion.li>
                  ),
                )}
              </motion.ul>

              <motion.div className="mt-7 grid grid-cols-2 gap-3" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55, duration: 0.5 }}>
                <ButtonLink to="/donate" icon={<HeartHandshake className="h-4 w-4" />} className="w-full px-4">
                  Donate
                </ButtonLink>
                <ButtonLink to="/volunteer" variant="outline-light" icon={<HandHeart className="h-4 w-4" />} className="w-full px-4">
                  Volunteer
                </ButtonLink>
              </motion.div>

              {(org?.contact.email || org?.contact.phone) && (
                <motion.div className="mt-7 space-y-2 text-sm text-white/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}>
                  {org.contact.phone && (
                    <a href={`tel:${org.contact.phone.replace(/\s/g, '')}`} className="flex items-center gap-2 hover:text-gold">
                      <Phone className="h-4 w-4 text-gold" aria-hidden /> {org.contact.phone}
                    </a>
                  )}
                  {org.contact.email && (
                    <a href={`mailto:${org.contact.email}`} className="flex items-center gap-2 break-all hover:text-gold">
                      <Mail className="h-4 w-4 shrink-0 text-gold" aria-hidden /> {org.contact.email}
                    </a>
                  )}
                </motion.div>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

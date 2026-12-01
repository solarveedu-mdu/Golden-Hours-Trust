import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, HandHeart, HeartHandshake, Mail, Menu, Phone, X } from 'lucide-react';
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

  return (
    <>
      <a href="#main" className="sr-only z-[200] rounded-full bg-gold px-5 py-3 font-semibold text-deep focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>
      <motion.header
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,padding] duration-500',
          solid ? 'bg-ivory/90 py-3 shadow-[0_1px_0_rgb(18_59_42/0.08),0_10px_30px_-15px_rgb(10_36_26/0.25)] backdrop-blur-xl' : 'bg-transparent py-5',
        )}
      >
        <div className="container-page flex max-w-[96rem] items-center justify-between gap-4 xl:gap-5">
          <Logo light={!solid} />

          <nav aria-label="Main navigation" className="hidden xl:block">
            <ul className="flex items-center gap-0.5">
              {NAV_LINKS.map((l) => (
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
              ))}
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
                {NAV_LINKS.map((l, i) => (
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
                ))}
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

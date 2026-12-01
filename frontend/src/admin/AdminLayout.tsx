import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronsLeft,
  ExternalLink,
  FileText,
  Globe,
  HandCoins,
  HandHeart,
  Heart,
  Home,
  Image,
  Info,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquareQuote,
  Newspaper,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  UserCog,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useBodyScrollLock } from '@/hooks';
import { cn } from '@/utils';
import { useAuth } from './auth';
import { LogoMark } from '@/components/Logo';
import { useSiteName } from '@/context/OrganizationContext';
import { Shimmer } from './components/ui';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  superOnly?: boolean;
}
const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'Overview', items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard }] },
  {
    group: 'Website CMS',
    items: [
      { to: '/admin/cms', label: 'Website CMS', icon: Globe },
      { to: '/admin/cms/home', label: 'Homepage', icon: Home },
      { to: '/admin/cms/about', label: 'About Us', icon: Info },
    ],
  },
  {
    group: 'Content',
    items: [
      { to: '/admin/causes', label: 'Causes', icon: Target },
      { to: '/admin/projects', label: 'Projects', icon: Sparkles },
      { to: '/admin/events', label: 'Events', icon: CalendarDays },
      { to: '/admin/gallery', label: 'Gallery', icon: Image },
      { to: '/admin/testimonials', label: 'Testimonials', icon: MessageSquareQuote },
      { to: '/admin/success-stories', label: 'Success Stories', icon: FileText },
      { to: '/admin/team', label: 'Team', icon: UsersRound },
    ],
  },
  {
    group: 'People & Giving',
    items: [
      { to: '/admin/donations', label: 'Donations', icon: HandCoins },
      { to: '/admin/donors', label: 'Donors', icon: Heart },
      { to: '/admin/volunteers', label: 'Volunteers', icon: HandHeart },
      { to: '/admin/enquiries', label: 'Contact Enquiries', icon: Mail },
      { to: '/admin/newsletter', label: 'Newsletter', icon: Newspaper },
    ],
  },
  {
    group: 'System',
    items: [
      { to: '/admin/seo', label: 'SEO Settings', icon: Search },
      { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
      { to: '/admin/users', label: 'Admin Users', icon: UserCog, superOnly: true },
      { to: '/admin/settings', label: 'Settings', icon: Settings },
    ],
  },
];

function SidebarContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { user } = useAuth();
  const siteName = useSiteName();
  return (
    <nav aria-label="Admin navigation" className="flex h-full flex-col">
      <div className={cn('flex h-16 shrink-0 items-center gap-3 border-b border-white/10', collapsed ? 'justify-center px-2' : 'px-5')}>
        <LogoMark size="sm" />
        {!collapsed && (
          <span className="min-w-0 whitespace-nowrap leading-none">
            <span className="block truncate font-display text-base font-bold text-white" title={siteName}>{siteName}</span>
            <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-gold">Admin</span>
          </span>
        )}
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-4">
        {NAV.map((g) => {
          const items = g.items.filter((i) => !i.superOnly || user?.role === 'SUPER_ADMIN');
          if (!items.length) return null;
          return (
            <div key={g.group} className="mb-5">
              {!collapsed && <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">{g.group}</p>}
              <ul className="space-y-0.5">
                {items.map((i) => (
                  <li key={i.to}>
                    <NavLink
                      to={i.to}
                      end={i.to === '/admin' || i.to === '/admin/cms'}
                      onClick={onNavigate}
                      title={collapsed ? i.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'group relative flex min-h-10 items-center gap-3 rounded-xl text-sm font-medium transition-colors',
                          collapsed ? 'justify-center px-2' : 'px-3',
                          isActive ? 'bg-white/10 text-white' : 'text-white/65 hover:bg-white/5 hover:text-white',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && <motion.span layoutId="admin-nav-active" className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-gold" />}
                          <i.icon className={cn('h-[18px] w-[18px] shrink-0', isActive && 'text-gold')} aria-hidden />
                          {collapsed ? <span className="sr-only">{i.label}</span> : <span className="truncate">{i.label}</span>}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <a
        href="/"
        target="_blank"
        rel="noreferrer"
        className={cn('m-3 flex min-h-10 items-center gap-3 rounded-xl border border-white/10 text-sm text-white/70 hover:bg-white/5 hover:text-white', collapsed ? 'justify-center' : 'px-3')}
      >
        <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
        {collapsed ? <span className="sr-only">View website</span> : 'View website'}
      </a>
    </nav>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  if (!user) return null;
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-forest/5">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-forest text-sm font-bold text-gold">{user.name.charAt(0).toUpperCase()}</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-semibold text-forest">{user.name}</span>
          <span className="block text-xs text-muted">{user.role === 'SUPER_ADMIN' ? 'Super admin' : 'Editor'}</span>
        </span>
        <ChevronDown className={cn('hidden h-4 w-4 text-muted transition-transform sm:block', open && 'rotate-180')} aria-hidden />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="absolute right-0 top-full z-50 mt-2 w-60 origin-top-right overflow-hidden rounded-2xl bg-white p-1.5 shadow-lift ring-1 ring-forest/10"
          >
            <p className="truncate px-3 py-2 text-xs text-muted">{user.email}</p>
            <NavLink role="menuitem" to="/admin/settings#password" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-forest hover:bg-cream">
              <KeyRound className="h-4 w-4" aria-hidden /> Change password
            </NavLink>
            <button role="menuitem" onClick={() => void logout()} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-red-700 hover:bg-red-50">
              <LogOut className="h-4 w-4" aria-hidden /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ContentFallback() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading">
      <Shimmer className="h-9 w-56" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Shimmer key={i} className="h-28" />
        ))}
      </div>
      <Shimmer className="h-72" />
    </div>
  );
}

export function AdminLayout() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('ght-admin-sidebar') === 'collapsed');
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  useBodyScrollLock(mobileOpen);
  useEffect(() => setMobileOpen(false), [pathname]);
  useEffect(() => localStorage.setItem('ght-admin-sidebar', collapsed ? 'collapsed' : 'expanded'), [collapsed]);

  return (
    <div className="min-h-screen bg-ivory font-sans">
      <a href="#admin-main" className="sr-only z-[300] rounded-xl bg-gold px-4 py-2 font-semibold text-deep focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to content
      </a>

      {/* Desktop/tablet sidebar: compact rail on tablet (md), collapsible on desktop (lg+) */}
      <aside className={cn('fixed inset-y-0 left-0 z-40 hidden bg-deep transition-[width] duration-300 md:block', collapsed ? 'md:w-[76px]' : 'md:w-[76px] lg:w-64')}>
        <div className="hidden h-full lg:block">
          <SidebarContent collapsed={collapsed} />
        </div>
        <div className="h-full lg:hidden">
          <SidebarContent collapsed />
        </div>
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-deep/60 md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-deep shadow-2xl md:hidden"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 300 }}
            >
              <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full text-white/80 hover:bg-white/10" aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
              <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className={cn('transition-[padding] duration-300', collapsed ? 'md:pl-[76px]' : 'md:pl-[76px] lg:pl-64')}>
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-forest/5 bg-ivory/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-2">
            <button onClick={() => setMobileOpen(true)} className="grid h-10 w-10 place-items-center rounded-xl text-forest hover:bg-forest/5 md:hidden" aria-label="Open menu" aria-expanded={mobileOpen}>
              <Menu className="h-5 w-5" />
            </button>
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="hidden h-10 w-10 place-items-center rounded-xl text-forest hover:bg-forest/5 lg:grid"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-pressed={collapsed}
            >
              <ChevronsLeft className={cn('h-5 w-5 transition-transform', collapsed && 'rotate-180')} />
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald/10 px-3 py-1 text-xs font-semibold text-emerald">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> <span className="hidden sm:inline">Secure session</span>
            </span>
          </div>
          <UserMenu />
        </header>
        <main id="admin-main" className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 lg:py-8">
          <Suspense fallback={<ContentFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}


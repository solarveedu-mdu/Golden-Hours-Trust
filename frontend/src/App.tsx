import { lazy, Suspense, type ComponentType } from 'react';
import { Route, Routes } from 'react-router-dom';
import { RootLayout } from './layouts/RootLayout';
import HomePage from './pages/HomePage';

/**
 * Route-level code splitting with preload: every page except the homepage loads on demand, but once a
 * page's code has been fetched (e.g. by preloadRoute() before the first paint) it renders immediately —
 * no Suspense fallback, so a refresh shows the page and its photo straight away.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function page(load: () => Promise<{ default: ComponentType<any> }>) {
  let mod: { default: ComponentType<any> } | null = null;
  let pending: Promise<{ default: ComponentType<any> }> | null = null;
  const preload = () => (pending ??= load().then((m) => (mod = m)));
  // A single lazy component per page, so it is never unmounted/remounted. When the code was
  // preloaded, hand React an already-resolved thenable: it renders at once, without suspending.
  const Page = lazy(() => (mod ? ({ then: (resolve: (m: typeof mod) => void) => resolve(mod) } as unknown as Promise<{ default: ComponentType<any> }>) : preload()));
  return Object.assign(Page, { preload });
}
const AboutPage = page(() => import('./pages/AboutPage'));
const CausesPage = page(() => import('./pages/CausesPage'));
const CauseDetailPage = page(() => import('./pages/CauseDetailPage'));
const ProjectsPage = page(() => import('./pages/ProjectsPage'));
const ProjectDetailPage = page(() => import('./pages/ProjectDetailPage'));
const ImpactPage = page(() => import('./pages/ImpactPage'));
const GalleryPage = page(() => import('./pages/GalleryPage'));
const EventsPage = page(() => import('./pages/EventsPage'));
const EventDetailPage = page(() => import('./pages/EventDetailPage'));
const ContactPage = page(() => import('./pages/ContactPage'));
const DonatePage = page(() => import('./pages/DonatePage'));
const DonationStatusPage = page(() => import('./pages/DonationStatusPage'));
const LegacyDonationRedirect = page(() => import('./pages/DonationStatusPage').then((m) => ({ default: m.LegacyDonationRedirect })));
const VolunteerPage = page(() => import('./pages/VolunteerPage'));
const LegalPage = page(() => import('./pages/LegalPage'));
const UnsubscribePage = page(() => import('./pages/UnsubscribePage'));
const NotFoundPage = page(() => import('./pages/NotFoundPage'));
// The admin panel is a separate lazy bundle; public visitors never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'));

/** Fetch the code for the page at `pathname` (used before the first render). */
export function preloadRoute(pathname: string): Promise<unknown> {
  const [first = '', second] = pathname.split('/').filter(Boolean);
  const map: Record<string, { preload: () => Promise<unknown> } | undefined> = {
    about: AboutPage,
    causes: second ? CauseDetailPage : CausesPage,
    projects: second ? ProjectDetailPage : ProjectsPage,
    impact: ImpactPage,
    gallery: GalleryPage,
    events: second ? EventDetailPage : EventsPage,
    contact: ContactPage,
    donate: second === 'status' ? DonationStatusPage : second ? LegacyDonationRedirect : DonatePage,
    volunteer: VolunteerPage,
    'privacy-policy': LegalPage,
    terms: LegalPage,
    newsletter: UnsubscribePage,
  };
  if (first === '' || first === 'admin') return Promise.resolve();
  return (map[first] ?? NotFoundPage).preload();
}

export function App() {
  return (
    <Routes>
      <Route
        path="admin/*"
        element={
          <Suspense fallback={<div className="min-h-screen bg-ivory" />}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route element={<RootLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="causes" element={<CausesPage />} />
        <Route path="causes/:slug" element={<CauseDetailPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:slug" element={<ProjectDetailPage />} />
        <Route path="impact" element={<ImpactPage />} />
        <Route path="gallery" element={<GalleryPage />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="events/:slug" element={<EventDetailPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="donate" element={<DonatePage />} />
        <Route path="donate/status" element={<DonationStatusPage />} />
        <Route path="donate/success" element={<LegacyDonationRedirect />} />
        <Route path="donate/failed" element={<LegacyDonationRedirect />} />
        <Route path="volunteer" element={<VolunteerPage />} />
        <Route path="privacy-policy" element={<LegalPage kind="privacy" />} />
        <Route path="terms" element={<LegalPage kind="terms" />} />
        <Route path="newsletter/unsubscribe" element={<UnsubscribePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

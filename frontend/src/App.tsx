import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { RootLayout } from './layouts/RootLayout';
import HomePage from './pages/HomePage';

// Route-level code splitting: every page except the homepage loads on demand.
const AboutPage = lazy(() => import('./pages/AboutPage'));
const CausesPage = lazy(() => import('./pages/CausesPage'));
const CauseDetailPage = lazy(() => import('./pages/CauseDetailPage'));
const ProjectsPage = lazy(() => import('./pages/ProjectsPage'));
const ProjectDetailPage = lazy(() => import('./pages/ProjectDetailPage'));
const ImpactPage = lazy(() => import('./pages/ImpactPage'));
const GalleryPage = lazy(() => import('./pages/GalleryPage'));
const EventsPage = lazy(() => import('./pages/EventsPage'));
const EventDetailPage = lazy(() => import('./pages/EventDetailPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const DonatePage = lazy(() => import('./pages/DonatePage'));
const DonationStatusPage = lazy(() => import('./pages/DonationStatusPage'));
const LegacyDonationRedirect = lazy(() => import('./pages/DonationStatusPage').then((m) => ({ default: m.LegacyDonationRedirect })));
const VolunteerPage = lazy(() => import('./pages/VolunteerPage'));
const LegalPage = lazy(() => import('./pages/LegalPage'));
const UnsubscribePage = lazy(() => import('./pages/UnsubscribePage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
// The admin panel is a separate lazy bundle; public visitors never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'));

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

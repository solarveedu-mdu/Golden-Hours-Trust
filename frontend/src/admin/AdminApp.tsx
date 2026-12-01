import { lazy, Suspense, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ClipboardList } from 'lucide-react';
import { AuthProvider, useAuth } from './auth';
import { AdminLayout } from './AdminLayout';
import { ConfirmProvider, Shimmer, ToastProvider } from './components/ui';
import { ResourcePage } from './pages/ResourcePage';
import { EventsShowcaseCard } from './components/EventsShowcaseCard';
import { adminUsersDef, causesDef, eventsDef, galleryDef, projectsDef, seoDef, storiesDef, testimonialsDef } from './resources';
import { useSiteName } from '@/context/OrganizationContext';

// Every admin screen is its own chunk — the public website never downloads admin code.
const LoginPage = lazy(() => import('./pages/LoginPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const AboutCmsPage = lazy(() => import('./pages/AboutCmsPage'));
const TeamAdminPage = lazy(() => import('./pages/TeamAdminPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const CmsOverviewPage = lazy(() => import('./pages/CmsPages').then((m) => ({ default: m.CmsOverviewPage })));
const HomepageCmsPage = lazy(() => import('./pages/CmsPages').then((m) => ({ default: m.HomepageCmsPage })));
const sub = (name: 'DonationsPage' | 'DonorsPage' | 'VolunteersPage' | 'EnquiriesPage' | 'NewsletterPage') =>
  lazy(() => import('./pages/SubmissionPages').then((m) => ({ default: m[name] })));
const DonationsPage = sub('DonationsPage');
const DonorsPage = sub('DonorsPage');
const VolunteersPage = sub('VolunteersPage');
const EnquiriesPage = sub('EnquiriesPage');
const NewsletterPage = sub('NewsletterPage');
const EventRegistrations = lazy(() => import('./pages/SubmissionPages').then((m) => ({ default: m.EventRegistrations })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, gcTime: 5 * 60_000, retry: 1, refetchOnWindowFocus: false },
  },
});

function RequireAuth({ children, superOnly }: { children: React.ReactNode; superOnly?: boolean }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-ivory" role="status" aria-label="Loading">
        <Shimmer className="h-12 w-12 rounded-full" />
      </div>
    );
  }
  if (!user) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  if (superOnly && user.role !== 'SUPER_ADMIN') return <Navigate to="/admin" replace />;
  return <>{children}</>;
}

/** Events list plus a registrations drawer per event. */
function EventsAdmin() {
  const [ev, setEv] = useState<{ id: number; title: string } | null>(null);
  return (
    <>
      <EventsShowcaseCard />
      <ResourcePage
        def={{
          ...eventsDef,
          extraActions: (r) => (
            <button className="grid h-9 w-9 place-items-center rounded-lg text-forest hover:bg-cream" onClick={() => setEv({ id: r.id, title: r.title })} aria-label={`Registrations for ${r.title}`}>
              <ClipboardList className="h-4 w-4" />
            </button>
          ),
        }}
      />
      <Suspense fallback={null}>
        <EventRegistrations eventId={ev?.id ?? null} title={ev?.title ?? ''} onClose={() => setEv(null)} />
      </Suspense>
    </>
  );
}

export default function AdminApp() {
  const siteName = useSiteName();
  return (
    <QueryClientProvider client={queryClient}>
      <title>{`Admin | ${siteName}`}</title>
      <meta name="robots" content="noindex, nofollow" />
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <Suspense fallback={<div className="min-h-screen bg-ivory" />}>
              <Routes>
                <Route path="login" element={<LoginPage />} />
                <Route
                  element={
                    <RequireAuth>
                      <AdminLayout />
                    </RequireAuth>
                  }
                >
                  <Route index element={<DashboardPage />} />
                  <Route path="cms" element={<CmsOverviewPage />} />
                  <Route path="cms/home" element={<HomepageCmsPage />} />
                  <Route path="cms/about" element={<AboutCmsPage />} />
                  <Route path="causes" element={<ResourcePage key="causes" def={causesDef} />} />
                  <Route path="projects" element={<ResourcePage key="projects" def={projectsDef} />} />
                  <Route path="events" element={<EventsAdmin />} />
                  <Route path="gallery" element={<ResourcePage key="gallery" def={galleryDef} />} />
                  <Route path="testimonials" element={<ResourcePage key="testimonials" def={testimonialsDef} />} />
                  <Route path="success-stories" element={<ResourcePage key="stories" def={storiesDef} />} />
                  <Route path="team" element={<TeamAdminPage />} />
                  <Route path="seo" element={<ResourcePage key="seo" def={seoDef} />} />
                  <Route path="donations" element={<DonationsPage />} />
                  <Route path="donors" element={<DonorsPage />} />
                  <Route path="volunteers" element={<VolunteersPage />} />
                  <Route path="enquiries" element={<EnquiriesPage />} />
                  <Route path="newsletter" element={<NewsletterPage />} />
                  <Route path="reports" element={<ReportsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route
                    path="users"
                    element={
                      <RequireAuth superOnly>
                        <ResourcePage key="users" def={adminUsersDef} />
                      </RequireAuth>
                    }
                  />
                  <Route path="*" element={<Navigate to="/admin" replace />} />
                </Route>
              </Routes>
            </Suspense>
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

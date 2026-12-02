import { Suspense, useEffect, useRef } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import { WhatsappIcon } from '@/components/ui/SocialIcons';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { useOrganization } from '@/context/OrganizationContext';
import { useScrolled } from '@/hooks';
import { releaseInstantHero, releaseSplash, SITE_URL, whatsappLink } from '@/utils';
import { usePreviewMode } from '@/hooks/usePageContent';
import { Eye } from 'lucide-react';

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.001 });
  return <motion.div aria-hidden style={{ scaleX }} className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-gold-deep via-gold to-gold-light" />;
}

function FloatingActions() {
  const { org } = useOrganization();
  const show = useScrolled(600);
  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 sm:bottom-8 sm:right-8">
      <AnimatePresence>
        {show && (
          <motion.button
            key="top"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            whileHover={{ y: -3 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="grid h-12 w-12 place-items-center rounded-full bg-forest text-gold shadow-lift"
            aria-label="Back to top"
          >
            <ArrowUp className="h-5 w-5" />
          </motion.button>
        )}
      </AnimatePresence>
      {org?.contact.whatsapp && (
        <motion.a
          href={whatsappLink(org.contact.whatsapp, `Hello ${org.name}, I would like to know more about your work.`)}
          target="_blank"
          rel="noopener noreferrer"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1.2 }}
          whileHover={{ scale: 1.06 }}
          className="relative grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lift"
          aria-label="Chat with us on WhatsApp"
        >
          <span className="absolute inset-0 animate-ping rounded-full bg-[#25D366]/40" aria-hidden />
          <WhatsappIcon className="relative h-7 w-7" />
        </motion.a>
      )}
    </div>
  );
}

/** Organisation structured data — only includes details that are verified/present. */
function OrganizationJsonLd() {
  const { org } = useOrganization();
  if (!org) return null;
  const sameAs = Object.values(org.socialLinks ?? {}).filter(Boolean);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'NGO',
    name: org.name,
    url: SITE_URL,
    logo: org.logoUrl ? (org.logoUrl.startsWith('http') ? org.logoUrl : `${SITE_URL}${org.logoUrl}`) : `${SITE_URL}/favicon.svg`,
    description: org.shortDescription,
    ...(org.contact.email ? { email: org.contact.email } : {}),
    ...(org.contact.phone ? { telephone: org.contact.phone } : {}),
    ...(org.contact.hasAddress ? { address: { '@type': 'PostalAddress', streetAddress: org.contact.address, addressCountry: 'IN' } } : {}),
    ...(org.foundedYear ? { foundingDate: String(org.foundedYear) } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
  return <script type="application/ld+json">{JSON.stringify(data)}</script>;
}

/** Shown when an admin opens a page with ?preview=1 (unpublished CMS content is visible). */
function PreviewBanner() {
  const preview = usePreviewMode();
  if (!preview) return null;
  return (
    <div role="status" className="fixed inset-x-0 bottom-0 z-[70] flex items-center justify-center gap-2 bg-gold px-4 py-2.5 text-sm font-semibold text-deep shadow-lift">
      <Eye className="h-4 w-4" aria-hidden /> Preview mode — hidden sections are visible to signed-in admins only.
    </div>
  );
}

/** While a page's code loads: a plain dark panel matching the page heroes, with no shapes or dots. */
function PageFallback() {
  return <div className="min-h-screen bg-deep" role="status" aria-label="Loading page" />;
}

export function RootLayout() {
  const location = useLocation();
  const outlet = useOutlet();

  // Pages without a big hero photo (or after navigating away): remove index.html's instant photo.
  useEffect(() => {
    const t = setTimeout(() => {
      if (!document.querySelector('[data-hero-photo]')) releaseInstantHero();
    }, 300);
    return () => clearTimeout(t);
  }, [location.pathname]);
  // The page is on screen: don't keep the refresh splash up for a slow hero photo (first visit) —
  // index.html's blurred hero preview covers the photo area until it arrives.
  useEffect(() => {
    const t = setTimeout(releaseSplash, 2200);
    return () => clearTimeout(t);
  }, []);
  const firstPath = useRef(location.pathname);
  useEffect(() => {
    if (location.pathname !== firstPath.current) releaseInstantHero();
  }, [location.pathname]);

  // Scroll to top on route change (keep position for in-page hash links).
  useEffect(() => {
    if (!location.hash) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname, location.hash]);

  return (
    <>
      <ScrollProgress />
      <OrganizationJsonLd />
      <Navbar />
      {/*
        Page changes swap straight from the old page to the new one — no fade-out to an empty
        (white) screen in between. The Suspense boundary sits OUTSIDE the per-page <main>, so while
        a page's code is still downloading React keeps the current page on screen (router
        navigations run in a transition) instead of showing a blank loading panel.
      */}
      <Suspense fallback={<PageFallback />}>
        <main id="main" key={location.pathname} tabIndex={-1} className="min-h-screen outline-none">
          {outlet}
        </main>
      </Suspense>
      <Footer />
      <FloatingActions />
      <PreviewBanner />
    </>
  );
}

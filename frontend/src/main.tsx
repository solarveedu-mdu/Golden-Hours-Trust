import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { App } from './App';
import { OrganizationProvider } from './context/OrganizationContext';
// Self-hosted brand fonts (latin subsets only) — no render-blocking third-party requests.
import '@fontsource-variable/plus-jakarta-sans/wght.css';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import './index.css';
import { peekCache } from './hooks/useApi';
import { preloadHeroImage } from './sections/home/heroImages';
import { HERO_IMAGE } from './assets/images';

// Start downloading the first hero image right away (before React renders) on the homepage.
if (window.location.pathname === '/') {
  const home = peekCache<{ sections: { key: string; image: string | null }[] }>('page:home:live');
  const first = home?.sections.find((s) => s.key.startsWith('slide-') && s.image)?.image;
  preloadHeroImage(first ?? HERO_IMAGE, true);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* reducedMotion="user" honours the OS "reduce motion" accessibility setting everywhere. */}
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <OrganizationProvider>
          <App />
        </OrganizationProvider>
      </BrowserRouter>
    </MotionConfig>
  </StrictMode>,
);

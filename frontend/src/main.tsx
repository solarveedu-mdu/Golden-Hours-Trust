import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { App, preloadRoute } from './App';
import { OrganizationProvider } from './context/OrganizationContext';
// Self-hosted brand fonts (latin subsets only) — no render-blocking third-party requests.
import '@fontsource-variable/plus-jakarta-sans/wght.css';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import './index.css';
import { peekCache } from './hooks/useApi';
import { preloadHeroImage } from './sections/home/heroImages';
import { HERO_IMAGE } from './assets/images';
import { setupPrefetch } from './services/prefetch';

// Start downloading the first hero image right away (before React renders) on the homepage.
if (window.location.pathname === '/') {
  const home = peekCache<{ sections: { key: string; image: string | null }[] }>('page:home:live');
  const first = home?.sections.find((s) => s.key.startsWith('slide-') && s.image)?.image;
  preloadHeroImage(first ?? HERO_IMAGE, true);
}

// After a new deploy, old page files no longer exist: reload once to get the new version.
window.addEventListener('vite:preloadError', (event) => {
  if (sessionStorage.getItem('ght:reloaded')) return;
  sessionStorage.setItem('ght:reloaded', '1');
  event.preventDefault();
  window.location.reload();
});
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('ght:reloaded'), 10000));

// Fetch the current page's code first (max 3 s), so the first paint is the real page — no loading panel.
const render = () =>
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
void Promise.race([preloadRoute(window.location.pathname).catch(() => undefined), new Promise((r) => setTimeout(r, 3000))]).then(render);
// Load other pages ahead of time, so page changes never show an empty screen.
setupPrefetch(preloadRoute);

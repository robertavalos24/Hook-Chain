import { flushSync } from 'react-dom';
import { preloadRoute } from './routeChunks';

/**
 * The storefront's one page change: the old page lifts away and the next one rises in
 * (the animation itself is in index.css, under "Page changes").
 * Link clicks (App.tsx) and the logo (StudioHeader.tsx) both go through here, so they look the same.
 */

type Navigate = (to: string) => void;

export const isAdminPath = (path: string) => /^\/admin(\/|$)/.test(path);

/** False for browsers without the View Transitions API, reduced-motion visitors, and anything under /admin. */
export function canAnimatePageChange(pathname: string): boolean {
  if (typeof (document as any).startViewTransition !== 'function') return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return !isAdminPath(pathname) && !isAdminPath(window.location.pathname);
}

/**
 * Resolves once the new page has rendered without a loading placeholder (max ~400ms).
 * Polls with timers: the browser pauses animation frames while a view transition is updating.
 */
function waitForPageReady(): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    const check = () => {
      if (!document.querySelector('[data-page-loading]') || performance.now() - start > 400) resolve();
      else setTimeout(check, 16);
    };
    setTimeout(check, 0);
  });
}

let changing = false;
export const isPageChanging = () => changing;

/**
 * Plays the page change to `url`. Check canAnimatePageChange first.
 * `bagPhoto`: a product card's photo that grows into the product page's main photo.
 */
export function playPageChange(navigate: Navigate, url: URL, bagPhoto: HTMLElement | null = null): void {
  if (changing) return;
  changing = true;
  const startedOn = window.location.pathname;
  // Load the next page's code and bag list first (max ~1.2s) so the transition shows the real page.
  const ready = Promise.race([preloadRoute(url.pathname), new Promise((r) => setTimeout(r, 1200))]);
  ready.then(() => {
    // The visitor went somewhere else meanwhile (Back, or the logo's three-tap studio sign-in): leave them there.
    if (window.location.pathname !== startedOn) {
      changing = false;
      return;
    }
    const root = document.documentElement;
    const shared = Boolean(bagPhoto && document.contains(bagPhoto) && /^\/boutique\/[^/]+/.test(url.pathname));
    if (shared) {
      bagPhoto!.style.setProperty('view-transition-name', 'mx-bag');
      root.setAttribute('data-vt-bag', '');
    }
    const vt = (document as any).startViewTransition(() => {
      if (shared) bagPhoto!.style.removeProperty('view-transition-name');
      // The browser runs this a moment later, so check again.
      if (window.location.pathname !== startedOn) return;
      flushSync(() => navigate(url.pathname + url.search + url.hash));
      window.scrollTo(0, 0);
      return waitForPageReady();
    });
    const done = () => { root.removeAttribute('data-vt-bag'); changing = false; };
    if (vt?.finished) vt.finished.then(done, done); else done();
  });
}

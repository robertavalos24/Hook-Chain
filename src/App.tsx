import React, { Suspense, lazy, useEffect } from 'react';
import { flushSync } from 'react-dom';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import NotFound from './pages/NotFound';

const CommissionBuilder = lazy(loadCommission);
const StudioWorkspace = lazy(() => import('./pages/StudioWorkspace'));
const Boutique = lazy(loadBoutique);
const Archive = lazy(loadArchive);
const Policies = lazy(loadPolicies);
const About = lazy(loadAbout);
const Contact = lazy(loadContact);
const CustomerOrderPage = lazy(loadCustomerOrder);
const LeaveReview = lazy(loadLeaveReview);
const Markets = lazy(loadMarkets);
const Leather = lazy(loadLeather);

import { handleStudioLogoPointerUp } from './components/StudioHeader';
import { useMaisonReveal } from './lib/useMaisonReveal';
import { preloadRoute, loadCommission, loadBoutique, loadArchive, loadPolicies, loadAbout, loadContact, loadCustomerOrder, loadLeaveReview, loadMarkets, loadLeather } from './lib/routeChunks';
import { trackSiteEvent } from './lib/siteStats';

function GlobalNavigationHandler() {
  const navigate = useNavigate();

  useEffect(() => {
    (window as any).__hcNavigate = navigate;

    // 1. Hash change detection for #admin or #admin/*
    const checkHash = () => {
      if (typeof window !== 'undefined' && window.location.hash.startsWith('#admin')) {
        navigate('/admin');
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);

    // 2. Global trigger hook for external modules / staging bar
    (window as any).__triggerAdminLogin = () => {
      navigate('/admin');
    };

    // 3. Document 3-click/tap logo gesture detector (pointerup + 1.5s window)
    const isHeaderLogoTarget = (target: HTMLElement | null): boolean => {
      if (!target || typeof target.closest !== 'function') return false;
      return Boolean(target.closest('header [data-studio-logo="true"], [data-studio-logo="true"]'));
    };

    const handleDocumentPointerUp = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (isHeaderLogoTarget(target)) {
        handleStudioLogoPointerUp(navigate, e);
      }
    };

    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (isHeaderLogoTarget(target)) {
        e.preventDefault();
      }
    };

    document.addEventListener('pointerup', handleDocumentPointerUp, true);
    document.addEventListener('click', handleDocumentClick, true);

    return () => {
      window.removeEventListener('hashchange', checkHash);
      document.removeEventListener('pointerup', handleDocumentPointerUp, true);
      document.removeEventListener('click', handleDocumentClick, true);
      delete (window as any).__triggerAdminLogin;
    };
  }, [navigate]);

  return null;
}

const isAdminPath = (path: string) => /^\/admin(\/|$)/.test(path);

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

/**
 * Maison theme flag + seamless page changes for the public site.
 * - Sets <html data-site="maison|studio"> so the admin keeps its own look.
 * - Plays the ink-curtain page change on same-site link clicks (View Transitions API).
 *   Browsers without it, reduced-motion visitors, and anything under /admin just navigate normally.
 */
function MaisonSiteChrome() {
  const location = useLocation();
  const navigate = useNavigate();
  useMaisonReveal(!isAdminPath(location.pathname));

  useEffect(() => {
    document.documentElement.setAttribute('data-site', isAdminPath(location.pathname) ? 'studio' : 'maison');
  }, [location.pathname]);

  useEffect(() => {
    if (!isAdminPath(location.pathname)) trackSiteEvent('page_view');
  }, [location.pathname]);

  useEffect(() => {
    let pending = false;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const startVT = (document as any).startViewTransition;
      if (typeof startVT !== 'function') return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.closest('[data-studio-logo="true"]')) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download') || anchor.dataset.noTransition !== undefined) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (isAdminPath(url.pathname) || isAdminPath(window.location.pathname)) return;
      if (url.hash && url.pathname === window.location.pathname) return; // in-page anchor
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      if (pending) return;
      pending = true;
      const to = url.pathname + url.search + url.hash;
      // Load the next page's code and bag list first (max ~1.2s) so the transition shows the real page.
      const ready = Promise.race([preloadRoute(url.pathname), new Promise((r) => setTimeout(r, 1200))]);
      ready.then(() => {
        // Shared-element photo: a product card's photo grows into the product page's main photo.
        const card = anchor.closest('.mx-card');
        const bagPhoto = (anchor.matches('[data-vt-bag]') ? anchor : card?.querySelector('[data-vt-bag]')) as HTMLElement | null;
        const root = document.documentElement;
        const shared = Boolean(bagPhoto && document.contains(bagPhoto) && /^\/boutique\/[^/]+/.test(url.pathname));
        if (shared) {
          bagPhoto!.style.setProperty('view-transition-name', 'mx-bag');
          root.setAttribute('data-vt-bag', '');
        }
        const vt = startVT.call(document, () => {
          if (shared) bagPhoto!.style.removeProperty('view-transition-name');
          flushSync(() => navigate(to));
          window.scrollTo(0, 0);
          return waitForPageReady();
        });
        const done = () => { root.removeAttribute('data-vt-bag'); pending = false; };
        if (vt?.finished) vt.finished.then(done, done); else done();
      });
    };
    // Warm the next page as soon as a pointer rests on a link (or a finger touches it).
    const warmed = new Set<string>();
    const onIntent = (e: Event) => {
      const anchor = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || isAdminPath(url.pathname) || warmed.has(url.pathname)) return;
      warmed.add(url.pathname);
      preloadRoute(url.pathname);
    };
    document.addEventListener('pointerover', onIntent, { passive: true });
    document.addEventListener('touchstart', onIntent, { passive: true });
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointerover', onIntent);
      document.removeEventListener('touchstart', onIntent);
    };
  }, [navigate]);

  return null;
}

function StudioRouteFallback() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center px-6 text-current">
      <p className="mx-label opacity-60" data-page-loading>Opening this page…</p>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <GlobalNavigationHandler />
      <MaisonSiteChrome />
      <div className="hc-app-root min-h-screen bg-[#FAF8F5] text-[#1C1917] font-sans antialiased selection:bg-[#008080] selection:text-white">
        <Suspense fallback={<StudioRouteFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/home" element={<Home />} />
          <Route path="/commission" element={<CommissionBuilder />} />
          <Route path="/boutique" element={<Boutique />} />
          <Route path="/boutique/:slug" element={<Boutique />} />
          <Route path="/orders/:orderId" element={<CustomerOrderPage />} />
          <Route path="/order/:orderId" element={<CustomerOrderPage />} />
          <Route path="/review/:orderId" element={<LeaveReview />} />
          <Route path="/archive" element={<Archive />} />
          <Route path="/policies" element={<Policies />} />
          <Route path="/about" element={<About />} />
          <Route path="/our-story" element={<About />} />
          <Route path="/story" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/find-us" element={<Markets />} />
          <Route path="/leather" element={<Leather />} />
          {/* Studio Atelier Workspace & Admin Routes */}
          <Route path="/admin" element={<StudioWorkspace />} />
          <Route path="/admin/dashboard" element={<StudioWorkspace initialTab="dashboard" />} />
          <Route path="/admin/orders" element={<StudioWorkspace initialTab="orders" />} />
          <Route path="/admin/quotes" element={<StudioWorkspace initialTab="quotes" />} />
          <Route path="/admin/materials" element={<StudioWorkspace initialTab="materials" />} />
          <Route path="/admin/recipes" element={<StudioWorkspace initialTab="recipes" />} />
          <Route path="/admin/ready-made" element={<StudioWorkspace initialTab="ready-made" />} />
          <Route path="/admin/markets" element={<StudioWorkspace initialTab="markets" />} />
          <Route path="/admin/discounts" element={<StudioWorkspace initialTab="discounts" />} />
          <Route path="/admin/leather" element={<StudioWorkspace initialTab="leather" />} />
          <Route path="/admin/reviews" element={<StudioWorkspace initialTab="reviews" />} />
          <Route path="/admin/bookkeeping" element={<StudioWorkspace initialTab="bookkeeping" />} />
          <Route path="/admin/settings" element={<StudioWorkspace initialTab="settings" />} />
          <Route path="/admin/pos" element={<StudioWorkspace initialTab="pos" />} />

          {/* Redirect legacy top-level admin paths to canonical /admin/* routes */}
          <Route path="/pos" element={<Navigate to="/admin/pos" replace />} />
          <Route path="/register" element={<Navigate to="/admin/pos" replace />} />
          <Route path="/orders" element={<Navigate to="/admin/orders" replace />} />
          <Route path="/markets" element={<Navigate to="/admin/markets" replace />} />
          <Route path="/reviews" element={<Navigate to="/admin/reviews" replace />} />
          <Route path="/bookkeeping" element={<Navigate to="/admin/bookkeeping" replace />} />
          <Route path="/materials" element={<Navigate to="/admin/materials" replace />} />
          <Route path="/recipes" element={<Navigate to="/admin/recipes" replace />} />
          <Route path="/ready-made" element={<Navigate to="/admin/ready-made" replace />} />
          <Route path="/settings" element={<Navigate to="/admin/settings" replace />} />

          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </div>
    </BrowserRouter>
  );
}

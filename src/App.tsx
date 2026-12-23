import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import NotFound from './pages/NotFound';

const CommissionBuilder = lazy(loadCommission);
const StudioWorkspace = lazy(() => import('./pages/StudioWorkspace'));
const Boutique = lazy(loadBoutique);
const Archive = lazy(loadArchive);
const Policies = lazy(loadPolicies);
const Terms = lazy(loadTerms);
const About = lazy(loadAbout);
const Contact = lazy(loadContact);
const CustomerOrderPage = lazy(loadCustomerOrder);
const LeaveReview = lazy(loadLeaveReview);
const Markets = lazy(loadMarkets);
const Leather = lazy(loadLeather);

import { handleStudioLogoPointerUp } from './components/StudioHeader';
import { useMaisonReveal } from './lib/useMaisonReveal';
import { preloadRoute, loadCommission, loadBoutique, loadArchive, loadPolicies, loadTerms, loadAbout, loadContact, loadCustomerOrder, loadLeaveReview, loadMarkets, loadLeather } from './lib/routeChunks';
import { canAnimatePageChange, isAdminPath, isPageChanging, playPageChange } from './lib/pageChange';
import { fetchPublicCatalog } from './lib/publicCatalogFetch';
import { trackSiteEvent } from './lib/siteStats';

function GlobalNavigationHandler() {
  const navigate = useNavigate();
  // A ref, because the listeners below are set up again after every page change.
  const lastLogoTap = useRef<{ x: number; y: number; at: number } | null>(null);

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

    // While a page change plays, the browser reports taps on the page as a whole, not on the logo.
    // The first tap starts one, so the second and third are recognised by landing in the same spot.
    const isRepeatLogoTap = (e: PointerEvent) =>
      isPageChanging() &&
      lastLogoTap.current !== null &&
      e.timeStamp - lastLogoTap.current.at < 1500 &&
      Math.hypot(e.clientX - lastLogoTap.current.x, e.clientY - lastLogoTap.current.y) < 40;

    const handleDocumentPointerUp = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (isHeaderLogoTarget(target) || isRepeatLogoTap(e)) {
        lastLogoTap.current = { x: e.clientX, y: e.clientY, at: e.timeStamp };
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

const HEADER_PAGES = ['/', '/leather', '/boutique', '/commission', '/about', '/archive', '/contact'];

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

  // Once a page has settled, fetch what the header's pages need. The leather page and the plain text
  // pages don't load the bag list themselves, so leaving them used to pause before the page change.
  useEffect(() => {
    if (isAdminPath(location.pathname)) return;
    const timer = setTimeout(() => HEADER_PAGES.forEach((path) => void preloadRoute(path)), 1500);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.closest('[data-studio-logo="true"]')) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download') || anchor.dataset.noTransition !== undefined) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (!canAnimatePageChange(url.pathname)) return;
      if (url.hash && url.pathname === window.location.pathname) return; // in-page anchor
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      const bagPhoto = anchor.matches('[data-vt-bag]') ? anchor : anchor.closest('.mx-card')?.querySelector<HTMLElement>('[data-vt-bag]');
      playPageChange(navigate, url, bagPhoto || null);
    };
    // Warm the next page as soon as a pointer rests on a link (or a finger touches it).
    const warmed = new Set<string>();
    const onIntent = (e: Event) => {
      const target = e.target as HTMLElement | null;
      // Reaching for the header (or the phone menu in it): most of its pages need the bag list, so have a recent one ready.
      if (target?.closest?.('header') && !isAdminPath(window.location.pathname)) fetchPublicCatalog().catch(() => undefined);
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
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
          <Route path="/terms" element={<Terms />} />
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

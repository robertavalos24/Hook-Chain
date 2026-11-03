import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useNavigate, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import CommissionBuilder from './pages/CommissionBuilder';
import StudioWorkspace from './pages/StudioWorkspace';
import Boutique from './pages/Boutique';
import Archive from './pages/Archive';
import Policies from './pages/Policies';
import About from './pages/About';
import Contact from './pages/Contact';
import PosRegisterPage from './pages/PosRegisterPage';
import CustomerOrderPage from './pages/CustomerOrderPage';
import NotFound from './pages/NotFound';

import { handleStudioLogoPointerUp } from './components/StudioHeader';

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

export default function App() {
  return (
    <BrowserRouter>
      <GlobalNavigationHandler />
      <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] font-sans antialiased selection:bg-[#008080] selection:text-white">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/home" element={<Home />} />
          <Route path="/commission" element={<CommissionBuilder />} />
          <Route path="/boutique" element={<Boutique />} />
          <Route path="/boutique/:slug" element={<Boutique />} />
          <Route path="/orders/:orderId" element={<CustomerOrderPage />} />
          <Route path="/order/:orderId" element={<CustomerOrderPage />} />
          <Route path="/archive" element={<Archive />} />
          <Route path="/policies" element={<Policies />} />
          <Route path="/about" element={<About />} />
          <Route path="/our-story" element={<About />} />
          <Route path="/story" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          {/* Studio Atelier Workspace & Admin Routes */}
          <Route path="/admin" element={<StudioWorkspace />} />
          <Route path="/admin/dashboard" element={<StudioWorkspace initialTab="dashboard" />} />
          <Route path="/admin/orders" element={<StudioWorkspace initialTab="orders" />} />
          <Route path="/admin/quotes" element={<StudioWorkspace initialTab="quotes" />} />
          <Route path="/admin/materials" element={<StudioWorkspace initialTab="materials" />} />
          <Route path="/admin/recipes" element={<StudioWorkspace initialTab="recipes" />} />
          <Route path="/admin/ready-made" element={<StudioWorkspace initialTab="ready-made" />} />
          <Route path="/admin/markets" element={<StudioWorkspace initialTab="markets" />} />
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
      </div>
    </BrowserRouter>
  );
}

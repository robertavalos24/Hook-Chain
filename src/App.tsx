/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AppProvider, useAppContext } from './store';
import { ThemeProvider } from './context/ThemeContext';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { ReadyMadeInventory } from './components/ReadyMadeInventory';
import { Materials } from './components/Materials';
import { Recipes } from './components/Recipes';
import { Orders } from './components/Orders';
import { Settings } from './components/Settings';
import { CustomerOrderPortal } from './components/CustomerOrderPortal';
import { CustomerOrderTracker } from './components/CustomerOrderTracker';
import { VipDropAdminManager } from './components/VipDropAdminManager';
import { RestoreModal } from './components/RestoreModal';
import { AdminAuthModal } from './components/AdminAuthModal';
import { Cloud, CheckCircle2 } from 'lucide-react';

function SyncIndicator() {
  const { isLoadingCloud, syncError } = useAppContext();
  
  if (syncError || !isLoadingCloud) {
    return null;
  }
  
  return (
    <div className="fixed bottom-6 right-6 flex items-center gap-2 px-4 py-2 rounded-full shadow-lg bg-amber-100 text-amber-800 border border-amber-300 transition-all duration-300 z-50 animate-fadeIn">
      <Cloud className="animate-pulse text-amber-700" size={18} />
      <span className="text-sm font-medium">Syncing with Cloud...</span>
    </div>
  );
}

function MainAppContent() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const { 
    adminPin, 
    isAdminAuthenticated, 
    setIsAdminAuthenticated, 
    isAdminModalOpen, 
    openAdminModal, 
    closeAdminModal 
  } = useAppContext();

  const [isCustomerMode, setIsCustomerMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash;
      if (params.get('mode') === 'admin' || hash === '#admin') {
        return false;
      }
      return true; // Default to public customer view unless admin is explicitly loaded & authenticated
    }
    return true;
  });

  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'track' || params.get('orderId')) {
        return params.get('orderId') || '';
      }
      if (window.location.hash.startsWith('#track')) {
        return window.location.hash.replace('#track', '').replace('/', '').replace('=', '') || '';
      }
    }
    return null;
  });

  // Listen for hash / popstate changes
  useEffect(() => {
    const handleLocationChange = () => {
      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash;
      const mode = params.get('mode');
      const orderId = params.get('orderId');

      if (mode === 'admin' || hash === '#admin') {
        setIsCustomerMode(false);
        setTrackingOrderId(null);
        if (!isAdminAuthenticated) {
          openAdminModal();
        }
      } else if (mode === 'track' || (mode !== 'order' && orderId)) {
        setTrackingOrderId(orderId || '');
        setIsCustomerMode(false);
      } else if (mode === 'order' || hash === '#order' || hash === '#shop') {
        setIsCustomerMode(true);
        setTrackingOrderId(null);
      }
    };
    
    // Check initial admin hash/query
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash;
      if ((params.get('mode') === 'admin' || hash === '#admin') && !isAdminAuthenticated) {
        openAdminModal();
      }
    }

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, [isAdminAuthenticated, openAdminModal]);

  const handleExitTrackingMode = () => {
    setTrackingOrderId(null);
    setIsCustomerMode(true);
    if (window.history && window.history.pushState) {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', 'order');
      url.searchParams.delete('orderId');
      if (url.hash.startsWith('#track')) url.hash = '#order';
      window.history.pushState({}, '', url.pathname + (url.search ? url.search : ''));
    }
  };

  const handleAdminAuthSuccess = () => {
    setIsAdminAuthenticated(true);
    setIsCustomerMode(false);
    closeAdminModal();
    if (window.history && window.history.pushState) {
      const url = new URL(window.location.href);
      url.searchParams.delete('mode');
      url.searchParams.delete('orderId');
      if (url.hash === '#order') url.hash = '';
      window.history.pushState({}, '', url.pathname + (url.search ? url.search : ''));
    }
  };

  // If tracking mode is requested
  if (trackingOrderId !== null) {
    return (
      <div className="min-h-screen bg-stone-50">
        <CustomerOrderTracker 
          orderId={trackingOrderId} 
          onExit={handleExitTrackingMode} 
        />
        <SyncIndicator />
        <AdminAuthModal
          isOpen={isAdminModalOpen}
          onClose={closeAdminModal}
          onSuccess={handleAdminAuthSuccess}
          currentPin={adminPin}
        />
      </div>
    );
  }

  // If explicitly customer mode OR not authenticated as admin, show isolated customer portal
  if (isCustomerMode || !isAdminAuthenticated) {
    return (
      <div className="min-h-screen bg-stone-50">
        <CustomerOrderPortal 
          isStandalone={true} 
        />
        <SyncIndicator />
        <AdminAuthModal
          isOpen={isAdminModalOpen}
          onClose={closeAdminModal}
          onSuccess={handleAdminAuthSuccess}
          currentPin={adminPin}
        />
      </div>
    );
  }

  // Authenticated Owner Studio Dashboard
  return (
    <div className="flex h-screen bg-stone-50 overflow-hidden font-sans">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      <main className="flex-1 overflow-y-auto relative pt-16 md:pt-0">
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'ready-made' && <ReadyMadeInventory />}
        {activeTab === 'vip-drops' && <VipDropAdminManager />}
        {activeTab === 'materials' && <Materials />}
        {activeTab === 'recipes' && <Recipes />}
        {activeTab === 'orders' && <Orders />}
        {activeTab === 'customer-portal' && <CustomerOrderPortal isStandalone={false} />}
        {activeTab === 'settings' && <Settings />}
        <SyncIndicator />
        <RestoreModal />
        <AdminAuthModal
          isOpen={isAdminModalOpen}
          onClose={closeAdminModal}
          onSuccess={handleAdminAuthSuccess}
          currentPin={adminPin}
        />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <MainAppContent />
      </AppProvider>
    </ThemeProvider>
  );
}

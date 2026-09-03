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
import { CustomerManager } from './components/CustomerManager';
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
    
    // Initial check on mount
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash;
    if ((params.get('mode') === 'admin' || hash === '#admin') && !isAdminAuthenticated) {
      openAdminModal();
    }

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []); // Run once on mount to establish listeners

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
      
      <main className="flex-1 overflow-y-auto relative pt-16 md:pt-0 pb-20 md:pb-0 scroll-smooth">
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'ready-made' && <ReadyMadeInventory />}
        {activeTab === 'vip-drops' && <VipDropAdminManager />}
        {activeTab === 'materials' && <Materials />}
        {activeTab === 'recipes' && <Recipes />}
        {activeTab === 'orders' && <Orders />}
        {activeTab === 'customers' && <CustomerManager onSelectCustomerForOrder={() => setActiveTab('orders')} />}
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

const IS_UNDER_MAINTENANCE = false;

function MaintenanceScreen() {
  return (
    <div className="min-h-screen bg-stone-50 flex items-center justify-center p-6 text-center">
      <div className="max-w-md bg-white p-10 rounded-3xl shadow-xl border border-stone-100 flex flex-col items-center">
        <div className="w-20 h-20 bg-stone-100 rounded-full flex items-center justify-center mb-6">
          <svg className="w-10 h-10 text-stone-600 animate-pulse" fill="none" strokeWidth="1.5" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.492-3.053c.24-.294.59-.446.953-.446H18m-6.58 3.5l-3.053 2.492c-.294.24-.446.59-.446.953v3.134m-3.5-3.5l-3.053-2.492c-.294-.24-.446-.59-.446-.953V10.5m-3.5-3.5L2.17 11.42A2.652 2.652 0 015.92 7.67l5.5-5.5"></path>
          </svg>
        </div>
        <h1 className="text-3xl font-serif text-stone-800 mb-4 tracking-tight">Temporarily Unavailable</h1>
        <p className="text-stone-600 mb-8 leading-relaxed">
          The Hook & Chain store is currently undergoing scheduled maintenance as we upgrade our systems. 
          We'll be back online shortly. Thank you for your patience!
        </p>
        <div className="flex justify-center gap-2">
          <div className="w-2 h-2 bg-stone-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
          <div className="w-2 h-2 bg-stone-300 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
          <div className="w-2 h-2 bg-stone-300 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const isBypassed = typeof window !== 'undefined' && window.location.search.includes('bypass=true');

  if (IS_UNDER_MAINTENANCE && !isBypassed) {
    return (
      <ThemeProvider>
        <MaintenanceScreen />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <AppProvider>
        <MainAppContent />
      </AppProvider>
    </ThemeProvider>
  );
}

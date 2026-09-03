import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Scissors, 
  BookHeart, 
  ShoppingBag, 
  Settings as SettingsIcon, 
  Download, 
  Check, 
  RotateCcw, 
  Globe, 
  Copy, 
  Link as LinkIcon, 
  Menu, 
  X, 
  Tablet, 
  Smartphone,
  ChevronLeft,
  ChevronRight,
  Package,
  Bell,
  Sparkles,
  Lock,
  Users
} from 'lucide-react';
import { useAppContext } from '../store';
import { useDevice } from '../utils/useDevice';
import { useTheme } from '../context/ThemeContext';
import { ThemeSwitcher } from './ThemeSwitcher';
import { BrandLogo, BrandIconBadge } from './BrandLogo';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function Sidebar({ activeTab, setActiveTab }: SidebarProps) {
  const { materials, orders, exportBackup, lastBackupTime, openRestoreModal, vipSubscribers, logoutAdmin, customers } = useAppContext();
  const { currentColors, mode } = useTheme();
  const device = useDevice();
  const [justSaved, setJustSaved] = useState(false);
  const [copiedStoreLink, setCopiedStoreLink] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const activeOrdersCount = (orders || []).filter(
    o => o.status !== 'Paid & Complete' && (o.status as string) !== 'Completed'
  ).length;

  const readyMadeStockCount = materials
    .filter(m => m.category === 'Ready-Made Bags' || m.unit === 'bags')
    .reduce((sum, b) => sum + (b.stock || 0), 0);

  const handleBackupClick = () => {
    exportBackup();
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 3000);
  };

  const handleCopyStoreLink = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('mode', 'order');
    navigator.clipboard.writeText(url.toString());
    setCopiedStoreLink(true);
    setTimeout(() => setCopiedStoreLink(false), 2000);
  };

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'ready-made', label: 'Ready-Made Shop', icon: ShoppingBag, badge: readyMadeStockCount > 0 ? readyMadeStockCount : undefined },
    { id: 'vip-drops', label: 'Mailing List & Social', icon: Bell, badge: vipSubscribers?.length > 0 ? vipSubscribers.length : undefined },
    { id: 'materials', label: 'Materials', icon: Scissors },
    { id: 'recipes', label: 'Recipes', icon: BookHeart },
    { id: 'orders', label: 'Orders', icon: Package },
    { id: 'customers', label: 'Customers', icon: Users, badge: customers?.length > 0 ? customers.length : undefined },
    { id: 'customer-portal', label: 'Customer Form', icon: Globe },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    setMobileDrawerOpen(false);
  };

  return (
    <>
      {/* Mobile / iPad Top Header Bar (Visible on mobile & smaller tablet portrait) */}
      <header className="md:hidden fixed top-0 left-0 right-0 h-16 bg-stone-900 text-stone-100 z-50 flex items-center justify-between px-4 border-b border-stone-800 shadow-md">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setMobileDrawerOpen(true)}
            className="p-2 rounded-xl bg-stone-800 text-stone-200 hover:text-white hover:bg-stone-700 active:scale-95 transition-all cursor-pointer"
            aria-label="Open Navigation Menu"
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2">
            <BrandIconBadge size={32} />
            <div>
              <h1 className="text-base font-serif tracking-tight tracking-wide leading-tight text-stone-100">Hook & Chain</h1>
              <p className="text-[10px] text-stone-400 font-medium">
                {device.isIPad ? 'iPad Studio' : device.isIPhone ? 'Mobile Studio' : 'Business Dashboard'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ThemeSwitcher compact={true} isAdmin={true} />
          {device.isIPad && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-900/60 border border-purple-500/40 text-purple-200 text-[10px] font-semibold">
              <Tablet size={12} />
              <span>iPad View</span>
            </span>
          )}
          <button
            onClick={handleCopyStoreLink}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-900/50 border border-purple-500/30 text-purple-200 text-xs font-semibold hover:bg-purple-900/70 transition-colors cursor-pointer"
            title="Copy Storefront Link"
          >
            {copiedStoreLink ? <Check size={14} className="text-emerald-400" /> : <LinkIcon size={14} className="text-purple-400" />}
            <span className="hidden sm:inline">{copiedStoreLink ? 'Copied' : 'Store Link'}</span>
          </button>
        </div>
      </header>

      {/* Slide-over Mobile / iPad Drawer */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity" 
            onClick={() => setMobileDrawerOpen(false)} 
          />

          {/* Drawer Content */}
          <div className="relative w-72 max-w-[85vw] bg-stone-900 text-stone-100 h-full flex flex-col justify-between p-4 shadow-md z-10 border-r border-stone-800">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-stone-800 mb-4 pt-2">
                <div className="flex items-center gap-2.5">
                  <BrandIconBadge size={36} />
                  <div>
                    <h2 className="text-lg font-serif tracking-tight tracking-wide text-stone-100">Hook & Chain</h2>
                    <p className="text-[11px] text-stone-400">
                      {device.isIPad ? 'iPad Edition' : 'Studio Management'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-2 rounded-lg bg-stone-800 text-stone-400 hover:text-white hover:bg-stone-700 transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <nav className="space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl transition-all cursor-pointer text-left font-medium min-h-[48px] relative ${
                      isActive
                        ? 'bg-stone-800/90 text-white shadow-sm border border-stone-700/70'
                        : 'text-stone-400 hover:bg-stone-800/50 hover:text-stone-200'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Icon size={20} style={{ color: isActive ? currentColors.primary : undefined }} />
                      <span className="text-base">{item.label}</span>
                    </div>
                    {item.badge !== undefined && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
              </nav>
            </div>

            <div className="space-y-3 pt-4 border-t border-stone-800">
              <button
                onClick={handleCopyStoreLink}
                className="w-full flex items-center justify-between px-3.5 py-3 rounded-xl bg-purple-900/40 border border-purple-500/30 text-purple-200 hover:bg-purple-900/60 transition-colors cursor-pointer min-h-[44px]"
              >
                <div className="flex items-center gap-2">
                  <LinkIcon size={18} className="text-purple-400" />
                  <span className="text-sm font-medium">Copy Storefront Link</span>
                </div>
                {copiedStoreLink ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} className="text-purple-400/70" />}
              </button>

              <div className="bg-stone-800/80 border border-stone-700/60 rounded-xl p-3 space-y-2">
                <button
                  onClick={handleBackupClick}
                  className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    justSaved
                      ? 'bg-emerald-600 text-white'
                      : 'bg-stone-100 hover:bg-white text-stone-900'
                  }`}
                >
                  {justSaved ? <Check size={16} /> : <Download size={16} />}
                  <span>{justSaved ? 'Backup Saved!' : 'Save Backup'}</span>
                </button>

                <button
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    openRestoreModal();
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold bg-stone-700/70 text-stone-200 border border-stone-600/60 cursor-pointer"
                >
                  <RotateCcw size={16} />
                  <span>Restore Data</span>
                </button>

                <button
                  onClick={() => {
                    setMobileDrawerOpen(false);
                    logoutAdmin();
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-rose-300 border border-rose-900/40 transition-colors cursor-pointer"
                  title="Lock dashboard and switch to customer storefront"
                >
                  <Lock size={14} />
                  <span>Lock Dashboard</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Native Mobile / iPhone Bottom Navigation Bar */}
      <nav 
        aria-label="Mobile Navigation Bar"
        className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-stone-900/95 backdrop-blur-md border-t border-stone-800 flex items-center justify-around z-40 px-1 select-none"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center justify-center flex-1 py-1 cursor-pointer transition-colors ${
            activeTab === 'dashboard' ? 'text-amber-400 font-semibold' : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          <LayoutDashboard size={20} />
          <span className="text-[10px] mt-0.5">Overview</span>
        </button>

        <button
          onClick={() => setActiveTab('orders')}
          className={`flex flex-col items-center justify-center flex-1 py-1 cursor-pointer transition-colors relative ${
            activeTab === 'orders' ? 'text-amber-400 font-semibold' : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          <div className="relative">
            <Package size={20} />
            {activeOrdersCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-stone-950 text-[9px] font-black flex items-center justify-center">
                {activeOrdersCount}
              </span>
            )}
          </div>
          <span className="text-[10px] mt-0.5">Orders</span>
        </button>

        <button
          onClick={() => setActiveTab('materials')}
          className={`flex flex-col items-center justify-center flex-1 py-1 cursor-pointer transition-colors ${
            activeTab === 'materials' ? 'text-amber-400 font-semibold' : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          <Scissors size={20} />
          <span className="text-[10px] mt-0.5">Materials</span>
        </button>

        <button
          onClick={() => setActiveTab('recipes')}
          className={`flex flex-col items-center justify-center flex-1 py-1 cursor-pointer transition-colors ${
            activeTab === 'recipes' ? 'text-amber-400 font-semibold' : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          <BookHeart size={20} />
          <span className="text-[10px] mt-0.5">Recipes</span>
        </button>

        <button
          onClick={() => setMobileDrawerOpen(true)}
          className={`flex flex-col items-center justify-center flex-1 py-1 cursor-pointer transition-colors ${
            ['customers', 'ready-made', 'vip-drops', 'customer-portal', 'settings'].includes(activeTab)
              ? 'text-amber-400 font-semibold'
              : 'text-stone-400 hover:text-stone-200'
          }`}
          title="Open studio menu for customers, ready-made shop, settings"
        >
          <Menu size={20} />
          <span className="text-[10px] mt-0.5">More</span>
        </button>
      </nav>

      {/* Desktop / iPad Landscape Sidebar */}
      <aside 
        className={`hidden md:flex bg-stone-900 text-stone-100 flex-shrink-0 h-screen flex-col justify-between transition-all duration-300 ${
          isCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div>
          <div className={`p-5 ${isCollapsed ? 'px-3 text-center' : ''}`}>
            {!isCollapsed ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <BrandIconBadge size={38} />
                    <div>
                      <h1 className="text-xl font-serif tracking-wide text-stone-100 leading-tight">Hook & Chain</h1>
                      <p className="text-stone-400 text-[11px] font-medium flex items-center gap-1">
                        {device.isIPad ? (
                          <>
                            <Tablet size={11} className="text-purple-400" />
                            <span>iPad Studio</span>
                          </>
                        ) : (
                          <span>Business Dashboard</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <ThemeSwitcher compact={true} />
                    {/* Collapse button for iPad to maximize workspace */}
                    <button
                      onClick={() => setIsCollapsed(true)}
                      className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                      title="Collapse sidebar to icon mode"
                    >
                      <ChevronLeft size={18} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <button
                  onClick={() => setIsCollapsed(false)}
                  className="p-2 rounded-lg bg-stone-800 text-stone-300 hover:text-white hover:bg-stone-700 transition-colors cursor-pointer"
                  title="Expand sidebar"
                >
                  <ChevronRight size={18} />
                </button>
                <BrandIconBadge size={34} onClick={() => setIsCollapsed(false)} />
              </div>
            )}
          </div>

          <nav className={`mt-2 ${isCollapsed ? 'px-2' : 'px-4'} space-y-1.5`}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    isCollapsed ? 'justify-center p-3 relative' : 'justify-between px-4 py-3'
                  } rounded-xl transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-stone-800/90 text-white shadow-sm border border-stone-700/70'
                      : 'text-stone-400 hover:bg-stone-800/50 hover:text-stone-200'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <Icon size={20} className="shrink-0" style={{ color: isActive ? currentColors.primary : undefined }} />
                    {!isCollapsed && <span className="font-medium text-sm truncate">{item.label}</span>}
                  </div>
                  {!isCollapsed && item.badge !== undefined && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                      {item.badge}
                    </span>
                  )}
                  {isCollapsed && item.badge !== undefined && (
                    <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-stone-900" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 p-4">
          {/* Storefront Link */}
          <button
            onClick={handleCopyStoreLink}
            title={isCollapsed ? 'Copy Storefront Link' : undefined}
            className={`w-full flex items-center ${
              isCollapsed ? 'justify-center p-3' : 'justify-between px-3 py-2.5'
            } rounded-lg bg-purple-900/40 border border-purple-500/30 text-purple-200 hover:bg-purple-900/60 transition-colors cursor-pointer`}
          >
            <div className="flex items-center gap-2">
              <LinkIcon size={16} className="text-purple-400 shrink-0" />
              {!isCollapsed && <span className="text-xs font-medium truncate">Copy Store Link</span>}
            </div>
            {!isCollapsed && (copiedStoreLink ? <Check size={14} className="text-emerald-400 shrink-0" /> : <Copy size={14} className="text-purple-400/70 shrink-0" />)}
          </button>

          {/* Backup & Restore */}
          {!isCollapsed ? (
            <div className="bg-stone-800/80 border border-stone-700/60 rounded-xl p-3 shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider">Data Protection</span>
                {lastBackupTime && (
                  <span className="text-[10px] text-stone-400 font-mono">
                    {lastBackupTime}
                  </span>
                )}
              </div>
              
              <button
                onClick={handleBackupClick}
                className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer shadow-sm ${
                  justSaved
                    ? 'bg-stone-900 hover:bg-stone-800 text-white ring-2 ring-emerald-400/40 shadow-emerald-950/50'
                    : 'bg-stone-100 hover:bg-white text-stone-900 hover:shadow'
                }`}
                title="Download a JSON backup of all materials, recipes, categories, and orders"
              >
                {justSaved ? (
                  <>
                    <Check size={14} className="stroke-[2.5] animate-bounce" />
                    <span>Backup Saved!</span>
                  </>
                ) : (
                  <>
                    <Download size={14} />
                    <span>Save Backup</span>
                  </>
                )}
              </button>

              <button
                onClick={openRestoreModal}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-stone-700/70 hover:bg-stone-700 text-stone-200 hover:text-white border border-stone-600/60 transition-colors cursor-pointer"
                title="Restore materials, recipes, or orders from a backup JSON or snapshot"
              >
                <RotateCcw size={14} />
                <span>Restore Data</span>
              </button>

              <button
                onClick={logoutAdmin}
                className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-stone-800 hover:bg-stone-700/90 text-rose-300 border border-rose-900/40 hover:border-rose-700/60 transition-colors cursor-pointer"
                title="Lock studio dashboard and switch to customer storefront"
              >
                <Lock size={13} />
                <span>Lock Dashboard</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <button
                onClick={handleBackupClick}
                className="p-2.5 rounded-lg bg-stone-100 text-stone-900 hover:bg-white flex items-center justify-center transition-colors cursor-pointer"
                title="Save Backup"
              >
                {justSaved ? <Check size={16} className="text-emerald-600" /> : <Download size={16} />}
              </button>
              <button
                onClick={openRestoreModal}
                className="p-2.5 rounded-lg bg-stone-800 text-stone-300 hover:bg-stone-700 flex items-center justify-center transition-colors cursor-pointer border border-stone-700"
                title="Restore Data"
              >
                <RotateCcw size={16} />
              </button>
              <button
                onClick={logoutAdmin}
                className="p-2.5 rounded-lg bg-stone-800 text-rose-300 hover:bg-stone-700 flex items-center justify-center transition-colors cursor-pointer border border-rose-900/40"
                title="Lock Dashboard"
              >
                <Lock size={16} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

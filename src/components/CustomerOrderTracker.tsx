import React, { useState, useEffect } from 'react';
import { useAppContext } from '../store';
import { 
  Package, Truck, CheckCircle2, Clock, Sparkles, ArrowLeft, 
  Scissors, Box, Search, ExternalLink, ShieldCheck, Layers, 
  Trophy, Star, Crown, MapPin, Camera, Heart, Copy, Check,
  Mail, AlertCircle, Share2, Info, ChevronRight
} from 'lucide-react';
import { Order } from '../types';
import { ModeToggle } from './ThemeSwitcher';
import { useTheme } from '../context/ThemeContext';
import { BrandLogo, BrandIconBadge } from './BrandLogo';
import { BagCareGuideCard } from './BagCareGuideCard';
import { CustomerReviewSubmissionModal } from './CustomerReviewSubmissionModal';
import { 
  getOrderMilestones, 
  getStudioOrderMilestone, 
  getCustomerOrderMilestone, 
  getCarrierTrackingUrl,
  CRAFTING_MILESTONE_DEFS 
} from '../utils/milestones';
import { getReservationStatus } from '../utils/reservations';

export function CustomerOrderTracker({ orderId: initialOrderId, onExit }: { orderId: string, onExit: () => void }) {
  const { orders, recipes, materials } = useAppContext();
  const { mode } = useTheme();
  const [currentLookupId, setCurrentLookupId] = useState(initialOrderId || '');
  const [searchInput, setSearchInput] = useState('');
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [hasReviewed, setHasReviewed] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);

  // Load recently viewed order references from localStorage
  const [recentLookups, setRecentLookups] = useState<Array<{ id: string; ref: string; name: string }>>(() => {
    try {
      const saved = localStorage.getItem('hookandchain_recent_lookups');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Find order by full ID, short suffix, or case-insensitive match
  const order = orders.find(o => {
    if (!currentLookupId) return false;
    const cleanLookup = currentLookupId.trim().toLowerCase();
    const orderIdLower = o.id.toLowerCase();
    return (
      orderIdLower === cleanLookup ||
      orderIdLower.endsWith(cleanLookup) ||
      o.id.slice(-6).toLowerCase() === cleanLookup.replace('#', '').toLowerCase() ||
      (o.customerName && o.customerName.toLowerCase() === cleanLookup) ||
      (o.customerContact && o.customerContact.toLowerCase() === cleanLookup) ||
      (o.customerEmail && o.customerEmail.toLowerCase() === cleanLookup)
    );
  });

  const recipe = order ? recipes.find(r => r.id === order.recipeId) : null;
  const material = order && !recipe ? materials.find(m => m.id === order.recipeId) : null;

  // Save successful order lookup to recent lookups
  useEffect(() => {
    if (order) {
      const bagTitle = recipe?.name || material?.name || 'Custom Bag';
      const refCode = order.id.slice(-6).toUpperCase();
      setRecentLookups(prev => {
        const filtered = prev.filter(p => p.id !== order.id);
        const updated = [{ id: order.id, ref: refCode, name: bagTitle }, ...filtered].slice(0, 3);
        try {
          localStorage.setItem('hookandchain_recent_lookups', JSON.stringify(updated));
        } catch(e) {}
        return updated;
      });
    }
  }, [order?.id]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setCurrentLookupId(searchInput.trim());
      setShowSearchModal(false);
    }
  };

  const handleCopyTrackingLink = () => {
    if (!order) return;
    const trackingUrl = `${window.location.origin}${window.location.pathname}?mode=track&orderId=${order.id}`;
    navigator.clipboard.writeText(trackingUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  if (!order) {
    return (
      <div className="min-h-screen bg-stone-50 text-stone-900 flex items-center justify-center p-4 transition-colors">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full text-center border border-stone-200/80 relative">
          <div className="flex justify-end -mt-2 -mr-2 mb-2">
            <ModeToggle />
          </div>
          <div className="flex justify-center mb-4">
            <BrandLogo variant="full" size="md" />
          </div>
          <h2 className="text-2xl font-serif text-stone-900 mb-2">Track Your Order Live</h2>
          <p className="text-stone-500 text-sm mb-6">
            Enter your 6-digit Order Reference Code or email/phone number to view your handcrafted piece's live studio progress.
          </p>

          <form onSubmit={handleSearchSubmit} className="space-y-3 mb-6">
            <div className="relative">
              <input 
                type="text" 
                placeholder="e.g. 8F2A1B or order #..."
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-4 pr-10 py-3 text-sm text-stone-900 font-medium focus:outline-none focus:border-stone-500 focus:ring-1 focus:ring-stone-500 uppercase placeholder:normal-case font-mono"
                autoFocus
              />
              <Search size={18} className="absolute right-3.5 top-3.5 text-stone-400 pointer-events-none" />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-stone-900 hover:bg-stone-800 text-white rounded-xl font-semibold text-sm transition-colors shadow-md cursor-pointer active:scale-98"
            >
              Find My Order Status
            </button>
          </form>

          {recentLookups.length > 0 && (
            <div className="mb-6 pt-4 border-t border-stone-100 text-left">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-2">
                Recently Checked Orders
              </span>
              <div className="space-y-1.5">
                {recentLookups.map(item => (
                  <button
                    key={item.id}
                    onClick={() => setCurrentLookupId(item.id)}
                    className="w-full p-2.5 rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-200/60 text-xs font-medium text-stone-800 flex items-center justify-between transition-colors text-left cursor-pointer"
                  >
                    <span className="truncate max-w-[200px]">{item.name}</span>
                    <span className="font-mono font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                      #{item.ref}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <button 
            onClick={onExit}
            className="text-stone-500 hover:text-stone-800 text-sm font-medium transition-colors cursor-pointer"
          >
            ← Back to Storefront
          </button>
        </div>
      </div>
    );
  }

  // Calculate milestones and statistics
  const milestones = getOrderMilestones(order);
  const studioMilestone = getStudioOrderMilestone(order.id, orders);
  const customerMilestone = getCustomerOrderMilestone(order, orders);
  const trackingUrl = getCarrierTrackingUrl(order.carrier, order.trackingNumber);

  // Icon map for crafting milestone stages
  const getIconForStage = (id: string) => {
    switch (id) {
      case 'placed': return Sparkles;
      case 'materials_prepped': return Layers;
      case 'crocheting_body': return Scissors;
      case 'hardware_assembly': return ShieldCheck;
      case 'quality_packaging': return Box;
      case 'shipped_delivered': return Truck;
      default: return CheckCircle2;
    }
  };

  const completedCount = milestones.filter(m => m.completed).length;
  const progressPercent = Math.round((completedCount / milestones.length) * 100);

  // Stitch & Crafting Estimator
  const estimatedHours = recipe?.estimatedCraftHours || 4;
  const estimatedStitches = estimatedHours * 275;
  const currentStitches = Math.round(estimatedStitches * (progressPercent / 100));

  const defaultPrice = recipe ? (recipe.retailPrice || 0) : (material ? ((material.retailSurcharge || 0) + (material.unitCost || 0)) : 0);
  const orderPrice = order.customPrice !== undefined && order.customPrice !== null
    ? order.customPrice
    : defaultPrice;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex flex-col items-center py-10 px-4 sm:px-6 transition-colors">
      <div className="w-full max-w-2xl">
        {/* Navigation Bar */}
        <div className="flex items-center justify-between mb-6">
          <button 
            onClick={onExit}
            className="inline-flex items-center gap-2 text-stone-500 hover:text-stone-900 transition-colors text-sm font-medium cursor-pointer"
          >
            <ArrowLeft size={16} />
            Back to Store
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setSearchInput('');
                setShowSearchModal(!showSearchModal);
              }}
              className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-xs font-semibold text-stone-700 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <Search size={13} />
              <span>Lookup Another</span>
            </button>
            <ModeToggle />
          </div>
        </div>

        {/* Search Modal Overlay */}
        {showSearchModal && (
          <div className="mb-6 p-5 rounded-2xl bg-white border border-stone-200 shadow-md">
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <input
                type="text"
                placeholder="Enter 6-digit code or order ID..."
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                className="flex-1 bg-stone-50 border border-stone-200 rounded-xl px-4 py-2 text-sm font-mono focus:outline-none focus:border-stone-500"
                autoFocus
              />
              <button
                type="submit"
                className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Track
              </button>
              <button
                type="button"
                onClick={() => setShowSearchModal(false)}
                className="px-3 py-2 text-xs font-semibold text-stone-500 hover:text-stone-800"
              >
                Cancel
              </button>
            </form>
          </div>
        )}

        <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-stone-200/80">
          {/* Header Banner */}
          <div className="bg-gradient-to-br from-stone-950 via-stone-900 to-amber-950/80 p-8 sm:p-10 text-white text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
              <Package size={140} />
            </div>
            
            <div className="relative z-10">
              <div className="flex justify-center mb-3">
                <BrandIconBadge size={44} />
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
                <span className="inline-block px-3 py-1 bg-white/10 rounded-full text-xs font-semibold tracking-wider uppercase backdrop-blur-sm">
                  Live Order Tracker
                </span>

                {studioMilestone && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-amber-500 text-stone-950 rounded-full text-xs font-bold shadow-xs">
                    <Trophy size={13} />
                    <span>{studioMilestone.badge}</span>
                  </span>
                )}

                <span className="inline-flex items-center gap-1 px-3 py-1 bg-purple-500/30 text-purple-200 border border-purple-400/30 rounded-full text-xs font-medium backdrop-blur-sm">
                  <span>{customerMilestone.badge}</span>
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-serif font-bold mb-2">
                {recipe?.name || material?.name || 'Custom Handmade Bag'}
              </h1>
              
              <p className="text-stone-300 text-sm flex items-center justify-center gap-2">
                <span className="font-mono font-bold bg-white/15 px-2.5 py-0.5 rounded-full text-amber-300">
                  Ref #{order.id.slice(-6).toUpperCase()}
                </span>
                <span className="w-1 h-1 rounded-full bg-stone-500"></span>
                <span>{new Date(order.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
              </p>

              {/* Progress pill */}
              <div className="mt-6 max-w-sm mx-auto bg-white/10 p-3.5 rounded-2xl backdrop-blur-sm border border-white/10">
                <div className="flex justify-between items-center text-xs text-stone-200 mb-2 font-medium">
                  <span className="flex items-center gap-1.5">
                    <Sparkles size={13} className="text-amber-300" />
                    <span>Crafting Stage {completedCount} of {milestones.length}</span>
                  </span>
                  <span className="font-bold text-amber-300 text-sm">{progressPercent}%</span>
                </div>
                <div className="w-full bg-black/40 rounded-full h-2.5 overflow-hidden p-0.5 border border-white/15">
                  <div 
                    className="bg-gradient-to-r from-amber-400 to-amber-300 h-full rounded-full transition-all duration-700 shadow-sm"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Share / Copy Tracking Link Button */}
              <div className="mt-4 flex justify-center">
                <button
                  onClick={handleCopyTrackingLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-stone-200 transition-all cursor-pointer backdrop-blur-sm active:scale-95"
                >
                  {copiedLink ? (
                    <>
                      <Check size={13} className="text-emerald-400" />
                      <span className="text-emerald-300 font-bold">Tracking Link Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={13} className="text-stone-300" />
                      <span>Copy Direct Tracking Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-10">
            {/* Real-time Status Card & Artisan Delay Notices */}
            {order.status === 'Delayed' ? (
              <div className="mb-8 p-5 rounded-2xl bg-amber-50 border border-amber-300/80 text-amber-950 flex items-start gap-3 shadow-xs">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertCircle size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded">
                      Material Sourcing Active
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-amber-950 mt-1">Specialty Materials on Order</h4>
                  <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                    We are currently awaiting delivery of the limited-edition yarn and custom hardware required for this specific colorway. Your bag is prioritized in our atelier queue, and hand-crocheting will resume the moment the fibers arrive!
                  </p>
                </div>
              </div>
            ) : order.status === 'Crocheting' ? (
              <div className="mb-8 p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-stone-900 flex items-start gap-3 shadow-xs">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
                  <Scissors size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-amber-800 bg-amber-500/20 px-2 py-0.5 rounded">
                      Active Studio Handcrafting
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-stone-900 mt-1">On the Crochet Hook</h4>
                  <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                    Our artisan is currently looping and stitching your custom piece by hand.
                    Estimated craftsmanship progress: <strong className="text-stone-900 font-bold">~{currentStitches.toLocaleString()} of ~{estimatedStitches.toLocaleString()} stitches complete</strong>.
                  </p>
                </div>
              </div>
            ) : (order.status === 'Completed' || order.status === 'Paid & Complete') ? (
              <div className="mb-8 p-5 rounded-2xl bg-emerald-50 border border-emerald-300/80 text-emerald-950 flex items-start gap-3 shadow-xs">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-200/80 px-2 py-0.5 rounded">
                      Crafting Complete
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-emerald-950 mt-1">Ready for Fulfillment</h4>
                  <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
                    Final tension inspections and lining checks have passed with excellence. Your bag has been wrapped in a protective studio dust bag and prepared for handover!
                  </p>
                </div>
              </div>
            ) : null}

            {/* 48-Hour Reservation Hold Banner if applicable */}
            {order.isReservation && (() => {
              const resStatus = getReservationStatus(order);
              return (
                <div className={`mb-8 p-5 rounded-2xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm ${
                  resStatus.isActive
                    ? 'bg-amber-50/90 border-amber-300 text-amber-950'
                    : resStatus.isExpired
                      ? 'bg-stone-100 border-stone-300 text-stone-700'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-950'
                }`}>
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      resStatus.isActive ? 'bg-amber-100 text-amber-800' : 'bg-stone-200 text-stone-600'
                    }`}>
                      <Clock size={20} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider">
                          {resStatus.isActive ? '48-Hour Reservation Hold Active' : resStatus.isExpired ? 'Hold Expired' : 'Reservation Fulfilled'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          resStatus.isActive ? 'bg-amber-200/80 text-amber-900' : 'bg-stone-200 text-stone-700'
                        }`}>
                          {resStatus.formattedRemaining}
                        </span>
                      </div>
                      <p className="text-xs mt-1 text-stone-700">
                        {resStatus.isActive
                          ? `This ready-made piece is saved exclusively for you until ${new Date(order.reservationExpiresAt || '').toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.`
                          : 'This hold period has concluded.'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Carrier / Tracking Banner if available */}
            {order.trackingNumber && (
              <div className="mb-8 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-stone-900 flex items-center justify-between shadow-2xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                    <Truck size={20} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800">
                      {order.carrier || 'Package'} Tracking
                    </h4>
                    <p className="text-sm font-mono font-bold text-stone-900">
                      {order.trackingNumber}
                    </p>
                  </div>
                </div>

                {trackingUrl && (
                  <a 
                    href={trackingUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs shrink-0"
                  >
                    <span>Track Package</span>
                    <ExternalLink size={13} />
                  </a>
                )}
              </div>
            )}

            {/* Milestones Vertical Stepper */}
            <div className="mb-8">
              <h3 className="text-xs font-bold text-stone-400 uppercase tracking-wider mb-4 text-center sm:text-left">
                Crafting Workflow &amp; Milestones
              </h3>

              <div className="relative max-w-lg mx-auto py-2">
                {/* Progress Line */}
                <div className="absolute left-6 top-8 bottom-8 w-0.5 bg-stone-200 z-0"></div>

                <div className="space-y-6 relative z-10">
                  {CRAFTING_MILESTONE_DEFS.map((def, idx) => {
                    const m = milestones.find(item => item.id === def.id);
                    const isCompleted = !!m?.completed;
                    // First uncompleted step is active
                    const isCurrent = !isCompleted && milestones.slice(0, idx).every(prev => prev.completed);
                    const Icon = getIconForStage(def.id);

                    return (
                      <div 
                        key={def.id} 
                        className={`flex items-start gap-4 transition-all duration-300 ${
                          isCompleted ? 'opacity-100' : isCurrent ? 'opacity-100' : 'opacity-40'
                        }`}
                      >
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 transition-colors duration-500 shadow-xs ${
                          isCompleted 
                            ? 'bg-amber-500 text-stone-950 font-bold ring-4 ring-amber-100' 
                            : isCurrent 
                              ? 'bg-stone-900 text-white shadow-md scale-105 ring-4 ring-stone-200' 
                              : 'bg-white text-stone-300 border-2 border-stone-200'
                        }`}>
                          {isCompleted ? <CheckCircle2 size={22} className="text-stone-950" /> : <Icon size={20} />}
                        </div>

                        <div className="pt-1.5 flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className={`text-sm sm:text-base font-bold ${
                              isCompleted ? 'text-stone-900' : isCurrent ? 'text-amber-700 font-extrabold' : 'text-stone-600'
                            }`}>
                              {idx + 1}. {def.name}
                            </h4>

                            {isCompleted ? (
                              <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full shrink-0 border border-amber-200/60">
                                ✓ Completed
                              </span>
                            ) : isCurrent ? (
                              <span className="text-[11px] font-bold text-stone-800 bg-stone-100 px-2 py-0.5 rounded-full shrink-0 animate-pulse border border-stone-300">
                                In Progress
                              </span>
                            ) : null}
                          </div>

                          <p className={`text-xs mt-0.5 leading-relaxed ${
                            isCurrent ? 'text-stone-700 font-medium' : 'text-stone-500'
                          }`}>
                            {def.description}
                          </p>

                          {m?.completedAt && (
                            <p className="text-[10px] text-stone-400 mt-1">
                              Completed: {new Date(m.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </p>
                          )}

                          {m?.note && (
                            <div className="mt-1.5 p-2.5 bg-stone-50 rounded-xl text-xs text-stone-700 italic border border-stone-200/80">
                              Artisan Note: "{m.note}"
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Order Summary Box */}
            <div className="mt-8 bg-stone-50 rounded-2xl p-6 border border-stone-200/80 space-y-2.5">
              <div className="flex items-center justify-between mb-3">
                <h5 className="text-xs font-bold text-stone-500 uppercase tracking-wider">Order Details</h5>
                <span className="text-xs font-mono font-bold text-stone-700">#{order.id.slice(-6).toUpperCase()}</span>
              </div>
              
              <div className="flex justify-between text-sm py-1.5 border-b border-stone-200/60">
                <span className="text-stone-500">Item</span>
                <span className="font-semibold text-stone-900">{recipe?.name || material?.name || 'Custom Bag'}</span>
              </div>

              {order.yarnColorName && (
                <div className="flex justify-between text-sm py-1.5 border-b border-stone-200/60">
                  <span className="text-stone-500">Colorway / Yarn</span>
                  <span className="font-semibold text-stone-900">{order.yarnColorName}</span>
                </div>
              )}

              {order.yarnType && (
                <div className="flex justify-between text-sm py-1.5 border-b border-stone-200/60">
                  <span className="text-stone-500">Fiber Type</span>
                  <span className="font-medium text-stone-800">{order.yarnType}</span>
                </div>
              )}

              {order.deliveryMethod && (
                <div className="flex justify-between text-sm py-1.5 border-b border-stone-200/60">
                  <span className="text-stone-500">Fulfillment Method</span>
                  <span className="font-medium text-stone-800 capitalize">
                    {order.deliveryMethod === 'pickup' ? '🛍️ Local Studio Pickup (Free)' : '🚚 Flat Rate Shipping'}
                  </span>
                </div>
              )}

              {order.notes && (
                <div className="py-2 border-b border-stone-200/60">
                  <span className="text-xs text-stone-400 block mb-1">Your Special Notes</span>
                  <p className="text-xs text-stone-700 italic bg-white p-2.5 rounded-lg border border-stone-200/60">
                    "{order.notes}"
                  </p>
                </div>
              )}

              <div className="flex justify-between text-sm py-2">
                <span className="text-stone-700 font-bold">Total Price</span>
                <span className="font-bold text-amber-900 text-base">${orderPrice.toFixed(2)}</span>
              </div>
            </div>

            {/* Direct Artisan Assistance Button */}
            <div className="mt-6 p-4 rounded-2xl bg-stone-100/70 border border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
              <div>
                <h5 className="text-xs font-bold text-stone-800 uppercase tracking-wider">Have Questions for the Studio?</h5>
                <p className="text-xs text-stone-500 mt-0.5">Need to adjust shipping or coordinate pickup timing with us?</p>
              </div>
              <a
                href={`mailto:hookanchain@gmail.com?subject=Inquiry on Order %23${order.id.slice(-6).toUpperCase()} - ${encodeURIComponent(recipe?.name || material?.name || 'Custom Bag')}&body=Hi Hook %26 Chain Studio,%0D%0A%0D%0AI am writing with a question regarding my order %23${order.id.slice(-6).toUpperCase()}:%0D%0A%0D%0A`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer"
              >
                <Mail size={14} />
                <span>Message Artisan</span>
              </a>
            </div>

            {/* Bag Care & Fiber Guide Card */}
            <div className="mt-6">
              <BagCareGuideCard
                bagName={recipe?.name || material?.name || 'Handcrafted Bag'}
                yarnType={order.yarnType}
                yarnColor={order.yarnColorName}
                isReadyMade={!recipe}
                defaultExpanded={false}
              />
            </div>

            {/* Customer Photo & Review Submission CTA */}
            <div className="mt-6 p-6 rounded-2xl bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/25 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-700 flex items-center justify-center shrink-0 border border-amber-500/30">
                    <Camera size={20} />
                  </div>
                  <div>
                    <h4 className="text-sm font-serif font-bold text-stone-900 flex items-center gap-1.5">
                      <span>Share Your Bag in the Wild</span>
                      <span className="text-[10px] font-sans px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 font-bold uppercase tracking-wider">
                        Community
                      </span>
                    </h4>
                    <p className="text-xs text-stone-600 leading-snug">
                      Upload a photo of your bag being worn or styled to be featured on our Lookbook gallery!
                    </p>
                  </div>
                </div>
              </div>

              {hasReviewed ? (
                <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold flex items-center gap-2 border border-emerald-200">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span>Thank you! Your photo and review are published in the Community Lookbook!</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsReviewModalOpen(true)}
                  className="w-full py-3 bg-stone-900 hover:bg-stone-800 text-white rounded-xl font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                >
                  <Star size={14} className="fill-amber-400 text-amber-400" />
                  <span>Submit Photo & 5-Star Review</span>
                </button>
              )}
            </div>

          </div>
        </div>

        {/* Review Modal */}
        <CustomerReviewSubmissionModal
          orderId={order.id}
          customerName={order.customerName}
          bagName={recipe?.name || material?.name || 'Custom Bag'}
          yarnColor={order.yarnColorName}
          isOpen={isReviewModalOpen}
          onClose={() => setIsReviewModalOpen(false)}
          onSubmitted={() => {
            setHasReviewed(true);
            setIsReviewModalOpen(false);
          }}
        />

        <div className="mt-8 text-center text-xs text-stone-400">
          <p>Hook &amp; Chain Atelier &bull; Handcrafted with care and premium fibers.</p>
        </div>
      </div>
    </div>
  );
}

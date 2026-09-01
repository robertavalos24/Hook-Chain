import React, { useState, useMemo, useEffect } from 'react';
import { useAppContext, findMaterial } from '../store';
import { 
  ShoppingBag, 
  Plus, 
  Search, 
  Pencil, 
  Trash2, 
  Sparkles, 
  Check, 
  Minus, 
  Package, 
  ExternalLink,
  DollarSign,
  Layers,
  ArrowUpDown,
  Filter,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Bookmark,
  Clock,
  User,
  Mail,
  Phone,
  ShieldCheck,
  Timer,
  CheckCheck,
  XCircle,
  Calendar,
  MapPin,
  X,
  Camera
} from 'lucide-react';
import { Material, Order } from '../types';
import { ReadyMadeBagModal } from './ReadyMadeBagModal';
import { StudioPhotoManager } from './StudioPhotoManager';
import { resolveReadyMadeBagPhoto, resolveReadyMadeBagColor } from '../utils/bagPhotoResolver';
import { cleanImageUrl, handleImageErrorFallback, saveReadyMadeBagPhoto } from '../utils/bagPhotoRegistry';
import { BagPhotoPickerModal } from './BagPhotoPickerModal';
import { getReadyMadeBagFinancials, getReadyMadeBagRetailPrice } from '../utils/pricing';
import { 
  findActiveReservationForBag, 
  getReservationStatus, 
  createReservationExpiry, 
  RESERVATION_HOLD_HOURS 
} from '../utils/reservations';

export function ReadyMadeInventory() {
  const { 
    materials, 
    recipes, 
    orders,
    updateMaterial, 
    deleteMaterial,
    updateOrder,
    hideSoldOutReadyMadeBags,
    setHideSoldOutReadyMadeBags,
    addOrder
  } = useAppContext();

  // Modals & form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [materialToDelete, setMaterialToDelete] = useState<Material | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'sold_out' | 'reserved'>('all');
  const [retailTypeFilter, setRetailTypeFilter] = useState<'all' | 'bag' | 'strap' | 'handle'>('all');
  const [colorFilter, setColorFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'stock_desc' | 'stock_asc' | 'name_asc' | 'price_desc'>('stock_desc');
  const [recentlyAdjustedId, setRecentlyAdjustedId] = useState<string | null>(null);
  const [isStudioPhotoManagerOpen, setIsStudioPhotoManagerOpen] = useState(false);
  const [selectedBagForPhotoPicker, setSelectedBagForPhotoPicker] = useState<Material | null>(null);
  const [isDirectPhotoPickerOpen, setIsDirectPhotoPickerOpen] = useState(false);

  // Admin Reservation State
  const [reserveBagModalMaterial, setReserveBagModalMaterial] = useState<Material | null>(null);
  const [adminCustomerName, setAdminCustomerName] = useState('');
  const [adminCustomerEmail, setAdminCustomerEmail] = useState('');
  const [adminCustomerPhone, setAdminCustomerPhone] = useState('');
  const [adminDeliveryPreference, setAdminDeliveryPreference] = useState<'pickup' | 'shipping' | 'undecided'>('pickup');
  const [adminShippingAddress, setAdminShippingAddress] = useState('');
  const [adminHoldHours, setAdminHoldHours] = useState<number>(48);
  const [adminCustomHours, setAdminCustomHours] = useState<string>('');
  const [adminReserveNotes, setAdminReserveNotes] = useState('');
  const [isSubmittingReservation, setIsSubmittingReservation] = useState(false);
  const [reservationToast, setReservationToast] = useState<{ message: string; type: 'success' | 'info' } | null>(null);
  const [viewingReservationOrder, setViewingReservationOrder] = useState<{ order: Order; bag: Material } | null>(null);

  // Re-render when photos update in registry or storage
  const [photoTick, setPhotoTick] = useState(0);
  useEffect(() => {
    let timeoutId: any = null;
    const handler = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setPhotoTick(t => t + 1);
      }, 150);
    };
    window.addEventListener('hc-bag-photos-updated', handler);
    window.addEventListener('hc-ready-made-photos-updated', handler);
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      window.removeEventListener('hc-bag-photos-updated', handler);
      window.removeEventListener('hc-ready-made-photos-updated', handler);
    };
  }, []);

  // Extract all Ready-Made finished items from materials
  const readyMadeBags = useMemo(() => {
    return materials.filter(m => 
      m.category === 'Ready-Made Bags' || 
      m.unit === 'bags' || 
      ['bag', 'strap', 'handle'].includes(m.retailType || '') ||
      (m.name && m.name.toLowerCase().includes('ready-made'))
    );
  }, [materials, photoTick]);

  // Unique colors available across ready-made bags
  const availableColors = useMemo(() => {
    const colors = new Set<string>();
    readyMadeBags.forEach(b => {
      const col = resolveReadyMadeBagColor(b, materials);
      if (col.hasColor && col.displayName && col.displayName !== 'As Shown' && col.displayName !== 'Standard') {
        colors.add(col.displayName);
      }
    });
    return Array.from(colors).sort((a, b) => a.localeCompare(b));
  }, [readyMadeBags, materials]);

  // Inventory KPI & Financial metrics
  const inventoryFinancials = useMemo(() => {
    let totalBags = 0;
    let inStockStyles = 0;
    let soldOutStyles = 0;
    let totalRetail = 0;
    let totalCost = 0;
    let activeHoldsCount = 0;

    readyMadeBags.forEach(b => {
      const stock = typeof b.stock === 'number' ? b.stock : 0;
      totalBags += stock;
      if (stock > 0) inStockStyles++;
      else soldOutStyles++;

      const fin = getReadyMadeBagFinancials(b, recipes, materials);
      totalRetail += stock * fin.retailPrice;
      totalCost += stock * fin.cogs;

      const activeRes = findActiveReservationForBag(b.id, orders);
      if (activeRes) {
        activeHoldsCount++;
      }
    });

    const totalProfit = Math.max(0, totalRetail - totalCost);
    const avgMargin = totalRetail > 0 ? ((totalRetail - totalCost) / totalRetail) * 100 : 0;

    return {
      totalBags,
      inStockStyles,
      soldOutStyles,
      totalRetail,
      totalCost,
      totalProfit,
      avgMargin,
      activeHoldsCount
    };
  }, [readyMadeBags, recipes, materials, orders]);

  // Filtered & Sorted Bags
  const displayedBags = useMemo(() => {
    let list = readyMadeBags;

    if (hideSoldOutReadyMadeBags) {
      list = list.filter(b => (b.stock || 0) > 0);
    } else if (stockFilter === 'in_stock') {
      list = list.filter(b => (b.stock || 0) > 0);
    } else if (stockFilter === 'sold_out') {
      list = list.filter(b => (b.stock || 0) <= 0);
    } else if (stockFilter === 'reserved') {
      list = list.filter(b => !!findActiveReservationForBag(b.id, orders));
    }

    if (retailTypeFilter !== 'all') {
      list = list.filter(b => {
        const type = b.retailType || 
          ((b.name || '').toLowerCase().includes('strap') ? 'strap' : 
           (b.name || '').toLowerCase().includes('handle') ? 'handle' : 'bag');
        return type === retailTypeFilter;
      });
    }

    if (colorFilter !== 'all') {
      list = list.filter(b => {
        const col = resolveReadyMadeBagColor(b, materials);
        return col.displayName.toLowerCase() === colorFilter.toLowerCase();
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(b => {
        const col = resolveReadyMadeBagColor(b, materials);
        return (b.name || '').toLowerCase().includes(q) || 
          (b.description || '').toLowerCase().includes(q) ||
          (b.yarnType || '').toLowerCase().includes(q) ||
          col.displayName.toLowerCase().includes(q);
      });
    }

    return [...list].sort((a, b) => {
      if (sortBy === 'stock_desc') {
        const stockDiff = (b.stock || 0) - (a.stock || 0);
        if (stockDiff !== 0) return stockDiff;
        return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
      }
      if (sortBy === 'stock_asc') {
        const stockDiff = (a.stock || 0) - (b.stock || 0);
        if (stockDiff !== 0) return stockDiff;
        return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
      }
      if (sortBy === 'price_desc') {
        const priceA = getReadyMadeBagRetailPrice(a, recipes);
        const priceB = getReadyMadeBagRetailPrice(b, recipes);
        return priceB - priceA;
      }
      return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' });
    });
  }, [readyMadeBags, hideSoldOutReadyMadeBags, stockFilter, retailTypeFilter, colorFilter, searchQuery, sortBy, recipes, materials, orders]);

  // Quick 1-click stock adjustment
  const handleAdjustStock = (bag: Material, delta: number) => {
    const current = typeof bag.stock === 'number' ? bag.stock : 0;
    const newStock = Math.max(0, current + delta);
    updateMaterial(bag.id, { stock: newStock });
    setRecentlyAdjustedId(bag.id);
    setTimeout(() => setRecentlyAdjustedId(null), 1200);
  };

  const handleMarkAsSold = (bag: Material) => {
    if ((bag.stock || 0) <= 0) return;
    
    // Deduct stock
    handleAdjustStock(bag, -1);
    
    // Create an order
    const financials = getReadyMadeBagFinancials(bag, recipes, materials);
    const colorInfo = resolveReadyMadeBagColor(bag, materials);
    
    addOrder({
      recipeId: bag.id,
      customerName: 'In-Person Studio Sale',
      customerEmail: '',
      date: new Date().toISOString().split('T')[0],
      status: 'Paid & Complete',
      deliveryMethod: 'pickup',
      notes: `Ready-Made Direct Studio Sale - ${bag.name}`,
      yarnColorName: colorInfo.displayName || 'As Shown',
      actualMaterials: [],
      customPrice: financials.retailPrice
    });

    setReservationToast({
      message: `✓ Sold 1x "${bag.name}" and recorded order.`,
      type: 'success'
    });
    setTimeout(() => setReservationToast(null), 3000);
  };

  // Open Admin Reservation Modal
  const handleOpenReserveModal = (bag: Material) => {
    setReserveBagModalMaterial(bag);
    setAdminCustomerName('');
    setAdminCustomerEmail('');
    setAdminCustomerPhone('');
    setAdminDeliveryPreference('pickup');
    setAdminShippingAddress('');
    setAdminHoldHours(48);
    setAdminCustomHours('');
    setAdminReserveNotes('');
  };

  // Submit Admin Reservation
  const handleConfirmAdminReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reserveBagModalMaterial) return;
    if (!adminCustomerName.trim()) return;

    setIsSubmittingReservation(true);
    try {
      const bag = reserveBagModalMaterial;
      const currentStock = bag.stock || 0;
      const financials = getReadyMadeBagFinancials(bag, recipes, materials);
      const colorInfo = resolveReadyMadeBagColor(bag, materials);

      const effectiveHours = adminHoldHours === -1 
        ? Math.max(1, parseInt(adminCustomHours, 10) || 48)
        : adminHoldHours;

      const expiryIso = new Date(Date.now() + effectiveHours * 60 * 60 * 1000).toISOString();

      // Deduct 1 stock from inventory
      if (currentStock > 0) {
        updateMaterial(bag.id, { stock: Math.max(0, currentStock - 1) });
      }

      // Add reservation order (this automatically triggers email notifications in store.tsx)
      await addOrder({
        recipeId: bag.id,
        customerName: adminCustomerName.trim(),
        customerEmail: adminCustomerEmail.trim() || undefined,
        customerContact: adminCustomerPhone.trim() || adminCustomerEmail.trim() || undefined,
        date: new Date().toISOString().split('T')[0],
        status: 'Unpaid & Complete',
        isReservation: true,
        reservationExpiresAt: expiryIso,
        reservationDurationHours: effectiveHours,
        reservationStatus: 'active',
        deliveryMethod: adminDeliveryPreference,
        shippingFee: adminDeliveryPreference === 'shipping' ? 10 : 0,
        shippingAddress: adminDeliveryPreference === 'shipping' ? adminShippingAddress.trim() : undefined,
        notes: `[Admin Reservation Hold - ${effectiveHours}h] ${adminReserveNotes.trim()}`,
        yarnColorName: colorInfo.displayName || 'As Shown',
        actualMaterials: [],
        customPrice: financials.retailPrice
      });

      setReserveBagModalMaterial(null);
      setReservationToast({
        message: `✓ 48-Hour Hold confirmed for ${adminCustomerName.trim()}! ${adminCustomerEmail ? 'Confirmation email sent.' : ''}`,
        type: 'success'
      });
      setTimeout(() => setReservationToast(null), 4000);
    } catch (err) {
      console.error('Error creating admin reservation:', err);
    } finally {
      setIsSubmittingReservation(false);
    }
  };

  // Release/Cancel an active reservation hold (restores stock)
  const handleReleaseHold = (order: Order, bag: Material) => {
    updateOrder(order.id, {
      reservationStatus: 'cancelled',
      status: 'Unpaid & Complete'
    });
    // Return item to stock
    updateMaterial(bag.id, { stock: (bag.stock || 0) + 1 });
    
    setReservationToast({
      message: `✓ Hold released for "${bag.name}". 1 item restored to stock.`,
      type: 'info'
    });
    setTimeout(() => setReservationToast(null), 3000);
  };

  // Fulfill an active hold (marks as paid & completed)
  const handleFulfillHold = (order: Order, bag: Material) => {
    updateOrder(order.id, {
      reservationStatus: 'fulfilled',
      status: 'Paid & Complete'
    });

    setReservationToast({
      message: `✓ Reservation for "${bag.name}" fulfilled and marked Paid & Complete!`,
      type: 'success'
    });
    setTimeout(() => setReservationToast(null), 3000);
  };

  const handleOpenAdd = () => {
    setEditingMaterial(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (bag: Material) => {
    setEditingMaterial(bag);
    setIsModalOpen(true);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
      {/* 1. Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">
              <ShoppingBag size={22} />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-stone-900">
                Ready-Made Shop &amp; Retail Inventory
              </h1>
              <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
                Manage completed bags, custom purse straps, and finished handles in stock with real-time margin tracking.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsStudioPhotoManagerOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-stone-200 text-sm font-semibold shadow-2xs transition-all duration-200 cursor-pointer active:scale-95"
            title="Upload and map multi-angle photos for bags"
          >
            <Camera size={18} className="text-purple-600" />
            <span>Studio Photos &amp; Angles</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-semibold shadow-sm transition-all duration-200 cursor-pointer active:scale-95"
          >
            <Plus size={18} />
            <span>Add Retail Item</span>
          </button>
        </div>
      </div>

      {/* 2. Top Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between text-stone-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider truncate">Total Shop Stock</span>
            <Package size={16} className="text-purple-600 shrink-0" />
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 truncate">
              {inventoryFinancials.totalBags}
            </p>
            <p className="text-[11px] text-stone-400 truncate">{inventoryFinancials.inStockStyles} in-stock items</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between text-stone-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider truncate">Retail Valuation</span>
            <DollarSign size={16} className="text-blue-600 shrink-0" />
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-serif font-bold text-stone-900 truncate">
              ${inventoryFinancials.totalRetail.toFixed(2)}
            </p>
            <p className="text-[11px] text-stone-400 truncate">Catalog sale value</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between text-stone-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider truncate">Materials Invested (COGS)</span>
            <Layers size={16} className="text-purple-600 shrink-0" />
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-serif font-bold text-purple-900 truncate">
              ${inventoryFinancials.totalCost.toFixed(2)}
            </p>
            <p className="text-[11px] text-stone-400 truncate">Production costs</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-stone-200 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between text-stone-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider truncate">Est. Potential Profit</span>
            <TrendingUp size={16} className="text-emerald-600 shrink-0" />
          </div>
          <div>
            <p className="text-2xl sm:text-3xl font-serif font-bold text-emerald-700 truncate">
              +${inventoryFinancials.totalProfit.toFixed(2)}
            </p>
            <p className="text-[11px] text-stone-400 truncate">{inventoryFinancials.avgMargin.toFixed(0)}% Avg Gross Margin</p>
          </div>
        </div>
      </div>

      {/* 3. Filters, Search & View Controls */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs mb-6 space-y-4">
        {/* Row 1: Search and Type Selectors */}
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* Search bar */}
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" size={17} />
            <input
              type="text"
              placeholder="Search ready-made items, custom straps, or handles..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-stone-50 border border-stone-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-stone-400 transition-colors"
            />
          </div>

          {/* Product Type Filter Pills */}
          <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl shrink-0 overflow-x-auto self-start lg:self-auto border border-stone-200/50">
            <button
              type="button"
              onClick={() => setRetailTypeFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                retailTypeFilter === 'all'
                  ? 'bg-white text-stone-900 shadow-2xs border border-stone-200/55'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              All Products
            </button>
            <button
              type="button"
              onClick={() => setRetailTypeFilter('bag')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                retailTypeFilter === 'bag'
                  ? 'bg-stone-900 text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Ready-Made Bags
            </button>
            <button
              type="button"
              onClick={() => setRetailTypeFilter('strap')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                retailTypeFilter === 'strap'
                  ? 'bg-stone-900 text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Purse Straps
            </button>
            <button
              type="button"
              onClick={() => setRetailTypeFilter('handle')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                retailTypeFilter === 'handle'
                  ? 'bg-stone-900 text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Handles
            </button>
          </div>
        </div>

        {/* Row 2: Status & Sort Controls */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between pt-3 border-t border-stone-100">
          {/* Quick Filter Tabs */}
          <div className="flex items-center gap-1 bg-stone-100/80 p-1 rounded-xl shrink-0 overflow-x-auto border border-stone-200/40">
            <button
              type="button"
              onClick={() => {
                setHideSoldOutReadyMadeBags(false);
                setStockFilter('all');
              }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                !hideSoldOutReadyMadeBags && stockFilter === 'all'
                  ? 'bg-white text-stone-900 shadow-2xs border border-stone-200/50'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              All Stock ({readyMadeBags.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setHideSoldOutReadyMadeBags(false);
                setStockFilter('in_stock');
              }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                stockFilter === 'in_stock'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              In Stock ({inventoryFinancials.inStockStyles})
            </button>
            <button
              type="button"
              onClick={() => {
                setHideSoldOutReadyMadeBags(false);
                setStockFilter('reserved');
              }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1 ${
                stockFilter === 'reserved'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-amber-800 bg-amber-50 hover:bg-amber-100/80'
              }`}
            >
              <Bookmark size={12} className={stockFilter === 'reserved' ? 'text-white' : 'text-amber-700'} />
              <span>48h Holds ({inventoryFinancials.activeHoldsCount})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setHideSoldOutReadyMadeBags(false);
                setStockFilter('sold_out');
              }}
              className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                stockFilter === 'sold_out'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Sold Out ({inventoryFinancials.soldOutStyles})
            </button>
          </div>

          {/* Sort & Color Filter Dropdowns */}
          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            {availableColors.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-stone-500 font-medium">Color:</span>
                <select
                  value={colorFilter}
                  onChange={e => setColorFilter(e.target.value)}
                  className="bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-stone-800 focus:bg-white focus:outline-none cursor-pointer"
                >
                  <option value="all">All Colors ({readyMadeBags.length})</option>
                  {availableColors.map(color => (
                    <option key={color} value={color}>{color}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-stone-500 font-medium">Sort:</span>
              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as any)}
                className="bg-stone-50 border border-stone-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none cursor-pointer"
              >
                <option value="stock_desc">Highest Stock First</option>
                <option value="stock_asc">Lowest Stock First</option>
                <option value="name_asc">Name (A to Z)</option>
                <option value="price_desc">Highest Price First</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Toast Notification Banner */}
      {reservationToast && (
        <div className="fixed top-5 right-5 z-50 bg-stone-900 text-white px-4 py-2.5 rounded-xl shadow-lg border border-stone-700 animate-fadeIn text-xs sm:text-sm font-medium flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
          <span>{reservationToast.message}</span>
        </div>
      )}

      {/* 4. Ready-Made Bags Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
        {displayedBags.map((bag) => {
          const resolved = resolveReadyMadeBagPhoto(bag, recipes, materials);
          const colorInfo = resolveReadyMadeBagColor(bag, materials);
          const currentStock = typeof bag.stock === 'number' ? bag.stock : 0;
          const isSoldOut = currentStock <= 0;
          const financials = getReadyMadeBagFinancials(bag, recipes, materials);
          const isRecentlyAdjusted = recentlyAdjustedId === bag.id;
          const activeReservation = findActiveReservationForBag(bag.id, orders);

          // Parse details from description
          const desc = bag.description || '';
          const descLines = desc.split('\n').filter(Boolean);

          return (
            <div
              key={bag.id}
              className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden flex flex-col shadow-2xs hover:shadow-md relative group ${
                isRecentlyAdjusted 
                  ? 'ring-2 ring-emerald-500 border-emerald-300' 
                  : activeReservation
                  ? 'border-amber-300 ring-1 ring-amber-400/50 bg-amber-50/15'
                  : isSoldOut 
                  ? 'border-stone-200 bg-stone-50/40' 
                  : 'border-stone-200'
              }`}
            >
              {/* Bag Photo Section */}
              <div className="relative aspect-4/3 w-full bg-stone-100 overflow-hidden border-b border-stone-100 flex items-center justify-center">
                {resolved.imageUrl ? (
                  <img
                    src={resolved.imageUrl || undefined}
                    alt={bag.name}
                    className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${resolved.filterClass || ''}`}
                    referrerPolicy="no-referrer"
                    onError={handleImageErrorFallback}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-stone-400 p-4 text-center">
                    <ShoppingBag size={32} className="opacity-40 mb-1" />
                    <span className="text-[11px] font-medium">No photo available</span>
                  </div>
                )}

                {/* Stock Status / Hold Badge */}
                <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1">
                  {activeReservation ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500 text-stone-950 shadow-2xs border border-amber-400">
                      <Clock size={10} className="stroke-[2.5]" /> 48h Hold: {activeReservation.details.formattedRemaining}
                    </span>
                  ) : isSoldOut ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-rose-600 text-white shadow-2xs">
                      Sold Out
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-600 text-white shadow-2xs">
                      <Check size={10} className="stroke-[3]" /> {currentStock} Available
                    </span>
                  )}
                </div>

                {/* Colorway Badge on Photo (Bottom Left) */}
                {colorInfo.displayName && (
                  <div className="absolute bottom-2.5 left-2.5 z-10 bg-stone-950/80 backdrop-blur-md text-white text-[10px] font-bold px-2 py-0.5 rounded-md border border-white/20 flex items-center gap-1.5 shadow-sm max-w-[85%] truncate">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/50 shadow-2xs"
                      style={{ backgroundColor: colorInfo.swatch.bg, borderColor: colorInfo.swatch.border }}
                    />
                    <span className="truncate">{colorInfo.displayName}</span>
                    {colorInfo.isPremium && (
                      <Sparkles size={10} className="text-amber-400 shrink-0" />
                    )}
                  </div>
                )}

                {/* Card Action Buttons (Top Right) */}
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1 z-10">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBagForPhotoPicker(bag);
                      setIsDirectPhotoPickerOpen(true);
                    }}
                    className="p-1.5 rounded-lg bg-white/90 hover:bg-amber-50 text-stone-700 hover:text-amber-800 shadow-xs transition-colors cursor-pointer"
                    title="Match & Choose Photo from List"
                  >
                    <Camera size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(bag)}
                    className="p-1.5 rounded-lg bg-white/90 hover:bg-white text-stone-700 shadow-xs transition-colors cursor-pointer"
                    title="Edit Ready-Made Bag"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMaterialToDelete(bag)}
                    className="p-1.5 rounded-lg bg-white/90 hover:bg-red-50 text-stone-500 hover:text-red-600 shadow-xs transition-colors cursor-pointer"
                    title={`Delete "${bag.name}"`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4 flex-1 flex flex-col justify-between min-w-0">
                <div className="min-w-0 mb-3">
                  <div className="flex items-start justify-between gap-1.5 mb-1 min-w-0">
                    <h3 className="font-serif font-bold text-stone-900 text-base leading-snug line-clamp-2 break-words min-w-0" title={bag.name}>
                      {bag.name}
                    </h3>
                  </div>

                  {/* Explicit Colorway Pill Tag */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5 mb-2">
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-stone-100 border border-stone-200/90 text-stone-800 text-[11px] font-medium shadow-2xs">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15 shadow-2xs"
                        style={{ backgroundColor: colorInfo.swatch.bg, borderColor: colorInfo.swatch.border }}
                      />
                      <span className="text-stone-500 font-normal">Color:</span>
                      <strong className="font-semibold text-stone-900">{colorInfo.displayName}</strong>
                      {colorInfo.isPremium && (
                        <span className="text-[9px] font-bold text-amber-800 bg-amber-100/80 px-1 rounded">Premium</span>
                      )}
                    </div>
                  </div>

                  {/* Fiber / Detail Tags */}
                  {descLines.length > 0 && (
                    <div className="space-y-0.5 mt-1">
                      {descLines.filter(l => !l.toLowerCase().startsWith('color/yarn:') && !l.toLowerCase().startsWith('color:')).slice(0, 2).map((line, idx) => (
                        <p key={idx} className="text-[11px] text-stone-500 truncate" title={line}>
                          {line}
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Price, Cost & Profit Breakdown */}
                <div className="pt-2.5 border-t border-stone-100 mb-3 space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <span className="text-[10px] text-stone-400 uppercase tracking-wider font-bold block">Retail Price</span>
                      <span className="text-lg font-serif font-bold text-stone-900 truncate block">
                        ${financials.retailPrice.toFixed(2)}
                      </span>
                    </div>

                    <div className="text-right min-w-0">
                      <span className="text-[10px] text-stone-400 uppercase tracking-wider font-bold block">Materials (COGS)</span>
                      <span className="text-xs font-bold text-stone-600 truncate block font-mono">
                        ${financials.cogs.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Est Profit & Margin Badge */}
                  <div className="flex items-center justify-between pt-1 border-t border-stone-100/80">
                    <span className="text-[10px] text-stone-400 uppercase tracking-wider font-bold">Est. Profit:</span>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-xs font-bold font-mono ${financials.profit > 0 ? 'text-emerald-700' : 'text-stone-700'}`}>
                        +${financials.profit.toFixed(2)}
                      </span>
                      <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                        financials.is70Margin 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60' 
                          : 'bg-amber-50 text-amber-700 border border-amber-200/60'
                      }`}>
                        {financials.marginPct.toFixed(0)}% margin
                      </span>
                    </div>
                  </div>
                </div>

                {/* Active 48-Hour Hold Banner on Bag Card */}
                {activeReservation && (
                  <div className="bg-amber-50/90 border border-amber-300 rounded-xl p-2.5 mb-3 text-xs space-y-2 shadow-2xs">
                    <div className="flex items-center justify-between font-bold text-amber-950">
                      <span className="flex items-center gap-1 truncate">
                        <Bookmark size={13} className="text-amber-700 fill-amber-700 shrink-0" />
                        <span className="truncate">Held for: {activeReservation.order.customerName}</span>
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-200/70 text-amber-900 font-mono shrink-0">
                        {activeReservation.details.formattedRemaining}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-amber-800">
                      <span className="truncate">⏳ Expires: {activeReservation.details.formattedExpiryDate}</span>
                      <button
                        type="button"
                        onClick={() => setViewingReservationOrder({ order: activeReservation.order, bag })}
                        className="underline hover:text-amber-950 font-semibold cursor-pointer shrink-0 ml-1"
                      >
                        Details
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-amber-200/70">
                      <button
                        type="button"
                        onClick={() => handleFulfillHold(activeReservation.order, bag)}
                        className="py-1 px-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[10px] flex items-center justify-center gap-1 shadow-2xs cursor-pointer transition-colors"
                        title="Mark customer hold as fulfilled and paid"
                      >
                        <CheckCheck size={11} />
                        <span>Fulfill &amp; Mark Paid</span>
                      </button>
                      
                      <button
                        type="button"
                        onClick={() => handleReleaseHold(activeReservation.order, bag)}
                        className="py-1 px-1.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold text-[10px] flex items-center justify-center gap-1 shadow-2xs cursor-pointer transition-colors"
                        title="Cancel hold and restore 1 item to stock"
                      >
                        <XCircle size={11} />
                        <span>Release Hold (+1)</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Stock Control Stepper Bar */}
                <div className="bg-stone-50 p-2 rounded-xl border border-stone-200/80 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-600 pl-1">
                    Stock:
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAdjustStock(bag, -1)}
                      disabled={currentStock <= 0}
                      className="w-7 h-7 rounded-lg bg-white hover:bg-stone-200 border border-stone-200 text-stone-700 font-bold flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-2xs"
                      title="Decrease stock by 1"
                    >
                      <Minus size={14} />
                    </button>

                    <span className={`w-8 text-center font-bold text-sm ${currentStock > 0 ? 'text-stone-900' : 'text-rose-600'}`}>
                      {currentStock}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleAdjustStock(bag, 1)}
                      className="w-7 h-7 rounded-lg bg-white hover:bg-stone-200 border border-stone-200 text-stone-700 font-bold flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                      title="Increase stock by 1"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                {/* Quick Action Buttons: Mark Sold & Reserve 48h Hold */}
                {currentStock > 0 && (
                  <div className="grid grid-cols-2 gap-1.5 mt-2">
                    <button
                      type="button"
                      onClick={() => handleMarkAsSold(bag)}
                      className="py-2 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold text-[11px] border border-emerald-200 transition-colors shadow-2xs cursor-pointer flex items-center justify-center gap-1 uppercase tracking-tight"
                      title="Direct sale: deducts stock and logs Paid & Complete order"
                    >
                      <ShoppingBag size={12} />
                      <span>Mark Sold</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenReserveModal(bag)}
                      className="py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold text-[11px] border border-amber-400 transition-colors shadow-2xs cursor-pointer flex items-center justify-center gap-1 uppercase tracking-tight"
                      title="Reserve for 48 hours: holds stock and sends hold confirmation email"
                    >
                      <Bookmark size={12} className="fill-stone-950 text-stone-950" />
                      <span>Reserve (48h)</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 5. Empty State */}
      {displayedBags.length === 0 && (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center max-w-lg mx-auto mt-6 shadow-2xs">
          <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-rose-100">
            <ShoppingBag size={28} />
          </div>
          <h3 className="text-base font-serif font-bold text-stone-900 mb-1">
            No retail items found
          </h3>
          <p className="text-xs text-stone-500 mb-5 leading-relaxed">
            {searchQuery || stockFilter !== 'all' || retailTypeFilter !== 'all'
              ? 'Try changing your search keywords, resetting the filter tabs, or clearing your category selections.'
              : 'Add your first ready-made bag, purse strap, or handle to quickly track finished retail stock.'}
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
          >
            <Plus size={15} />
            <span>Add Retail Item</span>
          </button>
        </div>
      )}

      {/* 6. Ready Made Bag Modal */}
      <ReadyMadeBagModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingMaterial(null);
        }}
        onSaveSuccess={(name) => {
          setIsModalOpen(false);
          setEditingMaterial(null);
        }}
        editingMaterial={editingMaterial}
      />

      {/* 7. Admin 48-Hour Reservation Modal */}
      {reserveBagModalMaterial && (() => {
        const bag = reserveBagModalMaterial;
        const colorInfo = resolveReadyMadeBagColor(bag, materials);
        const resolved = resolveReadyMadeBagPhoto(bag, recipes, materials);
        const financials = getReadyMadeBagFinancials(bag, recipes, materials);
        
        const effectiveHours = adminHoldHours === -1 
          ? Math.max(1, parseInt(adminCustomHours, 10) || 48)
          : adminHoldHours;
        const calculatedExpiry = new Date(Date.now() + effectiveHours * 60 * 60 * 1000).toLocaleString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        });

        return (
          <div 
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn overflow-y-auto"
            onClick={() => setReserveBagModalMaterial(null)}
          >
            <div 
              className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-stone-200 overflow-hidden animate-scaleIn max-h-[92vh] flex flex-col my-auto"
              onClick={e => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="bg-amber-50 border-b border-amber-200/80 p-4 sm:p-5 flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center font-bold shadow-xs shrink-0">
                    <Bookmark size={20} className="fill-stone-950" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-serif font-bold text-stone-900">
                      Reserve Bag for Customer
                    </h3>
                    <p className="text-xs text-amber-900/90 font-medium">
                      Complimentary 48-Hour Hold with email confirmation
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setReserveBagModalMaterial(null)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Bag Snapshot Card */}
              <div className="px-5 pt-4 pb-3 bg-stone-50 border-b border-stone-200 flex items-center gap-3">
                {resolved.imageUrl ? (
                  <img
                    src={resolved.imageUrl}
                    alt={bag.name}
                    className="w-12 h-12 rounded-xl object-cover border border-stone-200 shrink-0"
                    referrerPolicy="no-referrer"
                    onError={handleImageErrorFallback}
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-stone-200 flex items-center justify-center text-stone-500 shrink-0">
                    <ShoppingBag size={20} />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs font-bold text-stone-900 truncate">{bag.name}</h4>
                  <div className="flex items-center gap-2 text-[11px] text-stone-500 mt-0.5">
                    <span>Color: <strong className="text-stone-800">{colorInfo.displayName}</strong></span>
                    <span>&bull;</span>
                    <span className="font-bold text-stone-900">${financials.retailPrice.toFixed(2)}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-amber-800 font-bold uppercase tracking-wider block bg-amber-100/80 px-2 py-0.5 rounded border border-amber-200">
                    -1 Stock on Hold
                  </span>
                </div>
              </div>

              {/* Form */}
              <form onSubmit={handleConfirmAdminReservation} className="p-5 overflow-y-auto space-y-4 flex-1">
                
                {/* Customer Full Name */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                    Customer Full Name *
                  </label>
                  <div className="relative">
                    <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      required
                      value={adminCustomerName}
                      onChange={e => setAdminCustomerName(e.target.value)}
                      placeholder="e.g. Jane Doe"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                    />
                  </div>
                </div>

                {/* Customer Email */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider">
                      Customer Email Address
                    </label>
                    <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                      ⚡ Auto-sends hold email
                    </span>
                  </div>
                  <div className="relative">
                    <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="email"
                      value={adminCustomerEmail}
                      onChange={e => setAdminCustomerEmail(e.target.value)}
                      placeholder="e.g. jane@example.com (optional)"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                    />
                  </div>
                </div>

                {/* Customer Phone / Social */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                    Phone Number or Instagram Handle (Optional)
                  </label>
                  <div className="relative">
                    <Phone size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      value={adminCustomerPhone}
                      onChange={e => setAdminCustomerPhone(e.target.value)}
                      placeholder="(555) 000-0000 or @instagram"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl pl-10 pr-4 py-2 text-xs sm:text-sm font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                    />
                  </div>
                </div>

                {/* Hold Duration Selector */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                    Hold Duration
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { label: '24 Hours', hours: 24 },
                      { label: '48 Hours (Standard)', hours: 48 },
                      { label: '72 Hours', hours: 72 },
                      { label: 'Custom', hours: -1 }
                    ].map(opt => (
                      <button
                        key={opt.hours}
                        type="button"
                        onClick={() => setAdminHoldHours(opt.hours)}
                        className={`py-2 px-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-center ${
                          adminHoldHours === opt.hours
                            ? 'bg-amber-500 text-stone-950 border-amber-500 shadow-2xs ring-1 ring-amber-400 font-bold'
                            : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {adminHoldHours === -1 && (
                    <div className="mt-2 flex items-center gap-2">
                      <label className="text-xs text-stone-600 font-medium">Custom Hours:</label>
                      <input
                        type="number"
                        min="1"
                        max="720"
                        value={adminCustomHours}
                        onChange={e => setAdminCustomHours(e.target.value)}
                        placeholder="e.g. 120"
                        className="w-24 bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1 text-xs font-bold text-stone-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                  )}

                  <p className="text-[11px] text-amber-900 mt-1.5 flex items-center gap-1 font-medium">
                    <Timer size={13} className="text-amber-700 shrink-0" />
                    <span>Hold expires: <strong>{calculatedExpiry}</strong></span>
                  </p>
                </div>

                {/* Fulfillment Preference */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1.5">
                    Fulfillment Preference
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: 'pickup', label: 'Local Pickup (Free)' },
                      { id: 'shipping', label: 'Shipping (+$10)' },
                      { id: 'undecided', label: 'Decide Later' }
                    ].map(f => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setAdminDeliveryPreference(f.id as any)}
                        className={`py-2 px-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-center ${
                          adminDeliveryPreference === f.id
                            ? 'bg-stone-900 text-white border-stone-900 shadow-2xs'
                            : 'bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Shipping Address (Optional if shipping chosen) */}
                {adminDeliveryPreference === 'shipping' && (
                  <div>
                    <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                      Shipping Address (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={adminShippingAddress}
                      onChange={e => setAdminShippingAddress(e.target.value)}
                      placeholder="Street Address, City, State, ZIP"
                      className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 text-xs font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all resize-none"
                    />
                  </div>
                )}

                {/* Admin Notes */}
                <div>
                  <label className="block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1">
                    Staff / Admin Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={adminReserveNotes}
                    onChange={e => setAdminReserveNotes(e.target.value)}
                    placeholder="e.g., Meeting at farmer's market booth or client DMed on Instagram"
                    className="w-full bg-stone-50 border border-stone-200 rounded-xl px-3.5 py-2 text-xs font-medium text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all"
                  />
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-stone-200 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setReserveBagModalMaterial(null)}
                    className="px-4 py-2.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingReservation || !adminCustomerName.trim()}
                    className="px-5 py-2.5 text-xs font-bold text-stone-950 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer active:scale-98"
                  >
                    <Bookmark size={14} className="fill-stone-950" />
                    <span>{isSubmittingReservation ? 'Reserving...' : 'Confirm 48-Hour Hold'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* 8. Reservation Details Modal */}
      {viewingReservationOrder && (() => {
        const { order, bag } = viewingReservationOrder;
        const colorInfo = resolveReadyMadeBagColor(bag, materials);
        const resolved = resolveReadyMadeBagPhoto(bag, recipes, materials);
        const statusDetails = getReservationStatus(order);

        return (
          <div 
            className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn overflow-y-auto"
            onClick={() => setViewingReservationOrder(null)}
          >
            <div 
              className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-stone-200 overflow-hidden animate-scaleIn max-h-[90vh] flex flex-col my-auto"
              onClick={e => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="bg-amber-50 border-b border-amber-200 p-4 sm:p-5 flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center font-bold shrink-0">
                    <Bookmark size={18} className="fill-stone-950" />
                  </div>
                  <div>
                    <h3 className="text-base font-serif font-bold text-stone-900">
                      Active 48-Hour Hold Details
                    </h3>
                    <p className="text-xs text-amber-900 font-medium font-mono">
                      Order #{order.id}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setViewingReservationOrder(null)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div className="p-5 space-y-4 text-xs overflow-y-auto">
                {/* Hold Expiration Status Box */}
                <div className="bg-amber-100/70 border border-amber-300 rounded-xl p-3.5 space-y-1">
                  <div className="flex items-center justify-between font-bold text-amber-950">
                    <span className="flex items-center gap-1.5">
                      <Clock size={14} className="text-amber-800" />
                      <span>Remaining Hold Time:</span>
                    </span>
                    <span className="font-mono text-sm px-2 py-0.5 rounded bg-white border border-amber-300 text-amber-950">
                      {statusDetails.formattedRemaining}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-800 pt-1">
                    Expires on: <strong>{statusDetails.formattedExpiryDate}</strong>
                  </p>
                </div>

                {/* Customer Information */}
                <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 space-y-2">
                  <h4 className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">Customer Details</h4>
                  <div className="space-y-1 text-stone-800">
                    <div className="flex items-center justify-between">
                      <span className="text-stone-500">Name:</span>
                      <span className="font-bold text-stone-900">{order.customerName}</span>
                    </div>
                    {order.customerEmail && (
                      <div className="flex items-center justify-between">
                        <span className="text-stone-500">Email:</span>
                        <a href={`mailto:${order.customerEmail}`} className="font-medium text-amber-800 hover:underline">
                          {order.customerEmail}
                        </a>
                      </div>
                    )}
                    {order.customerContact && (
                      <div className="flex items-center justify-between">
                        <span className="text-stone-500">Phone / Contact:</span>
                        <span className="font-medium">{order.customerContact}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <span className="text-stone-500">Fulfillment:</span>
                      <span className="font-bold capitalize">{order.deliveryMethod || 'pickup'}</span>
                    </div>
                    {order.shippingAddress && (
                      <div className="pt-1 text-stone-600">
                        <span className="text-stone-500 block">Shipping Address:</span>
                        <span className="font-mono text-[11px]">{order.shippingAddress}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bag Snapshot */}
                <div className="bg-stone-50 border border-stone-200 rounded-xl p-3.5 flex items-center gap-3">
                  {resolved.imageUrl ? (
                    <img
                      src={resolved.imageUrl}
                      alt={bag.name}
                      className="w-12 h-12 rounded-xl object-cover border border-stone-200 shrink-0"
                      referrerPolicy="no-referrer"
                      onError={handleImageErrorFallback}
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-stone-200 flex items-center justify-center text-stone-500 shrink-0">
                      <ShoppingBag size={20} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold text-stone-900 truncate">{bag.name}</h4>
                    <p className="text-[11px] text-stone-500">Color: {colorInfo.displayName}</p>
                  </div>
                  <span className="font-bold text-stone-900">${(order.customPrice || bag.retailSurcharge || 0).toFixed(2)}</span>
                </div>

                {/* Notes */}
                {order.notes && (
                  <div className="text-[11px] text-stone-500 bg-stone-50 p-2.5 rounded-xl border border-stone-200">
                    <strong className="text-stone-700 block mb-0.5">Notes:</strong>
                    <span>{order.notes}</span>
                  </div>
                )}

                {/* Actions */}
                <div className="space-y-2 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => {
                      handleFulfillHold(order, bag);
                      setViewingReservationOrder(null);
                    }}
                    className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer"
                  >
                    <CheckCheck size={14} />
                    <span>Fulfill Hold &amp; Mark as Paid &amp; Complete</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleReleaseHold(order, bag);
                      setViewingReservationOrder(null);
                    }}
                    className="w-full py-2.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                  >
                    <XCircle size={14} />
                    <span>Cancel Hold &amp; Restore 1 Item to Stock</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 9. Delete Confirmation Modal */}
      {materialToDelete && (
        <div 
          className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn overflow-y-auto"
          onClick={() => setMaterialToDelete(null)}
        >
          <div 
            className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-xl border border-stone-200 animate-scaleIn max-h-[90vh] overflow-y-auto my-auto"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-base font-serif font-bold text-stone-900 mb-1">Delete Ready-Made Bag</h3>
            <p className="text-xs text-stone-500 mb-4 leading-relaxed">
              Are you sure you want to remove <strong className="text-stone-900">"{materialToDelete.name}"</strong>? This will delete the bag from your inventory.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMaterialToDelete(null)}
                className="px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteMaterial(materialToDelete.id);
                  setMaterialToDelete(null);
                }}
                className="px-3 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-xs transition-colors cursor-pointer"
              >
                Delete Bag
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Studio Multi-Angle Photo Manager Modal */}
      {isStudioPhotoManagerOpen && (
        <StudioPhotoManager
          isOpen={isStudioPhotoManagerOpen}
          onClose={() => setIsStudioPhotoManagerOpen(false)}
        />
      )}

      {/* Bag Photo Match & Picker Modal */}
      {selectedBagForPhotoPicker && (
        <BagPhotoPickerModal
          isOpen={isDirectPhotoPickerOpen}
          onClose={() => {
            setIsDirectPhotoPickerOpen(false);
            setSelectedBagForPhotoPicker(null);
          }}
          currentPhotoUrl={
            selectedBagForPhotoPicker.imageUrl || 
            resolveReadyMadeBagPhoto(selectedBagForPhotoPicker, recipes, materials).imageUrl || 
            ''
          }
          targetBagName={selectedBagForPhotoPicker.name}
          targetColorway={resolveReadyMadeBagColor(selectedBagForPhotoPicker, materials).displayName}
          materials={materials}
          recipes={recipes}
          onSelectPhoto={(url) => {
            if (selectedBagForPhotoPicker) {
              updateMaterial(selectedBagForPhotoPicker.id, { imageUrl: url });
              saveReadyMadeBagPhoto(selectedBagForPhotoPicker.id, selectedBagForPhotoPicker.name, url);
            }
          }}
        />
      )}
    </div>
  );
}

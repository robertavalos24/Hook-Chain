import React, { useState, useMemo } from 'react';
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
  TrendingUp
} from 'lucide-react';
import { Material } from '../types';
import { ReadyMadeBagModal } from './ReadyMadeBagModal';
import { resolveReadyMadeBagPhoto } from '../utils/bagPhotoResolver';
import { cleanImageUrl, handleImageErrorFallback } from '../utils/bagPhotoRegistry';
import { getReadyMadeBagFinancials, getReadyMadeBagRetailPrice } from '../utils/pricing';

export function ReadyMadeInventory() {
  const { 
    materials, 
    recipes, 
    updateMaterial, 
    deleteMaterial,
    hideSoldOutReadyMadeBags,
    setHideSoldOutReadyMadeBags,
    addOrder
  } = useAppContext();

  // Modals & form state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [materialToDelete, setMaterialToDelete] = useState<Material | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'in_stock' | 'sold_out'>('all');
  const [retailTypeFilter, setRetailTypeFilter] = useState<'all' | 'bag' | 'strap' | 'handle'>('all');
  const [sortBy, setSortBy] = useState<'stock_desc' | 'stock_asc' | 'name_asc' | 'price_desc'>('stock_desc');
  const [recentlyAdjustedId, setRecentlyAdjustedId] = useState<string | null>(null);

  // Extract all Ready-Made finished items from materials
  const readyMadeBags = useMemo(() => {
    return materials.filter(m => 
      m.category === 'Ready-Made Bags' || 
      m.unit === 'bags' || 
      ['bag', 'strap', 'handle'].includes(m.retailType || '') ||
      (m.name && m.name.toLowerCase().includes('ready-made'))
    );
  }, [materials]);

  // Inventory KPI & Financial metrics
  const inventoryFinancials = useMemo(() => {
    let totalBags = 0;
    let inStockStyles = 0;
    let soldOutStyles = 0;
    let totalRetail = 0;
    let totalCost = 0;

    readyMadeBags.forEach(b => {
      const stock = typeof b.stock === 'number' ? b.stock : 0;
      totalBags += stock;
      if (stock > 0) inStockStyles++;
      else soldOutStyles++;

      const fin = getReadyMadeBagFinancials(b, recipes, materials);
      totalRetail += stock * fin.retailPrice;
      totalCost += stock * fin.cogs;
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
      avgMargin
    };
  }, [readyMadeBags, recipes, materials]);

  // Filtered & Sorted Bags
  const displayedBags = useMemo(() => {
    let list = readyMadeBags;

    if (hideSoldOutReadyMadeBags) {
      list = list.filter(b => (b.stock || 0) > 0);
    } else if (stockFilter === 'in_stock') {
      list = list.filter(b => (b.stock || 0) > 0);
    } else if (stockFilter === 'sold_out') {
      list = list.filter(b => (b.stock || 0) <= 0);
    }

    if (retailTypeFilter !== 'all') {
      list = list.filter(b => {
        const type = b.retailType || 
          ((b.name || '').toLowerCase().includes('strap') ? 'strap' : 
           (b.name || '').toLowerCase().includes('handle') ? 'handle' : 'bag');
        return type === retailTypeFilter;
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(b => 
        (b.name || '').toLowerCase().includes(q) || 
        (b.description || '').toLowerCase().includes(q) ||
        (b.yarnType || '').toLowerCase().includes(q)
      );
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
  }, [readyMadeBags, hideSoldOutReadyMadeBags, stockFilter, retailTypeFilter, searchQuery, sortBy, recipes]);

  // Quick 1-click stock adjustment
  const handleAdjustStock = (bag: Material, delta: number) => {
    const current = typeof bag.stock === 'number' ? bag.stock : 0;
    const newStock = Math.max(0, current + delta);
    updateMaterial(bag.id, { stock: newStock });
    setRecentlyAdjustedId(bag.id);
    setTimeout(() => setRecentlyAdjustedId(null), 1200);
  };

  
  const handleMarkAsSold = (bag) => {
    if ((bag.stock || 0) <= 0) return;
    
    // Deduct stock
    handleAdjustStock(bag, -1);
    
    // Create an order
    const retailPrice = bag?.retailSurcharge || 0;
    const cogs = bag?.unitCost || 0;
    const profit = Math.max(0, retailPrice - cogs);
    
    addOrder({
      customerName: 'In-Person Sale',
      customerEmail: '',
      recipeName: bag.name,
      status: 'completed',
      materialsCost: cogs,
      finalPrice: retailPrice,
      profit: profit,
      imageUrl: bag.imageUrl,
      deliveryMethod: 'pickup',
      orderNotes: 'Ready-Made Bag Sale'
    });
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

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-stone-500 font-medium">Sort:</span>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="bg-stone-50 border border-stone-200 rounded-xl px-3 py-2 text-xs font-medium text-stone-800 focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="stock_desc">Highest Stock First</option>
              <option value="stock_asc">Lowest Stock First</option>
              <option value="name_asc">Name (A to Z)</option>
              <option value="price_desc">Highest Price First</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. Ready-Made Bags Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
        {displayedBags.map((bag) => {
          const resolved = resolveReadyMadeBagPhoto(bag, recipes, materials);
          const currentStock = typeof bag.stock === 'number' ? bag.stock : 0;
          const isSoldOut = currentStock <= 0;
          const financials = getReadyMadeBagFinancials(bag, recipes, materials);
          const isRecentlyAdjusted = recentlyAdjustedId === bag.id;

          // Parse details from description
          const desc = bag.description || '';
          const descLines = desc.split('\n').filter(Boolean);

          return (
            <div
              key={bag.id}
              className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden flex flex-col shadow-2xs hover:shadow-md relative group ${
                isRecentlyAdjusted 
                  ? 'ring-2 ring-emerald-500 border-emerald-300' 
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

                {/* Stock Status Badge */}
                <div className="absolute top-2.5 left-2.5 z-10">
                  {isSoldOut ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-rose-600 text-white shadow-2xs">
                      Sold Out
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-600 text-white shadow-2xs">
                      <Check size={10} className="stroke-[3]" /> {currentStock} Available
                    </span>
                  )}
                </div>

                {/* Card Action Buttons (Top Right) */}
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1 z-10">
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

                  {/* Fiber / Detail Tags */}
                  {descLines.length > 0 && (
                    <div className="space-y-0.5 mt-1.5">
                      {descLines.slice(0, 2).map((line, idx) => (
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

                {currentStock > 0 && (
                  <button
                    type="button"
                    onClick={() => handleMarkAsSold(bag)}
                    className="w-full mt-2 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold text-[11px] border border-emerald-200 transition-colors shadow-2xs cursor-pointer flex items-center justify-center gap-1.5 uppercase tracking-wide"
                  >
                    <ShoppingBag size={12} />
                    Mark 1 Sold
                  </button>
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

      {/* 7. Delete Confirmation Modal */}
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
    </div>
  );
}

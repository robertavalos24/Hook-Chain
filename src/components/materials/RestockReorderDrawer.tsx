import React, { useState, useMemo } from 'react';
import { Material } from '../../types';
import { 
  ShoppingCart, 
  CheckCircle2, 
  ExternalLink, 
  Copy, 
  Check, 
  Printer, 
  X, 
  Plus, 
  AlertTriangle, 
  Package, 
  DollarSign, 
  ArrowRight,
  TrendingDown
} from 'lucide-react';
import { getMaterialColorSwatch } from '../../utils/colorSwatchHelper';

interface RestockReorderDrawerProps {
  materials: Material[];
  updateMaterial: (id: string, updates: Partial<Material>) => void;
  isOpen: boolean;
  onClose: () => void;
}

export function RestockReorderDrawer({
  materials,
  updateMaterial,
  isOpen,
  onClose,
}: RestockReorderDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [restockedIds, setRestockedIds] = useState<Set<string>>(new Set());
  const [searchFilter, setSearchFilter] = useState('');
  const [onlyZeroStock, setOnlyZeroStock] = useState(false);

  // Compute low stock items
  const lowStockItems = useMemo(() => {
    return materials.filter(m => {
      // Don't show ready-made finished bags in raw supplies restock unless user wants
      const isReadyMade = m.category === 'Ready-Made Bags' || m.unit === 'bags';
      if (isReadyMade) return false;

      const threshold = m.lowStockThreshold !== undefined ? m.lowStockThreshold : 5;
      const currentStock = m.stock || 0;
      return currentStock <= threshold;
    }).map(m => {
      const threshold = m.lowStockThreshold !== undefined ? m.lowStockThreshold : 5;
      const currentStock = m.stock || 0;
      // Recommended target buffer is threshold + 5 units
      const targetBuffer = Math.max(threshold * 2, threshold + 5, 5);
      const unitsNeeded = Math.max(1, targetBuffer - currentStock);
      
      const pkgQty = m.packageQuantity && m.packageQuantity > 1 ? m.packageQuantity : 1;
      const packsNeeded = Math.ceil(unitsNeeded / pkgQty);
      const totalUnitsToBuy = packsNeeded * pkgQty;

      const packPrice = m.packagePrice !== undefined && m.packagePrice > 0 
        ? m.packagePrice 
        : (m.unitCost * pkgQty);

      const estimatedCost = packsNeeded * packPrice;

      return {
        material: m,
        currentStock,
        threshold,
        unitsNeeded,
        packsNeeded,
        totalUnitsToBuy,
        packPrice,
        estimatedCost,
        pkgQty,
      };
    }).sort((a, b) => a.currentStock - b.currentStock); // Zero stock first
  }, [materials]);

  // Filtered
  const filteredList = useMemo(() => {
    let list = lowStockItems;
    if (onlyZeroStock) {
      list = list.filter(i => i.currentStock <= 0);
    }
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase().trim();
      list = list.filter(i => 
        i.material.name.toLowerCase().includes(q) ||
        (i.material.brand && i.material.brand.toLowerCase().includes(q)) ||
        (i.material.category && i.material.category.toLowerCase().includes(q))
      );
    }
    return list;
  }, [lowStockItems, onlyZeroStock, searchFilter]);

  // Total Restock Budget
  const totalBudget = useMemo(() => {
    return filteredList.reduce((sum, item) => sum + item.estimatedCost, 0);
  }, [filteredList]);

  // Quick 1-click Restock handler
  const handleQuickRestock = (item: typeof lowStockItems[0]) => {
    const newStock = item.currentStock + item.totalUnitsToBuy;
    updateMaterial(item.material.id, { stock: newStock });
    setRestockedIds(prev => new Set(prev).add(item.material.id));
  };

  // Copy shopping checklist to clipboard
  const handleCopyClipboard = () => {
    if (filteredList.length === 0) return;
    
    let text = `🛒 HOOK & CHAIN - WORKSHOP RESTOCK & REORDER LIST\n`;
    text += `Generated: ${new Date().toLocaleDateString()} | Total Estimated Budget: $${totalBudget.toFixed(2)}\n`;
    text += `--------------------------------------------------------\n\n`;

    filteredList.forEach((item, idx) => {
      const m = item.material;
      text += `${idx + 1}. [ ] ${m.name} (${m.category || 'Supply'})\n`;
      text += `   - Current Stock: ${item.currentStock} ${m.unit} (Threshold: ${item.threshold})\n`;
      text += `   - Order: ${item.packsNeeded > 1 ? `${item.packsNeeded} packs (${item.totalUnitsToBuy} ${m.unit})` : `${item.totalUnitsToBuy} ${m.unit}`}\n`;
      text += `   - Est Cost: $${item.estimatedCost.toFixed(2)} ($${m.unitCost.toFixed(2)}/${m.unit})\n`;
      if (m.link) text += `   - Link: ${m.link}\n`;
      text += `\n`;
    });

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // Printable PO Trigger
  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-stone-900/60 backdrop-blur-xs animate-fadeIn">
      <div 
        className="bg-white w-full max-w-2xl h-full flex flex-col shadow-2xl border-l border-stone-200"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-stone-200 bg-stone-50/90 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-900 border border-purple-200 flex items-center justify-center shadow-2xs">
              <ShoppingCart size={20} className="text-purple-700" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-serif font-bold text-stone-900">
                  Smart Restock &amp; Reorder List
                </h2>
                <span className="bg-rose-100 text-rose-800 text-[11px] font-bold px-2 py-0.5 rounded-full border border-rose-200">
                  {lowStockItems.length} Low Stock
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Aggregated purchase orders and deficit calculations for supplies at or below threshold.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-full transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Budget & KPI Summary Bar */}
        <div className="p-4 bg-purple-50/50 border-b border-purple-100 grid grid-cols-3 gap-3 text-xs">
          <div className="bg-white p-3 rounded-xl border border-purple-100/80 shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">Items To Reorder</span>
            <span className="text-base font-bold text-stone-900">{filteredList.length} materials</span>
          </div>
          <div className="bg-white p-3 rounded-xl border border-purple-100/80 shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-500 block">Completely Empty</span>
            <span className="text-base font-bold text-rose-700">
              {lowStockItems.filter(i => i.currentStock <= 0).length} out of stock
            </span>
          </div>
          <div className="bg-white p-3 rounded-xl border border-purple-100/80 shadow-2xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 block">Total Est. Budget</span>
            <span className="text-base font-bold text-purple-950 font-mono">
              ${totalBudget.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Controls: Search, Zero-stock toggle, Actions */}
        <div className="p-3.5 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2.5 bg-white text-xs">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <input
              type="text"
              placeholder="Search reorder items..."
              value={searchFilter}
              onChange={e => setSearchFilter(e.target.value)}
              className="w-full px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl focus:bg-white focus:outline-none focus:ring-1 focus:ring-purple-400 text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setOnlyZeroStock(!onlyZeroStock)}
              className={`px-2.5 py-1.5 rounded-xl font-semibold transition-colors cursor-pointer border ${
                onlyZeroStock
                  ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                  : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
              }`}
            >
              {onlyZeroStock ? 'Showing 0 Stock Only' : 'Show 0 Stock Only'}
            </button>

            <button
              type="button"
              onClick={handleCopyClipboard}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold rounded-xl transition-colors cursor-pointer"
              title="Copy checklist to clipboard"
            >
              {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
              <span>{copied ? 'Copied PO!' : 'Copy List'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="p-1.5 text-stone-500 hover:text-stone-800 bg-stone-100 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer"
              title="Print reorder sheet"
            >
              <Printer size={15} />
            </button>
          </div>
        </div>

        {/* List Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredList.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center p-6 text-stone-400">
              <CheckCircle2 size={36} className="text-emerald-500 mb-2 opacity-80" />
              <h3 className="text-sm font-bold text-stone-800">All Supplies Well Stocked!</h3>
              <p className="text-xs text-stone-500 max-w-xs mt-1">
                No materials are currently at or below their low stock threshold.
              </p>
            </div>
          ) : (
            filteredList.map(item => {
              const m = item.material;
              const swatch = getMaterialColorSwatch(m);
              const isRestocked = restockedIds.has(m.id);
              const isAmazon = m.link && (m.link.includes('amazon') || m.link.includes('amzn'));

              return (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    isRestocked
                      ? 'bg-emerald-50/60 border-emerald-300 opacity-70'
                      : item.currentStock <= 0
                      ? 'bg-rose-50/30 border-rose-200 shadow-2xs'
                      : 'bg-white border-stone-200 shadow-2xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    {/* Item Info */}
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      {swatch ? (
                        <div 
                          className="w-5 h-5 rounded-full shrink-0 border mt-0.5 shadow-2xs"
                          style={{
                            backgroundColor: swatch.hex,
                            borderColor: swatch.isLight ? 'rgba(0,0,0,0.15)' : 'transparent',
                          }}
                          title={swatch.name}
                        />
                      ) : (
                        <div className="w-5 h-5 rounded-md bg-stone-100 shrink-0 mt-0.5 flex items-center justify-center border border-stone-200">
                          <Package size={12} className="text-stone-400" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-stone-900 text-sm">{m.name}</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-stone-100 text-stone-600 font-medium">
                            {m.category || 'Supply'}
                          </span>
                          {m.brand && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-50 text-amber-900 border border-amber-200 font-medium">
                              {m.brand}
                            </span>
                          )}
                        </div>

                        {/* Stock status indicator */}
                        <div className="mt-1 flex items-center gap-2 text-xs">
                          <span className={`font-bold ${
                            item.currentStock <= 0 ? 'text-rose-600' : 'text-amber-700'
                          }`}>
                            {item.currentStock <= 0 ? 'Out of Stock (0)' : `${item.currentStock} ${m.unit} on hand`}
                          </span>
                          <span className="text-stone-300">&bull;</span>
                          <span className="text-stone-500 text-[11px]">
                            Alert Threshold: {item.threshold} {m.unit}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Cost & Reorder calculation */}
                    <div className="text-right shrink-0">
                      <div className="font-bold text-stone-900 text-sm font-mono">
                        ${item.estimatedCost.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-stone-400">
                        Buy {item.totalUnitsToBuy} {m.unit}
                        {item.packsNeeded > 1 ? ` (${item.packsNeeded} pk)` : ''}
                      </div>
                    </div>
                  </div>

                  {/* Actions footer */}
                  <div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2 text-xs">
                    {/* Supplier Link */}
                    {m.link ? (
                      <a
                        href={m.link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-purple-700 hover:text-purple-900 font-semibold hover:underline"
                      >
                        <span>{isAmazon ? 'Open Amazon Listing' : 'Open Supplier Link'}</span>
                        <ExternalLink size={12} />
                      </a>
                    ) : (
                      <span className="text-[11px] text-stone-400 italic">No direct supplier URL</span>
                    )}

                    {/* 1-Click Received / Restock */}
                    <button
                      type="button"
                      onClick={() => handleQuickRestock(item)}
                      disabled={isRestocked}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        isRestocked
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-900 hover:bg-stone-800 text-white shadow-2xs'
                      }`}
                    >
                      {isRestocked ? (
                        <>
                          <Check size={13} className="text-emerald-700" />
                          <span>Restocked (+{item.totalUnitsToBuy})</span>
                        </>
                      ) : (
                        <>
                          <Plus size={13} />
                          <span>Quick Restock (+{item.totalUnitsToBuy})</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between text-xs">
          <span className="text-stone-500">
            {filteredList.length} items ready for replenishment.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            Close Drawer
          </button>
        </div>
      </div>
    </div>
  );
}

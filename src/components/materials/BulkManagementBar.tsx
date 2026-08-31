import React, { useState } from 'react';
import { Material } from '../../types';
import { 
  CheckSquare, 
  Trash2, 
  Tag, 
  Sparkles, 
  Printer, 
  AlertTriangle, 
  Plus, 
  Minus, 
  X, 
  Edit3,
  Sliders,
  Check
} from 'lucide-react';

interface BulkManagementBarProps {
  selectedIds: Set<string>;
  materials: Material[];
  allCategories: string[];
  allBrands: string[];
  onClearSelection: () => void;
  onSelectAll: () => void;
  onBulkUpdateCategory: (category: string) => void;
  onBulkUpdateBrand: (brand: string, brandPremium?: number) => void;
  onBulkUpdateThreshold: (threshold: number) => void;
  onBulkAdjustStock: (delta: number) => void;
  onBulkDelete: () => void;
  onOpenPrintLabels: () => void;
}

export function BulkManagementBar({
  selectedIds,
  materials,
  allCategories,
  allBrands,
  onClearSelection,
  onSelectAll,
  onBulkUpdateCategory,
  onBulkUpdateBrand,
  onBulkUpdateThreshold,
  onBulkAdjustStock,
  onBulkDelete,
  onOpenPrintLabels,
}: BulkManagementBarProps) {
  const [activeModal, setActiveModal] = useState<'category' | 'brand' | 'threshold' | 'delete' | null>(null);
  
  // Modal internal states
  const [targetCategory, setTargetCategory] = useState(allCategories[0] || 'Yarn');
  const [targetBrand, setTargetBrand] = useState(allBrands[0] || '');
  const [targetPremium, setTargetPremium] = useState('0');
  const [targetThreshold, setTargetThreshold] = useState('5');

  if (selectedIds.size === 0) return null;

  return (
    <>
      {/* Floating Bottom Action Dock */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-11/12 max-w-4xl bg-stone-900 text-white rounded-2xl p-3 sm:p-4 shadow-2xl border border-stone-700 flex flex-wrap items-center justify-between gap-3 animate-slideUp">
        {/* Left: Count & Select All / Clear */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-stone-800 px-3 py-1.5 rounded-xl border border-stone-700">
            <CheckSquare size={16} className="text-amber-400" />
            <span className="font-bold text-xs sm:text-sm text-white">
              {selectedIds.size} {selectedIds.size === 1 ? 'item' : 'items'} selected
            </span>
          </div>

          <button
            type="button"
            onClick={onClearSelection}
            className="text-xs text-stone-400 hover:text-white transition-colors cursor-pointer"
          >
            Clear
          </button>
        </div>

        {/* Center: Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Quick Stock adjustments */}
          <div className="flex items-center bg-stone-800 rounded-xl p-0.5 border border-stone-700">
            <span className="text-[10px] font-bold text-stone-400 uppercase px-2">Stock:</span>
            <button
              type="button"
              onClick={() => onBulkAdjustStock(1)}
              className="px-2 py-1 hover:bg-stone-700 text-emerald-400 font-bold rounded-lg transition-colors cursor-pointer"
              title="Add 1 to all selected items"
            >
              +1
            </button>
            <button
              type="button"
              onClick={() => onBulkAdjustStock(5)}
              className="px-2 py-1 hover:bg-stone-700 text-emerald-300 font-bold rounded-lg transition-colors cursor-pointer"
              title="Add 5 to all selected items"
            >
              +5
            </button>
            <button
              type="button"
              onClick={() => onBulkAdjustStock(-1)}
              className="px-2 py-1 hover:bg-stone-700 text-rose-400 font-bold rounded-lg transition-colors cursor-pointer"
              title="Subtract 1 from all selected items"
            >
              -1
            </button>
          </div>

          {/* Bulk Category */}
          <button
            type="button"
            onClick={() => setActiveModal('category')}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl font-semibold transition-colors cursor-pointer border border-stone-700"
          >
            <Tag size={13} className="text-amber-400" />
            <span>Category</span>
          </button>

          {/* Bulk Brand & Tier */}
          <button
            type="button"
            onClick={() => setActiveModal('brand')}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl font-semibold transition-colors cursor-pointer border border-stone-700"
          >
            <Sparkles size={13} className="text-amber-400" />
            <span>Brand</span>
          </button>

          {/* Bulk Threshold */}
          <button
            type="button"
            onClick={() => setActiveModal('threshold')}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-xl font-semibold transition-colors cursor-pointer border border-stone-700"
          >
            <Sliders size={13} className="text-amber-400" />
            <span>Threshold</span>
          </button>

          {/* Print Labels */}
          <button
            type="button"
            onClick={onOpenPrintLabels}
            className="inline-flex items-center gap-1 px-3 py-1.5 bg-purple-900 hover:bg-purple-800 text-white rounded-xl font-semibold transition-colors cursor-pointer shadow-2xs"
            title="Print storage labels for selected items"
          >
            <Printer size={13} />
            <span>Print Labels</span>
          </button>

          {/* Bulk Delete */}
          <button
            type="button"
            onClick={() => setActiveModal('delete')}
            className="p-1.5 bg-rose-950/80 hover:bg-rose-900 text-rose-300 rounded-xl transition-colors cursor-pointer border border-rose-800/80"
            title="Delete selected materials"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* 1. Bulk Category Change Modal */}
      {activeModal === 'category' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 text-stone-900">
            <h3 className="text-base font-serif font-bold text-stone-900 mb-1">
              Bulk Change Category ({selectedIds.size} items)
            </h3>
            <p className="text-xs text-stone-500 mb-4">
              Select a new category to apply across all selected materials simultaneously.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                  Select Category
                </label>
                <select
                  value={targetCategory}
                  onChange={e => setTargetCategory(e.target.value)}
                  className="w-full text-xs bg-stone-50 border border-stone-300 rounded-xl p-2.5 font-medium focus:ring-2 focus:ring-stone-400 focus:outline-none"
                >
                  {allCategories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBulkUpdateCategory(targetCategory);
                    setActiveModal(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 rounded-xl transition-colors shadow-2xs cursor-pointer"
                >
                  Apply Category
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Bulk Brand Update Modal */}
      {activeModal === 'brand' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 text-stone-900">
            <h3 className="text-base font-serif font-bold text-stone-900 mb-1">
              Bulk Update Brand &amp; Premium Surcharge ({selectedIds.size} items)
            </h3>
            <p className="text-xs text-stone-500 mb-4">
              Assign a manufacturer or brand and optionally apply a premium surcharge tier.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                  Brand Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. MOOASKE, BOHO, Hoooked..."
                  value={targetBrand}
                  onChange={e => setTargetBrand(e.target.value)}
                  className="w-full text-xs bg-stone-50 border border-stone-300 rounded-xl p-2.5 font-medium focus:ring-2 focus:ring-stone-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                  Premium Surcharge ($)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-stone-400 text-xs">$</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    placeholder="0.00"
                    value={targetPremium}
                    onChange={e => setTargetPremium(e.target.value)}
                    className="w-full text-xs pl-7 pr-3 py-2.5 bg-stone-50 border border-stone-300 rounded-xl font-medium focus:ring-2 focus:ring-stone-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBulkUpdateBrand(targetBrand, parseFloat(targetPremium) || 0);
                    setActiveModal(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 rounded-xl transition-colors shadow-2xs cursor-pointer"
                >
                  Apply to {selectedIds.size} Items
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Bulk Low Stock Threshold Modal */}
      {activeModal === 'threshold' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 text-stone-900">
            <h3 className="text-base font-serif font-bold text-stone-900 mb-1">
              Bulk Alert Threshold ({selectedIds.size} items)
            </h3>
            <p className="text-xs text-stone-500 mb-4">
              Set the minimum stock quantity that triggers low-stock reorder warnings.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-stone-600 uppercase tracking-wider mb-1.5">
                  Low Stock Threshold Units
                </label>
                <input
                  type="number"
                  min="0"
                  value={targetThreshold}
                  onChange={e => setTargetThreshold(e.target.value)}
                  className="w-full text-xs bg-stone-50 border border-stone-300 rounded-xl p-2.5 font-medium focus:ring-2 focus:ring-stone-400 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onBulkUpdateThreshold(parseFloat(targetThreshold) || 5);
                    setActiveModal(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-stone-900 text-white hover:bg-stone-800 rounded-xl transition-colors shadow-2xs cursor-pointer"
                >
                  Update Threshold
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Bulk Delete Confirmation Modal */}
      {activeModal === 'delete' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 text-stone-900">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Delete {selectedIds.size} Materials?
                </h3>
                <p className="text-xs text-stone-500">This action will remove these items from your catalog.</p>
              </div>
            </div>

            <p className="text-xs text-stone-600 mb-5 bg-rose-50 p-3 rounded-xl border border-rose-200">
              Are you sure you want to permanently delete <strong>{selectedIds.size} selected materials</strong>? Existing historical orders will maintain their records.
            </p>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkDelete();
                  setActiveModal(null);
                }}
                className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl transition-colors shadow-2xs cursor-pointer"
              >
                Yes, Delete {selectedIds.size} Items
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

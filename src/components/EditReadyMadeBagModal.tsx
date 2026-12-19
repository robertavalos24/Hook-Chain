import React, { useState, useEffect } from 'react';
import { formatMeasurements } from '../lib/bagDetails';
import { X, Image as ImageIcon, Sparkles, DollarSign, Package } from 'lucide-react';
import { FALLBACK_BAG_IMAGE } from '../constants/images';
import { isItemPublished } from '../lib/publishedFilter';

export interface EditReadyMadeBagModalProps {
  isOpen: boolean;
  onClose: () => void;
  bag: any | null;
  onSave: (updatedBag: any) => Promise<void> | void;
}

export const EditReadyMadeBagModal: React.FC<EditReadyMadeBagModalProps> = ({
  isOpen,
  onClose,
  bag,
  onSave
}) => {
  const [formData, setFormData] = useState<{
    name: string;
    retailPrice: number | '';
    stock: number;
    baseModel: string;
    handleStyle: string;
    colorway: string;
    photoUrl: string;
    notes: string;
    isPhasedOut: boolean;
    isDraft: boolean;
    width: string;
    height: string;
    depth: string;
    handleDrop: string;
  }>({
    name: '',
    retailPrice: '',
    stock: 1,
    baseModel: 'Sam Clutch',
    handleStyle: 'Standard',
    colorway: '',
    photoUrl: '',
    notes: '',
    isPhasedOut: false,
    isDraft: false,
    width: '',
    height: '',
    depth: '',
    handleDrop: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (bag) {
      const rawPrice = bag.retailPrice ?? bag.price;
      const numPrice = typeof rawPrice === 'number' && rawPrice > 0 ? rawPrice : (rawPrice ? Number(rawPrice) : '');
      setFormData({
        name: bag.name || '',
        retailPrice: typeof numPrice === 'number' && !isNaN(numPrice) && numPrice > 0 ? numPrice : '',
        stock: Number(bag.stock ?? bag.Current_Stock ?? 1),
        baseModel: bag.baseModel || (bag.name?.includes('Chelsea') ? 'Chelsea' : 'Sam Clutch'),
        handleStyle: bag.handleStyle || 'Standard',
        colorway: bag.colorway || bag.color || '',
        photoUrl: bag.photoUrl || bag.imageUrl || (Array.isArray(bag.photos) ? bag.photos[0] : '') || bag.galleryImages?.[0] || '',
        notes: bag.notes || bag.description || '',
        isPhasedOut: Boolean(bag.isPhasedOut || bag.status === 'phased-out' || bag.status === 'archived'),
        isDraft: !isItemPublished(bag),
        width: String(bag.measurements?.width ?? ''),
        height: String(bag.measurements?.height ?? ''),
        depth: String(bag.measurements?.depth ?? ''),
        handleDrop: String(bag.measurements?.handleDrop ?? '')
      });
      setError(null);
    }
  }, [bag]);

  if (!isOpen || !bag) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setError('Bag name is required');
      return;
    }

    if (formData.retailPrice === '' || Number(formData.retailPrice) <= 0) {
      setError('Retail Price is required and must be greater than zero');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const safePrice = Math.max(0, Number(formData.retailPrice) || 0);
      const safeStock = Math.max(0, Number(formData.stock) || 0);

      const updated = {
        ...bag,
        name: formData.name.trim(),
        retailPrice: safePrice,
        price: safePrice,
        stock: safeStock,
        Current_Stock: safeStock,
        baseModel: formData.baseModel,
        handleStyle: formData.handleStyle,
        colorway: formData.colorway.trim(),
        color: formData.colorway.trim() || bag.color,
        photoUrl: formData.photoUrl.trim(),
        imageUrl: formData.photoUrl.trim(),
        notes: formData.notes.trim(),
        description: formData.notes.trim(),
        measurements: {
          width: formData.width.trim(),
          height: formData.height.trim(),
          depth: formData.depth.trim(),
          handleDrop: formData.handleDrop.trim()
        },
        dimensions: formatMeasurements({
          width: formData.width, height: formData.height, depth: formData.depth, handleDrop: formData.handleDrop
        }) || bag.dimensions || '',
        isPhasedOut: formData.isPhasedOut,
        isProductionReady: !formData.isDraft,
        isDraft: formData.isDraft,
        isHidden: false,
        status: formData.isDraft ? 'Draft' : (formData.isPhasedOut ? 'phased-out' : 'active'),
        category: bag.category || 'Ready-Made Items',
        isReadyMade: true,
        type: 'ready-made',
        updatedAt: new Date().toISOString()
      };

      await onSave(updated);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update ready-made bag');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div 
        className="bg-white border border-stone-200 rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4 my-8 animate-in fade-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-bag-title"
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div>
            <h3 id="edit-bag-title" className="font-serif font-bold text-lg text-stone-900">
              Edit Ready-To-Ship Bag
            </h3>
            <p className="text-[11px] font-mono text-stone-500">
              ID: #{String(bag.id).slice(-8)} &bull; Ready-Made Catalog
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-800 rounded-lg hover:bg-stone-100 transition-colors"
            title="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-mono">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Photo Preview & URL */}
          <div className="flex gap-4 items-start p-3 bg-stone-50 rounded-xl border border-stone-200">
            <div className="w-20 h-20 rounded-xl overflow-hidden bg-stone-200 border border-stone-300 shrink-0 relative flex items-center justify-center">
              {formData.photoUrl ? (
                <img
                  src={formData.photoUrl}
                  alt={formData.name || 'Bag preview'}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallback) {
                      img.dataset.fallback = 'true';
                      img.src = FALLBACK_BAG_IMAGE;
                      img.className = 'w-full h-full object-contain p-3 opacity-40 bg-stone-100';
                    }
                  }}
                />
              ) : (
                <ImageIcon size={22} className="text-stone-400" />
              )}
            </div>
            <div className="flex-1 space-y-1.5">
              <label className="block font-mono text-stone-700 uppercase tracking-wider text-[11px] font-semibold">
                Photo URL
              </label>
              <input
                type="url"
                value={formData.photoUrl}
                onChange={e => setFormData({ ...formData, photoUrl: e.target.value })}
                placeholder="https://... direct image URL"
                className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-xs font-mono focus:outline-none focus:border-[#008080]"
              />
              <span className="text-[10px] text-stone-400 font-mono">
                Direct image URL (Cloudinary, AWS, or public asset path)
              </span>
            </div>
          </div>

          <div>
            <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
              Bag Name *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Sam Clutch - Denim Blue"
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs font-serif font-bold text-stone-900 focus:outline-none focus:border-[#008080]"
            />
          </div>

          {/* Model & Silhouette Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
                Base Silhouette
              </label>
              <select
                value={formData.baseModel}
                onChange={e => setFormData({ ...formData, baseModel: e.target.value })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080] font-medium"
              >
                <option value="Sam Clutch">Sam Clutch</option>
                <option value="Chelsea">Chelsea</option>
                <option value="Chelsea Double">Chelsea Double</option>
                <option value="Custom Silhouette">Custom Silhouette</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
                Handle Style
              </label>
              <input
                type="text"
                value={formData.handleStyle}
                onChange={e => setFormData({ ...formData, handleStyle: e.target.value })}
                placeholder="Standard, With Handle, Long Strap"
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080] font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
                Colorway
              </label>
              <input
                type="text"
                value={formData.colorway}
                onChange={e => setFormData({ ...formData, colorway: e.target.value })}
                placeholder="e.g. Denim Blue, Sky Blue"
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080] font-medium"
              />
            </div>

            <div className="flex flex-col justify-center gap-2 pt-4">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formData.isDraft}
                  onChange={e => setFormData({ ...formData, isDraft: e.target.checked })}
                  className="w-4 h-4 rounded border-stone-300 text-[#008080] focus:ring-[#008080]"
                />
                <span className="font-mono text-xs text-stone-700 font-medium">
                  Draft (Hide from Public)
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formData.isPhasedOut}
                  onChange={e => setFormData({ ...formData, isPhasedOut: e.target.checked })}
                  className="w-4 h-4 rounded border-stone-300 text-[#008080] focus:ring-[#008080]"
                />
                <span className="font-mono text-xs text-stone-700 font-medium">
                  Phase out / Archive to Vault
                </span>
              </label>
            </div>
          </div>

          {/* Pricing & In-Stock Count */}
          <div className="grid grid-cols-2 gap-3 p-3.5 bg-stone-50/80 rounded-xl border border-stone-200">
            <div>
              <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold flex items-center gap-1">
                <DollarSign size={13} className="text-[#008080]" />
                <span>Retail Price ($)</span>
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                required
                value={formData.retailPrice}
                onChange={e => setFormData({ ...formData, retailPrice: e.target.value === '' ? '' : Number(e.target.value) })}
                placeholder="Required"
                className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl font-mono text-sm font-bold text-stone-900 focus:outline-none focus:border-[#008080]"
              />
              <span className="text-[10px] text-stone-500 font-mono mt-0.5 block">
                Synchronized to Boutique &amp; POS
              </span>
            </div>

            <div>
              <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold flex items-center gap-1">
                <Package size={13} className="text-[#008080]" />
                <span>In-Stock Count</span>
              </label>
              <input
                type="number"
                min={0}
                required
                value={formData.stock}
                onChange={e => setFormData({ ...formData, stock: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl font-mono text-sm font-bold text-stone-900 focus:outline-none focus:border-[#008080]"
              />
              <span className="text-[10px] text-stone-500 font-mono mt-0.5 block">
                {formData.stock > 0 ? '🟢 Active in Studio' : '⚠️ Out of Stock'}
              </span>
            </div>
          </div>

          <div>
            <p className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
              Measurements (inches)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {([
                ['width', 'Width'],
                ['height', 'Height'],
                ['depth', 'Depth'],
                ['handleDrop', 'Handle drop']
              ] as const).map(([key, label]) => (
                <label key={key} className="block">
                  <span className="block text-[11px] text-stone-500 mb-0.5">{label}</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={formData[key]}
                    onChange={e => setFormData({ ...formData, [key]: e.target.value })}
                    placeholder="e.g. 10"
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#008080]"
                  />
                </label>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-stone-500">Shown on the bag's page as its size. Leave blank if you haven't measured it.</p>
          </div>

          <div>
            <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
              Notes &amp; Artisan Specs
            </label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
              placeholder="e.g. Handcrafted with 1.8 skeins T-shirt yarn and bronze clasp"
              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#008080]"
            />
          </div>

          <div className="sticky bottom-0 z-20 bg-white flex items-center justify-end gap-2.5 pt-3 pb-1 border-t border-stone-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[44px] px-4 py-2 border border-stone-200 hover:bg-stone-100 text-stone-700 rounded-xl font-mono text-xs transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[44px] px-5 py-2 bg-[#1C1917] hover:bg-[#008080] text-white rounded-xl font-mono text-xs uppercase tracking-wider transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Saving...' : 'Save Bag Specs'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

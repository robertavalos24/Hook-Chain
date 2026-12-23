import React, { useState, useEffect } from 'react';
import { X, Sparkles, ExternalLink } from 'lucide-react';
import CloseOnEscape from './CloseOnEscape';
import { NOT_SAVED } from '../lib/studioSave';
import { savedSurcharge, surchargeFields } from '../lib/yarnPricing';

export interface EditMaterialModalProps {
  isOpen: boolean;
  onClose: () => void;
  material: any | null;
  onSave: (updatedMaterial: any) => Promise<void> | void;
}

export const EditMaterialModal: React.FC<EditMaterialModalProps> = ({
  isOpen,
  onClose,
  material,
  onSave
}) => {
  const [formData, setFormData] = useState({
    name: '',
    category: 'Yarn',
    unit: 'skein',
    stock: 1,
    unitCost: 7.0,
    retailSurcharge: 0,
    brand: '',
    color: '',
    hex: '#008080',
    link: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (material) {
      setFormData({
        name: material.name || '',
        category: material.category || 'Yarn',
        unit: material.unit || (material.category === 'Yarn' ? 'skein' : 'pcs'),
        stock: Number(material.stock ?? material.Current_Stock ?? 0),
        unitCost: Number(material.unitCost || material.cost || 0),
        // Read the way the shop reads it, so the box shows what customers really pay.
        retailSurcharge: savedSurcharge(material),
        brand: material.brand || '',
        color: material.color || '',
        hex: material.hex || '#008080',
        link: material.link || ''
      });
      setError(null);
    }
  }, [material]);

  if (!isOpen || !material) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setError("Add the material's name.");
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      const updated = {
        ...material,
        name: formData.name.trim(),
        category: formData.category,
        unit: formData.unit.trim() || 'pcs',
        stock: Math.max(0, Number(formData.stock) || 0),
        unitCost: Math.max(0, Number(formData.unitCost) || 0),
        cost: Math.max(0, Number(formData.unitCost) || 0),
        // Saved under every name the shop reads it by, so the amount typed is the amount customers pay.
        ...surchargeFields(formData.retailSurcharge),
        brand: formData.brand.trim(),
        color: formData.color.trim() || formData.name.trim(),
        hex: formData.hex,
        link: formData.link.trim(),
        updatedAt: new Date().toISOString()
      };

      await onSave(updated);
      onClose();
    } catch (err) {
      console.error('Not saved:', err);
      setError(NOT_SAVED);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <CloseOnEscape close={onClose} busy={isSubmitting} />
      <div 
        className="bg-white border border-stone-200 rounded-2xl shadow-2xl w-full max-w-lg p-6 space-y-4 my-8 animate-in fade-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-material-title"
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <h3 id="edit-material-title" className="font-serif font-bold text-lg text-stone-900">
            Edit material
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-800 rounded-lg hover:bg-stone-100 transition-colors"
            title="Close"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-stone-700 mb-1 font-semibold">
              Name *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Denim Blue T-Shirt Yarn"
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33] font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-700 mb-1 font-semibold">
                Category
              </label>
              <select
                value={formData.category}
                onChange={e => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33] font-medium"
              >
                <option value="Yarn">Yarn</option>
                <option value="Hardware">Hardware</option>
                <option value="Chains & Straps">Chains &amp; Straps</option>
                <option value="Lining & Fabric">Lining &amp; Fabric</option>
                <option value="Packaging">Packaging</option>
                <option value="Accessories">Accessories</option>
                <option value="Tags">Tags</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-stone-700 mb-1 font-semibold">
                Unit
              </label>
              <input
                type="text"
                value={formData.unit}
                onChange={e => setFormData({ ...formData, unit: e.target.value })}
                placeholder="skein, pcs, yards"
                className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33] font-medium"
              />
            </div>
          </div>

          {/* Yarn / Color Attributes */}
          <div className="p-3.5 bg-stone-50/80 rounded-xl border border-stone-200 space-y-3">
            <div className="flex items-center gap-1.5 text-stone-800 font-semibold text-[11px]">
              <Sparkles size={13} className="text-[#7A5D33]" />
              <span>Colour and brand</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-600 text-[11px] mb-1">
                  Brand
                </label>
                <input
                  type="text"
                  value={formData.brand}
                  onChange={e => setFormData({ ...formData, brand: e.target.value })}
                  placeholder="e.g. Mooaske, YARFOFUN"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              <div>
                <label className="block text-stone-600 text-[11px] mb-1">
                  Colour name
                </label>
                <input
                  type="text"
                  value={formData.color}
                  onChange={e => setFormData({ ...formData, color: e.target.value })}
                  placeholder="e.g. Denim Blue, Sky Blue"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                />
              </div>
            </div>

            <div>
              <label className="block text-stone-600 text-[11px] mb-1">
                Swatch colour
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={formData.hex || '#008080'}
                  onChange={e => setFormData({ ...formData, hex: e.target.value })}
                  className="w-9 h-9 p-0.5 rounded-lg border border-stone-300 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={formData.hex}
                  onChange={e => setFormData({ ...formData, hex: e.target.value })}
                  placeholder="#008080"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
                />
              </div>
            </div>
          </div>

          {/* Pricing & Stock Grid */}
          <div className="grid grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-stone-700 mb-1 font-semibold">
                Stock ({formData.unit || 'pcs'})
              </label>
              <input
                type="number"
                min={0}
                value={formData.stock}
                onChange={e => setFormData({ ...formData, stock: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-bold focus:outline-none focus:border-[#7A5D33]"
              />
            </div>

            <div>
              <label className="block text-stone-700 mb-1 font-semibold">
                Cost per unit ($)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={formData.unitCost}
                onChange={e => setFormData({ ...formData, unitCost: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#7A5D33]"
              />
            </div>

            <div>
              <label className="block text-stone-700 mb-1 font-semibold">
                Extra charge to customers ($)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={formData.retailSurcharge}
                onChange={e => setFormData({ ...formData, retailSurcharge: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-[#7A5D33] font-bold focus:outline-none focus:border-[#7A5D33]"
              />
            </div>
          </div>

          <div>
            <label className="block text-stone-700 mb-1 font-semibold">
              Reorder link
            </label>
            <div className="relative">
              <input
                type="url"
                value={formData.link}
                onChange={e => setFormData({ ...formData, link: e.target.value })}
                placeholder="https://"
                className="w-full pl-3 pr-8 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:outline-none focus:border-[#7A5D33]"
              />
              {formData.link && (
                <a
                  href={formData.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-800"
                  title="Open the reorder link"
                  aria-label="Open the reorder link"
                >
                  <ExternalLink size={13} />
                </a>
              )}
            </div>
          </div>

          <div className="sticky bottom-0 z-20 bg-white pt-3 pb-1 border-t border-stone-100 space-y-2.5">
            {error && (
              <p role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                {error}
              </p>
            )}
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="min-h-[44px] px-4 py-2 border border-stone-200 hover:bg-stone-100 text-stone-700 rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[44px] px-5 py-2 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-xl text-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? 'Saving…' : 'Save material'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

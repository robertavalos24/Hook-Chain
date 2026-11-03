import React, { useState, useEffect } from 'react';
import { X, Sparkles, ExternalLink } from 'lucide-react';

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
        retailSurcharge: Number(material.retailSurcharge || material.premiumSurcharge || 0),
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
      setError('Material name is required');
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
        retailSurcharge: Math.max(0, Number(formData.retailSurcharge) || 0),
        premiumSurcharge: Math.max(0, Number(formData.retailSurcharge) || 0),
        brand: formData.brand.trim(),
        color: formData.color.trim() || formData.name.trim(),
        hex: formData.hex,
        link: formData.link.trim(),
        updatedAt: new Date().toISOString()
      };

      await onSave(updated);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update material');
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
        aria-labelledby="edit-material-title"
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div>
            <h3 id="edit-material-title" className="font-serif font-bold text-lg text-stone-900">
              Edit Atelier Material
            </h3>
            <p className="text-[11px] font-mono text-stone-500">
              ID: #{String(material.id).slice(-8)} &bull; {material.category || 'Supply'}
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
          <div>
            <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
              Material Name *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Denim Blue T-Shirt Yarn"
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080] font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
                Category
              </label>
              <select
                value={formData.category}
                onChange={e => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080] font-medium"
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
              <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
                Unit of Measure
              </label>
              <input
                type="text"
                value={formData.unit}
                onChange={e => setFormData({ ...formData, unit: e.target.value })}
                placeholder="skein, pcs, yards"
                className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080] font-medium"
              />
            </div>
          </div>

          {/* Yarn / Color Attributes */}
          <div className="p-3.5 bg-stone-50/80 rounded-xl border border-stone-200 space-y-3">
            <div className="flex items-center gap-1.5 text-stone-800 font-semibold font-mono text-[11px] uppercase tracking-wider">
              <Sparkles size={13} className="text-[#008080]" />
              <span>Colorway &amp; Brand Details</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-600 font-mono text-[11px] mb-1">
                  Brand / Mill
                </label>
                <input
                  type="text"
                  value={formData.brand}
                  onChange={e => setFormData({ ...formData, brand: e.target.value })}
                  placeholder="e.g. Mooaske, YARFOFUN"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                />
              </div>

              <div>
                <label className="block text-stone-600 font-mono text-[11px] mb-1">
                  Colorway Name
                </label>
                <input
                  type="text"
                  value={formData.color}
                  onChange={e => setFormData({ ...formData, color: e.target.value })}
                  placeholder="e.g. Denim Blue, Sky Blue"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl focus:outline-none focus:border-[#008080]"
                />
              </div>
            </div>

            <div>
              <label className="block text-stone-600 font-mono text-[11px] mb-1">
                Color Swatch &amp; Hex Code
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
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-xl font-mono focus:outline-none focus:border-[#008080]"
                />
              </div>
            </div>
          </div>

          {/* Pricing & Stock Grid */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
                Stock ({formData.unit || 'pcs'})
              </label>
              <input
                type="number"
                min={0}
                value={formData.stock}
                onChange={e => setFormData({ ...formData, stock: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono font-bold focus:outline-none focus:border-[#008080]"
              />
            </div>

            <div>
              <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
                Unit Cost ($)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={formData.unitCost}
                onChange={e => setFormData({ ...formData, unitCost: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono focus:outline-none focus:border-[#008080]"
              />
            </div>

            <div>
              <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
                Surcharge ($)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                value={formData.retailSurcharge}
                onChange={e => setFormData({ ...formData, retailSurcharge: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono text-[#008080] font-bold focus:outline-none focus:border-[#008080]"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono text-stone-700 uppercase tracking-wider mb-1 font-semibold">
              Supplier Reorder Link
            </label>
            <div className="relative">
              <input
                type="url"
                value={formData.link}
                onChange={e => setFormData({ ...formData, link: e.target.value })}
                placeholder="https://amazon.com/dp/... or supplier shop"
                className="w-full pl-3 pr-8 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono text-xs focus:outline-none focus:border-[#008080]"
              />
              {formData.link && (
                <a
                  href={formData.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-800"
                  title="Open supplier link"
                >
                  <ExternalLink size={13} />
                </a>
              )}
            </div>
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
              {isSubmitting ? 'Saving...' : 'Save Material'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

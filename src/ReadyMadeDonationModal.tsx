import React, { useState, useEffect } from 'react';
import { X, Gift, Heart, Sparkles, Building2, Check, AlertCircle } from 'lucide-react';

interface ReadyMadeBagItem {
  id: string;
  name: string;
  stock?: number;
  Current_Stock?: number;
  retailPrice?: number;
  price?: number;
  salePrice?: number;
  baseModel?: string;
  handleStyle?: string;
  photoUrl?: string;
  galleryImages?: string[];
  [key: string]: any;
}

interface ReadyMadeDonationModalProps {
  isOpen: boolean;
  onClose: () => void;
  bag: ReadyMadeBagItem | null;
  onDonated: (bagId: string, quantity: number, eventName: string) => void;
}

const CHARITY_PRESETS = [
  { id: 'rc_dallas', name: 'Resource Center Dallas', desc: 'LGBTQ+ community wellness & youth programs' },
  { id: 'dh_center', name: 'Dallas Hope Center', desc: 'Dallas Hope Charities LGBTQ+ youth housing' },
  { id: 'pride_park', name: 'Pride in the Park Dallas', desc: 'Annual slow-fashion charity auction' },
  { id: 'arts_district', name: 'Dallas Arts District Gala', desc: 'Community art benefit & scholarship fund' },
  { id: 'oak_lawn', name: 'Oak Lawn Community Benefit', desc: 'Local neighborhood outreach initiative' },
  { id: 'custom', name: 'Other / Custom Charity', desc: 'Specify bespoke charity or civic organization' }
];

export const ReadyMadeDonationModal: React.FC<ReadyMadeDonationModalProps> = ({
  isOpen,
  onClose,
  bag,
  onDonated
}) => {
  const [selectedPreset, setSelectedPreset] = useState<string>('rc_dallas');
  const [customEventName, setCustomEventName] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const onHandStock = Number(bag?.stock ?? bag?.Current_Stock ?? 0);
  const isOutOfStock = onHandStock <= 0;
  const maxAvailable = isOutOfStock ? 99 : Math.max(1, onHandStock);
  const retailUnitPrice = Number(bag?.retailPrice ?? bag?.price ?? bag?.salePrice ?? 110);
  const totalDonationValue = retailUnitPrice * quantity;

  // Reset form when modal opens or bag changes
  useEffect(() => {
    if (isOpen) {
      setSelectedPreset('rc_dallas');
      setCustomEventName('');
      setQuantity(1);
      setErrorMessage(null);
      setIsSubmitting(false);
    }
  }, [isOpen, bag]);

  if (!isOpen || !bag) return null;

  const currentEventTitle = selectedPreset === 'custom'
    ? (customEventName.trim() || 'General Community Donation')
    : (CHARITY_PRESETS.find(p => p.id === selectedPreset)?.name || 'General Donation');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (quantity < 1) {
      setErrorMessage('Please select a valid quantity of at least 1.');
      return;
    }

    if (!isOutOfStock && quantity > maxAvailable) {
      setErrorMessage(`Please select a valid quantity between 1 and ${maxAvailable}.`);
      return;
    }

    if (selectedPreset === 'custom' && !customEventName.trim()) {
      setErrorMessage('Please enter the name of the charity organization or benefit event.');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch('/api/donate-ready-made', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'donate_ready_made',
          itemId: bag.id,
          itemName: bag.name,
          eventName: currentEventTitle,
          quantity: quantity,
          retailValue: retailUnitPrice
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Failed to process donation transaction.');
      }

      onDonated(bag.id, quantity, currentEventTitle);
      onClose();
    } catch (err: any) {
      console.error('Donation transaction error:', err);
      setErrorMessage(err.message || 'An unexpected error occurred while executing the donation transaction.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const imageSrc = bag.photoUrl || (bag.galleryImages && bag.galleryImages[0]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="donate-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-fadeIn"
    >
      <div 
        className="w-full max-w-xl bg-[#FAF8F5] text-[#1C1917] rounded-3xl border border-stone-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-stone-200/80 bg-white/70 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-700">
              <Gift size={18} />
            </div>
            <div>
              <h3 id="donate-modal-title" className="font-serif font-bold text-lg text-stone-900 leading-tight">
                Charity Archive &amp; Donation
              </h3>
              <p className="text-xs text-stone-500 font-mono">
                Atomic Firestore Dispatched Transaction
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-xl transition-colors disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto flex-1 font-sans">
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
              <AlertCircle size={16} className="shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Bag Preview Card */}
          <div className="p-4 rounded-2xl bg-white border border-stone-200 flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl bg-stone-100 border border-stone-200 overflow-hidden shrink-0 flex items-center justify-center">
              {imageSrc ? (
                <img src={imageSrc} alt={bag.name} className="w-full h-full object-cover" />
              ) : (
                <Gift size={22} className="text-stone-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-serif font-bold text-stone-900 truncate text-base">{bag.name}</h4>
              <p className="text-xs text-stone-500 font-mono">
                {bag.baseModel || 'Sam Clutch'} &bull; {bag.handleStyle || 'Standard Handle'}
              </p>
              <div className="flex items-center gap-2 mt-1">
                {isOutOfStock ? (
                  <span className="text-xs font-mono font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                    0 in stock (Historical Log)
                  </span>
                ) : (
                  <span className="text-xs font-mono font-medium text-stone-600 bg-stone-100 px-2 py-0.5 rounded">
                    In Stock: {onHandStock}
                  </span>
                )}
                <span className="text-xs font-mono text-stone-500">
                  Fair Market Value: <strong className="text-stone-900">${retailUnitPrice.toFixed(2)}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Select Charity / Event */}
          <div className="space-y-3">
            <label className="block text-xs font-mono font-bold uppercase tracking-wider text-stone-600">
              Recipient Charity or Community Event
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CHARITY_PRESETS.map((preset) => {
                const isSelected = selectedPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedPreset(preset.id)}
                    className={`text-left p-3 rounded-xl border text-xs transition-all flex flex-col justify-between min-h-[64px] ${
                      isSelected
                        ? 'bg-amber-50/70 border-amber-300 text-amber-950 shadow-xs ring-1 ring-amber-300'
                        : 'bg-white border-stone-200 text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between font-medium">
                      <span>{preset.name}</span>
                      {isSelected && <Check size={14} className="text-amber-700 shrink-0 ml-1" />}
                    </div>
                    <span className="text-[11px] text-stone-400 font-mono mt-1">
                      {preset.desc}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedPreset === 'custom' && (
              <div className="mt-3">
                <label className="block text-xs font-mono text-stone-500 mb-1">
                  Specify Organization / Gala Name:
                </label>
                <div className="relative">
                  <Building2 size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    required
                    value={customEventName}
                    onChange={(e) => setCustomEventName(e.target.value)}
                    placeholder="e.g. North Texas Slow Fashion Benefit Gala"
                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-hidden focus:border-[#008080] focus:ring-1 focus:ring-[#008080] transition-colors"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Quantity Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-mono font-bold uppercase tracking-wider text-stone-600">
                Quantity to Donate
              </label>
              <span className="text-xs text-stone-500 font-mono">
                {isOutOfStock ? 'Historical Donation' : `Available: ${onHandStock} piece${onHandStock !== 1 ? 's' : ''}`}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center border border-stone-200 bg-white rounded-xl overflow-hidden shadow-xs">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                  className="w-10 h-10 flex items-center justify-center text-stone-600 hover:bg-stone-100 disabled:opacity-30 disabled:cursor-not-allowed font-mono text-base transition-colors"
                >
                  &minus;
                </button>
                <span className="w-12 text-center font-mono font-bold text-sm text-stone-900">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(Math.min(maxAvailable, quantity + 1))}
                  disabled={!isOutOfStock && quantity >= maxAvailable}
                  className="w-10 h-10 flex items-center justify-center text-stone-600 hover:bg-stone-100 disabled:opacity-30 disabled:cursor-not-allowed font-mono text-base transition-colors"
                >
                  +
                </button>
              </div>

              {onHandStock === 1 && (
                <div className="text-xs text-amber-800 bg-amber-50/70 border border-amber-200/80 px-3 py-2 rounded-xl flex items-center gap-2">
                  <Sparkles size={14} className="text-amber-600 shrink-0" />
                  <span>1-of-1 Piece &mdash; will be permanently marked as Donated.</span>
                </div>
              )}
              {isOutOfStock && (
                <div className="text-xs text-amber-800 bg-amber-50/70 border border-amber-200/80 px-3 py-2 rounded-xl flex items-center gap-2">
                  <Sparkles size={14} className="text-amber-600 shrink-0" />
                  <span>Records charity donation &amp; tax deduction without reducing stock below 0.</span>
                </div>
              )}
            </div>
          </div>

          {/* Atomic Transaction & Ledger Notice */}
          <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-emerald-200 text-xs text-emerald-900 space-y-1.5 font-sans">
            <div className="flex items-center justify-between font-mono">
              <span className="text-emerald-700 uppercase tracking-wider font-bold">Ledger Valuation</span>
              <span className="font-bold text-sm text-emerald-950">${totalDonationValue.toFixed(2)}</span>
            </div>
            <p className="text-[11px] text-emerald-800 leading-relaxed">
              Dispatching this donation decrements active studio stock atomically, logs a zero-revenue order entry under status <strong>&ldquo;Donated&rdquo;</strong>, and registers a studio tax deduction item in bookkeeping.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-stone-200">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-mono transition-colors disabled:opacity-50 min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#008080] text-white text-xs font-mono uppercase tracking-wider flex items-center gap-2 transition-colors disabled:opacity-50 min-h-[44px] shadow-sm font-semibold"
            >
              {isSubmitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <Heart size={14} className="text-amber-300" />
                  <span>Record &amp; Donate Piece</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

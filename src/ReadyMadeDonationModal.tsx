import React, { useState, useEffect } from 'react';
import { X, Gift, Heart, Sparkles, Building2, Check, AlertCircle } from 'lucide-react';
import CloseOnEscape from "./components/CloseOnEscape";
import { bagSummary } from './lib/bagShape';
import { dollars } from './lib/money';
import { fieldsAfterTaking, readyCount } from './lib/readyMadeStock';
import { readReply } from './lib/studioSave';

/** Shown when the donation did not reach the shop's records. Nothing was changed. */
const DONATION_NOT_SAVED = "The donation wasn't saved. Check your connection and try again.";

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
  /** `saved` is what the donation changed on the bag. */
  onDonated: (bag: ReadyMadeBagItem, quantity: number, eventName: string, saved: Record<string, any>) => void;
}

const CHARITY_PRESETS = [
  { id: 'rc_dallas', name: 'Resource Center Dallas', desc: 'LGBTQ+ community wellness & youth programs' },
  { id: 'dh_center', name: 'Dallas Hope Center', desc: 'Dallas Hope Charities LGBTQ+ youth housing' },
  { id: 'pride_park', name: 'Pride in the Park Dallas', desc: 'Annual slow-fashion charity auction' },
  { id: 'arts_district', name: 'Dallas Arts District Gala', desc: 'Community art benefit & scholarship fund' },
  { id: 'oak_lawn', name: 'Oak Lawn Community Benefit', desc: 'Local neighborhood outreach initiative' },
  { id: 'custom', name: 'Someone else', desc: 'Type the name of the group or event' }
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

  const onHandStock = readyCount(bag);
  const isOutOfStock = onHandStock <= 0;
  const maxAvailable = isOutOfStock ? 99 : onHandStock;
  const left = onHandStock - quantity;
  const retailUnitPrice = Number(bag?.retailPrice ?? bag?.price ?? bag?.salePrice ?? 0);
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
      setErrorMessage('Choose at least 1.');
      return;
    }

    if (!isOutOfStock && quantity > maxAvailable) {
      setErrorMessage(`Choose between 1 and ${maxAvailable}.`);
      return;
    }

    if (selectedPreset === 'custom' && !customEventName.trim()) {
      setErrorMessage('Type the name of the group or event.');
      return;
    }

    setIsSubmitting(true);

    // Only a clear yes from the shop's records counts. The server's own wording is never shown.
    const reply = await readReply(fetch('/api/donate-ready-made', {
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
    }));
    setIsSubmitting(false);

    if (!reply.ok || reply.body?.success !== true) {
      setErrorMessage(DONATION_NOT_SAVED);
      return;
    }
    onDonated(bag, quantity, currentEventTitle, { ...fieldsAfterTaking(bag, quantity, 'Donated'), ...reply.body.bag });
    onClose();
  };

  const imageSrc = bag.photoUrl || (bag.galleryImages && bag.galleryImages[0]);
  const summary = bagSummary(bag);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="donate-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-fadeIn"
    >
      <CloseOnEscape close={onClose} busy={isSubmitting} />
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
                {isOutOfStock ? 'Record a donation' : 'Donate a bag'}
              </h3>
              <p className="text-xs text-stone-500">
                {isOutOfStock
                  ? 'This bag is already out of stock, so this only adds the donation to your books.'
                  : 'It comes out of stock and goes in your books as a donation.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close"
            title="Close"
            className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-xl transition-colors disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto flex-1 font-sans">
          {errorMessage && (
            <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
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
              {summary && <p className="text-xs text-stone-500">{summary}</p>}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                {isOutOfStock ? (
                  <span className="whitespace-nowrap text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                    None in stock
                  </span>
                ) : (
                  <span className="whitespace-nowrap text-xs font-medium text-stone-600 bg-stone-100 px-2 py-0.5 rounded">
                    Ready to sell: {onHandStock}
                  </span>
                )}
                <span className="whitespace-nowrap text-xs text-stone-500">
                  Value: <strong className="text-stone-900">{dollars(retailUnitPrice)}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Select Charity / Event */}
          <div className="space-y-3">
            <label className="block text-xs font-bold text-stone-600">
              Who it's going to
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
                    <span className="text-[11px] text-stone-400 mt-1">
                      {preset.desc}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedPreset === 'custom' && (
              <div className="mt-3">
                <label className="block text-xs text-stone-500 mb-1">
                  Name of the group or event
                </label>
                <div className="relative">
                  <Building2 size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    required
                    value={customEventName}
                    onChange={(e) => setCustomEventName(e.target.value)}
                    placeholder="e.g. North Texas Slow Fashion Benefit"
                    className="w-full pl-10 pr-4 py-2.5 text-xs bg-white border border-stone-200 rounded-xl focus:outline-hidden focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33] transition-colors"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Quantity Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-600">
                How many
              </label>
              {!isOutOfStock && <span className="text-xs text-stone-500">{onHandStock} in stock</span>}
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center border border-stone-200 bg-white rounded-xl overflow-hidden shadow-xs">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1}
                  className="w-10 h-10 flex items-center justify-center text-stone-600 hover:bg-stone-100 disabled:opacity-30 disabled:cursor-not-allowed text-base transition-colors"
                >
                  &minus;
                </button>
                <span className="w-12 text-center font-bold text-sm text-stone-900">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity(Math.min(maxAvailable, quantity + 1))}
                  disabled={!isOutOfStock && quantity >= maxAvailable}
                  className="w-10 h-10 flex items-center justify-center text-stone-600 hover:bg-stone-100 disabled:opacity-30 disabled:cursor-not-allowed text-base transition-colors"
                >
                  +
                </button>
              </div>

              {!isOutOfStock && (
                <div data-testid="donation-leaves" className="text-xs text-amber-800 bg-amber-50/70 border border-amber-200/80 px-3 py-2 rounded-xl flex items-center gap-2">
                  <Sparkles size={14} className="text-amber-600 shrink-0" />
                  <span>
                    {left === 0
                      ? 'This bag will be marked as donated.'
                      : left === 1
                        ? 'The other one stays ready to sell.'
                        : `The other ${left} stay ready to sell.`}
                  </span>
                </div>
              )}
              {isOutOfStock && (
                <div className="text-xs text-amber-800 bg-amber-50/70 border border-amber-200/80 px-3 py-2 rounded-xl flex items-center gap-2">
                  <Sparkles size={14} className="text-amber-600 shrink-0" />
                  <span>Stock stays at 0. Only your books change.</span>
                </div>
              )}
            </div>
          </div>

          {/* Atomic Transaction & Ledger Notice */}
          <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-emerald-200 text-xs text-emerald-900 space-y-1.5 font-sans">
            <div className="flex items-center justify-between">
              <span className="text-emerald-700 font-bold">Value for your books</span>
              <span className="font-bold text-sm text-emerald-950">{dollars(totalDonationValue)}</span>
            </div>
            <p className="text-[11px] text-emerald-800 leading-relaxed">
              {isOutOfStock ? 'This adds' : 'This takes the bag out of stock, adds'} a $0 order marked <strong>&ldquo;Donated&rdquo;</strong>, and adds its value to your books as a donation.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-stone-200">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs transition-colors disabled:opacity-50 min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#7A5D33] text-white text-xs flex items-center gap-2 transition-colors disabled:opacity-50 min-h-[44px] shadow-sm font-semibold"
            >
              {isSubmitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Saving…</span>
                </>
              ) : (
                <>
                  <Heart size={14} className="text-amber-300" />
                  <span>{isOutOfStock ? 'Record donation' : 'Donate this bag'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

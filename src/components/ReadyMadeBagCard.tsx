import { Archive, Gift, Minus, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { FALLBACK_BAG_IMAGE } from '../constants/images';
import { bagSummary } from '../lib/bagShape';
import { dollars } from '../lib/money';
import { isSoldOut, readyCount, type BagState } from '../lib/readyMadeStock';
import MoreMenu, { type MoreMenuItem } from './MoreMenu';

interface Props {
  bag: any;
  state: BagState;
  /** Who it was given to, from the books. Only read for a donated bag. */
  donation?: { eventName?: string; date?: string; amount?: number };
  onEdit: () => void;
  onChangeCount: (by: 1 | -1) => void;
  onShowOrHide: () => void;
  onSoldOutOrBack: () => void;
  onDonate: () => void;
  onUndoDonation: () => void;
  onDelete: () => void;
}

const BADGES: Record<BagState, { look: string; dot: string }> = {
  'for-sale': { look: 'bg-emerald-900/90 text-emerald-100', dot: 'bg-emerald-400' },
  'sold-out': { look: 'bg-stone-900/90 text-amber-200', dot: 'bg-amber-400' },
  hidden: { look: 'bg-stone-800/90 text-stone-200', dot: 'bg-stone-400' },
  donated: { look: 'bg-amber-950/95 text-amber-200', dot: '' }
};

const dayOf = (value: unknown): string => {
  const date = new Date(`${String(value || '').split('T')[0]}T12:00:00`);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

/** One finished bag in the studio: what the shop shows, how many are ready, and what can be done with it. */
export default function ReadyMadeBagCard({
  bag, state, donation, onEdit, onChangeCount, onShowOrHide, onSoldOutOrBack, onDonate, onUndoDonation, onDelete
}: Props) {
  const count = readyCount(bag, isSoldOut(bag));
  const donated = state === 'donated';
  const quiet = donated || state === 'sold-out';
  const photo = bag.photoUrl || bag.imageUrl || (Array.isArray(bag.photos) ? bag.photos[0] : undefined) || bag.galleryImages?.[0];
  const price = Number(bag.retailPrice || bag.price || 0);
  const givenTo = donation?.eventName || bag.donatedTo || bag.donationEvent;
  const givenOn = dayOf(donation?.date || bag.donatedAt);
  const badge = { 'for-sale': `For sale, ${count} ready`, 'sold-out': 'Sold out', hidden: 'Hidden from shop', donated: 'Donated' }[state];

  const menu: MoreMenuItem[] = [];
  if (!donated) {
    menu.push(count === 0
      ? { label: 'Put back on sale', icon: <RotateCcw size={14} className="text-emerald-700" />, onSelect: onSoldOutOrBack }
      : { label: 'Mark sold out', icon: <Archive size={14} className="text-stone-500" />, onSelect: onSoldOutOrBack });
  }
  if (!donated || count > 0) {
    menu.push({ label: count === 0 ? 'Record a donation' : 'Donate this bag', icon: <Gift size={14} className="text-amber-700" />, onSelect: onDonate });
  }
  menu.push({ label: 'Delete bag', icon: <Trash2 size={14} className="text-rose-600" />, danger: true, testId: `bag-delete-${bag.id}`, onSelect: onDelete });

  const button = 'flex-auto min-w-0 min-h-10 inline-flex items-center justify-center gap-1.5 px-2 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer';
  const step = 'w-9 h-9 rounded-lg flex items-center justify-center text-stone-600 hover:bg-stone-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer';

  return (
    <div
      data-testid={`bag-card-${bag.id}`}
      className={`border rounded-2xl p-4 flex flex-col justify-between ${quiet ? 'border-stone-200/70 bg-stone-100/50' : 'border-stone-200 hover:border-stone-300 bg-stone-50/70 shadow-2xs'}`}
    >
      <div>
        <div className="relative aspect-square rounded-xl overflow-hidden bg-stone-100 mb-3 border border-stone-200">
          {photo ? (
            <img
              src={photo}
              alt={bag.name}
              className={`w-full h-full object-cover ${quiet ? 'grayscale-20 opacity-85' : ''}`}
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallback) {
                  img.dataset.fallback = 'true';
                  img.src = FALLBACK_BAG_IMAGE;
                  img.className = 'w-full h-full object-contain p-8 opacity-40 bg-stone-100';
                }
              }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-stone-500 text-xs">No photo yet</div>
          )}
          <span
            data-testid="bag-badge"
            className={`absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border border-white/20 ${BADGES[state].look}`}
          >
            {donated ? <Gift size={11} className="text-amber-300" /> : <span className={`w-1.5 h-1.5 rounded-full ${BADGES[state].dot}`} />}
            <span>{badge}</span>
          </span>
        </div>

        <h4 className="font-serif font-bold text-base text-stone-900 leading-snug">{bag.name}</h4>
        <p className="text-xs text-stone-500 mt-0.5">{bagSummary(bag)}</p>
        {donated ? (
          <div className="mt-2 p-3 rounded-xl bg-amber-50/90 border border-amber-200/80 text-xs text-amber-950">
            <p className="font-semibold">{givenTo ? `Donated to ${givenTo}` : 'Donated'}</p>
            {givenOn && <p className="mt-0.5 text-stone-600">{givenOn}</p>}
            <p className="mt-0.5 text-stone-600">
              Tax write-off <span className="font-semibold text-amber-950 tabular-nums">{dollars(donation?.amount ?? bag.writeOffAmount ?? price)}</span>
            </p>
            <button
              type="button"
              onClick={onUndoDonation}
              className="mt-2.5 w-full min-h-10 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg text-xs font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100/80 transition-colors cursor-pointer"
            >
              <RotateCcw size={13} className="text-amber-800" />
              <span>Undo donation</span>
            </button>
          </div>
        ) : (
          <p className="mt-1.5 font-serif font-bold text-lg text-stone-900 tabular-nums">{price > 0 ? dollars(price) : 'No price yet'}</p>
        )}
      </div>

      <div className="mt-3 pt-3 border-t border-stone-200 space-y-3">
        {(!donated || count > 0) && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-stone-600">Ready to sell</span>
            <div className="shrink-0 flex items-center bg-white border border-stone-200 rounded-xl p-0.5">
              <button type="button" onClick={() => onChangeCount(-1)} disabled={count === 0} className={step} aria-label={`One fewer ${bag.name} ready to sell`}>
                <Minus size={14} />
              </button>
              <span className="min-w-6 text-center text-sm font-bold text-stone-900 tabular-nums" data-testid="bag-stock-count">{count}</span>
              <button type="button" onClick={() => onChangeCount(1)} className={step} aria-label={`One more ${bag.name} ready to sell`}>
                <Plus size={14} />
              </button>
            </div>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={onEdit} className={`${button} text-stone-800 bg-white border-stone-200 hover:bg-[#7A5D33] hover:text-white hover:border-[#7A5D33]`}>
            Edit
          </button>
          {!donated && (
            <button
              type="button"
              onClick={onShowOrHide}
              className={`${button} ${state === 'hidden' ? 'bg-stone-100 text-stone-600 border-stone-300 hover:bg-stone-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'}`}
              title={state === 'hidden' ? 'Hidden from the shop. Click to show it.' : 'Showing in the shop. Click to hide it.'}
            >
              <span className={`w-1.5 h-1.5 shrink-0 rounded-full ${state === 'hidden' ? 'bg-stone-400' : 'bg-emerald-500'}`} />
              <span>{state === 'hidden' ? 'Hidden' : 'In shop'}</span>
            </button>
          )}
          <MoreMenu label={`More for ${bag.name}`} testId={`bag-more-menu-${bag.id}`} className="shrink-0" items={menu} />
        </div>
      </div>
    </div>
  );
}

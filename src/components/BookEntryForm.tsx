import React, { useEffect, useRef, useState } from 'react';
import { Gift, Search, X } from 'lucide-react';
import CloseOnEscape from './CloseOnEscape';
import { bagSummary } from '../lib/bagShape';
import {
  gaveABag, howMany, kindById, KINDS, marketsToPick, withAmount, withBag, withKind, withMarket, withoutBag, withQuantity, withTypedBag,
  type EntryDraft, type KindId
} from '../lib/bookEntry';
import { dayInWords } from '../lib/dallasDay';
import { dollars } from '../lib/money';
import { donationLeaves, isDonatedReadyMadePiece, readyCount } from '../lib/readyMadeStock';
import { photoAtWidth } from '../utils/cloudinary';

const FIELD = 'w-full min-h-[44px] px-3 py-2 text-[15px] bg-white border border-stone-300 rounded-md focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33]';
const LABEL = 'block mb-1 text-[13px] font-medium text-[#1C1814]';
const HINT = 'mt-1 text-[12px] text-[#6B5D4F]';
const QUIET = 'min-h-[44px] text-[13px] text-[#7A5D33] underline underline-offset-2 cursor-pointer';

const priceOf = (bag: any): number => Number(bag.retailPrice ?? bag.price ?? bag.salePrice) || 0;
const nameOf = (bag: any): string => String(bag.name || '').trim();

/** A box of the form with its label over it. The label is what somebody hears who can't see the form. */
function Box({ id, label, hint, wide = true, children }: { id: string; label: string; hint?: string; wide?: boolean; children: React.ReactElement }) {
  return (
    <div className={wide ? '' : 'flex-1 min-w-[130px]'}>
      <label htmlFor={id} className={LABEL}>{label}</label>
      {React.cloneElement(children, { id, className: FIELD } as any)}
      {hint && <p className={HINT}>{hint}</p>}
    </div>
  );
}

/** Names that fill in a box when they are pressed. */
function Picks({ label, names, picked, onPick }: { label: string; names: string[]; picked: number; onPick: (at: number) => void }) {
  if (!names.length) return null;
  return (
    <div role="group" aria-label={label} className="mt-2 flex flex-wrap gap-2">
      {names.map((name, at) => (
        <button
          key={`${name}_${at}`}
          type="button"
          aria-pressed={picked === at}
          onClick={() => onPick(at)}
          className={`min-h-[40px] px-3 rounded-md border text-left text-[13px] cursor-pointer ${
            picked === at ? 'border-[#1C1917] bg-[#1C1917] text-white' : 'border-stone-300 bg-white text-stone-700 hover:border-stone-500'
          }`}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

/** A bag as the lists show it: its photo, its name, what it is and how many there are. */
function BagLine({ bag }: { bag: any }) {
  const photo = bag.photoUrl || bag.imageUrl || bag.galleryImages?.[0];
  const shape = bagSummary(bag);
  const stock = readyCount(bag);
  return (
    <>
      <span className="w-11 h-11 shrink-0 rounded-md bg-stone-100 overflow-hidden flex items-center justify-center text-stone-400">
        {photo ? <img src={photoAtWidth(photo, 400)} alt="" className="w-full h-full object-cover" /> : <Gift size={16} aria-hidden="true" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-medium text-[#1C1814]">{nameOf(bag)}</span>
        <span className="block text-[12px] text-[#6B5D4F]">{shape ? `${shape}, ${stock || 'none'} in stock` : `${stock || 'None'} in stock`}</span>
      </span>
      {priceOf(bag) > 0 && <span className="shrink-0 text-[13px] text-[#1C1814]">{dollars(priceOf(bag))}</span>}
    </>
  );
}

/** The studio's bags to pick one from, those in stock first. One that was given away already isn't there to give again. */
function BagList({ bags, onPick }: { bags: any[]; onPick: (bag: any) => void }) {
  const [search, setSearch] = useState('');
  const words = search.toLowerCase().trim();
  const offered = bags
    .filter((bag) => readyCount(bag) > 0 || !isDonatedReadyMadePiece(bag))
    .sort((a, b) => Number(readyCount(b) > 0) - Number(readyCount(a) > 0) || nameOf(a).localeCompare(nameOf(b)));
  const shown = offered.filter((bag) => `${nameOf(bag)} ${bagSummary(bag)}`.toLowerCase().includes(words));
  if (!offered.length) return <p className="text-[13px] text-[#6B5D4F]">There are no ready-made bags to pick from.</p>;
  return (
    <>
      {offered.length > 6 && (
        <div className="relative mb-2">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" aria-hidden="true" />
          <input type="search" aria-label="Search your bags" placeholder="Search your bags" value={search} onChange={(e) => setSearch(e.target.value)} className={`${FIELD} pl-9`} />
        </div>
      )}
      <div className="max-h-60 overflow-y-auto overscroll-contain rounded-md border border-stone-300 bg-white divide-y divide-stone-200">
        {shown.map((bag) => (
          <button
            key={bag.id}
            type="button"
            data-testid={`donated-bag-row-${bag.id}`}
            onClick={() => onPick(bag)}
            className="w-full p-2.5 flex items-center gap-3 text-left hover:bg-[#F5F0E8] cursor-pointer"
          >
            <BagLine bag={bag} />
          </button>
        ))}
        {!shown.length && <p className="p-4 text-center text-[13px] text-[#6B5D4F]">No bag matches “{search.trim()}”.</p>}
      </div>
    </>
  );
}

interface Props {
  /** What is in the boxes when the form opens. */
  start: EntryDraft;
  /** The entry that is changed. Without one, a new one is added. */
  entry?: any;
  bags: any[];
  markets: any[];
  /** Who got a bag before. */
  groups: string[];
  /** Saves the entry. Answers why it wasn't saved, or nothing when it was. */
  onSave: (draft: EntryDraft) => Promise<string>;
  /** Puts the form away. What was typed comes along, unless it was saved or cancelled. */
  onClose: (typed?: EntryDraft) => void;
}

/** Adds an entry to the books, or changes one. It only asks for what the picked kind needs. */
export default function BookEntryForm({ start, entry, bags, markets, groups, onSave, onClose }: Props) {
  const [draft, setDraft] = useState<EntryDraft>(start);
  const [marketAt, setMarketAt] = useState(-1);
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => dialog.current?.focus(), []);

  /** Something is filled in or picked. Why the last try to save failed goes with it. */
  const change = (next: EntryDraft) => {
    setProblem('');
    setDraft(next);
  };
  const type = (box: 'date' | 'who' | 'what' | 'customer' | 'notes' | 'status') => ({
    value: draft[box],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => change({ ...draft, [box]: e.target.value })
  });

  const kind = kindById(draft.kind);
  const donation = kind.id === 'donation';
  const given = Boolean(entry) && gaveABag(entry);
  const picks = donation && !entry && !draft.typesBag;
  const bag = picks ? bags.find((each) => String(each.id) === draft.bagId) : undefined;
  const count = howMany(draft.quantity);
  // An entry can hold more than its kind asks for. What it opened with can be taken out again.
  const asksCustomer = kind.sold || Boolean(entry && start.customer);
  const asksCount = kind.counted || Boolean(entry && start.quantity !== '1');
  /** The bag in stock whose name was typed in, which could be picked just as well. */
  const twin = donation && !entry && draft.typesBag && bags.find((each) => nameOf(each) && nameOf(each).toLowerCase() === draft.what.toLowerCase().trim() && readyCount(each) > 0);

  const nearby = kind.category === 'market' ? marketsToPick(markets) : [];
  const title = !entry ? (donation ? 'Add a donation' : 'Add an entry') : 'Edit entry';

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (picks && !bag) return setProblem('Pick the bag first, or type its name.');
    setProblem('');
    setSaving(true);
    const why = await onSave(draft);
    setSaving(false);
    if (why) setProblem(why);
    else onClose();
  };

  const who = (
    <div>
      <Box id="book-entry-who" label={kind.whoOptional ? `${kind.who} (optional)` : kind.who}>
        <input type="text" required={!kind.whoOptional} autoComplete="off" {...type('who')} />
      </Box>
      <Picks
        label="Your markets"
        names={nearby.map((market) => [market.name, dayInWords(market.startDate)].filter(Boolean).join(', '))}
        picked={nearby[marketAt]?.name === draft.who ? marketAt : -1}
        onPick={(at) => {
          setMarketAt(at);
          change(withMarket(draft, nearby[at]));
        }}
      />
      {donation && <Picks label="Who got a bag before" names={groups} picked={groups.indexOf(draft.who)} onPick={(at) => change({ ...draft, who: groups[at] })} />}
    </div>
  );

  return (
    <div className="fixed inset-0 z-[99999] bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <CloseOnEscape close={() => onClose(draft)} busy={saving} />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-entry-title"
        tabIndex={-1}
        className="w-full max-w-lg max-h-full flex flex-col bg-white border border-stone-200 rounded-2xl shadow-2xl outline-none animate-fadeIn"
      >
        <div className="flex items-center justify-between pl-5 pr-3 py-3 border-b border-stone-200">
          <h3 id="book-entry-title" className="font-serif font-bold text-lg text-stone-900">{title}</h3>
          <button
            type="button"
            onClick={() => onClose(draft)}
            disabled={saving}
            title="Close"
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-stone-500 hover:text-stone-900 cursor-pointer disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={save} data-testid={entry ? 'bookkeeping-edit-form' : 'bookkeeping-add-form'} className="min-h-0 flex flex-col">
          {/* The padding keeps all of a box in sight when Tab goes to it, not only its first line */}
          <div className="min-h-0 overflow-y-auto scroll-pb-12 px-5 py-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4 sm:gap-3">
              <Box id="book-entry-kind" label="What is it?">
                <select value={draft.kind} disabled={given} onChange={(e) => change(withKind(draft, e.target.value as KindId))}>
                  {KINDS.map(({ id, label }) => (
                    <option key={id} value={id}>{label}</option>
                  ))}
                </select>
              </Box>
              <Box id="book-entry-date" label="Date">
                <input type="date" required {...type('date')} />
              </Box>
            </div>

            {given && (
              <p className="p-3 rounded-md bg-[#F5F0E8] text-[13px] text-[#4A4037]">
                <strong className="font-medium text-[#1C1814]">{draft.what}</strong> left your shop with this donation, so it stays one. To take it back, use “Undo donation” on the bag’s card.
              </p>
            )}

            {(kind.category === 'market' || kind.category === 'cogs' || kind.category === 'expense') && who}

            {picks ? (
              <div role="group" aria-label={kind.what}>
                <div className={`flex items-center justify-between gap-3 ${bag ? 'mb-1' : ''}`}>
                  <span className="text-[13px] font-medium text-[#1C1814]">{kind.what}</span>
                  {!bag && <button type="button" onClick={() => change(withTypedBag(draft))} className={QUIET}>Type its name instead</button>}
                </div>
                {bag ? (
                  <>
                    <div className="p-2.5 flex items-center gap-3 rounded-md border border-[#7A5D33] bg-[#F5F0E8]"><BagLine bag={bag} /></div>
                    <div className="flex flex-wrap items-center justify-between gap-x-3">
                      <p className="py-1 text-[13px] text-[#4A4037]">{donationLeaves(bag, count)}</p>
                      <button type="button" onClick={() => change(withoutBag(draft))} className={QUIET}>Pick another</button>
                    </div>
                  </>
                ) : (
                  <BagList bags={bags} onPick={(picked) => change(withBag(draft, picked))} />
                )}
              </div>
            ) : !given && (
              <div>
                <Box id="book-entry-what" label={kind.what}>
                  <input type="text" required autoComplete="off" placeholder={`e.g. ${kind.example}`} {...type('what')} />
                </Box>
                {twin && (
                  <p className="mt-2 p-3 rounded-md bg-amber-50 border border-amber-200 text-[13px] text-amber-950">
                    This is one of your bags. Pick it, so its count goes down too.{' '}
                    <button type="button" onClick={() => change(withBag(draft, twin))} className="font-medium underline underline-offset-2 cursor-pointer">Pick this bag</button>
                  </p>
                )}
                {donation && !entry && <button type="button" onClick={() => change(withoutBag(draft))} className={QUIET}>Pick from your bags</button>}
              </div>
            )}

            {asksCustomer && (
              <Box id="book-entry-customer" label={donation ? 'Given to (optional)' : 'Customer (optional)'}>
                <input type="text" autoComplete="off" {...type('customer')} />
              </Box>
            )}

            {(kind.id === 'sale' || donation) && who}

            <div>
              <div className="flex flex-wrap items-start gap-3">
                {asksCount && (
                  <Box id="book-entry-quantity" label="How many" wide={false}>
                    <input type="number" min="1" step="1" inputMode="numeric" required value={draft.quantity} onChange={(e) => change(withQuantity(draft, e.target.value, bag))} />
                  </Box>
                )}
                <Box id="book-entry-amount" label={donation ? 'What it was worth ($)' : 'Amount ($)'} hint={count === 2 ? 'For both together.' : count > 2 ? `For all ${count} together.` : undefined} wide={false}>
                  <input type="number" min="0" step="0.01" inputMode="decimal" required value={draft.amount} onChange={(e) => change(withAmount(draft, e.target.value))} />
                </Box>
                {entry && (
                  <Box id="book-entry-status" label="Status" wide={false}>
                    <select {...type('status')}>
                      <option value="Completed">Completed</option>
                      <option value="Pending">Pending</option>
                      <option value="Voided">Cancelled, not counted</option>
                    </select>
                  </Box>
                )}
              </div>
              {kind.counted && !picks && <p className={HINT}>This only goes in your books. The count in your shop stays the same.</p>}
            </div>

            <Box id="book-entry-notes" label="Notes (optional)">
              <textarea rows={2} {...type('notes')} />
            </Box>
          </div>

          <div className="px-5 py-3 border-t border-stone-200 space-y-3">
            {problem && <p role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-md text-[13px] text-rose-700">{problem}</p>}
            <div className="flex items-center justify-end gap-2.5">
              <button type="button" onClick={() => onClose()} disabled={saving} className="min-h-[44px] px-4 border border-stone-300 rounded-md text-[13px] text-stone-700 hover:bg-stone-50 cursor-pointer disabled:opacity-50">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="min-h-[44px] px-5 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-md text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-50">
                {saving ? 'Saving…' : entry ? 'Save changes' : donation ? 'Save donation' : 'Save entry'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

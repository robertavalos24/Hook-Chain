import React, { useState } from 'react';
import { ImagePlus, Plus } from 'lucide-react';
import AskFirst from './AskFirst';
import StyleForm from './StyleForm';
import { isHandleOnly, isInShop } from '../lib/customStyles';
import { dollars } from '../lib/money';
import { realPhoto } from '../lib/realPhotos';
import { makingCosts } from '../lib/styleCost';
import { firstSize, HANDLES_ELSEWHERE, shownFields, styleDraft, styleProblem } from '../lib/styleForm';
import { useNewId } from '../lib/useNewId';
import { amountOf } from '../lib/yarnPricing';
import { photoAtWidth } from '../utils/cloudinary';

/** Doubles and tests from the first weeks. They stay off the list for good. */
const FIRST_TRIES = new Set([
  'r1787629292060', 'r1789714210701', 'r1787630717232', 'r1787635681631', 'r1787650184274', 'r1787729257298', 'r1787921575043', 'r1787923810184', 'r1787924002319',
  'r1789684504125', 'r1789684525775', 'r1789684535917', 'r1789684561864', 'r1789685110242', 'r1787629183219', 'r1787629226507', 'r1787632058688'
]);

const QUIET = 'min-h-[44px] text-[13px] underline underline-offset-2 cursor-pointer';

interface CardProps {
  style: any;
  supplies: any[];
  onSwitch: () => void;
  onEdit: () => void;
  onDelete: () => void;
  key?: React.Key;
}

/** A style with what customers pay for it, and what it costs to make as far as that is known. */
function StyleCard({ style, supplies, onSwitch, onEdit, onDelete }: CardProps) {
  const draft = styleDraft(style);
  const name = draft.name || 'Untitled style';
  const isOn = isInShop(style);
  const photo = [draft, ...draft.sizes].map((each) => realPhoto(each.photo)).find(Boolean);
  const first = firstSize(draft);
  const costs = makingCosts(draft, supplies);
  const isHandle = isHandleOnly(style.name);
  const lines = isHandle ? [] : draft.sizes.length ? draft.sizes : [{ ...draft, key: '', name: 'Price' }];

  return (
    <article data-testid={`recipe-row-${style.id}`} className="flex flex-col bg-white border border-stone-200 rounded-2xl shadow-xs">
      <div className="flex items-start gap-4 p-4 sm:p-5">
        <span className="w-20 h-24 shrink-0 rounded-md border border-stone-200 bg-stone-100 overflow-hidden flex items-center justify-center text-stone-400">
          {photo ? <img src={photoAtWidth(photo, 400)} alt="" loading="lazy" className="w-full h-full object-cover" /> : <ImagePlus size={20} aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="font-serif text-xl leading-tight text-[#1C1814] break-words">{name}</h4>
          {draft.dimensions && <p className="mt-1 text-[13px] text-[#6B5D4F]">{draft.dimensions}</p>}
          {isHandle ? (
            <p className="mt-2 text-[13px] text-[#4A4037]">{HANDLES_ELSEWHERE}</p>
          ) : (
            <button
              type="button"
              role="switch"
              aria-checked={isOn}
              aria-label={`Show ${name} in the shop`}
              data-testid={`recipe-publish-${style.id}`}
              onClick={onSwitch}
              className="mt-1 min-h-[44px] inline-flex items-center gap-2.5 text-[14px] text-[#1C1814] cursor-pointer"
            >
              <span aria-hidden="true" className={`w-10 h-6 shrink-0 p-0.5 rounded-full flex transition-colors ${isOn ? 'bg-[#7A5D33] justify-end' : 'bg-stone-300'}`}>
                <span className="w-5 h-5 rounded-full bg-[#FCFAF6] shadow-xs" />
              </span>
              {isOn ? 'Customers can order it' : 'Only you can see it'}
            </button>
          )}
        </div>
      </div>

      {lines.length > 0 && <ul className="mx-4 sm:mx-5 border-t border-stone-200 divide-y divide-stone-100">
        {lines.map((line) => {
          const price = amountOf(line.price) || amountOf(draft.price);
          const cost = costs.find((each) => each.key === line.key)?.cost ?? null;
          return (
            <li key={line.key} className="py-2.5 flex items-start justify-between gap-4 text-[14px] text-[#1C1814]">
              <span className="min-w-0">
                {line.name}
                {draft.sizes.length > 0 && (!line.isShown || line.key === first?.key) && (
                  <span className="block text-[12px] text-[#6B5D4F]">{line.isShown ? 'Customers start with this one' : 'Hidden from customers'}</span>
                )}
              </span>
              <span className="shrink-0 text-right">
                {price ? dollars(price) : 'No price yet'}
                {price > 0 && cost !== null && <span className="block text-[12px] text-[#6B5D4F]">{dollars(cost)} to make, {dollars(price - cost)} left</span>}
              </span>
            </li>
          );
        })}
      </ul>}

      <div className="mt-auto px-4 sm:px-5 pt-1 pb-3 flex items-center gap-5">
        <button type="button" data-testid={`recipe-edit-${style.id}`} aria-label={`Edit ${name}`} onClick={onEdit} className="min-h-[44px] px-5 border border-stone-300 rounded-md bg-white text-[13px] font-medium text-[#1C1814] hover:border-stone-500 cursor-pointer">Edit</button>
        {isOn && <a href={`/commission?model=${encodeURIComponent(style.name)}`} target="_blank" rel="noopener noreferrer" className={`${QUIET} inline-flex items-center text-[#7A5D33]`}>See it in the shop</a>}
        <button type="button" data-testid={`recipe-delete-${style.id}`} aria-label={`Delete ${name}`} onClick={onDelete} className={`${QUIET} ml-auto text-rose-700`}>Delete</button>
      </div>
    </article>
  );
}

interface Props {
  /** The styles as the shop has them. */
  recipes: any[];
  /** The studio's yarn and other supplies, for what a style costs to make. */
  supplies: any[];
  isLoading?: boolean;
  /** Shows a change at once and saves it. Without `changes` the style is deleted. The page says `done`, or why it wasn't saved. */
  onChange: (id: string, changes: Record<string, unknown> | null, done: string) => Promise<unknown>;
  /** Saves what was typed in the window. Answers why it wasn't saved, or nothing when it was. */
  onSave: (id: string, changes: Record<string, unknown>, isNew: boolean) => Promise<string>;
  showToast: (message: string, tone?: 'success' | 'error') => void;
}

/** The styles customers can have made for them: what is in the shop, at what price, and what one costs to make. */
export default function StylesPage({ recipes, supplies, isLoading = false, onChange, onSave, showToast }: Props) {
  // The window: with a style to change it, without one to add one
  const [open, setOpen] = useState<{ style?: any } | null>(null);
  const [toDelete, setToDelete] = useState<any | null>(null);
  const newId = useNewId('recipe-custom', open !== null && !open.style);

  const styles = recipes.filter((style) => style?.id && !FIRST_TRIES.has(String(style.id)));
  const groups = [
    { title: 'In the shop', styles: styles.filter(isInShop) },
    { title: 'Not in the shop', styles: styles.filter((style) => !isInShop(style)) }
  ].filter((group) => group.styles.length);

  /** Until the shop's own list is here, this device shows the one it had last. That one can have old prices, so nothing is changed from it. */
  const whenLoaded = (act: () => void) => () => (isLoading ? showToast("Your styles aren't loaded yet. Try again in a moment.", 'error') : act());

  const flip = (style: any) => {
    const isOn = !isInShop(style);
    const missing = isOn && styleProblem({ ...styleDraft(style), isShown: true });
    if (missing) return showToast(missing, 'error');
    void onChange(style.id, shownFields(isOn), `"${style.name}" is now ${isOn ? 'showing in' : 'hidden from'} the shop.`);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-xl text-[14px] leading-relaxed text-[#4A4037]">The bags customers can have made for them. They pick one on the custom order page, then its size, extras and colour.</p>
        <button type="button" onClick={whenLoaded(() => setOpen({}))} className="min-h-[44px] px-5 inline-flex items-center gap-2 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-md text-[13px] font-medium transition-colors cursor-pointer">
          <Plus size={16} aria-hidden="true" />
          Add a style
        </button>
      </div>

      {!styles.length && (
        <p data-testid="recipes-empty" role="status" className="py-14 px-4 text-center text-[14px] text-[#4A4037] bg-white border border-stone-200 rounded-2xl">
          {isLoading ? 'Your styles show here as soon as they are loaded.' : 'No styles here yet. If you expected some, refresh the page.'}
        </p>
      )}

      {groups.map((group) => (
        <section key={group.title}>
          <h3 className="mb-3 font-serif text-lg text-[#1C1814]">{group.title} ({group.styles.length})</h3>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {group.styles.map((style) => (
              <StyleCard key={style.id} style={style} supplies={supplies} onSwitch={whenLoaded(() => flip(style))} onEdit={whenLoaded(() => setOpen({ style }))} onDelete={whenLoaded(() => setToDelete(style))} />
            ))}
          </div>
        </section>
      ))}

      {open && (
        <StyleForm
          key={open.style?.id ?? newId}
          style={open.style}
          supplies={supplies}
          onSave={(changes) => onSave(open.style?.id ?? newId, changes, !open.style)}
          onClose={() => setOpen(null)}
        />
      )}

      {toDelete && (
        <AskFirst
          title={`Delete ${toDelete.name || 'this style'}?`}
          button="Delete style"
          testId="confirm-delete-recipe"
          onYes={async () => {
            // It leaves the list right away, and comes back with the reason when it couldn't be deleted
            void onChange(toDelete.id, null, `"${toDelete.name || 'Untitled style'}" deleted.`);
            return '';
          }}
          onClose={() => setToDelete(null)}
        >
          <p>Customers can’t order it any more. Orders you already have stay as they are.</p>
          <p>This can’t be undone. To take it out of the shop for a while, switch it off instead.</p>
        </AskFirst>
      )}
    </div>
  );
}

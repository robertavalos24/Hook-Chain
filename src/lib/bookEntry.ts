/**
 * An entry in the books: what it counts as, and what the form that adds or edits one asks for and saves. Pure rules, the
 * same for the page and the server.
 */
import { dallasToday, dayOf, momentOf } from './dallasDay';

/** What an entry counts as. */
export type BookCategory = 'sale' | 'market' | 'cogs' | 'expense' | 'donation';

const CATEGORIES: BookCategory[] = ['sale', 'market', 'cogs', 'expense', 'donation'];

const text = (value: unknown): string => String(value ?? '').trim();
const cents = (value: unknown): number => Math.round((Number(value) || 0) * 100) / 100;

/**
 * Older entries keep a word of their own as their kind ("Wholesale yarn"). Among the older expenses that word says what the
 * money was for, so it never makes one a sale.
 */
export function bookCategory(entry: any): BookCategory {
  const category = text(entry?.category || entry?.type).toLowerCase();
  const type = text(entry?.type).toLowerCase();
  const own = CATEGORIES.find((each) => each === category);
  if (own && entry.kindChosen) return own;
  if (/donation/.test(`${category} ${type}`)) return 'donation';
  if (category === 'cogs' || /raw material/.test(category) || /cogs/.test(type) || entry?.sourceType === 'material') return 'cogs';
  if (entry?.sourceType === 'expense') return 'expense';
  if (/market/.test(`${category} ${type}`)) return 'market';
  return /sale|retail/.test(category) || /sale/.test(type) ? 'sale' : 'expense';
}

/** What a table or a booth cost: listed with the markets, and money out. */
export const isMarketFee = ({ category, type }: { category?: string; type?: string }): boolean =>
  category === 'market' && /fee|expense/i.test(type || '');

/** What was spent: on materials, on an expense or on a market. */
export const isMoneyOut = ({ category, type }: { category?: string; type?: string }): boolean =>
  category === 'cogs' || category === 'expense' || isMarketFee({ category, type });

/** Whether an entry counts under "Other expenses", which "Clear all expenses" empties. */
export function isOtherExpense(entry: any): boolean {
  const category = bookCategory(entry);
  return category === 'expense' || isMarketFee({ category, type: entry?.type });
}

/** An entry that was cancelled is kept, and counts nowhere. */
export const isCancelled = (entry: any): boolean => /^(void(ed)?|cancell?ed)$/i.test(text(entry?.receiptStatus));

export type EntryKind = 'Donation' | 'Market fee' | 'Market sale' | 'Studio sale' | 'Sale' | 'Bag cost' | 'Materials' | 'Expense' | 'Entry';

/** What an entry is called. It goes by what the entry counts as; the type only tells two of a kind apart. */
export function entryKind({ category, type }: { category?: string; type?: string }): EntryKind {
  switch (category) {
    case 'donation':
      return 'Donation';
    case 'market':
      return isMarketFee({ category, type }) ? 'Market fee' : 'Market sale';
    case 'sale':
      return /studio/i.test(type || '') ? 'Studio sale' : 'Sale';
    case 'cogs':
      // What one bag took is worked out from its order. The rest is what was bought.
      return /production/i.test(type || '') ? 'Bag cost' : 'Materials';
    case 'expense':
      return 'Expense';
    default:
      return 'Entry';
  }
}

/** The numbers an entry keeps of the bag that was picked for it. */
export const givenBag = (entry: any): string[] => [entry?.selectedBagId, entry?.itemId, entry?.bagId].map(text).filter(Boolean);

/** Whether a donation took its bag out of the shop. It stays a donation then, until that is undone on the bag's card. */
export const gaveABag = (entry: any): boolean => bookCategory(entry) === 'donation' && givenBag(entry).length > 0;

/**
 * The bag that was given away, by its number and by its name in small letters. A name that was only typed in can be that
 * of a bag that is still for sale, so it names none.
 */
export const givenBagKeys = (entry: any): string[] =>
  entry?.bagTyped ? [] : [...givenBag(entry), text(entry?.itemName).toLowerCase()].filter(Boolean);

/** The old form wrote these sentences by itself. They say what the entry's boxes say, as they were then. */
export const isMadeUp = (description: unknown): boolean => /^(expense|cogs|sale|market|donation|updated): \d+x /i.test(text(description));

// ---- The form ----

export type KindId = 'sale' | 'market-sale' | 'market-fee' | 'materials' | 'expense' | 'donation';

export interface Kind {
  id: KindId;
  category: BookCategory;
  type: string;
  label: string;
  who: string;
  what: string;
  /** An entry that doesn't need to say where or to whom. */
  whoOptional?: boolean;
  /** Bags change hands, so it asks how many. */
  counted?: boolean;
  /** Somebody bought it. */
  sold?: boolean;
  /** What somebody might type under `what`. */
  example: string;
}

/** What the form offers, and what it asks for each. */
export const KINDS: Kind[] = [
  { id: 'sale', category: 'sale', type: 'sale', label: 'Sale', who: 'Where it was sold', whoOptional: true, what: 'What was sold', counted: true, sold: true, example: 'Sam Clutch - Black' },
  { id: 'market-sale', category: 'market', type: 'market_sale', label: 'Market sale', who: 'Market', what: 'What was sold', counted: true, sold: true, example: 'Sam Clutch - Black' },
  { id: 'market-fee', category: 'market', type: 'market_fee', label: 'Market fee (table, booth, parking)', who: 'Market', what: 'What for', example: 'Table fee' },
  { id: 'materials', category: 'cogs', type: 'cogs', label: 'Materials (yarn, hardware)', who: 'Bought from', what: 'What you bought', example: '10 skeins of black yarn' },
  { id: 'expense', category: 'expense', type: 'expense', label: 'Expense (tools, software, postage)', who: 'Paid to', what: 'What for', example: 'Shipping labels' },
  { id: 'donation', category: 'donation', type: 'donation', label: 'Donation', who: 'Who it went to', what: 'Which bag', counted: true, example: 'Sam Clutch - Black' }
];

export const kindById = (id: KindId): Kind => KINDS.find((kind) => kind.id === id)!;

/** Which of them an entry is. */
export function kindOf(entry: any): KindId {
  const category = bookCategory(entry);
  if (category === 'market') return isMarketFee({ category, type: entry?.type }) ? 'market-fee' : 'market-sale';
  return KINDS.find((kind) => kind.category === category)!.id;
}

/** What is typed in the form. Amounts and numbers stay as they are typed until the entry is saved. */
export interface EntryDraft {
  /** The entry's number, made with an empty form: sent twice, an entry is still one. */
  id: string;
  kind: KindId;
  date: string;
  who: string;
  what: string;
  customer: string;
  quantity: string;
  amount: string;
  notes: string;
  status: string;
  /** The bag that was picked for a donation. */
  bagId: string;
  /** The bag's name is typed in instead. */
  typesBag: boolean;
  /** The amount was typed, so picking a bag or a market leaves it alone. */
  amountTyped: boolean;
}

export const blankDraft = (kind: KindId): EntryDraft => ({
  id: `bk_${Date.now()}`,
  kind,
  date: dallasToday(),
  who: '',
  what: '',
  customer: '',
  quantity: '1',
  amount: '',
  notes: '',
  status: 'Completed',
  bagId: '',
  typesBag: false,
  amountTyped: false
});

const KIND_UNDER: Record<'all' | BookCategory, KindId> = {
  all: 'expense',
  sale: 'sale',
  cogs: 'materials',
  expense: 'expense',
  // Sales at a market come in from the register by themselves
  market: 'market-fee',
  donation: 'donation'
};

/** What the form opens with above a list: what was typed before it was put away, if that belongs there, or nothing yet. */
export const draftToOpen = (kept: EntryDraft | null, tab: 'all' | BookCategory): EntryDraft =>
  kept && (tab === 'all' || kindById(kept.kind).category === tab) ? kept : blankDraft(KIND_UNDER[tab]);

/** Whether anything was typed or picked that would be lost. */
export function isTouched(draft: EntryDraft): boolean {
  const blank = blankDraft(draft.kind);
  return (['date', 'who', 'what', 'customer', 'quantity', 'amount', 'notes', 'bagId'] as const).some((box) => draft[box] !== blank[box]);
}

const amountOf = (entry: any): number => Number(entry?.retailValue ?? entry?.amount ?? entry?.totalBill ?? 0) || 0;
const customerOf = (entry: any): string => text(entry?.customerName || entry?.clientName);
/** "Voided" however it was written, "Pending", or else done. */
const statusOf = (entry: any): string => (isCancelled(entry) ? 'Voided' : /^pending$/i.test(text(entry?.receiptStatus)) ? 'Pending' : 'Completed');

/** An entry that is there already, in the form's boxes. */
export const draftOf = (entry: any): EntryDraft => ({
  id: String(entry.id),
  kind: kindOf(entry),
  date: dayOf(entry),
  who: text(entry.eventName || entry.vendor),
  what: text(entry.itemName || entry.description),
  customer: customerOf(entry),
  quantity: String(Number(entry.quantity) || 1),
  amount: String(amountOf(entry)),
  notes: text(entry.notes),
  status: statusOf(entry),
  bagId: '',
  typesBag: true,
  amountTyped: true
});

/** What is typed under "How many". An emptied box counts as one. */
export const howMany = (typed: string): number => Math.max(1, Math.round(Number(typed)) || 1);

/** A new entry, as it is saved. */
export function entryToAdd(draft: EntryDraft) {
  const kind = kindById(draft.kind);
  const amount = cents(draft.amount);
  return {
    id: draft.id,
    category: kind.category,
    type: kind.type,
    date: draft.date,
    eventName: draft.who.trim(),
    customerName: kind.sold ? draft.customer.trim() : '',
    itemName: draft.what.trim(),
    quantity: kind.counted ? howMany(draft.quantity) : 1,
    amount,
    retailValue: amount,
    totalBill: amount,
    notes: draft.notes.trim(),
    receiptStatus: 'Completed',
    ...(kind.id === 'donation' && draft.bagId ? { selectedBagId: draft.bagId } : {})
  };
}

/** What was changed in the form. Nothing else is sent, so what another device changed meanwhile stays. */
export function entryChanges(entry: any, draft: EntryDraft): Record<string, unknown> {
  const was = draftOf(entry);
  const kind = kindById(draft.kind);
  const amount = cents(draft.amount);
  const changed = (box: keyof EntryDraft) => String(draft[box]).trim() !== String(was[box]).trim();
  return {
    // The form shows what kind it is, so from now on it is that, whatever its words are
    kindChosen: true,
    ...(changed('kind') || draft.kind === 'donation' ? { category: kind.category, type: kind.type } : {}),
    ...(changed('date') ? { date: draft.date } : {}),
    ...(changed('who') ? { eventName: draft.who.trim() } : {}),
    ...(changed('what') ? { itemName: draft.what.trim() } : {}),
    ...(changed('customer') ? { customerName: draft.customer.trim(), ...(entry.clientName ? { clientName: '' } : {}) } : {}),
    ...(changed('quantity') ? { quantity: howMany(draft.quantity) } : {}),
    ...(amount !== cents(was.amount) ? { amount, retailValue: amount, totalBill: amount } : {}),
    ...(changed('status') ? { receiptStatus: draft.status } : {}),
    ...(changed('notes') ? { notes: draft.notes.trim() } : {}),
    ...(isMadeUp(entry.description) ? { description: '' } : {})
  };
}

// ---- What picking something fills in ----

const priceOf = (bag: any): number => Number(bag?.retailPrice ?? bag?.price ?? bag?.salePrice) || 0;
const worth = (bag: any, quantity: string): string => {
  const price = priceOf(bag);
  return price ? String(cents(price * howMany(quantity))) : '';
};

/** Another kind keeps what was typed. A bag that was picked is only for a donation; its name stays. */
export const withKind = (draft: EntryDraft, kind: KindId): EntryDraft => ({ ...draft, kind, bagId: '', typesBag: Boolean(draft.what.trim()) });

export const withAmount = (draft: EntryDraft, amount: string): EntryDraft => ({ ...draft, amount, amountTyped: amount.trim() !== '' });

export const withBag = (draft: EntryDraft, bag: any): EntryDraft => ({
  ...draft,
  bagId: String(bag.id),
  typesBag: false,
  what: text(bag.name),
  amount: draft.amountTyped ? draft.amount : worth(bag, draft.quantity)
});

/** Typing a bag's name, instead of picking one. */
export const withTypedBag = (draft: EntryDraft): EntryDraft => ({ ...draft, bagId: '', typesBag: true });

/** Back to picking a bag, with none picked. */
export const withoutBag = (draft: EntryDraft): EntryDraft => ({ ...draft, bagId: '', typesBag: false, what: '', amount: draft.amountTyped ? draft.amount : '' });

export const withQuantity = (draft: EntryDraft, quantity: string, bag?: any): EntryDraft => ({
  ...draft,
  quantity,
  amount: bag && !draft.amountTyped ? worth(bag, quantity) : draft.amount
});

/** A market of the shop: its name, and for a fee what a table there costs. */
export function withMarket(draft: EntryDraft, market: any): EntryDraft {
  const next = { ...draft, who: text(market.name) };
  if (draft.kind !== 'market-fee') return next;
  const fee = Number(market.boothFee) || 0;
  return { ...next, what: draft.what.trim() ? draft.what : 'Booth fee', amount: draft.amountTyped ? draft.amount : fee ? String(cents(fee)) : '' };
}

/** The shop's markets for the form to offer: the one nearest to today first, before or after it, and those without a day last. */
export function marketsToPick(markets: any[], today = dallasToday()): any[] {
  const away = (market: any) => Math.abs(momentOf(market.startDate) - momentOf(today)) || (market.startDate ? 0 : Number.MAX_VALUE);
  return (markets || [])
    .filter((market) => text(market?.name))
    .sort((a, b) => away(a) - away(b))
    .slice(0, 4);
}

/** Who got a bag before, for the form to offer: the last one first, each once. */
export function givenAwayTo(rows: Array<{ category: BookCategory; place: string }>): string[] {
  const names = new Map<string, string>();
  for (const { category, place } of rows) if (category === 'donation' && place && !names.has(place.toLowerCase())) names.set(place.toLowerCase(), place);
  return [...names.values()].slice(0, 5);
}

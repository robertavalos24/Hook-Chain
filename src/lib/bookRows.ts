/**
 * What the books list, and what it adds up to: the entries the studio put down, and each order with what its bags cost to
 * make. Pure rules.
 */
import { bookCategory, entryChanges, entryKind, isCancelled, isMadeUp, isMarketFee, isMoneyOut, kindById, kindOf, type BookCategory, type EntryDraft } from './bookEntry';
import { customerRealName, isStandInName } from './customerName';
import { dayOf, placedTime } from './dallasDay';
import { leatherEarnings, leatherMaking, type LeatherPiece } from './leatherPieces';
import { dollars, shortDollars } from './money';
import { bagsInCost, canWorkOnAgain, countsMaterials, donationValue, hasOwnCost, itemInBooks, materialsCost, saleInBooks } from './orderBooks';
import { entryPutDownWith } from './orderEntries';
import { normalizeOrderPayments } from './orderPayments';
import { orderStatusLabel } from './orderRows';
import { isDonatedBag } from './orderStatus';
import { unpaidPayLink } from './salePlace';
import { MATERIAL_LABEL, bagCount, leatherShare, matchesMaterial, materialPart, orderMaterial, type MaterialFilter, type OrderMaterial } from './saleMaterial';

export interface BookRow {
  /** The number of the entry or the order. A cost has its order's, with "cogs_" before it. */
  id: string;
  /** "2026-12-22", or "" when nothing says. */
  date: string;
  /** The moment it was put down, to list a day's rows by. */
  placed: number;
  category: BookCategory;
  type: string;
  /** Where it was sold, who was paid or who got the bag. */
  place: string;
  /** Who bought it. */
  customer: string;
  /** An order from the website is told by its customer. A sale in person and an entry are told by their place. */
  byCustomer?: boolean;
  item: string;
  /** What else there is to say: a size, how it was paid, what the yarn was. */
  description: string;
  notes: string;
  quantity: number;
  amount: number;
  /** How it stands, in words. */
  status: string;
  cancelled: boolean;
  /** Crochet or leather. Empty for costs that aren't tied to an order. */
  material?: OrderMaterial;
  /** How much of the amount is leather, from 0 to 1. */
  leatherShare: number;
  /** What the studio put down, when that is what this is. */
  entry?: any;
  /** The order this belongs to, while it is there. */
  orderId?: string;
  /** A finished order that can go back to Orders from here. */
  canWorkOnAgain?: boolean;
  /** For what an order's bags cost to make: where that cost is changed. */
  costFrom?: 'order' | 'leather';
  /** What the bags in a sale cost to make, and the part of it that is leather bags. */
  cost?: number;
  leatherCost?: number;
  /** Hours spent stitching the leather bags. Shown, never taken off the profit. */
  leatherHours?: number | null;
  /** A leather bag in this sale has no cost typed in yet. */
  leatherCostMissing?: boolean;
}

/** The bags of the first orders, which only keep the code of what they were made from. */
const FIRST_RECIPES: Record<string, string> = {
  r1789075804432: 'Sam Clutch',
  'rec-sam-clutch-master': 'Sam Clutch',
  r1787632058688: 'Sam Clutch',
  r1787629928760: 'Chelsea',
  r1787629292060: 'Chelsea',
  r1787630717232: 'Chelsea',
  r1787629183219: 'Chelsea',
  r1787630005249: 'Chelsea Double',
  r1787639130670: 'Chelsea Mini',
  r1787629226507: 'Chelsea Mini',
  'recipe-custom-1789791904605': 'Ella B'
};

const text = (value: unknown): string => String(value ?? '').trim();
const cents = (value: number): number => Math.round(value * 100) / 100;

const orderNumber = (order: any): string => String(order?.id || order?.orderId || '');
/** The order an entry names. */
const orderNamed = (entry: any): string => String(entry.orderId || '');

/** Where the first entries were, or what they were for, when they don't say. */
const UNNAMED: Partial<Record<BookCategory, { place: string; item: string }>> = {
  donation: { place: 'Resource Center Dallas', item: 'Sam Clutch' },
  cogs: { place: 'Materials', item: 'Materials' },
  expense: { place: 'Studio expense', item: 'Expense' }
};

function entryRow(entry: any): BookRow {
  const category = bookCategory(entry);
  const type = entry.type || category;
  const description = isMadeUp(entry.description) ? '' : text(entry.description);
  const notes = text(entry.notes);
  // The first donation was put down in words: "Two Sam Clutches"
  const two = /two sam clutches|2x sam clutch/i.test(entry.description || entry.itemName || entry.notes || '');
  const item = text(entry.itemName) || (two ? 'Two Sam Clutches' : description) || UNNAMED[category]?.item || entryKind({ category, type });
  const customer = text(entry.customerName || entry.clientName);
  return {
    id: String(entry.id),
    date: dayOf(entry),
    placed: placedTime(entry),
    category,
    type,
    place: text(entry.eventName || entry.vendor) || UNNAMED[category]?.place || '',
    customer: isStandInName(customer) ? '' : customer,
    item,
    description: description === item ? '' : description,
    notes: notes === description ? '' : notes,
    quantity: Math.max(Number(entry.quantity) || 1, two ? 2 : 1),
    amount: Number(entry.retailValue ?? entry.amount ?? entry.totalBill ?? 0) || 0,
    status: isCancelled(entry) ? 'Cancelled, not counted' : /^pending$/i.test(text(entry.receiptStatus)) ? 'Pending' : 'Completed',
    cancelled: isCancelled(entry),
    // What was typed in as sold or given away is crochet. What a fee or an expense was for isn't split.
    material: isMoneyOut({ category, type }) ? undefined : 'crochet',
    leatherShare: 0,
    entry
  };
}

/** A row for the order, and one for what its yarn and one for what its leather bags cost to make. */
function orderRows(order: any, recipes: any[], leatherBags: LeatherPiece[] | null): BookRow[] {
  const id = orderNumber(order);
  const inNotes = `Order #${id}`;
  const donation = isDonatedBag(order);
  // An older order may only have a recipe's code, and an older donation only names its bag in the notes.
  const recipeId = order.recipeId || order.model || '';
  const piece = donation ? String(order.notes || '').match(/(?:Piece|Item):\s*([^\n(]+)/i)?.[1].trim() || 'Sam Clutch' : '';
  const known = FIRST_RECIPES[recipeId] || recipes.find((recipe) => recipe.id === recipeId)?.name || piece;
  const item = itemInBooks(order, known);
  const material = orderMaterial(order);
  const share = leatherShare(order);
  const same = { date: dayOf(order), placed: placedTime(order), orderId: id, cancelled: false };

  if (donation) {
    const event = String(order.notes || '').match(/Event:\s*([^.\n]+)/i)?.[1].trim();
    const place = event || text(order.eventName || order.customerName) || 'Resource Center Dallas';
    const amount = donationValue(order);
    return [{
      ...same, id, category: 'donation', type: 'charitable_donation', place, customer: customerRealName(order), item, description: '', notes: inNotes,
      quantity: bagCount(order), amount, status: 'Completed', material, leatherShare: share
    }];
  }

  const sale = saleInBooks(order, known);
  const amount = normalizeOrderPayments(order).total || 0;
  const { cost: materials, breakdown } = materialsCost(order, recipes);
  const making = leatherMaking(order, leatherBags || []);
  // A cost typed on the order itself covers everything in it.
  const typed = hasOwnCost(order);
  const leatherCost = typed ? (material === 'leather' ? materials : 0) : making.cost;
  const counts = countsMaterials(order);
  const rows: BookRow[] = [{
    ...same, id, category: sale.category, type: sale.type, place: sale.eventName, customer: sale.customerName, byCustomer: sale.type === 'bespoke_sale',
    item, description: sale.description, notes: sale.notes, quantity: bagCount(order), amount, status: orderStatusLabel(order.status), material, leatherShare: share,
    canWorkOnAgain: canWorkOnAgain(order),
    leatherHours: making.hours,
    ...(counts ? { cost: cents(typed ? materials : materials + leatherCost), leatherCost, leatherCostMissing: !typed && leatherBags !== null && making.missing > 0 } : {})
  }];

  const costRow = (row: Pick<BookRow, 'id' | 'item' | 'description' | 'quantity' | 'amount' | 'material' | 'leatherShare' | 'costFrom'>): BookRow => ({
    ...same, category: 'cogs', type: 'production_cogs', place: sale.who, customer: sale.customerName, notes: inNotes, status: 'Completed', ...row
  });
  // The leather bags' own cost is kept apart from the yarn, so each type adds up by itself.
  if (counts && !typed && leatherCost > 0) {
    const bags = bagsInCost(order, 'leather', known);
    rows.push(costRow({ id: `cogs_leather_${id}`, item: `Cost of ${bags.name}`, description: 'From your Leather bags list', quantity: bags.quantity, amount: leatherCost, material: 'leather', leatherShare: 1, costFrom: 'leather' }));
  }
  if (counts && materials > 0) {
    // In a sale with both kinds the estimate only covers the crochet bags.
    const bags = bagsInCost(order, typed ? 'all' : 'crochet', known);
    rows.push(costRow({
      id: `cogs_${id}`, item: `Materials for ${bags.name}`, description: breakdown, quantity: bags.quantity, amount: materials,
      material: material === 'mixed' ? 'crochet' : material, leatherShare: material === 'leather' ? 1 : 0, costFrom: 'order'
    }));
  }
  return rows;
}

/** Everything in the books, the newest first. An order that an entry stands for has no row of its own, so it counts once. */
export function bookRows({ entries, orders, recipes = [], leatherBags = null }: { entries: any[]; orders: any[]; recipes?: any[]; leatherBags?: LeatherPiece[] | null }): BookRow[] {
  const typed = new Map<string, BookRow>();
  for (const entry of entries || []) if (entry?.id && !typed.has(String(entry.id))) typed.set(String(entry.id), entryRow(entry));

  const listed: BookRow[] = [...typed.values()];
  let alone = listed.map((row) => row.entry);
  for (const order of orders || []) {
    const id = orderNumber(order);
    if (!id) continue;
    const its = [...typed.values()].filter((row) => row.id === id || orderNamed(row.entry) === id);
    const twin = its.length ? undefined : entryPutDownWith(order, alone);
    if (twin) {
      its.push(typed.get(String(twin.id))!);
      alone = alone.filter((entry) => entry !== twin);
    }
    // An entry that is only a cost of the order can go without it
    for (const row of its) if (!isMoneyOut(row)) row.orderId = id;
    // Nothing is sold until a pay link is paid. Until then it's in Orders, under what is still owed.
    if (!its.length && !unpaidPayLink(order)) listed.push(...orderRows(order, recipes || [], leatherBags));
  }
  return listed.sort((a, b) => b.date.localeCompare(a.date) || b.placed - a.placed);
}

const isMoneyIn = (row: BookRow): boolean => row.category !== 'donation' && !isMoneyOut(row);

export interface BookFilter {
  tab: 'all' | BookCategory;
  money: 'all' | 'income' | 'expense';
  material: MaterialFilter;
  from: string;
  to: string;
  search: string;
}

export const EVERYTHING: BookFilter = { tab: 'all', money: 'all', material: 'all', from: '', to: '', search: '' };

/** A market fee counts with the expenses, and is listed with the markets as well. */
const isUnder = (row: BookRow, tab: BookFilter['tab']): boolean => tab === 'all' || row.category === tab || (tab === 'expense' && isMarketFee(row));

/** A sale with both kinds counts only its own part under each. */
function partOf(row: BookRow, material: MaterialFilter): BookRow {
  if (row.material !== 'mixed' || material === 'all') return row;
  const leather = row.leatherCost || 0;
  return { ...row, amount: materialPart(row.amount, row.leatherShare, material), cost: material === 'leather' ? leather : (row.cost || 0) - leather };
}

/** What the filters above the list leave of it. */
export function shownRows(rows: BookRow[], { tab, money, material, from, to, search }: BookFilter): BookRow[] {
  const words = search.toLowerCase().trim();
  const says = (row: BookRow) => [row.place, row.customer, row.item, row.description, row.notes, row.id, entryKind(row), row.status].join('\n').toLowerCase().includes(words);
  return rows
    .filter((row) => isUnder(row, tab))
    .filter((row) => money === 'all' || isMoneyIn(row) === (money === 'income'))
    .filter((row) => material === 'all' || (row.material !== undefined && matchesMaterial(row.material, material)))
    .filter((row) => (!from && !to) || (row.date !== '' && (!from || row.date >= from) && (!to || row.date <= to)))
    .filter((row) => !words || says(row))
    .map((row) => partOf(row, material));
}

/** How many are under each of the buttons above the list. */
export const rowsUnder = (rows: BookRow[], tab: BookFilter['tab']): number => rows.filter((row) => isUnder(row, tab)).length;

export interface BookTotals {
  sales: number;
  costs: number;
  expenses: number;
  profit: number;
  /** What is left of the sales once the bags are paid for, in percent. */
  margin: number;
  donations: number;
  saleCount: number;
  donationCount: number;
  bagsGiven: number;
}

export function bookTotals(rows: BookRow[]): BookTotals {
  const counted = rows.filter((row) => !row.cancelled);
  const sum = (some: BookRow[]) => cents(some.reduce((total, row) => total + row.amount, 0));
  const sold = counted.filter(isMoneyIn);
  const given = counted.filter((row) => row.category === 'donation');
  const sales = sum(sold);
  const costs = sum(counted.filter((row) => row.category === 'cogs'));
  const expenses = sum(counted.filter((row) => isUnder(row, 'expense')));
  return {
    sales,
    costs,
    expenses,
    profit: cents(sales - costs - expenses),
    margin: sales > 0 ? ((sales - costs) / sales) * 100 : 0,
    donations: sum(given),
    saleCount: sold.length,
    donationCount: given.length,
    bagsGiven: given.reduce((total, row) => total + row.quantity, 0)
  };
}

/** Who a row names, first and then below: the customer and how the bag gets there, or the place and who bought or got it there. */
export function whoIn({ place, customer, byCustomer, category }: BookRow): [string, string] {
  if (byCustomer || !place) return [customer || 'No name', place];
  if (!customer || customer.toLowerCase() === place.toLowerCase()) return [place, ''];
  return [place, `${category === 'donation' ? 'Given to' : 'Customer'}: ${customer}`];
}

/** What else a row says. An order's notes are about the order, so only the spreadsheet has those. */
export function moreIn({ entry, description, notes }: BookRow): string {
  return (entry ? [description, notes] : [description]).filter(Boolean).join('. ').replace(/([.!?])\. /g, '$1 ');
}

/** "14 hours of stitching, about $70 an hour", or "" for a row without any. The part about the hour needs what the bag cost. */
export function stitchingIn(row: BookRow, shown: MaterialFilter): string {
  const hours = Number(row.leatherHours) || 0;
  if (!hours || shown === 'crochet') return '';
  const said = `${hours} ${hours === 1 ? 'hour' : 'hours'} of stitching`;
  // A cost typed on a sale with both kinds can't be split
  if (row.leatherCostMissing || (row.material === 'mixed' && !row.leatherCost)) return said;
  // Under Leather the amount is the leather part already
  const money = shown === 'leather' ? row.amount : materialPart(row.amount, row.leatherShare, 'leather');
  const { perHour } = leatherEarnings(money, row.leatherCost, hours);
  return perHour !== null && perHour >= 0 ? `${said}, about ${shortDollars(Math.round(perHour))} an hour` : said;
}

/** How many bags; "" for what isn't counted in bags. */
export const howManyIn = (row: BookRow): string => (row.quantity > 1 || !row.entry || kindById(kindOf(row.entry)).counted ? String(row.quantity) : '');

export type RowAction = 'edit' | 'delete' | 'details' | 'again' | 'delete-order' | 'cost' | 'leather';

/**
 * What can be done with a row. One that stands for an order is deleted with that order, so nothing of it is left on another
 * page or device. What a sold bag cost is changed where it is kept.
 */
export function rowActions({ entry, orderId, costFrom, canWorkOnAgain: again }: BookRow): RowAction[] {
  if (entry) return ['edit', orderId ? 'delete-order' : 'delete'];
  if (costFrom) return [costFrom === 'leather' ? 'leather' : 'cost'];
  return ['details', ...(again ? (['again'] as const) : []), 'delete-order'];
}

/** What an edited entry sends. One that is only told to go with its order by how alike they are names that order from now on. */
export function rowChanges({ entry, orderId }: BookRow, draft: EntryDraft): Record<string, unknown> {
  const names = orderId && !orderNamed(entry) && kindById(draft.kind).counted;
  return { ...entryChanges(entry, draft), ...(names ? { orderId } : {}) };
}

/** The spreadsheet for tax time: every row, with where it counts. */
export function bookSheet(rows: BookRow[]): { header: string[]; rows: Array<Array<string | number>> } {
  const header = ['Date', 'Type', 'Who or where', 'Customer', 'Item', 'How many', 'Amount ($)', 'Value ($)', 'Description', 'Status', 'Notes', 'Reference', 'Crochet or leather', 'Leather part ($)', 'Counted under'];
  const under = (row: BookRow): string => {
    if (row.cancelled) return 'Not counted';
    if (row.category === 'donation') return 'Donations';
    if (row.category === 'cogs') return 'Bag costs';
    return isMoneyIn(row) ? 'Sales' : 'Other expenses';
  };
  const cells = rows.map((row) => {
    const amount = (row.cancelled ? 0 : row.amount).toFixed(2);
    return [
      row.date, entryKind(row), row.place, row.customer, row.item, row.quantity, amount, amount, row.description,
      row.cancelled ? `${row.status} (was ${dollars(row.amount)})` : row.status, row.notes, row.id,
      row.material ? MATERIAL_LABEL[row.material] : '', row.material ? materialPart(Number(amount), row.leatherShare, 'leather').toFixed(2) : '', under(row)
    ];
  });
  return { header, rows: cells };
}

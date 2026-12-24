/** What the books say about an order: where it was sold, to whom, and what its materials cost. Pure rules. */
import { customerLabel, customerRealName } from './customerName';
import { dollars } from './money';
import { normalizeOrderPayments } from './orderPayments';
import { isOrderFinished } from './orderStatus';
import { boardBagName } from './productionBoard';
import { CUSTOM_DEPOSIT } from './registerSale';
import { bagCount, bagNameFrom, leatherShare, lineNames, orderLines, orderMaterial, ownBagName, type MaterialFilter } from './saleMaterial';
import { howSold, orderDelivery, placeInWords, salePlace, tookItHome } from './salePlace';

export interface SaleInBooks {
  /** Only a sale at a market goes under Markets. */
  category: 'market' | 'sale';
  type: 'market_sale' | 'studio_sale' | 'bespoke_sale';
  /** The market, or how the order was sold or leaves the studio. */
  eventName: string;
  /** The name the customer gave, or "". */
  customerName: string;
  /** The same, in words that are never empty. */
  who: string;
  description: string;
  notes: string;
}

/** How the register took the money. Nothing is said when it wasn't kept. */
function takenBy(order: any): string {
  if (order?.origin === 'Remote_Invoice') return 'pay link';
  const tender = String(order?.tenderType || '').toLowerCase();
  if (tender === 'square_pos') return 'Square app';
  return tender === 'square_card' ? 'card' : tender.replace(/_+/g, ' ');
}

export function saleInBooks(order: any): SaleInBooks {
  const who = customerLabel(order);
  const customerName = customerRealName(order);
  const place = salePlace(order);
  const usual = orderDelivery(order) === 'pickup' ? 'Order (studio pickup)' : 'Order (shipped)';
  const how = takenBy(order);
  const register = `${order?.orderType === CUSTOM_DEPOSIT ? 'Custom order deposit' : 'Register sale'}${how ? ` (${how})` : ''}`;
  return {
    category: place === 'market' ? 'market' : 'sale',
    type: ({ market: 'market_sale', studio: 'studio_sale', online: 'bespoke_sale' } as const)[place],
    eventName: (place === 'market' && placeInWords(order)) || howSold(order) || usual,
    customerName,
    who,
    description:
      place === 'online'
        ? `Customer: ${who}${order?.variationName ? ` (${order.variationName})` : ''}${order?.yarnColorName ? `, color: ${order.yarnColorName}` : ''}`
        : [register, customerName].filter(Boolean).join(', '),
    notes: `Customer: ${who}${order?.customerEmail ? ` (${order.customerEmail})` : ''}, order #${order?.id || order?.orderId || ''}`
  };
}

/** A finished order can go back to Orders. One that is still being made is there already, and a bag that was taken home is gone. */
export function canWorkOnAgain(order: any): boolean {
  return isOrderFinished(order?.status) && !tookItHome(order);
}

/** What a donated bag was worth: what was noted for it, else the order's own price. One that says neither counts as $80, as it always has. */
export function donationValue(order: any): number {
  const [, noted = ''] = String(order?.notes || '').match(/fmv:\s*\$?([\d,.]+)/i) || [];
  return Number(order?.retailValue) || parseFloat(noted.replace(/,/g, '')) || normalizeOrderPayments(order).total || 80;
}

export type EntryKind = 'Donation' | 'Market fee' | 'Market sale' | 'Studio sale' | 'Sale' | 'Bag cost' | 'Expense' | 'Entry';

/** What an entry is called. It goes by how the entry is counted; the type only tells two of a kind apart. */
export function entryKind({ category, type }: { category?: string; type?: string }): EntryKind {
  switch (category) {
    case 'donation':
      return 'Donation';
    case 'market':
      return /fee|expense/i.test(type || '') ? 'Market fee' : 'Market sale';
    case 'sale':
      return /studio/i.test(type || '') ? 'Studio sale' : 'Sale';
    case 'cogs':
      return 'Bag cost';
    case 'expense':
      return 'Expense';
    default:
      return 'Entry';
  }
}

const NAME_FIELDS = ['bagName', 'recipeName'];

/** What was sold: "Ella B - Beige, 2 × Chelsea - Navy". `known` is the bag's name for an older order that only has a recipe's code. */
export function itemInBooks(order: any, known = ''): string {
  return boardBagName(order, bagNameFrom(order, NAME_FIELDS, known));
}

/** The bags a cost is for. A sale of both kinds has a cost for each. */
export function bagsInCost(order: any, only: MaterialFilter, known = ''): { name: string; quantity: number } {
  const listed = ownBagName(order, NAME_FIELDS) ? '' : lineNames(order, only);
  return { name: listed || itemInBooks(order, known), quantity: bagCount(order, only) };
}

/** An order's materials are counted once it is paid, on its way or with the customer. */
export function countsMaterials(order: any): boolean {
  const status = String(order?.status || '').toLowerCase();
  return isOrderFinished(status) || /completed|paid|shipped|pickup/.test(status);
}

interface MaterialsCost {
  cost: number;
  breakdown: string;
}

const cents = (value: number) => Math.round(value * 100) / 100;
const lower = (value: unknown) => String(value ?? '').toLowerCase().trim();

/** What the studio's own bags usually take, for a bag without a recipe. */
const USUAL_COSTS: Array<MaterialsCost & { name: string }> = [
  { name: 'chelsea', cost: 28.1, breakdown: 'Chelsea: 2.8 skeins yarn ($19.60) + hardware kit ($8.50)' },
  { name: 'sam', cost: 18.01, breakdown: 'Sam Clutch: 1.8 skeins yarn ($12.60) + hardware kit ($5.41)' },
  { name: 'ella', cost: 20, breakdown: 'Ella B: 2.0 skeins yarn ($14.00) + hardware kit ($6.00)' }
];

/** "Chelsea Mini - Red" is made from the Chelsea Mini recipe, not from Chelsea's. */
function recipeFor(bag: string, recipes: any[]): any {
  if (!bag) return undefined;
  const named = (recipes || []).map((recipe) => ({ recipe, name: lower(recipe?.name || recipe?.bagName) })).filter(({ name }) => name);
  const [closest] = named.filter(({ name }) => bag.includes(name)).sort((a, b) => b.name.length - a.name.length);
  return (closest || named.find(({ name }) => name.includes(bag)))?.recipe;
}

function bagCost(bag: string, price: number, recipes: any[]): MaterialsCost {
  const recipe = recipeFor(lower(bag), recipes);
  if (Number(recipe?.totalCOGS) > 0) return { cost: Number(recipe.totalCOGS), breakdown: `Materials cost from the ${recipe.name || recipe.bagName} recipe` };
  const usual = USUAL_COSTS.find(({ name }) => lower(bag).includes(name));
  if (usual) return usual;
  return price > 0 ? { cost: cents(price * 0.25), breakdown: 'Materials estimated at 25% of the price' } : { cost: 0, breakdown: 'No materials cost' };
}

/** A cost somebody typed in or recorded, or an estimate from the bags that were sold. */
export function materialsCost(order: any, recipes: any[] = []): MaterialsCost {
  const typed = order?.actualMaterialsCost;
  if (typed !== undefined && typed !== null && typed !== '' && Number(typed) >= 0) {
    return { cost: Number(typed), breakdown: `Entered real materials cost: ${dollars(Number(typed))}` };
  }
  const recorded = Number(order?.totalCOGS || order?.materialsCost || order?.cogs || 0);
  if (recorded > 0) return { cost: recorded, breakdown: `Recorded direct material cost: ${dollars(recorded)}` };

  // The estimates below are for yarn, so a leather bag has no cost until the real one is typed in.
  if (orderMaterial(order) === 'leather') return { cost: 0, breakdown: 'No materials cost entered' };

  const price = Number(order?.total || order?.customPrice || order?.totalAmount || order?.totalPrice || order?.retailPrice || 0) || 0;
  const own = ownBagName(order, ['bagName', 'recipeName', 'model']);
  const lines = orderLines(order);
  const crochet = orderLines(order, 'crochet').filter((line) => line.name);
  // A deposit pays for part of a bag, so its share of the materials goes by what was paid.
  if (order?.orderType === CUSTOM_DEPOSIT) return bagCost('', price, recipes);
  if (own || !crochet.length) return bagCost(own, price * (1 - leatherShare(order)), recipes);

  const listed = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const afterDiscount = listed > 0 ? price / listed : 1;
  const parts = crochet.map((line) => ({ quantity: line.quantity, each: bagCost(line.name, line.price * afterDiscount, recipes) }));
  return {
    cost: cents(parts.reduce((sum, { quantity, each }) => sum + each.cost * quantity, 0)),
    breakdown: parts.map(({ quantity, each }) => `${quantity > 1 ? `${quantity} × ` : ''}${each.breakdown}`).join('; ')
  };
}

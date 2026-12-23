/**
 * Tells leather sales from crochet ones in orders, the sales report and bookkeeping.
 * Everything sold before leather existed carries no mark, so an unmarked order is crochet.
 */

export type SaleMaterial = 'crochet' | 'leather';
export type OrderMaterial = SaleMaterial | 'mixed';
export type MaterialFilter = 'all' | SaleMaterial;

export const MATERIAL_LABEL: Record<OrderMaterial, string> = {
  crochet: 'Crochet',
  leather: 'Leather',
  mixed: 'Crochet and leather'
};

export const MATERIAL_FILTERS: Array<{ value: MaterialFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'crochet', label: 'Crochet' },
  { value: 'leather', label: 'Leather' }
];

interface OrderLine {
  id: string;
  name: string;
  quantity: number;
  price: number;
  leather: boolean;
}

/** The bags in an order, or only its crochet or leather ones. A register sale keeps them flat; a pay link keeps each one under `item`. */
export function orderLines(order: any, only: MaterialFilter = 'all'): OrderLine[] {
  if (!Array.isArray(order?.items)) return [];
  const lines: OrderLine[] = order.items.filter(Boolean).map((line: any) => {
    const bag = line.item && typeof line.item === 'object' ? line.item : line;
    return {
      id: String(bag.id || ''),
      name: String(bag.name || '').trim(),
      quantity: Math.max(1, Number(line.quantity) || 1),
      price: Math.max(0, Number(bag.retailPrice || bag.price) || 0),
      leather: bag.material === 'leather'
    };
  });
  return only === 'all' ? lines : lines.filter((line) => line.leather === (only === 'leather'));
}

/** How many bags an order is for. One, when it has no list. */
export function bagCount(order: any, only: MaterialFilter = 'all'): number {
  return orderLines(order, only).reduce((sum, line) => sum + line.quantity, 0) || 1;
}

const INTERNAL_CODE = /^(r|m)\d+|^recipe-|^mat_|^id_|^test-/;

/** A bag's name as the studio says it; "" for the code an older order may have instead. */
export function cleanBagName(raw: unknown): string {
  const name = String(raw || '')
    .replace(/^Custom Commission:\s*/i, '')
    .replace(/^The\s+/i, '')
    .trim();
  return INTERNAL_CODE.test(name) ? '' : name;
}

/** The bags on a register sale or a pay link: "Ella B - Beige, 2 × Chelsea - Navy". "" when an order lists none. */
export function lineNames(order: any, only: MaterialFilter = 'all'): string {
  return orderLines(order, only)
    .map((line) => ({ name: cleanBagName(line.name), quantity: line.quantity }))
    .filter((line) => line.name)
    .map((line) => (line.quantity > 1 ? `${line.quantity} × ${line.name}` : line.name))
    .join(', ');
}

/**
 * "Edit order" used to save this bag and this colour on every sale that had neither, which is every
 * register sale it was opened for. The sale's own list still says what was sold.
 */
export const hasMadeUpBag = (order: any): boolean =>
  order?.bagName === 'Sam Clutch' && order?.yarnColorName === 'Natural Linen' && lineNames(order) !== '';

/** The order's own name for its bag, from the first of `fields` that has one. "" on a register sale, which has a list instead. */
export function ownBagName(order: any, fields: string[]): string {
  return hasMadeUpBag(order) ? '' : fields.map((field) => cleanBagName(order?.[field])).find(Boolean) || '';
}

/** What was bought: the order's own name for it, or the bags on its list. */
export function bagNameFrom(order: any, fields: string[], otherwise: string): string {
  return ownBagName(order, fields) || lineNames(order) || otherwise;
}

/** Older register sales and donations hold one of these where the colour goes. */
const NOT_A_COLOUR = /^(as sold at market|donation)$/i;

export function bagColour(order: any): string {
  const colour = String(order?.yarnColorName || order?.selectedColor || order?.color || '').trim();
  return hasMadeUpBag(order) || NOT_A_COLOUR.test(colour) ? '' : colour;
}

/** How much of an order's money is leather, from 0 (none) to 1 (all). A discount is shared by price. */
export function leatherShare(order: any): number {
  const lines = orderLines(order);
  if (lines.some((line) => line.leather)) {
    const worth = (list: OrderLine[]) => list.reduce((sum, line) => sum + line.price * line.quantity, 0);
    const total = worth(lines);
    if (total > 0) return worth(lines.filter((line) => line.leather)) / total;
    return lines.filter((line) => line.leather).length / lines.length;
  }
  return order?.material === 'leather' ? 1 : 0;
}

export function orderMaterial(order: any): OrderMaterial {
  const share = leatherShare(order);
  if (share <= 0) return 'crochet';
  return share >= 1 ? 'leather' : 'mixed';
}

/** An order with both kinds shows under both filters. */
export function matchesMaterial(material: OrderMaterial, filter: MaterialFilter): boolean {
  return filter === 'all' || material === 'mixed' || material === filter;
}

/** The part of an amount that belongs to one kind. The two parts always add up to the whole amount. */
export function materialPart(amount: number, share: number, filter: MaterialFilter): number {
  if (filter === 'all') return amount;
  const leather = Math.round(amount * share * 100) / 100;
  return filter === 'leather' ? leather : Math.round((amount - leather) * 100) / 100;
}

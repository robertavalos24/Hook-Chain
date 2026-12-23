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

/** The bags in an order. A register sale keeps them flat; a pay link keeps each one under `item`. */
export function orderLines(order: any): OrderLine[] {
  if (!Array.isArray(order?.items)) return [];
  return order.items.filter(Boolean).map((line: any) => {
    const bag = line.item && typeof line.item === 'object' ? line.item : line;
    return {
      id: String(bag.id || ''),
      name: String(bag.name || '').trim(),
      quantity: Math.max(1, Number(line.quantity) || 1),
      price: Math.max(0, Number(bag.retailPrice || bag.price) || 0),
      leather: bag.material === 'leather'
    };
  });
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

/**
 * What a bag costs to make in a given yarn, and what is left of its price.
 *
 * The yarn amounts and hardware costs are the shop's working figures (bookkeeping uses the same
 * ones). The price is the shop's own, read from its bag styles: without one, no profit is shown.
 */

/** The two bags the estimate is worked out for: skeins of yarn and the cost of the hardware in one bag. */
const BAGS = [
  { shape: 'Sam Clutch', skeins: 1.8, hardware: 5.41 },
  { shape: 'Chelsea', skeins: 2.8, hardware: 8.5 },
] as const;

export interface YarnBagCost {
  shape: string;
  skeins: number;
  /** What the yarn in one bag costs. */
  yarn: number;
  hardware: number;
  /** Yarn and hardware together. */
  cost: number;
  /** The bag's price in this yarn, or null when the shop's styles have no price for it. */
  price: number | null;
  profit: number | null;
  /** The share of the price that is profit, 0 to 100. */
  margin: number | null;
}

/** An amount typed into a box: empty, text or below zero counts as $0. */
const amount = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** An amount as the shop writes a price: "$80", "$85.50". A loss keeps its minus sign in front. */
export function shortDollars(value: number): string {
  const size = Math.abs(value);
  return `${value < 0 ? '-' : ''}$${Number.isInteger(size) ? size : size.toFixed(2)}`;
}

const plainName = (name: unknown) => String(name ?? '').replace(/^the\s+/i, '').trim().toLowerCase();

/** The price the shop's own list has for a bag style, or null when it has none. */
export function stylePrice(styles: any[] | null | undefined, shape: string): number | null {
  const style = (styles || []).find((s) => s && plainName(s.name) === plainName(shape));
  const price = amount(style?.retailPrice);
  return price > 0 ? price : null;
}

/** The cost to make each bag in a yarn that costs `yarnCost` a skein and adds `extraCharge` to the price. */
export function yarnBagCosts(yarnCost: unknown, extraCharge: unknown, styles: any[] | null | undefined): YarnBagCost[] {
  return BAGS.map(({ shape, skeins, hardware }) => {
    const yarn = skeins * amount(yarnCost);
    const cost = yarn + hardware;
    const base = stylePrice(styles, shape);
    const price = base === null ? null : base + amount(extraCharge);
    const profit = price === null ? null : price - cost;
    const margin = price === null || profit === null ? null : (profit / price) * 100;
    return { shape, skeins, yarn, hardware, cost, price, profit, margin };
  });
}

import { normalizeOrderPayments } from "./orderPayments";
import { isDonationOrder } from "./studioReports";

/** Where the studio's sales were made, for the "Markets & pop-ups" screen. Pure rules. */

export type SalePlace = "market" | "studio" | "online";

export interface PlaceTotals {
  revenue: number;
  bags: number;
}

export interface BestPlace extends PlaceTotals {
  place: SalePlace;
  /** The market's name when a market sold the most; "" for the studio or the website. */
  name: string;
}

export interface SalesByPlace {
  /** Every sale rung up at a market. */
  markets: PlaceTotals;
  /** Sales rung up in person at the studio. */
  studio: PlaceTotals;
  /** Everything else: website and custom orders. */
  online: PlaceTotals;
  total: number;
  /** Whole percent of everything sold that came from markets. */
  marketShare: number;
  /** The single place that sold the most, or null when nothing has sold. */
  best: BestPlace | null;
  /** One market's sales, found by its id or its name. */
  forMarket: (market: any) => PlaceTotals;
}

const lower = (value: unknown) => String(value ?? "").trim().toLowerCase();
const cents = (value: number) => Math.round(value * 100) / 100;

/**
 * Where an order was sold. The register stores a place name on a studio sale too
 * ("Dallas Atelier Studio (In-Person)"), so a place name alone does not make a market sale.
 */
export function salePlace(order: any): SalePlace {
  const origin = String(order?.origin || "");
  const marketId = lower(order?.marketId);
  const marketName = lower(order?.marketName);
  if (origin === "Studio_In_Person" || marketId === "studio-in-person" || /studio.*in-?person/.test(marketName)) return "studio";
  if (origin === "Market_POS" || marketId || marketName) return "market";
  return "online";
}

function bagCount(order: any): number {
  if (!Array.isArray(order?.items) || order.items.length === 0) return 1;
  return order.items.reduce((sum: number, item: any) => sum + (Number(item?.quantity) || 1), 0);
}

/**
 * Adds up what was sold at markets, at the studio and everywhere else. A bag that was
 * given away is not a sale. `markets` is only used to name a market whose sales stored its id alone.
 */
export function summarizeSalesByPlace(orders: any[], markets: any[] = []): SalesByPlace {
  const totals: Record<SalePlace, PlaceTotals> = {
    market: { revenue: 0, bags: 0 },
    studio: { revenue: 0, bags: 0 },
    online: { revenue: 0, bags: 0 }
  };
  // Market sales grouped by the market's name, or by its id when the sale stored no name.
  const groups = new Map<string, PlaceTotals & { name: string }>();
  const groupOfId = new Map<string, string>();
  const marketList = Array.isArray(markets) ? markets : [];

  for (const order of Array.isArray(orders) ? orders : []) {
    if (!order || isDonationOrder(order)) continue;
    const place = salePlace(order);
    const revenue = normalizeOrderPayments(order).total;
    const bags = bagCount(order);
    totals[place].revenue += revenue;
    totals[place].bags += bags;
    if (place !== "market") continue;

    const idKey = lower(order.marketId);
    const nameKey = lower(order.marketName);
    const key = nameKey || (idKey ? `id:${idKey}` : "id:");
    if (idKey && !groupOfId.has(idKey)) groupOfId.set(idKey, key);
    const known = marketList.find((m) => lower(m?.id) === idKey && idKey);
    const group = groups.get(key) || { name: String(order.marketName || known?.name || "").trim(), revenue: 0, bags: 0 };
    group.revenue += revenue;
    group.bags += bags;
    groups.set(key, group);
  }

  for (const place of Object.keys(totals) as SalePlace[]) totals[place].revenue = cents(totals[place].revenue);
  const total = cents(totals.market.revenue + totals.studio.revenue + totals.online.revenue);

  let best: BestPlace | null = null;
  const consider = (candidate: BestPlace) => {
    if (candidate.revenue > 0 && (!best || candidate.revenue > best.revenue)) best = candidate;
  };
  consider({ place: "online", name: "", ...totals.online });
  consider({ place: "studio", name: "", ...totals.studio });
  for (const group of groups.values()) consider({ place: "market", name: group.name, revenue: cents(group.revenue), bags: group.bags });

  const forMarket = (market: any): PlaceTotals => {
    const idKey = lower(market?.id);
    const keys = new Set<string>();
    if (lower(market?.name)) keys.add(lower(market.name));
    if (idKey) {
      keys.add(`id:${idKey}`);
      const viaId = groupOfId.get(idKey);
      if (viaId) keys.add(viaId);
    }
    let found = false;
    const sum: PlaceTotals = { revenue: 0, bags: 0 };
    for (const key of keys) {
      const group = groups.get(key);
      if (!group) continue;
      found = true;
      sum.revenue += group.revenue;
      sum.bags += group.bags;
    }
    // No orders to count (older sales may no longer be loaded): use the totals kept on the market itself.
    if (!found) return { revenue: cents(Number(market?.grossRevenue) || 0), bags: Number(market?.bagsSold) || 0 };
    return { revenue: cents(sum.revenue), bags: sum.bags };
  };

  return {
    markets: totals.market,
    studio: totals.studio,
    online: totals.online,
    total,
    marketShare: total > 0 ? Math.round((totals.market.revenue / total) * 100) : 0,
    best,
    forMarket
  };
}

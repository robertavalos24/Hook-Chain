/**
 * What a custom order style and its sizes cost: what the studio typed for them. The shop's list, the checkout and the
 * studio's own pages all read it here, so the price a customer sees is the price they pay.
 */
import { amountOf } from './yarnPricing';

/**
 * These two were for sale before the prices typed in the studio counted in the shop. Until each is saved in the style
 * editor once (`ownPrices`), it keeps the prices customers know. A size that isn't named here costs what was typed.
 */
const BEFORE_OWN_PRICES: Record<string, { price: number; sizes: Record<string, number> }> = {
  'rec-sam-clutch-master': { price: 80, sizes: { 'Pouch (No Handle)': 80, Standard: 80 } },
  r1787629928760: { price: 80, sizes: { Chelsea: 80, 'Chelsea Double': 180, 'Chelsea Mini': 60 } }
};

/** "The Chelsea" is the Chelsea. */
export const withoutThe = (name: unknown): string => String(name ?? '').trim().replace(/^The\s+/i, '');

/** The one with this name, whatever its capitals. */
export const called = <T extends { name?: unknown }>(name: unknown, all: T[]): T | undefined =>
  all.find((one) => withoutThe(one.name).toLowerCase() === withoutThe(name).toLowerCase());

/** A style with the prices it has in the shop. One without a price costs 0; a size without one costs what the style does. */
export function asInShop<T extends Record<string, any>>(style: T) {
  const before = style.ownPrices ? undefined : BEFORE_OWN_PRICES[style.id];
  const retailPrice = before?.price ?? amountOf(style.retailPrice);
  // Older styles kept their sizes under another name
  const sizes: any[] = [style.yarnVariants, style.variants].find((list) => Array.isArray(list) && list.length) ?? [];
  const yarnVariants = sizes.filter(Boolean).map((size) => ({ ...size, retailPrice: before?.sizes[withoutThe(size.name)] ?? (amountOf(size.retailPrice) || retailPrice) }));
  return { ...style, retailPrice, yarnVariants, variants: [] };
}

/** The size customers start with. Older styles have their first size marked as well as the chosen one, so the last mark counts. */
export const firstChoice = <T extends { isDefault?: boolean }>(sizes: T[]): T | undefined => sizes.filter((size) => size.isDefault).pop() ?? sizes[0];

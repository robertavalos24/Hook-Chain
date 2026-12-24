/**
 * What a custom order style and its sizes cost: what the studio typed for them. The shop's list, the checkout and the
 * studio's own pages all read it here, so the price a customer sees is the price they pay.
 */
import { isItemPublished } from './publishedFilter';
import { amountOf } from './yarnPricing';

/**
 * These two were for sale before the prices typed in the studio counted in the shop. Until each is saved in the style
 * editor once (`ownPrices`), it keeps the prices customers know. A size that isn't named here costs what was typed.
 */
const BEFORE_OWN_PRICES: Record<string, { price: number; sizes: Record<string, number> }> = {
  'rec-sam-clutch-master': { price: 80, sizes: { 'Pouch (No Handle)': 80, Standard: 80 } },
  r1787629928760: { price: 80, sizes: { Chelsea: 80, 'Chelsea Double': 180, 'Chelsea Mini': 60 } }
};

/** Older styles kept their sizes under another name. */
const savedSizes = (style: Record<string, any>): any[] => [style.yarnVariants, style.variants].find((list) => Array.isArray(list) && list.length) ?? [];

/** "The Chelsea" is the Chelsea. */
export const withoutThe = (name: unknown): string => String(name ?? '').trim().replace(/^The\s+/i, '');

/** The one with this name, whatever its capitals. */
export const called = <T extends { name?: unknown }>(name: unknown, all: T[]): T | undefined =>
  all.find((one) => withoutThe(one.name).toLowerCase() === withoutThe(name).toLowerCase());

/** Handles and straps are kept among the styles, but they aren't bags. */
export const isHandleOnly = (name: unknown): boolean => /^(top|braided) handle$|strap only|handle only|i cord handle/i.test(String(name ?? '').trim());

/** Whether a size has a price of its own. One without costs what its style does, also when the style's price changes. */
export const hasOwnPrice = (style: Record<string, any>, size: { name?: unknown; retailPrice?: unknown }): boolean =>
  Boolean((!style.ownPrices && BEFORE_OWN_PRICES[style.id]?.sizes[withoutThe(size.name)]) || amountOf(savedSizes(style).find((each) => each?.name === size.name)?.retailPrice));

/** A style with the prices it has in the shop. One without a price costs 0; a size without one costs what the style does. */
export function asInShop<T extends Record<string, any>>(style: T) {
  const before = style.ownPrices ? undefined : BEFORE_OWN_PRICES[style.id];
  const retailPrice = before?.price ?? amountOf(style.retailPrice);
  const yarnVariants = savedSizes(style).filter(Boolean).map((size) => ({ ...size, retailPrice: before?.sizes[withoutThe(size.name)] ?? (amountOf(size.retailPrice) || retailPrice) }));
  return { ...style, retailPrice, yarnVariants, variants: [] };
}

/** Whether customers can order a style: it is shown, it is a bag, and it has a price. */
export const isInShop = (style: Record<string, any>): boolean =>
  isItemPublished(style) && Boolean(withoutThe(style.name)) && !isHandleOnly(style.name) && asInShop(style).retailPrice > 0;

const inOneLine = (value: unknown): string => String(value ?? '').replace(/\s+/g, ' ').trim();

/** What a size measures, when that isn't what its style does. */
export const ownMeasurements = (style: { dimensions?: unknown }, size: { dimensions?: unknown }): string =>
  inOneLine(size.dimensions) === inOneLine(style.dimensions) ? '' : inOneLine(size.dimensions);

/** What customers read about a style without a description. */
export const WITHOUT_DESCRIPTION = 'Sculpted by hand from premium T-shirt yarn in our Dallas atelier.';

/** A bag with its size: "Gold Tote (Small)", or just "Chelsea Mini" for a size that says it all. */
export const nameWithSize = (style: string, size?: string | null): string =>
  !size ? style : size.toLowerCase().includes(withoutThe(style).toLowerCase()) ? size : `${style} (${size})`;

/** The size customers start with. Older styles have their first size marked as well as the chosen one, so the last mark counts. */
export const firstChoice = <T extends { isDefault?: boolean }>(sizes: T[]): T | undefined => sizes.filter((size) => size.isDefault).pop() ?? sizes[0];

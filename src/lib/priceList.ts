/**
 * The price list of custom bags: what each style and size costs, and what each yarn colour and option adds to it.
 *
 * The prices stay where the shop keeps them, on the styles, the yarn and the order steps. This puts them on one page,
 * works out what a change on that page does to each record, and hands the same prices to "Quote a price".
 */
import { asInShop, called, firstChoice, hasOwnPrice, isHandleOnly, withoutThe } from './customStyles';
import { roundCurrency } from './orderPayments';
import type { PriceBuilderAddOn, PriceBuilderBagStyle, PriceBuilderConfig } from './priceBuilder';
import { isItemPublished } from './publishedFilter';
import { amountOf, isAlwaysIncludedYarn, isYarnColour, surchargeFields, yarnSurchargeFor } from './yarnPricing';

export type PriceKind = 'style' | 'size' | 'yarn' | 'option';

/** Which price it is: of a style, a yarn colour or an order step (`id`), and there of a size or an option (`part`). */
export interface PriceRow {
  kind: PriceKind;
  id: string;
  part?: string;
  name: string;
  /** Null for a style that has no price yet, and for a size that costs what its style does. */
  price: number | null;
}
export interface PricedStyle extends PriceRow {
  isLive: boolean;
  sizes: Array<PriceRow & { isLive: boolean; isFirst: boolean }>;
}
export interface PriceList {
  styles: PricedStyle[];
  yarns: Array<PriceRow & { hex: string; isIncluded: boolean }>;
  steps: Array<{ id: string; title: string; bags: string[]; isMulti: boolean; options: Array<PriceRow & { isAvailable: boolean }> }>;
}

const text = (value: unknown) => String(value ?? '').trim();
const plain = (value: unknown) => withoutThe(value).toLowerCase();
const optionId = (option: any) => text(option.id || option.name);
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

export function priceList(recipes: any[], materials: any[], orderSteps: any[]): PriceList {
  const styles = recipes
    .filter((recipe) => withoutThe(recipe?.name) && !isHandleOnly(recipe.name))
    .map((recipe): PricedStyle => {
      const { id, name, retailPrice, yarnVariants } = asInShop(recipe);
      const first = firstChoice(yarnVariants.filter(isItemPublished));
      return {
        kind: 'style', id: text(id), name: withoutThe(name), price: retailPrice || null,
        isLive: isItemPublished(recipe) && retailPrice > 0,
        sizes: yarnVariants.filter((size) => text(size.name)).map((size) => ({
          kind: 'size', id: text(id), part: text(size.name), name: withoutThe(size.name),
          price: hasOwnPrice(recipe, size) ? size.retailPrice : null, isLive: isItemPublished(size), isFirst: size === first,
        })),
      };
    });
  const yarns = materials.filter(isYarnColour).map((yarn) => ({
    kind: 'yarn' as const, id: text(yarn.id), name: text(yarn.name), price: yarnSurchargeFor(yarn), hex: text(yarn.hex), isIncluded: isAlwaysIncludedYarn(yarn.name),
  }));
  const steps = [...orderSteps]
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
    .map((step) => ({
      id: text(step.id),
      title: text(step.title),
      bags: (step.targetBags?.length ? step.targetBags : [step.targetBag || 'all']).map(String).filter((bag: string) => bag !== 'all'),
      isMulti: step.selectionType === 'multi',
      options: (step.options ?? []).filter(Boolean).map((option: any) => ({
        kind: 'option' as const, id: text(step.id), part: optionId(option), name: text(option.name), price: amountOf(option.surcharge), isAvailable: option.isActive !== false,
      })),
    }));
  return { styles: styles.sort((a, b) => Number(b.isLive) - Number(a.isLive) || byName(a, b)), yarns: yarns.sort(byName), steps };
}

// ---------- Changing prices ----------

export interface PriceChange {
  kind: PriceKind;
  id: string;
  part?: string;
  /** What the page showed before, so that a price somebody else changed meanwhile isn't written over. */
  was: number | null;
  now: number | null;
}

/** Where each kind of price is kept. */
export const PLACE: Record<PriceKind, 'recipes' | 'materials' | 'commissionSteps'> = { style: 'recipes', size: 'recipes', yarn: 'materials', option: 'commissionSteps' };

export const HIGHEST_PRICE = 10_000;

/** Why a price can't be used the way it is typed. '' when it can. Empty means "as the style" for a size, and nothing extra for yarn and options. */
export function priceProblem(kind: PriceKind, typed: string): string {
  if (!typed.trim()) return kind === 'style' ? 'needs a price' : '';
  const amount = Number(typed);
  if (!Number.isFinite(amount) || amount < 0) return 'needs a price in dollars, such as 80 or 12.50';
  if (amount > HIGHEST_PRICE) return 'is more than $10,000. Check the price';
  return amount === 0 && (kind === 'style' || kind === 'size') ? 'needs a price above $0' : '';
}

/** What a box holds, as a price. */
export const typedPrice = (kind: PriceKind, typed: string): number | null =>
  typed.trim() ? roundCurrency(Number(typed)) : kind === 'yarn' || kind === 'option' ? 0 : null;

/** The changes that a request holds, or null when something in it is no price change. */
export function readPriceChanges(sent: unknown): PriceChange[] | null {
  if (!Array.isArray(sent) || !sent.length || sent.length > 500) return null;
  const isPrice = (value: unknown) => value === null || typeof value === 'number';
  const fits = (each: any) =>
    Object.keys(PLACE).includes(each?.kind) && Boolean(text(each.id)) && isPrice(each.was) && isPrice(each.now) &&
    (each.kind !== 'size' && each.kind !== 'option' ? true : Boolean(text(each.part))) &&
    (each.kind === 'yarn' || each.kind === 'option' ? each.now !== null : true) &&
    !priceProblem(each.kind, String(each.now ?? ''));
  return sent.every(fits)
    ? sent.map(({ kind, id, part, was, now }) => ({ kind, id: text(id), part: text(part), was, now: now === null ? null : roundCurrency(now) }))
    : null;
}

/** Why a change can't be made to what is saved. */
export type NotRepriced = { gone: string } | { changedMeanwhile: string };

/**
 * What to save on a record for its new prices. Nothing else about it changes. The same change twice is the same as
 * once, because a page that got no answer sends it again.
 */
export function repriced(record: any, changes: PriceChange[]): Record<string, unknown> | NotRepriced {
  const isStyle = PLACE[changes[0].kind] === 'recipes';
  const shown = isStyle ? asInShop(record) : record;
  let retailPrice: number | null = isStyle ? shown.retailPrice || null : null;
  let surcharge = yarnSurchargeFor(record);
  // A size without a price of its own goes on without one, so that it follows its style
  const sizes: any[] = isStyle
    ? shown.yarnVariants.map((size: any) => {
        const { retailPrice: _, ...rest } = size;
        return hasOwnPrice(record, size) ? size : rest;
      })
    : [];
  const options: any[] = (record.options ?? []).map((option: any) => ({ ...option }));

  for (const { kind, part, was, now } of changes) {
    const place = kind === 'size' ? called(part, sizes) : kind === 'option' ? options.find((option) => optionId(option) === part) : record;
    if (!place) return { gone: part ?? '' };
    const saved = kind === 'style' ? retailPrice : kind === 'size' ? place.retailPrice ?? null : kind === 'yarn' ? surcharge : amountOf(place.surcharge);
    if (saved === now) continue;
    if (saved !== was) return { changedMeanwhile: withoutThe(place.name) };
    if (kind === 'style') retailPrice = now;
    else if (kind === 'yarn') surcharge = now ?? 0;
    else if (kind === 'option') place.surcharge = now;
    else if (now === null) delete place.retailPrice;
    else place.retailPrice = now;
  }
  // `ownPrices`: from now on the prices saved here are the shop's
  if (isStyle) return { retailPrice, yarnVariants: sizes, variants: [], ownPrices: true };
  return changes[0].kind === 'yarn' ? surchargeFields(surcharge) : { options };
}

// ---------- The same prices in "Quote a price" ----------

interface ShopPrice {
  key: string;
  name: string;
  price: number;
}

/** The bags customers can order, each size by itself. */
function shopBags(list: PriceList): ShopPrice[] {
  return list.styles.filter((style) => style.isLive).flatMap((style) => {
    const sizes = style.sizes.filter((size) => size.isLive);
    if (!sizes.length) return [{ key: style.id, name: style.name, price: style.price! }];
    return sizes.map((size) => ({
      key: `${style.id}_${size.part}`,
      name: plain(size.name).includes(plain(style.name)) ? size.name : `${style.name}, ${size.name}`,
      price: size.price ?? style.price!,
    }));
  });
}

/** What a quote's style costs in the shop. A style by its own name costs what the size customers start with does. */
function shopPriceOf(name: string, list: PriceList, bags: ShopPrice[]): number | undefined {
  const bag = bags.find((each) => plain(each.name) === plain(name));
  if (bag) return bag.price;
  const style = list.styles.find((each) => each.isLive && plain(each.name) === plain(name));
  return style && (style.sizes.find((size) => size.isFirst)?.price ?? style.price!);
}

/** The options that cost extra. Two with one name and another price are told apart by their step. */
function shopOptions(list: PriceList): ShopPrice[] {
  const all = list.steps.flatMap((step) => step.options.map((option) => ({ ...option, step: step.title })));
  const options: ShopPrice[] = [];
  for (const option of all) {
    const twins = all.filter((each) => plain(each.name) === plain(option.name));
    const name = twins.some((twin) => twin.price !== option.price) ? `${option.name} (${option.step})` : option.name;
    if (!options.some((each) => plain(each.name) === plain(name))) options.push({ key: `${option.id}_${option.part}`, name, price: option.price! });
  }
  return options;
}

const once = <T extends { name: string }>(all: T[]): T[] => all.filter((one, i) => all.findIndex((each) => plain(each.name) === plain(one.name)) === i);

/** The quote settings with the shop's prices in them. Hours, fees and what is only for quotes stay as they were typed. */
export function withShopPrices(config: PriceBuilderConfig, list: PriceList): PriceBuilderConfig {
  const bags = shopBags(list);
  const bagStyles = config.bagStyles.flatMap((style): PriceBuilderBagStyle[] => {
    const price = shopPriceOf(style.name, list, bags);
    if (price !== undefined) return [{ ...style, basePrice: price, fromShop: true }];
    return style.fromShop ? [] : [style]; // it left the shop
  });
  const newBags = bags.map(({ key, name, price }) => ({
    id: `shop_${key}`, name, basePrice: price, fromShop: true,
    estimatedHours: config.bagStyles.find((style) => plain(name).startsWith(`${plain(style.name)}, `))?.estimatedHours ?? null,
  }));

  const options = shopOptions(list);
  const addOns = config.addOns.flatMap((addOn): PriceBuilderAddOn[] => {
    const option = options.find((each) => plain(each.name) === plain(addOn.name));
    if (option) return [{ ...addOn, price: option.price, type: 'flat', pricingType: 'flat', fromShop: true }];
    return addOn.fromShop ? [] : [addOn];
  });
  const newAddOns = options.filter((option) => option.price > 0).map(({ key, name, price }) => ({
    id: `shop_${key}`, name, price, type: 'flat' as const, pricingType: 'flat' as const, estimatedHours: null, fromShop: true,
  }));

  return {
    ...config,
    bagStyles: once([...bagStyles, ...newBags]),
    addOns: once([...addOns, ...newAddOns]),
    yarns: list.yarns.map(({ name, price }) => ({ name, surcharge: price ?? 0 })),
  };
}

export interface QuoteDifference {
  name: string;
  /** What quotes use now. Null when no price is set. */
  was: number | null;
  isPercent: boolean;
  now: number;
}

/** What changes in "Quote a price" when it starts to use the shop's prices. */
export function quoteDifferences(config: PriceBuilderConfig, list: PriceList): QuoteDifference[] {
  const next = withShopPrices(config, list);
  const styles = config.bagStyles.map((style) => ({ name: style.name, was: style.basePrice, isPercent: false, now: next.bagStyles.find((each) => each.id === style.id && each.fromShop)?.basePrice }));
  const addOns = config.addOns.map((addOn) => ({ name: addOn.name, was: addOn.price, isPercent: addOn.type === 'percent', now: next.addOns.find((each) => each.id === addOn.id && each.fromShop)?.price }));
  return [...styles, ...addOns].filter((each): each is QuoteDifference => typeof each.now === 'number' && (each.isPercent || each.was !== each.now));
}

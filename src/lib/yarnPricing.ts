/**
 * One rule for what a yarn colour adds to a custom bag's price.
 * The colour list on the site, the builder's price breakdown and the server's
 * checkout total all use it, so the price a customer sees is the price they pay.
 */

export interface YarnPriceFields {
  name?: unknown;
  surcharge?: unknown;
  retailSurcharge?: unknown;
  premiumSurcharge?: unknown;
  isPremium?: unknown;
}

/** Beige is the studio's standard yarn: always included, whatever is saved on the material. */
export function isAlwaysIncludedYarn(name: unknown): boolean {
  return String(name || '').toLowerCase().includes('beige');
}

/** A yarn colour customers can pick for a custom bag: no hardware, and no bag that is filed under yarn. */
export function isYarnColour(item: any): boolean {
  const name = String(item?.name || '').trim().toLowerCase();
  const isYarn = String(item?.category || '').toLowerCase() === 'yarn' || String(item?.yarnType || '').toLowerCase().includes('yarn');
  return isYarn && !name.startsWith('chelsea -') && !name.startsWith('sam -') && !name.includes('ready-made');
}

/** An amount in dollars, to the cent. Empty, text or below zero counts as $0. */
export function amountOf(amount: unknown): number {
  const n = Number(amount);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}

/**
 * The extra charge saved on a material, before the rule that Beige is always included.
 * It has been kept under three names over time; the first one that holds an amount counts.
 */
export function savedSurcharge(material: YarnPriceFields | null | undefined): number {
  if (!material) return 0;
  return amountOf(material.surcharge || material.retailSurcharge || material.premiumSurcharge);
}

/**
 * How the admin's forms save an extra charge: the same amount under all three names, so the
 * amount typed is the amount customers pay, whichever name is read.
 */
export function surchargeFields(amount: unknown): { surcharge: number; retailSurcharge: number; premiumSurcharge: number } {
  const charge = amountOf(amount);
  return { surcharge: charge, retailSurcharge: charge, premiumSurcharge: charge };
}

/** Dollars this yarn adds to the bag (0 when included). */
export function yarnSurchargeFor(yarn: YarnPriceFields | null | undefined): number {
  if (!yarn || isAlwaysIncludedYarn(yarn.name)) return 0;
  return savedSurcharge(yarn);
}

/** True when the yarn costs extra. */
export function isExtraCostYarn(yarn: YarnPriceFields | null | undefined): boolean {
  if (!yarn || isAlwaysIncludedYarn(yarn.name)) return false;
  return Boolean(yarn.isPremium) || yarnSurchargeFor(yarn) > 0;
}

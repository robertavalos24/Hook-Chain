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

/** Dollars this yarn adds to the bag (0 when included). */
export function yarnSurchargeFor(yarn: YarnPriceFields | null | undefined): number {
  if (!yarn || isAlwaysIncludedYarn(yarn.name)) return 0;
  const raw = Number(yarn.surcharge || yarn.retailSurcharge || yarn.premiumSurcharge) || 0;
  return raw > 0 ? Math.round(raw * 100) / 100 : 0;
}

/** True when the yarn costs extra. */
export function isExtraCostYarn(yarn: YarnPriceFields | null | undefined): boolean {
  if (!yarn || isAlwaysIncludedYarn(yarn.name)) return false;
  return Boolean(yarn.isPremium) || yarnSurchargeFor(yarn) > 0;
}

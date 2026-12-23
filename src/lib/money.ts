/** Amounts as the studio reads them, written the same way on every admin screen. */

function inCents(amount: unknown): number {
  const n = Number(amount);
  // Rounded first, so a sliver under nothing isn't written as "-$0.00".
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

function written(value: number, decimals: number): string {
  const digits = Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: 2 });
  return `${value < 0 ? '-' : ''}$${digits}`;
}

/** $1,234.50 */
export function dollars(amount: unknown): string {
  return written(inCents(amount), 2);
}

/** $1,234, or $107.50 when there are cents: for narrow cards and lists. */
export function shortDollars(amount: unknown): string {
  const value = inCents(amount);
  return written(value, Number.isInteger(value) ? 0 : 2);
}

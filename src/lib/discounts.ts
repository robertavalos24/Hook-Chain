/**
 * Discount codes. The studio creates them in the admin; customers enter one at checkout.
 * The server always re-checks the code and works out the amount itself before charging.
 * Discounts come off the bag price only (not the gift wrap), and never below $0.
 */

export type DiscountKind = 'ready' | 'custom';

export interface DiscountCode {
  code: string;
  type: 'percent' | 'amount';
  value: number;
  /** Which checkouts it works on */
  appliesTo: 'all' | DiscountKind;
  /** Bag price it must reach, in dollars (0 = none) */
  minSubtotal?: number;
  /** Total times it can be used (0 or empty = no limit) */
  maxUses?: number;
  uses?: number;
  /** Last day it works, "YYYY-MM-DD" (empty = no end) */
  expiresOn?: string;
  active: boolean;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DiscountResult {
  ok: boolean;
  amountOff: number;
  label: string;
  /** Why it can't be used, in plain words (when ok is false) */
  reason?: string;
}

/** Codes are letters, numbers and dashes, 3 to 24 long, stored in capitals. */
export function normalizeDiscountCode(raw: unknown): string {
  return String(raw ?? '').toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9-]/g, '').slice(0, 24);
}

export function isValidDiscountCode(code: string): boolean {
  return /^[A-Z0-9-]{3,24}$/.test(code);
}

export function discountLabel(d: Pick<DiscountCode, 'type' | 'value'>): string {
  const v = Number(d.value) || 0;
  return d.type === 'percent' ? `${Math.round(v * 100) / 100}% off` : `$${v % 1 === 0 ? v.toFixed(0) : v.toFixed(2)} off`;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Cleans what the admin typed into a code that can be saved. */
export function cleanDiscountInput(raw: any): DiscountCode | { error: string } {
  const code = normalizeDiscountCode(raw?.code);
  if (!isValidDiscountCode(code)) return { error: 'Use 3 to 24 letters, numbers or dashes for the code.' };
  const type = raw?.type === 'amount' ? 'amount' : 'percent';
  const value = round2(Number(raw?.value));
  if (!(value > 0)) return { error: 'Enter how much it takes off.' };
  if (type === 'percent' && value > 100) return { error: 'A percentage can’t be more than 100.' };
  const appliesTo = raw?.appliesTo === 'ready' || raw?.appliesTo === 'custom' ? raw.appliesTo : 'all';
  const expires = String(raw?.expiresOn || '').trim();
  if (expires && !/^\d{4}-\d{2}-\d{2}$/.test(expires)) return { error: 'Pick a valid last day, or leave it empty.' };
  return {
    code,
    type,
    value,
    appliesTo,
    minSubtotal: Math.max(0, round2(Number(raw?.minSubtotal) || 0)),
    maxUses: Math.max(0, Math.floor(Number(raw?.maxUses) || 0)),
    uses: Math.max(0, Math.floor(Number(raw?.uses) || 0)),
    expiresOn: expires,
    active: raw?.active !== false,
    note: String(raw?.note || '').trim().slice(0, 140)
  };
}

/** Whether a code can be used on this checkout, and how much it takes off. */
export function evaluateDiscount(
  d: DiscountCode | null | undefined,
  ctx: { kind: DiscountKind; subtotal: number; today: string }
): DiscountResult {
  if (!d) return { ok: false, amountOff: 0, label: '', reason: 'That code isn’t valid. Check the spelling.' };
  const label = discountLabel(d);
  const fail = (reason: string): DiscountResult => ({ ok: false, amountOff: 0, label, reason });
  if (!d.active) return fail('That code isn’t active.');
  if (d.expiresOn && ctx.today > d.expiresOn) return fail('That code has expired.');
  if (d.maxUses && (d.uses || 0) >= d.maxUses) return fail('That code has been used up.');
  if (d.appliesTo !== 'all' && d.appliesTo !== ctx.kind) {
    return fail(d.appliesTo === 'ready' ? 'That code works on ready-made bags only.' : 'That code works on custom orders only.');
  }
  const subtotal = Math.max(0, Number(ctx.subtotal) || 0);
  if (d.minSubtotal && subtotal < d.minSubtotal) return fail(`That code needs a bag of $${d.minSubtotal.toFixed(0)} or more.`);
  const raw = d.type === 'percent' ? (subtotal * d.value) / 100 : d.value;
  const amountOff = round2(Math.min(subtotal, Math.max(0, raw)));
  if (!(amountOff > 0)) return fail('That code doesn’t take anything off this order.');
  return { ok: true, amountOff, label };
}

/** Today's date in Dallas, "YYYY-MM-DD" (codes end at the end of their last day there). */
export function discountToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

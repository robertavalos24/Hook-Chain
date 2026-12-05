/** A one-of-a-kind bag stays in stock while a payment session is open. */
export const CHECKOUT_HOLD_MS = 15 * 60 * 1000;

export interface CheckoutHold {
  active: boolean;
  sessionId: string;
  expiresAt: string;
  createdAt: string;
  squarePaymentLinkId?: string;
  squareOrderId?: string;
  source?: string;
}

export function readCheckoutHold(record: any): CheckoutHold | null {
  const hold = record?.checkoutHold;
  if (!hold || typeof hold !== "object") return null;
  if (!hold.sessionId || !hold.expiresAt) return null;
  return hold as CheckoutHold;
}

export function isCheckoutHoldActive(record: any, now = Date.now()): boolean {
  const hold = readCheckoutHold(record);
  if (!hold || hold.active === false) return false;
  const expires = Date.parse(hold.expiresAt);
  return Number.isFinite(expires) && expires > now;
}

export function isCheckoutHoldExpired(record: any, now = Date.now()): boolean {
  const hold = readCheckoutHold(record);
  if (!hold) return false;
  const expires = Date.parse(hold.expiresAt);
  return !Number.isFinite(expires) || expires <= now;
}

export function checkoutHoldExpiryIso(now = Date.now()): string {
  return new Date(now + CHECKOUT_HOLD_MS).toISOString();
}

export const CHECKOUT_HOLD_MESSAGE =
  "This piece is on hold while another patron finishes checkout. If they don’t complete payment, it opens again in about 15 minutes.";

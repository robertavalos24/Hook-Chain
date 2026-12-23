/**
 * Leather bags put on hold for a customer who pays half up front through a link. The bag stays on hold
 * until the studio ends the hold or the rest is paid. Shared by the server, the emails and the admin.
 */
import { normalizeOrderPayments } from './orderPayments';
import { preorderAmounts } from './preorders';

/** The number of a hold, and of the order it becomes once the deposit is paid. */
export const HOLD_ORDER_PREFIX = 'hold_';

/** Half now, half later. The same split as a preorder. */
export const holdAmounts = preorderAmounts;

/** What the admin shows on a held bag. */
export interface HoldDeposit {
  id: string;
  customerName: string;
  customerEmail: string;
  bagName: string;
  /** The bag's price when the link was made. */
  total: number;
  deposit: number;
  balance: number;
  url: string;
  status: 'sent' | 'paid' | 'cancelled';
  /** When the email with the link last went out; empty when it never did. */
  emailedAt?: string;
  paidAt?: string;
}

/** Its deposit is paid and the rest isn't, so the bag stays in the studio. */
export function isHeldOwing(order: any): boolean {
  return order?.heldBag === true && normalizeOrderPayments(order).balanceDue > 0.009;
}

export type HoldRequest = { ok: true; name: string; email: string } | { ok: false; error: string };

/** Who the bag is held for. An email is optional: the link can also be copied into a text message. */
export function readHoldRequest(body: any): HoldRequest {
  const line = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const name = line(body?.name, 80);
  const email = line(body?.email, 200).toLowerCase();
  if (!name) return { ok: false, error: 'Add the customer’s name.' };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, error: 'That email address doesn’t look right. Please check it.' };
  return { ok: true, name, email };
}

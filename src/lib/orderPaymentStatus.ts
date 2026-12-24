/**
 * What a payment does to an order's status.
 *
 * A status says two different things in this shop: how far the money is ("Placed", "Deposit Paid",
 * "Paid In Full") and how far the bag is ("Crocheting", "On hold", "Ready for pickup", "Shipped"...).
 * A payment only moves the money part. Once the studio has moved the bag on, a payment changes
 * nothing, so recording the balance never sends an order back to the start.
 */
import { boardColumnFor } from './productionBoard';

export type PaymentState = 'unpaid' | 'deposit_paid' | 'paid_in_full';

/** How the studio reads how far the money is. */
export const paymentStatusLabel = (paid: PaymentState | string): string =>
  paid === 'paid_in_full' ? 'Paid in full' : paid === 'deposit_paid' ? 'Deposit paid' : 'Unpaid';

/** The statuses a part payment may rename. "Reserved" is not one: a deposit leaves a reserved bag reserved. */
const NEW_WITH_DEPOSIT = new Set(['placed', 'pending_payment', 'unpaid', 'paid in full', 'deposit paid']);

/** True once the studio has moved the order on by hand: crocheting, on hold, ready, sent or finished. */
function hasMovedOn(status: string): boolean {
  return status === 'delayed' || status === 'on hold' || boardColumnFor({ status }) !== 'pending';
}

/**
 * The status an order should have once its payments add up to `paid`.
 * `customerHasIt`: sold over the counter, so paying was all that was left to do.
 */
export function statusAfterPayment(status: unknown, paid: PaymentState | string, customerHasIt = false): string {
  const current = String(status || '');
  const low = current.toLowerCase().trim();
  if (hasMovedOn(low)) return current;
  if (paid === 'paid_in_full') return customerHasIt ? 'Paid & Complete' : 'Paid In Full';
  if (paid === 'deposit_paid') return NEW_WITH_DEPOSIT.has(low) ? 'Deposit Paid' : current;
  return low === 'deposit paid' || low === 'paid in full' ? 'Placed' : current;
}

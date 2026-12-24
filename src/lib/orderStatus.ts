/**
 * When an order is finished. "Paid & Complete" means the bag has been delivered
 * or picked up, so it counts the same as "Picked Up" or "Delivered".
 * "Paid In Full" only means paid: the bag may not be made yet.
 */
const FINISHED = new Set(['paid & complete', 'completed', 'complete', 'fulfilled', 'unpaid & complete', 'picked up', 'delivered']);

export function isOrderFinished(status: unknown): boolean {
  return FINISHED.has(String(status || '').toLowerCase().trim());
}

/** Whether an order says where it was sold, or that somebody paid for it. What was worked out from its status later is no payment. */
const wasSold = (order: any): boolean =>
  Boolean(order.origin || order.paymentId || order.squarePaymentId) ||
  !['', 'manual_studio'].includes(order.source || '') ||
  (order.payments || []).some((payment: any) => payment?.note !== 'migrated');

/** An order that is only the note of a bag that was given away. A customer's own order that was given away in the end is not. */
export const isDonationNote = (order: any): boolean => order?.customerContact === 'Donation' || /^donation$/i.test(String(order?.orderType || ''));

/**
 * A donated bag is kept with the orders for the books, but nothing was sold. The studio marks it as one. Older ones only
 * say so in their notes or their name, which counts when the order is finished and nobody paid for it: anywhere else the
 * word can be the customer's own.
 */
export function isDonatedBag(order: any): boolean {
  if (!order) return false;
  if (order.isDonation === true || isDonationNote(order)) return true;
  if (/donat/i.test([order.status, order.orderType, order.tenderType, order.source].join(' '))) return true;
  return isOrderFinished(order.status) && !wasSold(order) && /donation|tax write-off/i.test([order.notes, order.customerName].join(' '));
}

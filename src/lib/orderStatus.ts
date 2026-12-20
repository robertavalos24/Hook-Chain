/**
 * When an order is finished. "Paid & Complete" means the bag has been delivered
 * or picked up, so it counts the same as "Picked Up" or "Delivered".
 * "Paid In Full" only means paid: the bag may not be made yet.
 */
const FINISHED = new Set(['paid & complete', 'completed', 'complete', 'fulfilled', 'unpaid & complete', 'picked up', 'delivered']);

export function isOrderFinished(status: unknown): boolean {
  return FINISHED.has(String(status || '').toLowerCase().trim());
}

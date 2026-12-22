/**
 * When a saved order means the customer should be told: "it's on its way" (shipped, with a
 * tracking number) or "ready for pickup".
 *
 * The email goes out with the save that earned it: pressing "Ready for pickup", saving a tracking
 * number, or adding the customer's email address afterwards. Any other edit to an order that was
 * already at that point emails nobody.
 */
export type StatusEmailKind = 'shipped' | 'pickup';

/** The email address an order has on file, or "" when there is none to write to. */
export function customerEmailOnFile(order: any): string {
  const email = String(order?.customerEmail || (String(order?.customerContact || '').includes('@') ? order.customerContact : '') || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : '';
}

/** The email this order calls for as it stands, if any. */
export function statusEmailKind(order: any): StatusEmailKind | null {
  if (!order || !customerEmailOnFile(order)) return null;
  const status = String(order.status || '').toLowerCase().trim();
  const pickup = String(order.deliveryMethod || '').toLowerCase() === 'pickup';
  if (!pickup && status === 'shipped' && String(order.trackingNumber || '').trim()) return 'shipped';
  if (pickup && (status === 'pickup' || status === 'ready for pickup')) return 'pickup';
  return null;
}

/** The email to send after a save: only the one this save made due. */
export function statusEmailAfterSave(before: any, after: any): StatusEmailKind | null {
  const kind = statusEmailKind(after);
  return kind && statusEmailKind(before) !== kind ? kind : null;
}

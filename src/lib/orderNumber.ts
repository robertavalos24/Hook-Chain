/** Short, readable order number: the order's own number, or the last part of its id ("AB12C"). */
export function displayOrderNumber(order: { id?: unknown; orderId?: unknown; orderNumber?: unknown }): string {
  if (order.orderNumber) return String(order.orderNumber).toUpperCase();
  const id = String(order.id || order.orderId || '');
  const tail = id.split(/[_-]/).filter(Boolean).pop() || id;
  const clean = (/^[a-z0-9]{4,8}$/i.test(tail) ? tail : id.replace(/[^a-z0-9]/gi, '').slice(-6)).toUpperCase();
  return clean || 'ORDER';
}

/** How the number of an order paid for on the website starts, by what is bought. */
const STARTS = { ready: 'boutique_', again: 'comm_remake_', custom: 'comm_', leather: 'leather_', preorder: 'preorder_' };
export type WebsiteOrder = keyof typeof STARTS;

/** The number of a new order. The page makes it, so an order that has to be sent again is known by it. */
export const newOrderNumber = (kind: WebsiteOrder): string => `${STARTS[kind]}${Date.now()}_${Math.random().toString(36).slice(2, 7).padEnd(5, '0')}`;

/** Whether this is a number of that kind. */
export const isOrderNumber = (kind: WebsiteOrder, id: unknown): id is string =>
  typeof id === 'string' && new RegExp(`^${STARTS[kind]}\\d{13}_[a-z0-9]{1,8}$`).test(id);

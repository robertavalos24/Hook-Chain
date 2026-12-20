/** Short, readable order number: the order's own number, or the last part of its id ("AB12C"). */
export function displayOrderNumber(order: { id?: unknown; orderId?: unknown; orderNumber?: unknown }): string {
  if (order.orderNumber) return String(order.orderNumber).toUpperCase();
  const id = String(order.id || order.orderId || '');
  const tail = id.split(/[_-]/).filter(Boolean).pop() || id;
  const clean = (/^[a-z0-9]{4,8}$/i.test(tail) ? tail : id.replace(/[^a-z0-9]/gi, '').slice(-6)).toUpperCase();
  return clean || 'ORDER';
}

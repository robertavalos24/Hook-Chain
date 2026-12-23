/** Which entries in the books belong to an order: they go with it when it is deleted. */

/** The names an order's own entries are kept under: its sale and what it cost to make. */
export function entryIdsOfOrder(orderId: string): string[] {
  return ["", "order_sale_", "order_cogs_", "cogs_", "cogs_leather_"].map((kind) => kind + orderId);
}

/** Older entries only name their order in the text. "Order #12" is not order 1. */
function mentionsOrder(text: unknown, orderId: string): boolean {
  return String(text ?? "").split(`Order #${orderId}`).slice(1).some((after) => !/^[\w-]/.test(after));
}

/** `linkedIds` are the entries that the order itself points to. */
export function isEntryOfOrder(entry: any, orderId: string, linkedIds: string[] = []): boolean {
  if (!entry || !orderId) return false;
  const id = String(entry.id ?? "");
  return (
    entryIdsOfOrder(orderId).includes(id) ||
    linkedIds.includes(id) ||
    [entry.orderId, entry.referenceOrderId].some((of) => String(of ?? "") === orderId) ||
    [entry.description, entry.notes].some((text) => mentionsOrder(text, orderId))
  );
}

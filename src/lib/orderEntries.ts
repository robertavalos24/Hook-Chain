/** Which entries in the books belong to an order: they go with it when it is deleted. */
import { bookCategory, isMoneyOut } from "./bookEntry";
import { dayOf, placedTime } from "./dallasDay";
import { isDonationNote } from "./orderStatus";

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

/**
 * The first entries and their orders were put down apart from each other, and neither names the other: a sale in the same
 * second, a donation a moment later. They are told by what they were worth, and by that second or the bag and the day.
 */
export function putDownTogether(order: any, entry: any): boolean {
  if (entry.orderId || order.bookkeepingId || isMoneyOut({ category: bookCategory(entry), type: entry.type })) return false;
  if ((Number(order.retailValue) || Number(order.totalPrice) || 0) !== (Number(entry.retailValue || entry.amount) || 0)) return false;
  const second = ({ createdAt }: any) => String(createdAt || "").slice(0, 19);
  if (second(order) && second(order) === second(entry)) return true;
  const [bag, ...others] = order.items || [];
  return isDonationNote(order) && bookCategory(entry) === "donation" && Boolean(bag?.id) && !others.length && entry.selectedBagId === bag.id && dayOf(entry) === dayOf(order);
}

/** The entry that was put down together with an order: of some that are alike, the nearest one in time. */
export function entryPutDownWith(order: any, entries: any[]): any {
  const apart = (entry: any) => Math.abs(placedTime(entry) - placedTime(order));
  return entries.filter((entry) => putDownTogether(order, entry)).sort((a, b) => apart(a) - apart(b))[0];
}

/**
 * How many of a ready-made bag there are, and what a sale, a hold or a returned bag does to that count.
 * Shared by the studio, the register and the server.
 */
import { isItemPublished } from "./publishedFilter";

function numericStock(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = parseInt(value.replace(/[^0-9-]/g, ""), 10);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return null;
}

/**
 * How many of a bag there are. A count has been saved under several names over time: the first one
 * that holds a number is the count, and an old number under a later name never adds to it.
 */
export function readyMadePieceStock(record: any): number {
  if (!record || typeof record !== "object") return 0;
  for (const value of [record.stock, record.Current_Stock, record.current_stock, record.quantity, record.CurrentStock]) {
    const count = numericStock(value);
    if (count !== null) return count;
  }
  return 0;
}

/**
 * How many of a bag are ready to sell, as its card in the studio shows it. A bag marked sold out has
 * none, whatever count was left on it: "+" then puts it back on sale with one.
 */
export function readyCount(bag: any): number {
  return isSoldOut(bag) ? 0 : readyMadePieceStock(bag);
}

/**
 * Sold out, however it was marked: by its card's button, in the "Edit bag" box, by a sale, or because
 * none are left. The shop reads the same marks (`isBagAvailable`), so the two always agree.
 */
export function isSoldOut(bag: any): boolean {
  if (!bag) return true;
  if (bag.phasedOut === true || bag.isPhasedOut === true) return true;
  if (/phased|archived|sold/i.test(String(bag.status ?? ""))) return true;
  return readyMadePieceStock(bag) === 0;
}

/**
 * What a new count, or "sold out", saves on a bag. The count decides between for sale and sold out. It
 * never decides whether the shop shows the bag: the server takes any status but "Draft" as "show it",
 * so a hidden bag must be sent as "Draft" again.
 */
export function saleFields({ count, hidden, donated = false }: { count: number; hidden: boolean; donated?: boolean }) {
  const stock = readyMadePieceStock({ stock: count });
  const none = stock === 0;
  return {
    stock,
    Current_Stock: stock,
    // Two older names for one mark. Both are saved, so neither can keep a bag sold out by itself.
    phasedOut: none,
    isPhasedOut: none,
    status: hidden ? "Draft" : donated ? "Donated" : none ? "Phased Out" : "Available"
  };
}

/** One count under every name it has been saved by, so an old number can't bring a sold bag back. */
const countFields = (count: number) => ({ stock: count, Current_Stock: count, current_stock: count });

/**
 * What a sale, a hold for pickup or a donation saves on a bag. Only the last one marks it: while some
 * are left the bag stays on sale. A hidden bag stays hidden.
 */
export function fieldsAfterTaking(bag: any, quantity: number, as: "Sold" | "Reserved" | "Donated") {
  const left = Math.max(0, readyCount(bag) - quantity);
  // A donation stays in the books under the bag's name, and the shop would take the bags that are left
  // for donated ones. `donationCleared` says they aren't.
  const donated = left === 0 || isDonatedReadyMadePiece(bag);
  return {
    ...countFields(left),
    ...(left === 0 && isItemPublished(bag) ? { status: as } : {}),
    ...(as === "Donated" ? { isDonated: donated, donationCleared: !donated } : {})
  };
}

/**
 * What a deleted order or an undone donation saves on a bag: as many more as came back. That puts it
 * on sale again, unless it is hidden or has been given away since.
 */
export function fieldsAfterReturn(bag: any, quantity: number, { donationUndone = false } = {}) {
  const count = readyCount(bag) + quantity;
  return {
    ...saleFields({ count, hidden: !isItemPublished(bag), donated: isDonatedReadyMadePiece(bag) && !donationUndone }),
    ...countFields(count),
    ...(donationUndone ? { isDonated: false, donationCleared: true } : {})
  };
}

export type BagState = "donated" | "hidden" | "sold-out" | "for-sale";

/**
 * The one group a bag belongs to: its badge, its menu and the list's filters all go by this.
 * "For sale" is what the shop sells, so a hidden bag has a group of its own.
 */
export function bagState(bag: any, donated: boolean): BagState {
  if (donated) return "donated";
  if (!isItemPublished(bag)) return "hidden";
  return isSoldOut(bag) ? "sold-out" : "for-sale";
}

/** That group in words, for the bag's card and the studio's search. The saved status is a code, not words. */
export function bagStateLabel(bag: any, state: BagState): string {
  return { "for-sale": `For sale, ${readyCount(bag)} ready`, "sold-out": "Sold out", hidden: "Hidden from shop", donated: "Donated" }[state];
}

/** What the page says once a new count is saved. */
export function countMessage(
  name: string,
  { before, count, hidden, donated = false }: { before: number; count: number; hidden: boolean; donated?: boolean }
): string {
  if (donated) return `"${name}" now has ${count || "none"} ready to sell. It's marked as donated, so the shop doesn't show it.`;
  if (hidden) return `"${name}" now has ${count || "none"} ready to sell. It's still hidden from the shop.`;
  if (count === 0) return `"${name}" now shows as sold out.`;
  return `"${name}" ${before === 0 ? "is back on sale with" : "now has"} ${count} ready to sell.`;
}

/** What a donation will do to the bag. Once none are left it leaves the shop, even when it was sold out already. */
export function donationLeaves(bag: any, quantity: number): string {
  const left = Math.max(0, readyCount(bag) - quantity);
  if (left === 0) return "This bag will be marked as donated, so your shop won't show it.";
  return left === 1 ? "The other one stays ready to sell." : `The other ${left} stay ready to sell.`;
}

/** What the page says once a donation is saved. */
export function donationMessage(name: string, { quantity, to, left }: { quantity: number; to: string; left: number }): string {
  const now = left > 0 ? `now has ${left} ready to sell` : "is marked as donated";
  return `Donated ${quantity} ${quantity === 1 ? "bag" : "bags"} to ${to}. It's in your books, and "${name}" ${now}.`;
}

export function isDonatedReadyMadePiece(record: any): boolean {
  if (!record) return false;
  const status = String(record.status || "").trim().toLowerCase();
  if (record.isDonated === true || status === "donated" || status.includes("donat")) return true;
  if (record.donationCleared === true) return false;
  return false;
}

/**
 * Stock and lifecycle checks shared by the studio desk and the register.
 * A zero Current_Stock placeholder must not hide a positive `stock` count.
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

export function readyMadePieceStock(record: any): number {
  if (!record || typeof record !== "object") return 0;
  const fields = [
    record.stock,
    record.Current_Stock,
    record.current_stock,
    record.quantity,
    record.CurrentStock
  ];
  let sawZero = false;
  for (const value of fields) {
    const amount = numericStock(value);
    if (amount === null) continue;
    if (amount > 0) return amount;
    sawZero = true;
  }
  return sawZero ? 0 : 0;
}

/**
 * How many of a bag are ready to sell, as its card in the studio shows it. A bag marked sold out has
 * none, whatever count was left on it: "+" then puts it back on sale with one.
 */
export function readyCount(bag: any, soldOut: boolean): number {
  if (!bag || soldOut) return 0;
  const count = Math.floor(Number(bag.stock ?? bag.Current_Stock ?? 0));
  return Number.isFinite(count) && count > 0 ? count : 0;
}

/**
 * Sold out, however it was marked: by its card's button, in the "Edit bag" box, by a sale, or because
 * none are left. The shop reads the same marks (`isBagAvailable`), so the two always agree.
 */
export function isSoldOut(bag: any): boolean {
  if (!bag) return true;
  if (bag.phasedOut === true || bag.isPhasedOut === true) return true;
  if (/phased|archived|sold/i.test(String(bag.status ?? ""))) return true;
  return readyCount(bag, false) === 0;
}

/**
 * What a new count, or "sold out", saves on a bag. The count decides between for sale and sold out. It
 * never decides whether the shop shows the bag: the server takes any status but "Draft" as "show it",
 * so a hidden bag must be sent as "Draft" again.
 */
export function saleFields({ count, hidden, donated = false }: { count: number; hidden: boolean; donated?: boolean }) {
  const stock = readyCount({ stock: count }, false);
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

export function isDonatedReadyMadePiece(record: any): boolean {
  if (!record) return false;
  const status = String(record.status || "").trim().toLowerCase();
  if (record.isDonated === true || status === "donated" || status.includes("donat")) return true;
  if (record.donationCleared === true) return false;
  return false;
}

export function isPhasedOutReadyMadePiece(record: any): boolean {
  if (!record || isDonatedReadyMadePiece(record)) return false;
  const status = String(record.status || "").trim();
  return Boolean(
    record.phasedOut === true ||
    record.isPhasedOut === true ||
    status === "Phased Out" ||
    status === "Archived" ||
    readyMadePieceStock(record) <= 0
  );
}

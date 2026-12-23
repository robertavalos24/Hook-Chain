/**
 * The in-person register's sale rules, kept apart from the screen so they can be checked on their own
 * (npm run test:register-sale). Nothing here talks to Square or the database.
 */
import { SQUARE_NOTE } from "./squareNotes";

export interface SaleBag {
  id: string;
  name: string;
  price?: number;
  retailPrice?: number;
  stock?: number;
  Current_Stock?: number;
  isCustom?: boolean;
  imageUrl?: string;
  material?: string;
}

export interface SaleLine<T extends SaleBag = SaleBag> {
  item: T;
  quantity: number;
}

export interface SaleTotals {
  count: number;
  subtotal: number;
  discount: number;
  total: number;
  canCharge: boolean;
}

export interface SoldLine {
  name: string;
  quantity: number;
  /** How many are left after the sale; null when the saved sale did not touch this line's stock. */
  left: number | null;
  custom: boolean;
}

export type SquareReturn = { outcome: "none" } | { outcome: "paid" } | { outcome: "failed"; code: string };

/** "Ella B - Pore Green" is the style "Ella B" in the colour "Pore Green". */
export function splitBagName(name: string): { style: string; colour: string } {
  const text = String(name || "").trim();
  const cut = text.search(/\s+-\s+/);
  if (cut === -1) return { style: text, colour: "" };
  return { style: text.slice(0, cut).trim(), colour: text.slice(cut).replace(/^\s+-\s+/, "").trim() };
}

/** The price the customer pays for one. */
export function bagPrice(item: SaleBag): number {
  const price = Number(item.retailPrice ?? item.price ?? 0);
  return Number.isFinite(price) ? price : 0;
}

/** How many are ready to sell. */
export function bagStock(item: SaleBag): number {
  const stock = Number(item.stock ?? item.Current_Stock ?? 0);
  return Number.isFinite(stock) ? stock : 0;
}

export function isCustomPiece(item: SaleBag): boolean {
  return Boolean(item.isCustom) || String(item.id).startsWith("custom_");
}

/** A tap on a bag: it goes into the sale, or comes out if it is already there. */
export function toggleBagInSale<T extends SaleBag>(cart: SaleLine<T>[], item: T): SaleLine<T>[] {
  if (cart.some((line) => line.item.id === item.id)) {
    return cart.filter((line) => line.item.id !== item.id);
  }
  if (!isCustomPiece(item) && bagStock(item) <= 0) return cart;
  return [...cart, { item, quantity: 1 }];
}

/**
 * Sets how many of one bag are in the sale. Zero takes the line out; a bag can never go above
 * what is in stock (cappedAt then says where it stopped). Custom pieces have no stock limit.
 */
export function changeLineQuantity<T extends SaleBag>(
  cart: SaleLine<T>[],
  id: string,
  quantity: number
): { cart: SaleLine<T>[]; cappedAt: number | null } {
  if (!(quantity > 0)) {
    return { cart: cart.filter((line) => line.item.id !== id), cappedAt: null };
  }
  let cappedAt: number | null = null;
  const next = cart.map((line) => {
    if (line.item.id !== id) return line;
    const limit = line.item.stock ?? line.item.Current_Stock ?? 1;
    if (!isCustomPiece(line.item) && quantity > limit) {
      cappedAt = limit;
      return { ...line, quantity: limit };
    }
    return { ...line, quantity };
  });
  return { cart: next, cappedAt };
}

/** What the customer is charged. Worked out in whole cents so three at $19.99 come to $59.97, not $59.96999. */
export function saleTotals(cart: SaleLine[], discount: number): SaleTotals {
  let count = 0;
  let subtotalCents = 0;
  for (const line of cart) {
    const quantity = Math.max(0, Number(line.quantity) || 0);
    count += quantity;
    subtotalCents += Math.round(bagPrice(line.item) * 100) * quantity;
  }
  const askedCents = Math.round((Number.isFinite(discount) ? Math.max(0, discount) : 0) * 100);
  const discountCents = Math.min(askedCents, subtotalCents);
  const totalCents = subtotalCents - discountCents;
  return {
    count,
    subtotal: subtotalCents / 100,
    discount: discountCents / 100,
    total: totalCents / 100,
    canCharge: cart.length > 0 && totalCents > 0
  };
}

/** The bags shown as tiles: the ones you can sell first, sold-out ones after them when asked for. */
export function visibleBags<T extends SaleBag>(inventory: T[], options: { search: string; showSoldOut: boolean }): T[] {
  const query = options.search.trim().toLowerCase();
  const matches = inventory.filter((bag) => !query || bag.name.toLowerCase().includes(query));
  const ready = matches.filter((bag) => bagStock(bag) > 0);
  if (!options.showSoldOut) return ready;
  return [...ready, ...matches.filter((bag) => bagStock(bag) <= 0)];
}

export function soldOutCount(inventory: SaleBag[]): number {
  return inventory.filter((bag) => bagStock(bag) <= 0).length;
}

/** "2 bags", or "2 items" when a custom piece is in the sale (it may not be a bag). */
export function saleCountLabel(cart: SaleLine[]): string {
  const count = cart.reduce((sum, line) => sum + Math.max(0, Number(line.quantity) || 0), 0);
  const noun = cart.some((line) => isCustomPiece(line.item)) ? "item" : "bag";
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** Where the sale is happening, as it reads after "at": "the studio" or the market's name. */
export function placeName(mode: "market" | "studio", marketName: string): string {
  if (mode === "studio") return "the studio";
  return String(marketName || "").trim() || "a market";
}

/**
 * Pairs the sale with what the saved sale says happened to each bag's stock.
 * `decremented` is the list the server sends back once the sale is saved.
 */
export function soldLines(cart: SaleLine[], decremented: { id: string; newStock: number }[]): SoldLine[] {
  return cart.map((line) => {
    const saved = (decremented || []).find((d) => String(d.id) === String(line.item.id));
    return {
      name: line.item.name,
      quantity: line.quantity,
      left: saved ? Math.max(0, Number(saved.newStock) || 0) : null,
      custom: isCustomPiece(line.item)
    };
  });
}

export function listInWords(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** The line under "Paid $210.00". It only claims what the saved sale shows. */
export function paidMessage(lines: SoldLine[]): string {
  const tracked = lines.filter((line) => !line.custom && line.left !== null);
  const sold = tracked.filter((line) => line.left === 0);
  const stillHave = tracked.filter((line) => (line.left ?? 0) > 0);
  const parts: string[] = [];
  if (sold.length > 0) {
    parts.push(`${listInWords(sold.map((line) => line.name))} ${sold.length === 1 ? "is" : "are"} marked sold.`);
  }
  for (const line of stillHave) {
    parts.push(`${line.name}: ${line.left} left.`);
  }
  return parts.length > 0 ? parts.join(" ") : "Saved to your sales.";
}

/** What the Square app shows about a sale: "Hook & Chain Pop-up: 1x Ella B - Pore Green". */
export function squareAppNote(cart: SaleLine[]): string {
  return `${SQUARE_NOTE.squareApp} ${cart.map((line) => `${line.quantity}x ${line.item.name}`).join(", ")}`;
}

/**
 * Reads the address Square sends the seller back to after a sale in the Square app.
 * iPhone and iPad: ?data={"transaction_id":…} or {"error_code":…}. Android: com.squareup.pos.* values.
 */
export function readSquareReturn(search: string): SquareReturn {
  const params = new URLSearchParams(search || "");
  const data = params.get("data");
  if (data) {
    let parsed: any = null;
    try {
      parsed = JSON.parse(data);
    } catch (_) {
      try {
        parsed = JSON.parse(decodeURIComponent(data));
      } catch (_) {
        parsed = null;
      }
    }
    if (parsed && typeof parsed === "object") {
      if (parsed.error_code) return { outcome: "failed", code: String(parsed.error_code) };
      if (parsed.transaction_id || parsed.client_transaction_id) return { outcome: "paid" };
    }
    return { outcome: "none" };
  }
  if (params.get("com.squareup.pos.SERVER_TRANSACTION_ID") || params.get("com.squareup.pos.CLIENT_TRANSACTION_ID")) {
    return { outcome: "paid" };
  }
  const androidError = params.get("com.squareup.pos.ERROR_CODE") || params.get("com.squareup.pos.ERROR_DESCRIPTION");
  if (androidError) return { outcome: "failed", code: androidError };
  return { outcome: "none" };
}

export const REGISTER_PATH = "/admin/pos";
/** The sale handed to the Square app, kept on this device until Square sends the seller back. */
export const PENDING_SALE_KEY = "hc_pending_pos_cart";
/** The last sale this device finished, so a second open register tab can catch up. */
export const LAST_SALE_KEY = "hc_pos_last_sale";

/**
 * Square sends the seller back to the shop's web address, which is the public front page.
 * The sale is saved by the register, so a return that belongs to a sale started on this device
 * goes on to the register. Anything else stays where it is (null).
 */
export function squareReturnDestination(pathname: string, search: string, hasPendingSale: boolean): string | null {
  if (!hasPendingSale) return null;
  if (readSquareReturn(search).outcome === "none") return null;
  const path = String(pathname || "/").replace(/\/+$/, "") || "/";
  if (path === REGISTER_PATH) return null;
  return `${REGISTER_PATH}${search}`;
}

/** Square's reason for not taking a payment, in plain words. */
export function squareErrorInWords(code: string): string {
  const raw = String(code || "").trim();
  if (/cancel/i.test(raw)) return "The payment was cancelled in the Square app.";
  if (/network/i.test(raw)) return "The Square app had no connection.";
  if (/not_logged_in/i.test(raw)) return "The Square app is not signed in.";
  if (!raw) return "Square could not take the payment.";
  const words = raw.replace(/^com\.squareup\.pos\.(ERROR_)?/i, "").replace(/_/g, " ").trim().toLowerCase();
  return `Square could not take the payment (${words}).`;
}

/**
 * True when this tab handed a sale to the Square app and another tab on this device has since
 * saved a sale: Square brought the seller back in a new tab and the sale was finished there.
 */
export function isSaleFinishedElsewhere(lastSale: unknown, awaitingSince: number | null): boolean {
  if (awaitingSince === null) return false;
  const at = (lastSale as { at?: unknown } | null)?.at;
  return typeof at === "number" && Number.isFinite(at) && at > awaitingSince;
}

/** How long a sale handed to the Square app stays good for. A "paid" return after this is not matched to it. */
export const PENDING_SALE_MAX_AGE_MS = 30 * 60 * 1000;

export interface PendingSale {
  cart: SaleLine[];
  cartTotal: number;
  marketId: string;
  marketName: string;
  origin: string;
  customerName: string;
  customerEmail: string;
  startedAt: number;
}

export interface LastSale {
  at: number;
  total: number;
  message: string;
}

/** What a market sale is filed under while no market has been added. It isn't a place a customer would know. */
export const NO_MARKET_NAME = "Dallas Atelier Market";

/** What a pay link is filed under when it is a deposit: the bag still has to be made. */
export const CUSTOM_DEPOSIT = "Bespoke Commission Deposit";

/** Where a sale is filed: under the market, or as made in the studio. */
export function registerPlace(mode: "market" | "studio", marketId: string, marketName: string) {
  return mode === "market" ? { marketId, marketName } : { marketId: "studio-in-person", marketName: "Dallas Atelier Studio (In-Person)" };
}

/** What the server is asked for a pay link. One for a customer who isn't here isn't filed as sold here. */
export function payLinkRequest(
  sale: {
    cart: SaleLine[];
    total: number;
    mode: "market" | "studio";
    marketId: string;
    marketName: string;
    customerName: string;
    customerEmail: string;
    isDeposit: boolean;
  },
  customerIsHere: boolean
) {
  const atMarket = sale.mode === "market";
  return {
    cartItems: sale.cart.map(({ item, quantity }) => ({
      item: { id: item.id, name: item.name, ...(item.material ? { material: item.material } : {}), retailPrice: bagPrice(item), price: bagPrice(item) },
      quantity
    })),
    totalAmount: sale.total,
    customerDetails: { name: sale.customerName.trim() || "Patron", email: sale.customerEmail.trim() },
    orderType: sale.isDeposit ? CUSTOM_DEPOSIT : customerIsHere && !atMarket ? "Studio In-Person Sale" : "Pop-Up Market Remote Sale",
    notes: atMarket ? `Market: ${sale.marketName}` : customerIsHere ? "Dallas Atelier Studio Direct (In-Person)" : "",
    ...(customerIsHere ? { inPerson: true, ...registerPlace(sale.mode, sale.marketId, sale.marketName) } : {})
  };
}

/** What is kept on this device while the Square app takes the payment. */
export function pendingSaleRecord(sale: {
  cart: SaleLine[];
  total: number;
  mode: "market" | "studio";
  marketId: string;
  marketName: string;
  customerName: string;
  customerEmail: string;
  now: number;
}): PendingSale {
  const atMarket = sale.mode === "market";
  return {
    cart: sale.cart,
    cartTotal: sale.total,
    ...registerPlace(sale.mode, sale.marketId, sale.marketName),
    origin: atMarket ? "Market_POS" : "Studio_In_Person",
    customerName: sale.customerName.trim() || "Walk-up Patron",
    customerEmail: sale.customerEmail.trim(),
    startedAt: sale.now
  };
}

/**
 * Reads the sale that was handed to the Square app. Null unless it has something in it and was
 * handed over within the last half hour, so an old leftover is never saved as today's sale.
 */
export function readPendingSale(raw: string | null, now: number): PendingSale | null {
  if (!raw) return null;
  let parsed: any = null;
  try {
    parsed = JSON.parse(raw);
  } catch (_) {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  if (!Array.isArray(parsed.cart) || parsed.cart.length === 0) return null;
  const startedAt = parsed.startedAt;
  if (!Number.isFinite(startedAt)) return null;
  const age = now - startedAt;
  if (age < -60_000 || age > PENDING_SALE_MAX_AGE_MS) return null;
  return parsed as PendingSale;
}

/** Reads the note a finished sale left for another open register tab. */
export function readLastSale(raw: string | null): LastSale | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || !Number.isFinite(parsed.at)) return null;
    return { at: parsed.at, total: Number(parsed.total) || 0, message: String(parsed.message || "") };
  } catch (_) {
    return null;
  }
}

/** What to say when Square reports "paid" but this device has no recent sale waiting to be saved. */
export function unmatchedPaidReturnMessage(lastSale: unknown, now: number): string {
  const at = (lastSale as { at?: unknown } | null)?.at;
  if (Number.isFinite(at) && now - (at as number) >= 0 && now - (at as number) <= PENDING_SALE_MAX_AGE_MS) {
    return "That sale is already saved.";
  }
  return (
    "Square approved a payment, but no sale was waiting on this device, so nothing was marked sold. " +
    "Check Orders. If the sale is missing, mark the bags sold out under Ready-made bags."
  );
}

/** Why a sale was not saved, in plain words. A reason this does not recognise (a card decline, say) is shown as it is. */
export function saleErrorInWords(message: string): string {
  const raw = String(message || "").trim();
  if (!raw) return "The sale could not be saved.";
  const short = raw.match(/^Insufficient stock for (.+)\. Available: (\d+), Requested: \d+/);
  if (short) {
    const left = Number(short[2]);
    return left <= 0 ? `${short[1]} is already sold out.` : `${short[1]}: only ${left} left.`;
  }
  const held = raw.match(/^(.+) is on hold for an online checkout/);
  if (held) return `${held[1]} is in an online checkout right now. It frees up when that checkout ends.`;
  if (/database not connected/i.test(raw)) return "The shop's records could not be reached.";
  if (/not configured/i.test(raw)) return "Card payments are not set up on the site.";
  if (/failed to fetch|load failed|networkerror/i.test(raw)) return "No connection. Check the internet and try again.";
  if (/initializing/i.test(raw)) return "The card form is still loading. Try again in a moment.";
  return raw;
}

/**
 * Why a pay link was not made, in plain words. Only a reason the shop can act on is passed on (a
 * wrong amount, card payments not set up). The server's own trouble was not written for the owner.
 */
export function payLinkReason(reply: { status: number; body: any }): string {
  if (reply.status === 0) return "No connection. Check the internet and try again.";
  const said = typeof reply.body?.error === "string" ? reply.body.error.trim() : "";
  if ([400, 409, 503].includes(reply.status) && said) return saleErrorInWords(said);
  return "Try again in a moment.";
}

/**
 * With a typed card, the site checks the bags, charges the card, then takes the bags off. True for the
 * reasons that can only come after the charge (a bag sold in between), so the seller is told to check Square.
 */
export function mayHaveChargedCard(message: string): boolean {
  const raw = String(message || "");
  return /^Insufficient stock for /.test(raw) || / is on hold for an online checkout/.test(raw);
}

/** How long a sale just saved outranks bag data that may have been fetched before it. */
export const SOLD_STOCK_HOLD_MS = 2 * 60 * 1000;
/** The discount inside a sale that was handed to Square: the bags' prices less what was to be charged. */
export function pendingSaleDiscount(pending: PendingSale): number {
  const subtotalCents = Math.round(saleTotals(pending.cart, 0).subtotal * 100);
  const chargedCents = Math.round((Number(pending.cartTotal) || 0) * 100);
  return Math.max(0, subtotalCents - chargedCents) / 100;
}
/** Whether a sale handed to Square was a market sale or a studio one. */
export function pendingSaleMode(pending: PendingSale): "market" | "studio" {
  return pending.origin === "Studio_In_Person" || pending.marketId === "studio-in-person" ? "studio" : "market";
}
/** The bags after a saved sale: each sold bag shows what the saved sale says is left. */
export function stockAfterSale<T extends SaleBag>(inventory: T[], decremented: { id: string; newStock: number }[]): T[] {
  return inventory.map((bag) => {
    const sold = (decremented || []).find((d) => String(d.id) === String(bag.id));
    if (!sold) return bag;
    const left = Math.max(0, Number(sold.newStock) || 0);
    return { ...bag, stock: left, Current_Stock: left };
  });
}
/**
 * Bag data fetched a moment before a sale can still show the bag in stock. For a short while a bag
 * never shows more than the sale left, so it cannot be tapped into a second sale.
 */
export function holdSoldStock<T extends SaleBag>(
  inventory: T[],
  recent: { id: string; newStock: number; at: number }[],
  now: number
): T[] {
  const held = (recent || []).filter((sale) => now - sale.at <= SOLD_STOCK_HOLD_MS);
  if (held.length === 0) return inventory;
  return inventory.map((bag) => {
    const sale = held.find((s) => String(s.id) === String(bag.id));
    if (!sale || bagStock(bag) <= sale.newStock) return bag;
    const left = Math.max(0, Number(sale.newStock) || 0);
    return { ...bag, stock: left, Current_Stock: left };
  });
}

/**
 * A bag's price or count was changed on the register: the sale that is open follows.
 * A bag set to none comes out; a line never holds more than the new count.
 */
export function changeBagInSale<T extends SaleBag>(cart: SaleLine<T>[], changed: T): SaleLine<T>[] {
  if (!cart.some((line) => line.item.id === changed.id)) return cart;
  const left = bagStock(changed);
  if (!isCustomPiece(changed) && left <= 0) return cart.filter((line) => line.item.id !== changed.id);
  return cart.map((line) => {
    if (line.item.id !== changed.id) return line;
    const quantity = isCustomPiece(changed) ? line.quantity : Math.min(line.quantity, left);
    return { ...line, item: changed, quantity };
  });
}

/** A bag as changed on the register: a market-day price, or a bag left at home. */
export interface BagEdit {
  name: string;
  price: number;
  stock: number;
}

/**
 * Lays the register's own changes over the shop's list. A count can be lowered but never raised above
 * what the shop's records say, because the site will not save a sale for a bag it has as sold out.
 */
export function applyRegisterEdits<T extends SaleBag>(inventory: T[], edits: Record<string, BagEdit>): T[] {
  if (!edits || Object.keys(edits).length === 0) return inventory;
  return inventory.map((bag) => {
    const edit = edits[String(bag.id)];
    if (!edit) return bag;
    const name = String(edit.name || "").trim() || bag.name;
    const asked = Number(edit.price);
    const price = Number.isFinite(asked) && asked >= 0 ? asked : bagPrice(bag);
    const stock = Math.max(0, Math.min(Math.floor(Number(edit.stock) || 0), bagStock(bag)));
    return { ...bag, name, price, retailPrice: price, stock, Current_Stock: stock };
  });
}

/**
 * Fresh bag data arrived while a sale is open: the sale follows it. A bag that has sold out comes out
 * (its name is in `removed`), a line never holds more than are left, and a changed price is the price
 * charged. Custom pieces and bags that are not in the list are left alone.
 */
export function followBagList<T extends SaleBag>(
  cart: SaleLine<T>[],
  inventory: T[]
): { cart: SaleLine<T>[]; removed: string[] } {
  let next = cart;
  const removed: string[] = [];
  for (const line of cart) {
    if (isCustomPiece(line.item)) continue;
    const fresh = inventory.find((bag) => String(bag.id) === String(line.item.id));
    if (!fresh) continue;
    const same =
      fresh.name === line.item.name &&
      bagPrice(fresh) === bagPrice(line.item) &&
      bagStock(fresh) === bagStock(line.item) &&
      line.quantity <= bagStock(fresh);
    if (same) continue;
    if (bagStock(fresh) <= 0) removed.push(line.item.name);
    next = changeBagInSale(next, fresh);
  }
  return { cart: next, removed };
}

/**
 * The register's list: the bags you can sell, then the ones the shop has as sold out.
 * A sold-out bag always shows none left, so it can never be tapped into a sale the site would refuse.
 */
export function registerBagList<T extends SaleBag>(ready: T[], soldOut: T[]): T[] {
  const listed = new Set((ready || []).map((bag) => String(bag.id)));
  const rest: T[] = [];
  for (const bag of soldOut || []) {
    if (listed.has(String(bag.id))) continue;
    listed.add(String(bag.id));
    rest.push({ ...bag, stock: 0, Current_Stock: 0 });
  }
  return [...(ready || []), ...rest];
}

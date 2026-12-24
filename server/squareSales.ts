import type { CheckoutHold } from "../src/lib/checkoutHold";
import { withoutThe } from "../src/lib/customStyles";
import { giftLine } from "../src/lib/gift";
import { leatherBagName } from "../src/lib/leatherPieces";
import { isOrderNumber, type WebsiteOrder } from "../src/lib/orderNumber";
import { roundCurrency } from "../src/lib/orderPayments";
import { readyCount } from "../src/lib/readyMadeStock";
import { isCustomPiece } from "../src/lib/registerSale";
import { orderMaterial } from "../src/lib/saleMaterial";
import { shopsOwnNote } from "../src/lib/squareNotes";
import { within } from "../src/lib/timeLimit";
import { lockBagsForSale, type SoldBag } from "./bagCounts";
import { lockLeatherForSale } from "./leatherSales";
import { notEnoughLeft } from "./registerSales";
import type { SquareAccount } from "./squareCharge";
import { bagIdOn, readDelivery, SOLD_MEANWHILE } from "./websiteOrders";

/**
 * Sales that only Square knows of: a bag paid for on Square's own page, where a customer goes when the card form can't
 * load in the shop, and what is rung up or billed in Square alone. Square sends word of each payment, sometimes twice,
 * sometimes a day late and sometimes not at all, so the shop can ask as well. However it learns of a sale, it is saved
 * once, together with the bags it takes and a mark that stays when the studio deletes the order.
 */

type Db = FirebaseFirestore.Firestore;

// ── What a payment says ──────────────────────────────────────────────

/** "APPROVED": the card is good for it, and Square collects the money a little later. */
const isPaid = (payment: any): boolean => /^(COMPLETED|APPROVED)$/.test(payment?.status);

/** The studio has the money. When all of it went back, nothing was sold. A part of it can go back for other reasons. */
export const moneyIsIn = (payment: any): boolean => isPaid(payment) && !(payment.refunded_money?.amount >= payment.amount_money?.amount);

export const paidAmount = (payment: any): number => roundCurrency((payment.amount_money?.amount || 0) / 100);

/** When it was paid. Square's word of it can be a day late. */
export const paidAt = (payment: any): number => Date.parse(payment.created_at) || Date.now();

/** The address that the customer typed in the shop or gave Square. "" when there is none. */
export const emailInSquare = (payment: any, order: any): string => String(order?.metadata?.customerEmail || payment.buyer_email_address || "").trim();

/** The order that one of the website's own checkouts took this payment for. */
export function websiteOrderOf(payment: any): { id: string; kind: WebsiteOrder } | null {
  const id = String(payment.reference_id ?? "").replace(/^leather_dep_/, "preorder_");
  const kind = (["ready", "again", "custom", "leather", "preorder"] as const).find((each) => isOrderNumber(each, id));
  return kind ? { id, kind } : null;
}

/** A sale of the register: Square may keep the register's note with what was sold, or with how it was paid. */
export const isRegistersOwn = (order: any): boolean =>
  [...(order?.line_items ?? []), ...(order?.tenders ?? [])].some(({ name, note }: any) => shopsOwnNote(note) || shopsOwnNote(name));

// ── What Square is asked ─────────────────────────────────────────────

/** Asks Square, and waits a moment only. It fails while Square can't say. */
async function ask(square: SquareAccount, at: string, { method = "GET", body, wait = 3_000 }: { method?: string; body?: unknown; wait?: number } = {}): Promise<{ status: number; said: any }> {
  const answered = async () => {
    const answer = await fetch(`${square.baseUrl}/v2/${at}`, {
      method,
      headers: { "Square-Version": "2024-05-15", Authorization: `Bearer ${square.accessToken}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(wait)
    });
    if (answer.status >= 500 || answer.status === 429) throw new Error(`Square can't say now (${answer.status})`);
    return { status: answer.status, said: await answer.json().catch(() => ({})) };
  };
  return within(wait, answered());
}

/** Square's own order for a payment or a page. Null when it shows none. */
export const orderInSquare = async (square: SquareAccount, id: string): Promise<any | null> =>
  (await ask(square, `orders/${encodeURIComponent(id)}`)).said.order ?? null;

const PAGES = "online-checkout/payment-links";

/** Makes a page that a customer can pay on. It fails when Square won't. */
export async function openPage(square: SquareAccount, page: Record<string, unknown>): Promise<{ id: string; url: string; order_id: string }> {
  const { said } = await ask(square, PAGES, { method: "POST", body: page, wait: 10_000 });
  if (!said.payment_link?.url) throw new Error(`Square made no page: ${JSON.stringify(said.errors ?? said)}`);
  return said.payment_link;
}

/** Closes a page, so that nobody can pay on it any more. Never one that is paid: that would cancel its order in Square. */
async function closePage(square: SquareAccount, id: string): Promise<void> {
  const { status } = await ask(square, `${PAGES}/${encodeURIComponent(id)}`, { method: "DELETE" });
  // 404: it is closed already
  if (status >= 400 && status !== 404) throw new Error(`Square didn't close a page (${status})`);
}

/** The payment that was made on a page, going by its order. Null when nobody has paid. It fails while that isn't certain. */
async function paymentOnPage(square: SquareAccount, order: any): Promise<any | null> {
  const payments = await Promise.all<any>(
    (order?.tenders ?? []).map(async (tender: any) => (await ask(square, `payments/${encodeURIComponent(tender.payment_id || tender.id)}`)).said.payment)
  );
  const paid = payments.find(isPaid);
  if (!paid && payments.some((payment) => !/^(FAILED|CANCELED)$/.test(payment?.status))) throw new Error("Square isn't done with the payment");
  return paid ?? null;
}

/**
 * What was paid on the page that a customer went to, or null once the page is closed and nobody can pay there any more.
 * It fails while Square can't say. `isExpected`: Square sent the customer back, as it does once they have paid, so the
 * page stays open until the payment shows.
 */
export async function paidOrClosed(square: SquareAccount, { squareOrderId, squarePaymentLinkId }: CheckoutHold, isExpected: boolean): Promise<{ payment: any; order: any } | null> {
  const look = async () => {
    const order = await orderInSquare(square, squareOrderId);
    const payment = await paymentOnPage(square, order);
    return payment && { payment, order };
  };
  const paid = await look();
  if (paid) return paid;
  if (isExpected) throw new Error("Square doesn't show the payment yet");
  await closePage(square, squarePaymentLinkId);
  // They may have paid in the very moment it was closed
  return look();
}

/** Closes the unpaid pages of customers whose bag isn't kept for them any more. The studio's own pay links stay open. */
export async function closeLeftPages(square: SquareAccount, isKept: (bagId: string, sessionId: string) => Promise<boolean>): Promise<{ pages: number; closed: number }> {
  const pages: any[] = [];
  let cursor = "";
  do {
    const { status, said } = await ask(square, `${PAGES}?limit=1000${cursor && `&cursor=${encodeURIComponent(cursor)}`}`, { wait: 10_000 });
    if (status !== 200) throw new Error(`Square doesn't show its pages (${status})`);
    pages.push(...(said.payment_links ?? []));
    cursor = said.cursor ?? "";
  } while (cursor);
  let closed = 0;
  for (const page of pages) {
    const order = await orderInSquare(square, page.order_id);
    const { bagId, holdSessionId } = order?.metadata ?? {};
    const isOver = Boolean(order?.tenders?.length) || /^(COMPLETED|CANCELED)$/.test(order?.state);
    if (isOver || !holdSessionId || (await isKept(bagId, holdSessionId))) continue;
    await closePage(square, page.id);
    closed += 1;
  }
  return { pages: pages.length, closed };
}

// ── What was sold ────────────────────────────────────────────────────

interface Sale {
  /** What the order says besides its payment. */
  order: Record<string, any>;
  /** The bags it takes, listed as at the register. */
  cart: any[];
}

const NO_NOTE = "(gift, no note)";

/**
 * What Square keeps with a page about the bag and its buyer. The order is made from it once the page is paid. Square
 * takes ten of these at the most, with 255 characters each.
 */
export function pageDetails(buyer: any, details: { bagId: string; bagName: string; holdSessionId: string; discountCode?: string }): Record<string, string> {
  const { customerName, customerEmail, customerPhone, deliveryMethod, shippingAddress, isGift } = buyer;
  const giftNote = isGift ? buyer.giftNote || NO_NOTE : "";
  const all = { ...details, customerName, customerEmail, customerPhone, deliveryMethod, shippingAddress, giftNote };
  return Object.fromEntries(Object.entries(all).filter(([, value]) => value).map(([key, value]) => [key, String(value).slice(0, 255)]));
}

/** A bag that the shop sent its customer to Square's page for: the same order as when the card is typed in the shop. */
function paidOnPage(payment: any, order: any): Sale {
  const { metadata, discounts = [] } = order;
  const { discountCode } = metadata;
  const giftNote = metadata.giftNote === NO_NOTE ? "" : metadata.giftNote;
  const typed = { ...metadata, customerEmail: emailInSquare(payment, order), isGift: Boolean(metadata.giftNote), giftNote };
  const { buyer } = readDelivery(typed, "Boutique Patron");
  const bagId = bagIdOn(metadata);
  const takenOff = discounts.find((each: any) => each.uid === "code")?.amount_money?.amount || 0;
  return {
    order: {
      ...buyer,
      source: "online_boutique",
      bagId,
      bagName: metadata.bagName,
      ...(discountCode ? { discountCode, discountAmount: takenOff / 100 } : {}),
      notes: buyer.isGift ? giftLine(buyer.giftNote) : "",
      status: "Paid In Full",
      tenderType: "SQUARE_LINK"
    },
    cart: [{ item: { id: bagId }, quantity: 1 }]
  };
}

/** The studio's bags. */
export interface Shelf {
  crochet: any[];
  leather: any[];
}

/** A name as plain words with a space on each side, so that one can be found inside another: " chelsea in navy ". */
const words = (name: unknown): string => ` ${withoutThe(name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** The bag that somebody wrote down in Square, as an order lists it. Nothing when it isn't clear which one it was. */
function bagCalled(written: string, { crochet, leather }: Shelf): { id: string; name: string; material?: "leather" } | undefined {
  const said = words(written);
  // A leather bag's name is also in the names of its straps, so it has to be all that is said. "Belgrave 25" alone
  // doesn't tell the orange one from the black one
  const there = leather.filter((piece) => piece.status === "available");
  const named = there.filter((piece) => words(leatherBagName(piece)) === said);
  const meant = named.length ? named : there.filter((piece) => words(piece.name) === said);
  if (new Set(meant.map(leatherBagName)).size === 1) return { id: String(meant[0].id), name: leatherBagName(meant[0]), material: "leather" };
  // "Chelsea in Navy" is that bag and not the one called "Chelsea". Of two with one name it is the one that is left
  const [bag] = crochet
    .filter((each) => words(each.name).trim() && said.includes(words(each.name)))
    .sort((a, b) => words(b.name).length - words(a.name).length || Number(readyCount(b) > 0) - Number(readyCount(a) > 0));
  return bag && { id: String(bag.id), name: withoutThe(bag.name) };
}

/** What a line is called in Square, with its colour or size. "" for an amount that was typed in. */
function lineName({ name, variation_name: variation }: any): string {
  const item = String(name ?? "").trim();
  if (!item || /^custom amount$/i.test(item)) return "";
  // An item that comes in one kind only is "Regular" there
  return variation && variation !== "Regular" ? `${item} - ${variation}` : item;
}

/** A line as an order lists it. What isn't one of the studio's bags is listed like a piece typed in at the register. */
const listed = (line: any, bag: { id: string; name: string; material?: "leather" }) => ({
  ...bag,
  quantity: Math.max(1, Math.round(Number(line.quantity)) || 1),
  price: roundCurrency((line.base_price_money?.amount || 0) / 100)
});

/** What an order says that was paid in Square, where nobody asked about delivery. */
const paidInSquare = (customerEmail: string, items: any[]) => ({
  origin: "Square",
  ...(items.length ? { items } : {}),
  customerName: "Valued Patron",
  customerEmail,
  customerPhone: "",
  deliveryMethod: "",
  shippingAddress: "",
  notes: "",
  status: "Paid In Full"
});

/** Rung up in the Square app, or billed from Square. Null when nobody can tell what it was, nor who bought it. */
function soldInSquare(payment: any, order: any, shelf: Shelf): Sale | null {
  const email = emailInSquare(payment, order);
  const lines: any[] = order?.line_items?.length ? order.line_items : [{ base_price_money: payment.amount_money }];
  const items = lines.flatMap((line, n) => {
    const name = lineName(line);
    const bag = bagCalled(name || line.note || (lines.length === 1 && payment.note) || "", shelf);
    return bag || name ? [listed(line, bag ?? { id: `custom_${payment.id}_${n + 1}`, name })] : [];
  });
  if (items.every(isCustomPiece) && !email) return null;
  const material = orderMaterial({ items });
  // In the Square app the customer is there, and leaves with the bag
  const inPerson = payment.application_details?.square_product === "SQUARE_POS";
  return {
    order: {
      ...paidInSquare(email, items),
      ...(material === "crochet" ? {} : { material }),
      ...(inPerson ? { inPerson, status: "Paid & Complete" } : {})
    },
    cart: items.map((item) => ({ item, quantity: item.quantity }))
  };
}

/** A link of the studio that was paid after its order was deleted. The studio finds out whose it was, and counts its bags by hand. */
function paidAfterDeleting(payment: any, order: any): Sale {
  const { line_items: lines = [], metadata } = order;
  const items = lines.map((line: any, n: number) => listed(line, { id: `custom_${payment.id}_${n + 1}`, name: lineName(line).replace(/ - Hook & Chain$/, "") }));
  return {
    order: {
      ...paidInSquare(emailInSquare(payment, order), items),
      ...(metadata.customerName ? { customerName: metadata.customerName } : {}),
      origin: "Remote_Invoice",
      notes: "Check this order: it was deleted in the studio, and then its link was paid."
    },
    cart: []
  };
}

/** What the studio is told that was sold. "" for something that isn't one of its bags. */
export function saleKind(order: any): "Ready-made" | "Leather" | "Pay link" | "" {
  if (order.origin === "Remote_Invoice") return "Pay link";
  if (order.origin === "Square" && (order.items ?? []).every(isCustomPiece)) return "";
  return orderMaterial(order) === "leather" ? "Leather" : "Ready-made";
}

// ── Saving it, once ──────────────────────────────────────────────────

/** What stays of a payment that is on an order, so that it isn't taken for a new sale once the studio deletes the order. */
const markOf = (db: Db, paymentId: string) => db.collection("squareTransactions").doc(paymentId);
const marked = (paymentId: string, orderId: string) => ({ id: paymentId, orderId, processedAt: new Date().toISOString() });
export const markPayment = (db: Db, paymentId: string, orderId: string) => markOf(db, paymentId).set(marked(paymentId, orderId));

/**
 * Saves the sale that a payment was for, with its bags, in one step. `inSquare` is Square's own order for it. Null when
 * there is nothing to save: the money went back, the studio has deleted the order since, or nobody can tell what was
 * sold, nor to whom.
 */
export async function saveSquareSale(
  db: Db,
  payment: any,
  inSquare: any,
  shelf: () => Promise<Shelf>
): Promise<{ order: any; sold: SoldBag[]; isNew: boolean } | null> {
  if (!moneyIsIn(payment)) return null;
  const id = `sq_order_${payment.id}`;
  const ref = db.collection("orders").doc(id);
  const before = (await ref.get()).data();
  if (before) return { order: before, sold: [], isNew: false };

  const { metadata = {} } = inSquare ?? {};
  const sale = metadata.bagId
    ? paidOnPage(payment, inSquare)
    : metadata.orderId || metadata.firebaseOrderId
    ? paidAfterDeleting(payment, inSquare)
    : soldInSquare(payment, inSquare, await shelf());
  if (!sale) return null;

  const total = paidAmount(payment);
  const soldAt = new Date(paidAt(payment)).toISOString();
  const nowIso = new Date().toISOString();
  const order = {
    id,
    orderId: id,
    ...sale.order,
    total,
    totalPrice: total,
    amountPaid: total,
    balanceDue: 0,
    paymentStatus: "paid_in_full",
    payments: [{ id: `pay_${payment.id}`, amount: total, date: soldAt, method: "square", squarePaymentId: payment.id, type: "other" }],
    paymentId: payment.id,
    receiptUrl: payment.receipt_url || "",
    createdAt: soldAt,
    updatedAt: nowIso
  };
  return db.runTransaction(async (transaction) => {
    const there = await transaction.get(ref);
    if (there.exists) return { order: there.data(), sold: [], isNew: false };
    if ((await transaction.get(markOf(db, payment.id))).exists) return null;
    const crochet = await lockBagsForSale(db, transaction, sale.cart, metadata.holdSessionId);
    const leather = await lockLeatherForSale(db, transaction, sale.cart);
    const missing = [...crochet.missing, ...crochet.gone, ...leather.missing];
    const problem = !missing.length ? "" : metadata.bagId ? SOLD_MEANWHILE : notEnoughLeft(missing);
    const whole = { ...order, notes: [sale.order.notes, problem].filter(Boolean).join("\n") };
    transaction.set(ref, whole);
    transaction.set(markOf(db, payment.id), marked(payment.id, id));
    return { order: whole, sold: [...crochet.take(nowIso), ...leather.take(id, nowIso)], isNew: true };
  });
}

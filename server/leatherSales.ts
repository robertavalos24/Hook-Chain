import crypto from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import {
  CHECKOUT_HOLD_MESSAGE,
  checkoutHoldExpiryIso,
  isCheckoutHoldActive,
  readCheckoutHold
} from "../src/lib/checkoutHold";
import { GIFT_FEE } from "../src/lib/gift";
import { leatherBagName, retouchedPhoto } from "../src/lib/leatherPieces";
import { isHeldOwing } from "../src/lib/heldBags";
import { orderLines } from "../src/lib/saleMaterial";

/**
 * Selling leather bags. They live in their own collection with a status instead of a stock count,
 * so a sale marks the bag "sold-out". The crochet checkout has its own code and is not touched here.
 */

export const LEATHER_COLLECTION = "leatherPieces";
/** Payments with a reference starting like this are saved by the checkout below, not by Square's webhook. */
export const LEATHER_ORDER_PREFIX = "leather_";

type Db = FirebaseFirestore.Firestore;

/** Why a bag can't be sold right now, in words for the buyer. Empty when it can. */
export function leatherUnavailableReason(piece: any, sessionId = ""): string {
  if (!piece) return "This bag is no longer in the studio.";
  const name = leatherBagName(piece);
  if (piece.status === "sold-out") return `${name} has already been sold.`;
  if (piece.status === "on-hold") return `${name} is on hold for someone. Message us to be next in line.`;
  if (piece.status !== "available") return `${name} is made to order. Message us and we’ll arrange it with you.`;
  if (!(Number(piece.price) > 0)) return `${name} doesn’t have a price yet. Message us and we’ll help.`;
  if (isCheckoutHoldActive(piece) && readCheckoutHold(piece)?.sessionId !== sessionId) return CHECKOUT_HOLD_MESSAGE;
  return "";
}

/** Keeps the bag for one buyer while their card is charged. Throws the reason when it can't. */
export async function claimLeatherHold(db: Db, bagId: string, sessionId: string): Promise<any> {
  const ref = db.collection(LEATHER_COLLECTION).doc(bagId);
  return db.runTransaction(async (transaction) => {
    const snap = await transaction.get(ref);
    const piece = snap.exists ? { ...(snap.data() as any), id: bagId } : null;
    const reason = !piece || piece.visible === false ? leatherUnavailableReason(null) : leatherUnavailableReason(piece, sessionId);
    if (reason) throw new Error(reason);
    const nowIso = new Date().toISOString();
    transaction.update(ref, {
      checkoutHold: { active: true, sessionId, expiresAt: checkoutHoldExpiryIso(), createdAt: nowIso, source: "leather_checkout" }
    });
    return piece;
  });
}

export async function releaseLeatherHold(db: Db, bagId: string, sessionId: string): Promise<void> {
  const ref = db.collection(LEATHER_COLLECTION).doc(bagId);
  await db.runTransaction(async (transaction) => {
    const snap = await transaction.get(ref);
    if (!snap.exists || readCheckoutHold(snap.data())?.sessionId !== sessionId) return;
    transaction.update(ref, { checkoutHold: FieldValue.delete() });
  });
}

const soldFields = (orderId: string, nowIso: string) => ({
  status: "sold-out",
  soldOrderId: orderId,
  soldAt: nowIso,
  checkoutHold: FieldValue.delete(),
  updatedAt: nowIso
});

export interface LeatherCheckoutInput {
  bagId: string;
  sourceId: string;
  deliveryMethod: "shipping" | "pickup";
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  isGift: boolean;
  giftNote: string;
}

export interface LeatherCheckoutDeps {
  db: Db;
  square: { baseUrl: string; accessToken: string; locationId: string };
  fetch: typeof fetch;
  /** Called with the order when Square has charged the card but the database would not save it. */
  onUnsavedPaidOrder: (order: any, error: any) => Promise<void> | void;
  /** Called when Square never answered, so nobody knows yet whether the card was charged. */
  onUnclearPayment: (details: LeatherCheckoutInput & { orderId: string; bagName: string; total: number }) => void;
}

export type LeatherCheckoutResult =
  | { ok: true; order: any }
  | { ok: false; status: number; error: string };

/** Checks what the buyer typed. Returns the message to show, or the tidied order details. */
export function readLeatherCheckout(body: any, cleanNote: (v: unknown) => string): { error: string } | { input: LeatherCheckoutInput } {
  const line = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
  const bagId = line(body?.bagId, 60);
  const sourceId = line(body?.sourceId, 1000);
  if (!/^[A-Za-z0-9_-]+$/.test(bagId) || !sourceId) return { error: "The bag or card details are missing. Refresh the page and try again." };
  const customerEmail = line(body?.customerEmail, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) return { error: "Add your email so we can send your receipt." };
  const deliveryMethod = body?.deliveryMethod === "pickup" ? "pickup" : "shipping";
  const customerName = line(body?.customerName, 120);
  const shippingAddress = line(body?.shippingAddress, 400);
  if (deliveryMethod === "shipping" && !customerName) return { error: "Add the name we should put on the parcel." };
  if (deliveryMethod === "shipping" && !shippingAddress) return { error: "Add the address we should ship to." };
  const giftNote = cleanNote(body?.giftNote);
  return {
    input: {
      bagId,
      sourceId,
      deliveryMethod,
      customerName: customerName || "Leather customer",
      customerEmail,
      customerPhone: line(body?.customerPhone, 40),
      shippingAddress: deliveryMethod === "shipping" ? shippingAddress : "Dallas Studio Pickup (75219)",
      isGift: Boolean(body?.isGift) || Boolean(giftNote),
      giftNote
    }
  };
}

/**
 * Sells one leather bag online: hold it, charge the card through Square at the studio's price,
 * then mark it sold and save the order together.
 */
export async function sellLeatherOnline(input: LeatherCheckoutInput, deps: LeatherCheckoutDeps): Promise<LeatherCheckoutResult> {
  const { db, square } = deps;
  const orderId = `${LEATHER_ORDER_PREFIX}${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;

  let piece: any;
  try {
    piece = await claimLeatherHold(db, input.bagId, orderId);
  } catch (err: any) {
    return { ok: false, status: 409, error: err?.message || CHECKOUT_HOLD_MESSAGE };
  }

  const giftFee = input.isGift ? GIFT_FEE : 0;
  const total = Math.round((Number(piece.price) + giftFee) * 100) / 100;
  const bagName = leatherBagName(piece);
  const release = () => releaseLeatherHold(db, input.bagId, orderId).catch((err) => console.warn("[Leather Checkout] The hold was not released:", err?.message || err));

  const askSquare = async () => {
    const response = await deps.fetch(`${square.baseUrl}/v2/payments`, {
      method: "POST",
      headers: {
        "Square-Version": "2024-05-15",
        Authorization: `Bearer ${square.accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        source_id: input.sourceId,
        idempotency_key: orderId,
        amount_money: { amount: Math.round(total * 100), currency: "USD" },
        location_id: square.locationId,
        buyer_email_address: input.customerEmail,
        reference_id: orderId,
        note: `Hook & Chain leather: ${bagName}`
      })
    });
    return { accepted: response.ok, data: (await response.json()) as any };
  };

  let answer: { accepted: boolean; data: any };
  try {
    // Asking again with the same key can't charge twice: Square returns the first payment.
    answer = await askSquare().catch(() => askSquare());
  } catch (err: any) {
    // The card may have been charged, so the bag stays held until the hold runs out.
    console.error("[Leather Checkout] No answer from Square for", orderId, err?.message || err);
    deps.onUnclearPayment({ ...input, orderId, bagName, total });
    return { ok: false, status: 502, error: "We couldn’t confirm the payment with Square. Please message us before trying again, so you aren’t charged twice." };
  }
  const payment = answer.data?.payment;
  if (!answer.accepted || answer.data?.errors || !payment?.id) {
    await release();
    return { ok: false, status: 400, error: answer.data?.errors?.[0]?.detail || "Your card was declined. Please check the details or try another card." };
  }

  const nowIso = new Date().toISOString();
  const photo = retouchedPhoto(String(piece.photos?.[0] || ""));
  const giftLine = input.isGift ? `Gift wrap & note (+$${GIFT_FEE})${input.giftNote ? ` - note: "${input.giftNote}"` : ""}` : "";
  const order: any = {
    id: orderId,
    orderId,
    material: "leather",
    source: "online_boutique",
    bagId: input.bagId,
    bagName,
    bagPhoto: photo.startsWith("/") ? `https://hookandchain.co${photo}` : photo,
    paymentId: payment.id,
    receiptUrl: payment.receipt_url || "",
    tenderType: "SQUARE_CARD",
    total,
    totalPrice: total,
    payments: [{ id: `pay_${payment.id}`, amount: total, date: nowIso, method: "square", squarePaymentId: payment.id, type: "other" }],
    amountPaid: total,
    balanceDue: 0,
    paymentStatus: "paid_in_full",
    deliveryMethod: input.deliveryMethod,
    shippingFee: 0,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    shippingAddress: input.shippingAddress,
    isGift: input.isGift,
    giftNote: input.giftNote,
    giftFee,
    ...(giftLine ? { notes: giftLine } : {}),
    status: "Paid In Full",
    createdAt: nowIso,
    updatedAt: nowIso
  };

  const saveSale = () =>
    db.runTransaction(async (transaction) => {
      const ref = db.collection(LEATHER_COLLECTION).doc(input.bagId);
      const snap = await transaction.get(ref);
      // The buyer has paid, so the order is always saved. If the studio changed the bag meanwhile, the order says so.
      const changed = !snap.exists || (snap.data() as any).status !== "available";
      if (snap.exists) transaction.update(ref, soldFields(orderId, nowIso));
      if (changed) order.notes = [giftLine, "Check this one: the bag was changed or sold elsewhere while the payment went through."].filter(Boolean).join("\n");
      transaction.set(db.collection("orders").doc(orderId), order);
    });
  try {
    await saveSale().catch(() => saveSale());
  } catch (err: any) {
    console.error("[Leather Checkout] Paid order was not saved:", orderId, payment.id, err?.message || err);
    await deps.onUnsavedPaidOrder(order, err);
  }
  return { ok: true, order };
}

// ── Register ──────────────────────────────────────────────────────────

/** The leather bags in a register sale. */
export function leatherBagIds(cart: any[]): string[] {
  return [...new Set(orderLines({ items: cart }).filter((line) => line.leather && line.id).map((line) => line.id))];
}

/**
 * Looks at the leather bags before a card is charged, so a bag that is already gone never costs the
 * customer anything. Returns the reason to stop, or an empty string.
 */
export async function leatherRegisterProblem(db: Db, cart: any[]): Promise<string> {
  for (const line of orderLines({ items: cart }).filter((l) => l.leather)) {
    if (line.quantity > 1) return `There is only one ${line.name}. Nothing was charged.`;
  }
  for (const id of leatherBagIds(cart)) {
    const snap = await db.collection(LEATHER_COLLECTION).doc(id).get();
    const piece = snap.exists ? snap.data() : null;
    if (!piece) return "That leather bag is no longer in your list. Refresh the bags. Nothing was charged.";
    const name = leatherBagName(piece as any);
    if (piece.status !== "available") return `${name} is not marked available any more. Refresh the bags. Nothing was charged.`;
    if (isCheckoutHoldActive(piece)) return `${name} is being bought online right now. Try again in a few minutes. Nothing was charged.`;
  }
  return "";
}

/**
 * Reads the sale's leather bags inside the register's transaction (before any writes) and returns the
 * step that marks them sold. Throws when one can't be sold, in the register's usual words.
 */
export async function lockLeatherForRegister(
  db: Db,
  transaction: FirebaseFirestore.Transaction,
  cart: any[]
): Promise<(orderId: string, nowIso: string) => Array<{ id: string; name: string; quantity: number; newStock: number; material: "leather" }>> {
  const found: Array<{ ref: FirebaseFirestore.DocumentReference; id: string; name: string }> = [];
  for (const id of leatherBagIds(cart)) {
    const ref = db.collection(LEATHER_COLLECTION).doc(id);
    const snap = await transaction.get(ref);
    const piece: any = snap.exists ? snap.data() : null;
    const name = piece ? leatherBagName(piece) : orderLines({ items: cart }).find((line) => line.id === id)?.name || "This bag";
    if (isCheckoutHoldActive(piece)) {
      throw new Error(`${name} is on hold for an online checkout. It is still in inventory, and opens again when that checkout ends.`);
    }
    if (!piece || piece.status !== "available") throw new Error(`Insufficient stock for ${name}. Available: 0, Requested: 1`);
    found.push({ ref, id, name });
  }
  return (orderId, nowIso) =>
    found.map(({ ref, id, name }) => {
      transaction.update(ref, soldFields(orderId, nowIso));
      return { id, name, quantity: 1, newStock: 0, material: "leather" as const };
    });
}

/**
 * Reads an order's leather bags inside a transaction (before any writes) and returns the step that marks them sold.
 * A held bag is sold once the rest is paid too. Safe to run twice.
 */
export async function lockOrderLeather(db: Db, transaction: FirebaseFirestore.Transaction, order: any): Promise<() => string[]> {
  if (isHeldOwing(order)) return () => [];
  const orderId = String(order?.id || order?.orderId || "");
  const unsold: Array<{ ref: FirebaseFirestore.DocumentReference; id: string }> = [];
  for (const id of leatherBagIds(Array.isArray(order?.items) ? order.items : [])) {
    const ref = db.collection(LEATHER_COLLECTION).doc(id);
    const snap = await transaction.get(ref);
    const piece: any = snap.exists ? snap.data() : null;
    if (piece && piece.status !== "sold-out" && piece.soldOrderId !== orderId) unsold.push({ ref, id });
  }
  return () =>
    unsold.map(({ ref, id }) => {
      transaction.update(ref, soldFields(orderId, new Date().toISOString()));
      return id;
    });
}

/** Marks an order's leather bags sold, after a pay link has been paid. */
export function markOrderLeatherSold(db: Db, order: any): Promise<string[]> {
  return db.runTransaction(async (transaction) => (await lockOrderLeather(db, transaction, order))());
}

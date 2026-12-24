import { FieldValue } from "firebase-admin/firestore";
import {
  CHECKOUT_HOLD_MESSAGE,
  checkoutHoldExpiryIso,
  isCheckoutHoldActive,
  isHeldForAnother,
  readCheckoutHold
} from "../src/lib/checkoutHold";
import { leatherBagName, retouchedPhoto } from "../src/lib/leatherPieces";
import { isHeldOwing } from "../src/lib/heldBags";
import { roundCurrency } from "../src/lib/orderPayments";
import { orderLines } from "../src/lib/saleMaterial";
import type { SoldBag } from "./bagCounts";
import { bagIdOn, ForCustomer, readDelivery, type ReadSale } from "./websiteOrders";

/**
 * Selling leather bags. They live in their own collection with a status instead of a stock count,
 * so a sale marks the bag "sold-out".
 */

export const LEATHER_COLLECTION = "leatherPieces";
/** Payments with a reference starting like this are saved by the shop's own checkout, not by Square's webhook. */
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
  if (isHeldForAnother(piece, sessionId)) return CHECKOUT_HOLD_MESSAGE;
  return "";
}

/** Keeps the bag for one buyer while their card is charged. Throws the reason when it can't. */
export async function claimLeatherHold(db: Db, bagId: string, sessionId: string): Promise<any> {
  const ref = db.collection(LEATHER_COLLECTION).doc(bagId);
  return db.runTransaction(async (transaction) => {
    const snap = await transaction.get(ref);
    const piece = snap.exists ? { ...(snap.data() as any), id: bagId } : null;
    const reason = !piece || piece.visible === false ? leatherUnavailableReason(null) : leatherUnavailableReason(piece, sessionId);
    if (reason) throw new ForCustomer(reason, 409);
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

/** What an order says of a leather bag. */
export function leatherOrder(piece: any) {
  const photo = retouchedPhoto(String(piece.photos?.[0] || ""));
  return {
    material: "leather",
    source: "online_boutique",
    bagId: piece.id,
    bagName: leatherBagName(piece),
    bagPhoto: photo.startsWith("/") ? `https://hookandchain.co${photo}` : photo
  };
}

/** A leather bag from the shelf: it is kept while the card is charged, and marked sold with the order. */
export const leatherSale: ReadSale = (form, id, db) => {
  const { buyer, problem } = readDelivery(form, "Leather customer");
  const bagId = bagIdOn(form);
  return {
    buyer,
    problem,
    keep: async () => {
      const piece = await claimLeatherHold(db, bagId, id);
      const order = leatherOrder(piece);
      const total = roundCurrency(Number(piece.price) + buyer.giftFee);
      return { order, total, due: total, note: `Hook & Chain leather: ${order.bagName}` };
    },
    letGo: () => releaseLeatherHold(db, bagId, id),
    lock: async (transaction) => {
      const { missing, take } = await lockLeatherForSale(db, transaction, [{ item: { id: bagId, material: "leather" }, quantity: 1 }], id);
      return { missing, take: (nowIso) => take(id, nowIso) };
    }
  };
};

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
    if (line.quantity > 1) return `There is only one ${line.name}.`;
  }
  for (const id of leatherBagIds(cart)) {
    const snap = await db.collection(LEATHER_COLLECTION).doc(id).get();
    const piece = snap.exists ? snap.data() : null;
    if (!piece) return "That leather bag is no longer in your list.";
    const name = leatherBagName(piece as any);
    if (piece.status !== "available") return `${name} is not marked available any more.`;
    if (isCheckoutHoldActive(piece)) return `${name} is being bought online right now. Try again in a few minutes.`;
  }
  return "";
}

/**
 * The same as `lockBagsForSale` for the sale's leather bags: `take` marks them sold. One that is sold already goes to
 * the customer at the register, who has it in their hands, but not to an order that was paid online.
 */
export async function lockLeatherForSale(
  db: Db,
  transaction: FirebaseFirestore.Transaction,
  cart: any[],
  onlineOrderId?: string
): Promise<{ missing: string[]; take: (orderId: string, nowIso: string) => SoldBag[] }> {
  const missing: string[] = [];
  const found: Array<{ ref: FirebaseFirestore.DocumentReference; id: string; name: string }> = [];
  for (const id of leatherBagIds(cart)) {
    const ref = db.collection(LEATHER_COLLECTION).doc(id);
    const piece: any = (await transaction.get(ref)).data();
    const name = piece ? leatherBagName(piece) : orderLines({ items: cart }).find((line) => line.id === id)?.name || "This bag";
    if (piece?.status !== "available" || isHeldForAnother(piece, onlineOrderId)) missing.push(name);
    if (piece && !(onlineOrderId && piece.status === "sold-out")) found.push({ ref, id, name });
  }
  return {
    missing,
    take: (orderId, nowIso) =>
      found.map(({ ref, id, name }) => {
        const { checkoutHold, ...fields } = soldFields(orderId, nowIso);
        transaction.update(ref, { ...fields, checkoutHold });
        return { id, name, quantity: 1, newStock: 0, material: "leather", fields };
      })
  };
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

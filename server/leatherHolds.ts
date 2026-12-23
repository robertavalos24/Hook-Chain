import crypto from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { CHECKOUT_HOLD_MESSAGE, isCheckoutHoldActive } from "../src/lib/checkoutHold";
import { HOLD_ORDER_PREFIX, holdAmounts, type HoldDeposit } from "../src/lib/heldBags";
import { leatherBagName, retouchedPhoto } from "../src/lib/leatherPieces";
import { LEATHER_COLLECTION } from "./leatherSales";

/**
 * Holding a leather bag for a customer who pays half through a Square link.
 *
 * Each hold has its own record. The bag only points at it (`holdId`), so a payment that arrives after
 * the hold was ended is still matched to its customer. The order is made when the deposit is paid.
 */

export const HOLDS_COLLECTION = "leatherHolds";

type Db = FirebaseFirestore.Firestore;

export interface HoldRecord extends HoldDeposit {
  bagId: string;
  bagPhoto: string;
  linkId: string;
  squareOrderId: string;
  paymentId?: string;
  createdAt: string;
}

export interface HoldDeps {
  db: Db;
  square: { baseUrl: string; accessToken: string; locationId: string };
  fetch: typeof fetch;
}

const holdRef = (db: Db, id: string) => db.collection(HOLDS_COLLECTION).doc(id);
const bagRef = (db: Db, id: string) => db.collection(LEATHER_COLLECTION).doc(id);

const squareHeaders = (accessToken: string) => ({
  "Square-Version": "2024-05-15",
  Authorization: `Bearer ${accessToken}`,
  "Content-Type": "application/json"
});

export type HoldResult = { ok: true; hold: HoldRecord } | { ok: false; status: number; error: string };

class HoldRefused extends Error {}

/** Puts the bag on hold and makes the link for half its price. Without a link, the bag goes back to how it was. */
export async function holdWithDeposit(input: { bagId: string; name: string; email: string }, deps: HoldDeps): Promise<HoldResult> {
  const { db, square } = deps;
  const id = `${HOLD_ORDER_PREFIX}${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;

  let started: { hold: HoldRecord; before: { status: string; holdId?: string } };
  try {
    started = await db.runTransaction(async (transaction) => {
      const snap = await transaction.get(bagRef(db, input.bagId));
      const piece: any = snap.exists ? snap.data() : null;
      if (!piece) throw new HoldRefused("This bag is no longer in your list. Refresh the page.");
      const bagName = leatherBagName(piece);
      const current: any = piece.holdId ? (await transaction.get(holdRef(db, piece.holdId))).data() : null;
      if (piece.status === "sold-out") throw new HoldRefused(`${bagName} is marked sold. Mark it available first.`);
      if (isCheckoutHoldActive(piece)) throw new HoldRefused(`${bagName} is being bought online right now. ${CHECKOUT_HOLD_MESSAGE}`);
      if (piece.status === "on-hold" && current && current.status !== "cancelled") {
        throw new HoldRefused(`${bagName} is already on hold for ${current.customerName}. End that hold before you start another.`);
      }
      const total = Number(piece.price);
      if (!(total > 0)) throw new HoldRefused(`${bagName} needs a price before you can ask for a deposit.`);

      const nowIso = new Date().toISOString();
      const photo = retouchedPhoto(String(piece.photos?.[0] || ""));
      const hold: HoldRecord = {
        id,
        bagId: input.bagId,
        bagName,
        bagPhoto: photo.startsWith("/") ? `https://hookandchain.co${photo}` : photo,
        customerName: input.name,
        customerEmail: input.email,
        total,
        ...holdAmounts(total),
        url: "",
        linkId: "",
        squareOrderId: "",
        status: "sent",
        createdAt: nowIso
      };
      transaction.set(holdRef(db, id), hold);
      transaction.update(bagRef(db, input.bagId), { status: "on-hold", holdId: id, updatedAt: nowIso });
      return { hold, before: { status: piece.status, holdId: piece.holdId } };
    });
  } catch (err: any) {
    if (err instanceof HoldRefused) return { ok: false, status: 409, error: err.message };
    throw err;
  }

  const { hold, before } = started;
  const undo = () =>
    db.runTransaction(async (transaction) => {
      const snap = await transaction.get(bagRef(db, input.bagId));
      transaction.update(holdRef(db, id), { status: "cancelled" });
      if (!snap.exists || (snap.data() as any).holdId !== id) return;
      transaction.update(bagRef(db, input.bagId), { status: before.status, holdId: before.holdId || FieldValue.delete() });
    });

  const askSquare = async () => {
    const response = await deps.fetch(`${square.baseUrl}/v2/online-checkout/payment-links`, {
      method: "POST",
      headers: squareHeaders(square.accessToken),
      body: JSON.stringify({
        idempotency_key: id,
        order: {
          location_id: square.locationId,
          reference_id: id,
          line_items: [
            {
              name: `Deposit to hold ${hold.bagName}`,
              quantity: "1",
              base_price_money: { amount: Math.round(hold.deposit * 100), currency: "USD" },
              note: `Half of $${hold.total.toFixed(2)}. $${hold.balance.toFixed(2)} is left to pay. This deposit can't be refunded.`
            }
          ],
          metadata: { orderId: id, paymentType: "deposit", customerName: hold.customerName }
        },
        checkout_options: { allow_tipping: false, ask_for_shipping_address: false },
        ...(hold.customerEmail ? { pre_populated_data: { buyer_email: hold.customerEmail } } : {}),
        payment_note: `Hook & Chain Deposit Payment (#${id})`
      })
    });
    return { accepted: response.ok, data: (await response.json()) as any };
  };

  let link: any = null;
  try {
    // Asking again with the same key can't make two links: Square returns the first one.
    const answer = await askSquare().catch(() => askSquare());
    if (answer.accepted && !answer.data?.errors) link = answer.data?.payment_link;
    if (!link?.url) console.warn("[Leather Hold] Square made no link:", answer.data?.errors?.[0]?.detail || "no reason given");
  } catch (err: any) {
    console.error("[Leather Hold] No answer from Square for", id, err?.message || err);
  }
  if (!link?.url) {
    await undo();
    return { ok: false, status: 502, error: "Square didn’t make the link, so the bag wasn’t put on hold. Try again in a minute." };
  }

  const made = { url: String(link.url), linkId: String(link.id || ""), squareOrderId: String(link.order_id || "") };
  try {
    await holdRef(db, id).update(made);
  } catch (err) {
    await cancelSquareLink(made.linkId, deps).catch(() => false);
    await undo();
    throw err;
  }
  return { ok: true, hold: { ...hold, ...made } };
}

/** True once nobody can pay with the link any more. */
async function cancelSquareLink(linkId: string, { square, fetch: ask }: HoldDeps): Promise<boolean> {
  if (!linkId) return true;
  const response = await ask(`${square.baseUrl}/v2/online-checkout/payment-links/${encodeURIComponent(linkId)}`, {
    method: "DELETE",
    headers: squareHeaders(square.accessToken)
  });
  return response.ok || response.status === 404;
}

/** Ends a hold: an unpaid link stops working. A paid deposit keeps its order. False when the link still works. */
export async function endHold(id: string, deps: HoldDeps): Promise<boolean> {
  const { db } = deps;
  const snap = await holdRef(db, id).get();
  const hold = snap.exists ? (snap.data() as HoldRecord) : null;
  if (!hold || hold.status !== "sent") return true;
  const cancelled = await cancelSquareLink(hold.linkId, deps).catch((err) => {
    console.warn("[Leather Hold] The link was not cancelled:", err?.message || err);
    return false;
  });
  if (!cancelled) return false;
  await db.runTransaction(async (transaction) => {
    const now = await transaction.get(holdRef(db, id));
    if ((now.data() as any)?.status === "sent") transaction.update(holdRef(db, id), { status: "cancelled" });
  });
  return true;
}

export async function readHold(db: Db, id: string): Promise<HoldRecord | null> {
  const snap = await holdRef(db, id).get();
  return snap.exists ? (snap.data() as HoldRecord) : null;
}

export async function markHoldEmailed(db: Db, id: string): Promise<string> {
  const emailedAt = new Date().toISOString();
  await holdRef(db, id).update({ emailedAt });
  return emailedAt;
}

/** The bags as the admin lists them, each held one with its deposit. */
export async function withHoldDeposits(db: Db, pieces: any[]): Promise<any[]> {
  return Promise.all(
    pieces.map(async (piece) => {
      if (piece.status !== "on-hold" || !piece.holdId) return piece;
      const hold = await readHold(db, piece.holdId);
      if (!hold || hold.status === "cancelled") return piece;
      const { id, customerName, customerEmail, bagName, total, deposit, balance, url, status, emailedAt = "", paidAt = "" } = hold;
      const shown: HoldDeposit = { id, customerName, customerEmail, bagName, total, deposit, balance, url, status, emailedAt, paidAt };
      return { ...piece, deposit: shown };
    })
  );
}

/**
 * Saves the order for a paid deposit. Square repeats its notices, so the same payment gives back the order
 * it already has. Null when this payment isn't the deposit of a hold, or its order has been deleted since.
 */
export async function saveHoldDeposit(
  db: Db,
  id: string,
  payment: { id: string; amount: number; buyerEmail: string; receiptUrl: string }
): Promise<{ order: any | null } | null> {
  return db.runTransaction(async (transaction) => {
    const holdSnap = await transaction.get(holdRef(db, id));
    const hold = holdSnap.exists ? (holdSnap.data() as HoldRecord) : null;
    if (!hold) return null;
    const orderRef = db.collection("orders").doc(id);
    if (hold.status === "paid") {
      if (hold.paymentId !== payment.id) return null;
      const saved = await transaction.get(orderRef);
      return { order: saved.exists ? { ...saved.data(), id } : null };
    }
    const bagSnap = await transaction.get(bagRef(db, hold.bagId));
    const bag: any = bagSnap.exists ? bagSnap.data() : null;
    const stillHeld = bag?.status === "on-hold" && bag.holdId === id;

    const nowIso = new Date().toISOString();
    const paid = Math.round(payment.amount * 100) / 100;
    const balance = Math.max(0, Math.round((hold.total - paid) * 100) / 100);
    const order = {
      id,
      orderId: id,
      heldBag: true,
      material: "leather",
      origin: "Remote_Invoice",
      source: "online_boutique",
      bagName: hold.bagName,
      bagPhoto: hold.bagPhoto,
      items: [{ item: { id: hold.bagId, name: hold.bagName, material: "leather", price: hold.total, retailPrice: hold.total }, quantity: 1 }],
      paymentId: payment.id,
      receiptUrl: payment.receiptUrl,
      tenderType: "SQUARE_LINK",
      total: hold.total,
      totalPrice: hold.total,
      payments: [{ id: `pay_${payment.id}`, amount: paid, date: nowIso, method: "square", squarePaymentId: payment.id, type: "deposit", note: "Deposit link" }],
      amountPaid: paid,
      balanceDue: balance,
      paymentStatus: balance > 0 ? "deposit_paid" : "paid_in_full",
      customerName: hold.customerName,
      customerEmail: hold.customerEmail || payment.buyerEmail,
      // The customer has paid, so the order is always saved. If the bag has moved on meanwhile, the order says so.
      ...(stillHeld ? {} : { notes: "Check this one: the hold had ended when the deposit was paid." }),
      status: balance > 0 ? "Deposit Paid" : "Paid In Full",
      createdAt: nowIso,
      updatedAt: nowIso
    };
    transaction.set(orderRef, order);
    transaction.update(holdRef(db, id), { status: "paid", paidAt: nowIso, paymentId: payment.id });
    return { order };
  });
}

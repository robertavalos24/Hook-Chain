import crypto from "crypto";
import { CHECKOUT_HOLD_MS } from "../src/lib/checkoutHold";
import { GIFT_FEE } from "../src/lib/gift";
import { leatherBagName, retouchedPhoto } from "../src/lib/leatherPieces";
import {
  DEFAULT_PREORDER_LIMIT,
  INVITE_HOURS,
  inviteRanOut,
  isPreorderOpen,
  preorderAmounts,
  readPreorderLimit,
  sortWaitlist,
  takesPreorders,
  type WaitlistEntry
} from "../src/lib/preorders";
import { LEATHER_COLLECTION, LEATHER_ORDER_PREFIX, type LeatherCheckoutInput } from "./leatherSales";

/**
 * Preorders for leather bags. Every change to who has a place goes through one small record
 * (the limit and the places being held), so two people can never take the last place together.
 */

export const PREORDER_BOOK = { collection: "leatherPreorders", doc: "places" };
export const WAITLIST_COLLECTION = "leatherWaitlist";

type Db = FirebaseFirestore.Firestore;
type Transaction = FirebaseFirestore.Transaction;

/** A place kept for someone: while a card is charged, or for an invited customer. */
interface HeldPlace {
  until: string;
  /** The payment using an invited customer's place right now, so one invitation can't buy two bags. */
  payment?: { id: string; until: string };
}

interface PreorderBook {
  limit: number;
  held: Record<string, HeldPlace>;
  openOrders: any[];
  waitlist: Array<WaitlistEntry & { token?: string }>;
  /** Places nobody has. An invitation can use one. */
  free: number;
  /** Places anyone can take. Places that open while people are waiting go to them first. */
  open: number;
}

const bookRef = (db: Db) => db.collection(PREORDER_BOOK.collection).doc(PREORDER_BOOK.doc);
const waitlistRef = (db: Db, id: string) => db.collection(WAITLIST_COLLECTION).doc(id);
const stillAhead = (iso: unknown, now: number) => Date.parse(String(iso || "")) > now;
const inMs = (now: number, ms: number) => new Date(now + ms).toISOString();

/** Reads who has a place. In a transaction, call it before any write. */
async function readBook(db: Db, now: number, transaction?: Transaction): Promise<PreorderBook> {
  const orders = db.collection("orders").where("preorder", "==", true);
  const people = db.collection(WAITLIST_COLLECTION);
  const [bookSnap, orderSnap, peopleSnap] = transaction
    ? await Promise.all([transaction.get(bookRef(db)), transaction.get(orders), transaction.get(people)])
    : await Promise.all([bookRef(db).get(), orders.get(), people.get()]);
  const saved: any = bookSnap.exists ? bookSnap.data() : {};
  const limit = readPreorderLimit(saved.limit) ?? DEFAULT_PREORDER_LIMIT;
  const held = Object.fromEntries(
    Object.entries((saved.held || {}) as Record<string, HeldPlace>).filter(([, place]) => stillAhead(place?.until, now))
  );
  const openOrders = orderSnap.docs.map((doc) => ({ ...doc.data(), id: doc.id })).filter(isPreorderOpen);
  const waitlist = peopleSnap.docs.map((doc) => ({ ...(doc.data() as WaitlistEntry), id: doc.id }));
  const free = Math.max(0, limit - openOrders.length - Object.keys(held).length);
  const someoneWaiting = waitlist.some((entry) => entry.status === "waiting");
  return { limit, held, openOrders, waitlist, free, open: someoneWaiting ? 0 : free };
}

const saveBook = (db: Db, transaction: Transaction, book: PreorderBook) =>
  transaction.set(bookRef(db), { limit: book.limit, held: book.held, updatedAt: new Date().toISOString() });

const findInvite = (book: PreorderBook, token: string, now: number) =>
  token ? book.waitlist.find((entry) => entry.token === token && entry.status === "invited" && !inviteRanOut(entry, now)) : undefined;

/** What the leather page needs: how many places are open, and whose invitation this is. */
export async function publicPreorderPlaces(db: Db, inviteToken = "") {
  const now = Date.now();
  const book = await readBook(db, now);
  const invite = findInvite(book, inviteToken, now);
  return {
    limit: book.limit,
    open: book.open,
    ...(invite ? { invite: { bagId: invite.bagId, name: invite.name, email: invite.email, expiresAt: invite.inviteExpiresAt } } : {})
  };
}

/** Why the last step said no. `full` sends the customer to the waitlist. */
class PlaceRefused extends Error {
  constructor(message: string, readonly full = false) {
    super(message);
  }
}

const FULL_MESSAGE = "All the preorder places are taken right now. Nothing was charged. Join the waitlist and we’ll email you when one opens.";

/** Keeps a place while the card is charged. Throws PlaceRefused when there isn't one. */
async function takePlace(db: Db, bagId: string, paymentKey: string, inviteToken: string): Promise<{ piece: any; inviteId: string }> {
  return db.runTransaction(async (transaction) => {
    const now = Date.now();
    const pieceSnap = await transaction.get(db.collection(LEATHER_COLLECTION).doc(bagId));
    const piece: any = pieceSnap.exists ? { ...pieceSnap.data(), id: bagId } : null;
    const book = await readBook(db, now, transaction);
    if (!piece || piece.visible === false || !takesPreorders(piece)) {
      throw new PlaceRefused("This bag isn’t taking preorders right now. Nothing was charged.");
    }
    const until = inMs(now, CHECKOUT_HOLD_MS);
    if (inviteToken) {
      const invite = findInvite(book, inviteToken, now);
      const place = invite && book.held[invite.id];
      if (!invite || !place) throw new PlaceRefused("This invitation has run out or was already used. Nothing was charged. Message us and we’ll help.");
      if (place.payment && stillAhead(place.payment.until, now)) {
        throw new PlaceRefused("A payment with this invitation is already going through. Give it a few minutes before trying again.");
      }
      // The place outlasts the payment, even when the invitation is about to run out.
      book.held[invite.id] = { until: place.until > until ? place.until : until, payment: { id: paymentKey, until } };
      saveBook(db, transaction, book);
      return { piece, inviteId: invite.id };
    }
    if (book.open < 1) throw new PlaceRefused(FULL_MESSAGE, true);
    book.held[paymentKey] = { until };
    saveBook(db, transaction, book);
    return { piece, inviteId: "" };
  });
}

/** Lets go of a place after a declined card. An invited customer keeps theirs and can try another card. */
async function letGoOfPlace(db: Db, paymentKey: string, inviteId: string): Promise<void> {
  await db.runTransaction(async (transaction) => {
    const book = await readBook(db, Date.now(), transaction);
    if (!inviteId) delete book.held[paymentKey];
    else if (book.held[inviteId]?.payment?.id === paymentKey) delete book.held[inviteId].payment;
    saveBook(db, transaction, book);
  });
}

export interface PreorderDeps {
  db: Db;
  square: { baseUrl: string; accessToken: string; locationId: string };
  fetch: typeof fetch;
  /** Called with the order when Square has charged the card but the database would not save it. */
  onUnsavedPaidOrder: (order: any, error: any) => Promise<void> | void;
  /** Called when Square never answered, so nobody knows yet whether the card was charged. */
  onUnclearPayment: (details: LeatherCheckoutInput & { orderId: string; bagName: string; total: number; deposit: number }) => void;
}

export type PreorderResult = { ok: true; order: any } | { ok: false; status: number; error: string; full?: boolean };

/** Takes one preorder: keep a place, charge half through Square at the studio's price, then save the order. */
export async function placeLeatherPreorder(input: LeatherCheckoutInput & { inviteToken?: string }, deps: PreorderDeps): Promise<PreorderResult> {
  const { db, square } = deps;
  const { inviteToken = "", ...details } = input;
  const key = `${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const orderId = `preorder_${key}`;
  // Square's notice about this payment is skipped by its "leather_" start: the order is saved right here.
  // The balance is paid later under the order's own number, which that check must not match.
  const depositReference = `${LEATHER_ORDER_PREFIX}dep_${key}`;

  let taken: { piece: any; inviteId: string };
  try {
    taken = await takePlace(db, input.bagId, key, inviteToken);
  } catch (err: any) {
    if (err instanceof PlaceRefused) return { ok: false, status: 409, error: err.message, full: err.full };
    throw err;
  }
  const { piece, inviteId } = taken;

  const giftFee = input.isGift ? GIFT_FEE : 0;
  const total = Math.round((Number(piece.price) + giftFee) * 100) / 100;
  const { deposit, balance } = preorderAmounts(total);
  const bagName = leatherBagName(piece);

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
        idempotency_key: depositReference,
        amount_money: { amount: Math.round(deposit * 100), currency: "USD" },
        location_id: square.locationId,
        buyer_email_address: input.customerEmail,
        reference_id: depositReference,
        note: `Hook & Chain leather preorder, deposit: ${bagName}`
      })
    });
    return { accepted: response.ok, data: (await response.json()) as any };
  };

  let answer: { accepted: boolean; data: any };
  try {
    // Asking again with the same key can't charge twice: Square returns the first payment.
    answer = await askSquare().catch(() => askSquare());
  } catch (err: any) {
    // The card may have been charged, so the place stays held until the hold runs out.
    console.error("[Leather Preorder] No answer from Square for", orderId, err?.message || err);
    deps.onUnclearPayment({ ...details, orderId, bagName, total, deposit });
    return { ok: false, status: 502, error: "We couldn’t confirm the payment with Square. Please message us before trying again, so you aren’t charged twice." };
  }
  const payment = answer.data?.payment;
  if (!answer.accepted || answer.data?.errors || !payment?.id) {
    await letGoOfPlace(db, key, inviteId).catch((err) => console.warn("[Leather Preorder] The place was not let go:", err?.message || err));
    return { ok: false, status: 400, error: answer.data?.errors?.[0]?.detail || "Your card was declined. Please check the details or try another card." };
  }

  const nowIso = new Date().toISOString();
  const photo = retouchedPhoto(String(piece.photos?.[0] || ""));
  const order: any = {
    id: orderId,
    orderId,
    preorder: true,
    material: "leather",
    source: "online_boutique",
    bagId: input.bagId,
    bagName,
    bagPhoto: photo.startsWith("/") ? `https://hookandchain.co${photo}` : photo,
    dueDate: piece.preorderReady,
    paymentId: payment.id,
    receiptUrl: payment.receipt_url || "",
    tenderType: "SQUARE_CARD",
    total,
    totalPrice: total,
    payments: [{ id: `pay_${payment.id}`, amount: deposit, date: nowIso, method: "square", squarePaymentId: payment.id, type: "deposit" }],
    amountPaid: deposit,
    balanceDue: balance,
    paymentStatus: "deposit_paid",
    deliveryMethod: input.deliveryMethod,
    shippingFee: 0,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    shippingAddress: input.shippingAddress,
    isGift: input.isGift,
    giftNote: input.giftNote,
    giftFee,
    ...(input.isGift ? { notes: `Gift wrap & note (+$${GIFT_FEE})${input.giftNote ? ` - note: "${input.giftNote}"` : ""}` } : {}),
    status: "Deposit Paid",
    createdAt: nowIso,
    updatedAt: nowIso
  };

  // The order takes over the place that was held for the payment.
  const saveOrder = () =>
    db.runTransaction(async (transaction) => {
      const book = await readBook(db, Date.now(), transaction);
      delete book.held[inviteId || key];
      saveBook(db, transaction, book);
      transaction.set(db.collection("orders").doc(orderId), order);
      if (inviteId && book.waitlist.some((entry) => entry.id === inviteId)) {
        transaction.update(waitlistRef(db, inviteId), { status: "ordered", orderId, orderedAt: nowIso, token: "" });
      }
    });
  try {
    await saveOrder().catch(() => saveOrder());
  } catch (err: any) {
    console.error("[Leather Preorder] Paid order was not saved:", orderId, payment.id, err?.message || err);
    await deps.onUnsavedPaidOrder(order, err);
  }
  return { ok: true, order };
}

// ── Waitlist ──────────────────────────────────────────────────────────

/** One line per email address, so joining twice doesn't take two turns. */
const waitlistId = (email: string) => crypto.createHash("sha256").update(email).digest("hex").slice(0, 24);

export type JoinResult = { ok: true } | { ok: false; status: number; error: string; placesOpen?: boolean };

export async function joinPreorderWaitlist(db: Db, body: any): Promise<JoinResult> {
  const line = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const name = line(body?.name, 80);
  const email = line(body?.email, 200).toLowerCase();
  const bagId = line(body?.bagId, 60);
  if (!name) return { ok: false, status: 400, error: "Add your name so we know who to write to." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { ok: false, status: 400, error: "That email address doesn’t look right. Please check it." };
  if (!/^[A-Za-z0-9_-]+$/.test(bagId)) return { ok: false, status: 400, error: "Refresh the page and pick the bag again." };

  return db.runTransaction(async (transaction): Promise<JoinResult> => {
    const now = Date.now();
    const pieceSnap = await transaction.get(db.collection(LEATHER_COLLECTION).doc(bagId));
    const book = await readBook(db, now, transaction);
    const piece: any = pieceSnap.exists ? pieceSnap.data() : null;
    if (!piece || piece.visible === false || !takesPreorders(piece)) {
      return { ok: false, status: 409, error: "This bag isn’t taking preorders right now." };
    }
    if (book.open > 0) return { ok: false, status: 409, placesOpen: true, error: "Good news: a place is open. You can preorder now." };

    const id = waitlistId(email);
    const onList = book.waitlist.find((entry) => entry.id === id);
    // A live invitation and a turn already in line are both kept; only the bag and the name change.
    const keepsTurn = onList && (onList.status === "waiting" || (onList.status === "invited" && !inviteRanOut(onList, now)));
    const wanted = { name, bagId, bagName: leatherBagName(piece) };
    if (keepsTurn) transaction.update(waitlistRef(db, id), wanted);
    else transaction.set(waitlistRef(db, id), { id, email, ...wanted, status: "waiting", joinedAt: new Date(now).toISOString() });
    return { ok: true };
  });
}

/** What the admin shows. Invitation links stay on the server. */
export async function studioPreorders(db: Db) {
  const now = Date.now();
  const book = await readBook(db, now);
  return {
    limit: book.limit,
    taken: book.openOrders.length,
    held: Object.keys(book.held).length,
    free: book.free,
    waitlist: sortWaitlist(book.waitlist).map(({ token: _token, ...entry }) => ({ ...entry, inviteRanOut: inviteRanOut(entry, now) }))
  };
}

export async function setPreorderLimit(db: Db, limit: number): Promise<void> {
  await db.runTransaction(async (transaction) => {
    const book = await readBook(db, Date.now(), transaction);
    saveBook(db, transaction, { ...book, limit });
  });
}

export type InviteResult = { ok: true; entry: WaitlistEntry } | { ok: false; status: number; error: string };

/**
 * Holds a free place for one person on the waitlist and emails them the private link. When the email
 * doesn't go out, the place goes back and they return to their turn.
 */
export async function inviteFromWaitlist(
  db: Db,
  id: string,
  sendInvite: (entry: WaitlistEntry, token: string, piece: any) => Promise<boolean>
): Promise<InviteResult> {
  const token = crypto.randomBytes(24).toString("hex");
  const invited = await db.runTransaction(async (transaction) => {
    const now = Date.now();
    const book = await readBook(db, now, transaction);
    const entry = book.waitlist.find((one) => one.id === id);
    if (!entry || entry.status === "ordered") return { error: "That person is no longer on the waitlist." };
    if (entry.status === "invited" && !inviteRanOut(entry, now)) return { error: `${entry.name} already has an invitation.` };
    const pieceSnap = await transaction.get(db.collection(LEATHER_COLLECTION).doc(entry.bagId));
    const piece: any = pieceSnap.exists ? { ...pieceSnap.data(), id: entry.bagId } : null;
    if (!piece || piece.visible === false || !takesPreorders(piece)) {
      return { error: `${entry.bagName} isn’t taking preorders. Turn its preorders on and check its ready date, then invite ${entry.name}.` };
    }
    if (book.free < 1) return { error: `All ${book.limit} places are taken. Ship or hand over a preorder, or raise the limit, to open one.` };
    const inviteExpiresAt = inMs(now, INVITE_HOURS * 60 * 60 * 1000);
    const change = { status: "invited" as const, token, invitedAt: new Date(now).toISOString(), inviteExpiresAt };
    book.held[id] = { until: inviteExpiresAt };
    saveBook(db, transaction, book);
    transaction.update(waitlistRef(db, id), change);
    return { entry: { ...entry, ...change }, before: entry, piece };
  });
  if (!("entry" in invited)) return { ok: false, status: 409, error: invited.error };

  const sent = await sendInvite(invited.entry, token, invited.piece).catch(() => false);
  if (sent) return { ok: true, entry: invited.entry };
  await db.runTransaction(async (transaction) => {
    const book = await readBook(db, Date.now(), transaction);
    delete book.held[id];
    saveBook(db, transaction, book);
    if (book.waitlist.some((one) => one.id === id && one.token === token)) {
      const { status, invitedAt = "", inviteExpiresAt = "" } = invited.before;
      transaction.update(waitlistRef(db, id), { status, invitedAt, inviteExpiresAt, token: "" });
    }
  });
  return { ok: false, status: 502, error: `The email to ${invited.entry.name} didn’t go out, so they weren’t invited. Try again in a minute.` };
}

/** Takes someone off the waitlist, and frees the place if one was held for them. */
export async function removeFromWaitlist(db: Db, id: string): Promise<void> {
  await db.runTransaction(async (transaction) => {
    const book = await readBook(db, Date.now(), transaction);
    delete book.held[id];
    saveBook(db, transaction, book);
    transaction.delete(waitlistRef(db, id));
  });
}

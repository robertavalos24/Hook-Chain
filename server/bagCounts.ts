import { FieldValue } from "firebase-admin/firestore";
import { isCheckoutHoldActive, isHeldForAnother } from "../src/lib/checkoutHold";
import { dallasDay } from "../src/lib/dallasDay";
import { leatherBagName } from "../src/lib/leatherPieces";
import { bagsTaken, donatedQuantity, fieldsToPutBack, type ReturnedBag, type TakenBag } from "../src/lib/orderBags";
import { isEntryOfOrder } from "../src/lib/orderEntries";
import { fieldsAfterReturn, fieldsAfterTaking, readyCount } from "../src/lib/readyMadeStock";
import { isCustomPiece } from "../src/lib/registerSale";
import { BOOKS, DONATION_BOOKS } from "./books";
import { LEATHER_COLLECTION } from "./leatherSales";

/**
 * How many of each bag are ready to sell: what a register sale or a donation takes, and what comes back when
 * an order is deleted or a donation is undone. Each is one step in the database: it is saved whole or not at
 * all, and a second press finds nothing left to do.
 */

type Db = FirebaseFirestore.Firestore;

const BAGS = "materials";

/** The entries in the books that fit, wherever they are kept. */
async function entriesWhere(db: Db, fits: (entry: any, book: string) => boolean): Promise<FirebaseFirestore.DocumentReference[]> {
  const found: FirebaseFirestore.DocumentReference[] = [];
  for (const book of BOOKS) {
    const all = await db.collection(book).get();
    // An entry can also carry its name inside it
    all.docs.filter((doc) => fits({ ...doc.data(), id: doc.id }, book) || fits(doc.data(), book)).forEach((doc) => found.push(doc.ref));
  }
  return found;
}

interface CartBag {
  id: string;
  name: string;
  quantity: number;
}

/** The crochet bags in a register sale, each once. Typed amounts have no count; leather has its own code. */
function crochetBags(cart: any[]): CartBag[] {
  const bags = new Map<string, CartBag>();
  for (const line of cart) {
    const item = line?.item;
    if (!item?.id || isCustomPiece(item) || item.material === "leather") continue;
    const id = String(item.id);
    const quantity = (bags.get(id)?.quantity ?? 0) + Math.max(1, Number(line.quantity) || 1);
    bags.set(id, { id, name: item.name || "This bag", quantity });
  }
  return [...bags.values()];
}

/** Why the register can't sell the crochet bags in a sale right now, asked before a card is charged. Empty when it can. */
export async function registerBagProblem(db: Db, cart: any[]): Promise<string> {
  for (const { id, name, quantity } of crochetBags(cart)) {
    const snap = await db.collection(BAGS).doc(id).get();
    if (!snap.exists) continue;
    if (isCheckoutHoldActive(snap.data())) return `${name} is being bought online right now. Try again in a few minutes.`;
    const left = readyCount(snap.data());
    if (left < quantity) return left ? `There ${left === 1 ? "is" : "are"} only ${left} of ${name}.` : `${name} is sold out.`;
  }
  return "";
}

/** A bag that a register sale took off, with how many are left. `fields` is what was saved on it. */
export interface SoldBag extends CartBag {
  newStock: number;
  material?: "leather";
  fields: Record<string, any>;
}

/**
 * Reads the sale's crochet bags in the step that saves the sale, before any writes. `take` takes them off. `missing`
 * names the ones there weren't enough of: they are paid for and gone all the same, and someone else may have bought
 * them too. `gone` names the ones that aren't in the studio any more. An order paid online gives its number, because
 * its bag was kept for it.
 */
export async function lockBagsForSale(
  db: Db,
  transaction: FirebaseFirestore.Transaction,
  cart: any[],
  onlineOrderId?: string
): Promise<{ missing: string[]; gone: string[]; take: (nowIso: string) => SoldBag[] }> {
  const found: Array<{ ref: FirebaseFirestore.DocumentReference; bag: any; line: CartBag; held: boolean }> = [];
  const gone: string[] = [];
  for (const line of crochetBags(cart)) {
    const ref = db.collection(BAGS).doc(line.id);
    const bag = (await transaction.get(ref)).data();
    if (bag) found.push({ ref, bag, line, held: isHeldForAnother(bag, onlineOrderId) });
    else gone.push(line.name);
  }
  return {
    gone,
    // One of them is for whoever else is paying online right now
    missing: found.filter(({ bag, line, held }) => readyCount(bag) < line.quantity + (held ? 1 : 0)).map(({ line }) => line.name),
    take: (nowIso) =>
      found.map(({ ref, bag, line, held }) => {
        const fields = { ...fieldsAfterTaking(bag, line.quantity, "Sold"), updatedAt: nowIso };
        transaction.update(ref, held && fields.stock > 0 ? fields : { ...fields, checkoutHold: FieldValue.delete() });
        return { ...line, newStock: fields.stock, fields };
      })
  };
}

/** Whether this is the order that was asked for. One without a number is never it. */
export function isOrder(order: any, orderId: string): boolean {
  return [order?.id, order?.orderId].some((id) => Boolean(id) && String(id) === orderId);
}

/** The bags one order took. An order saved twice took them once. `entries` are the books. */
export function takenByCopies(copies: any[], entries: any[]): TakenBag[] {
  return copies.map((copy) => bagsTaken(copy, entries)).find((bags) => bags.length > 0) ?? [];
}

/** One of those bags as it is once it's back, or null when there is nothing to put back. */
export function returnedBag(line: TakenBag, bag: any, orderId: string, nowIso: string): ReturnedBag | null {
  const fields = fieldsToPutBack(line, bag, orderId);
  if (!fields) return null;
  const name = line.leather ? leatherBagName(bag) : String(bag.name || "The bag");
  const { id, quantity, leather } = line;
  return { id, name, quantity, count: leather ? 1 : Number(fields.stock), leather, fields: { ...fields, updatedAt: nowIso } };
}

/** Deletes an order with its entries in the books and, when asked, puts its bags back on sale. */
export async function deleteOrder(
  db: Db,
  orderId: string,
  putBagsBack: boolean,
  nowIso = new Date().toISOString()
): Promise<{ orders: any[]; returned: ReturnedBag[]; entryIds: string[] }> {
  // Older orders can be kept under another name than their own id, or twice.
  const all = await db.collection("orders").get();
  const found = all.docs.filter((doc) => doc.id === orderId || isOrder(doc.data(), orderId));
  const linked = found.map((doc) => String(doc.data().bookkeepingId || "")).filter(Boolean);
  const entryRefs = await entriesWhere(db, (entry) => isEntryOfOrder(entry, orderId, linked));

  return db.runTransaction(async (transaction) => {
    const read = async (refs: FirebaseFirestore.DocumentReference[]) => (await Promise.all(refs.map((ref) => transaction.get(ref)))).filter((doc) => doc.exists);
    const copies = await read(found.map((doc) => doc.ref));
    const entries = await read(entryRefs);
    const orders: any[] = copies.map((copy) => ({ id: copy.id, ...copy.data() }));

    const back: Array<{ ref: FirebaseFirestore.DocumentReference; bag: ReturnedBag }> = [];
    // How many a donation took is in its entry in the books
    for (const line of putBagsBack ? takenByCopies(orders, entries.map((entry) => ({ ...entry.data(), id: entry.id }))) : []) {
      const ref = db.collection(line.leather ? LEATHER_COLLECTION : BAGS).doc(line.id);
      const bag = returnedBag(line, (await transaction.get(ref)).data(), orderId, nowIso);
      if (bag) back.push({ ref, bag });
    }

    [...copies, ...entries].forEach((doc) => transaction.delete(doc.ref));
    back.forEach(({ ref, bag }) => transaction.update(ref, bag.fields));
    return { orders, returned: back.map(({ bag }) => bag), entryIds: [...new Set(entries.map((entry) => entry.id))] };
  });
}

/** Everything a donation has ever written on a bag. */
const DONATION_MARKS = [
  "isDonated", "donated", "donatedAt", "donatedDate", "donatedTo", "donationEvent", "donationAmount",
  "taxWriteOff", "writeOff", "writeOffAmount", "donationNotes", "donationId", "donationRecordId"
];

interface Donation {
  /** The entry's. The same donation sent twice under one id gives the bag away once. */
  id?: string;
  bagId: string;
  name: string;
  quantity: number;
  /** What they are worth together. */
  amount: number;
  to: string;
  /** What else the books say of it: the day, the customer, notes. */
  more?: any;
}

/**
 * Gives a bag away: its count, its entry in the books and a note of it among the orders. `isNew` is false when it
 * was put down before. Null when the bag is gone.
 */
export async function donateBag(
  db: Db,
  { id, bagId, name, quantity, amount, to, more = {} }: Donation,
  nowIso = new Date().toISOString()
): Promise<{ bag: any; entry: any; order: any; isNew: boolean } | null> {
  const bagRef = db.collection(BAGS).doc(bagId);
  const entryRef = id ? db.collection("bookkeeping").doc(id) : db.collection("bookkeeping").doc();
  const newOrder = db.collection("orders").doc();

  return db.runTransaction(async (transaction) => {
    const [bagSnap, entrySnap] = await Promise.all([transaction.get(bagRef), transaction.get(entryRef)]);
    const was = { ...bagSnap.data(), id: bagId };
    if (entrySnap.exists) {
      const entry: any = entrySnap.data();
      return { bag: was, entry, order: (await transaction.get(db.collection("orders").doc(entry.orderId))).data(), isNew: false };
    }
    if (!bagSnap.exists) return null;

    // While some are left the bag stays on sale. The last one marks it as donated.
    const fields = fieldsAfterTaking(was, quantity, "Donated");
    const changes = {
      ...fields,
      ...(fields.isDonated ? { donatedAt: nowIso, donatedTo: to, donationEvent: to, taxWriteOff: true, writeOffAmount: amount } : {}),
      updatedAt: nowIso
    };
    const entry = {
      ...more,
      date: more.date || dallasDay(nowIso),
      description: more.description || `Donation: ${quantity}x ${name} to ${to}`,
      receiptStatus: more.receiptStatus || "Completed",
      id: entryRef.id,
      orderId: newOrder.id,
      selectedBagId: bagId,
      itemId: bagId,
      bagId,
      createdAt: nowIso,
      eventName: to,
      itemName: name,
      quantity,
      takenFromStock: Math.min(readyCount(was), quantity),
      amount,
      totalBill: amount,
      retailValue: amount,
      category: "donation",
      type: "donation"
    };
    const order = {
      id: newOrder.id,
      bookkeepingId: entry.id,
      status: "Donated",
      orderType: "DONATION",
      items: [{ id: bagId, name, quantity }],
      recipeId: name,
      yarnColorName: "Donation",
      totalPrice: 0,
      customPrice: 0,
      retailValue: amount,
      createdAt: nowIso,
      date: more.date || nowIso,
      customerName: to,
      customerContact: "Donation",
      deliveryMethod: "pickup",
      eventName: to,
      notes: `Donation Receipt:\nItem: ${name} (x${quantity})\nRetail Value: $${amount.toFixed(2)}`
    };
    transaction.update(bagRef, changes);
    transaction.set(entryRef, entry);
    transaction.set(newOrder, order);
    return { bag: { ...was, ...changes }, entry, order, isNew: true };
  });
}

/**
 * Whether an entry in the books is a donation of exactly this bag. Another bag of the same name is not. An entry
 * that doesn't say what it is goes by where it's kept: a changed sale also leaves a copy among the donations.
 */
export function isDonationOfBag(entry: any, bagId: string, amongDonations = false): boolean {
  if (!entry) return false;
  const kind = String(entry.category || entry.type || entry.sourceType || "");
  const donation = kind ? /donation/i.test(kind) : amongDonations;
  return donation && [entry.selectedBagId, entry.itemId, entry.bagId, entry.materialId].some((id) => String(id ?? "").trim() === bagId);
}

/** A bag as it is once its donation is undone: no marks, and as many back as the books say were given away. */
export function bagAfterUndo(bag: any, entries: any[], nowIso: string) {
  // One entry can be kept in two places
  const once = new Map(entries.map((entry) => [String(entry.id), entry]));
  const returned = [...once.values()].reduce((sum, entry) => sum + donatedQuantity(entry), 0);
  const changed = { ...fieldsAfterReturn(bag, returned, { donationUndone: true }), donationUndoneAt: nowIso, updatedAt: nowIso };
  const next: any = { ...bag, ...changed };
  DONATION_MARKS.forEach((mark) => delete next[mark]);
  return { bag: next, changed, returned };
}

/**
 * Takes the donation off a bag: its marks, its entries in the books, and the count it took. The orders
 * are left alone. Null when there is no such bag.
 */
export async function undoDonation(
  db: Db,
  bagId: string,
  nowIso = new Date().toISOString()
): Promise<{ bag: any; returned: number; removedIds: string[] } | null> {
  const refs = await entriesWhere(db, (entry, book) => isDonationOfBag(entry, bagId, DONATION_BOOKS.includes(book)));

  return db.runTransaction(async (transaction) => {
    const bagRef = db.collection(BAGS).doc(bagId);
    const oldRef = db.collection("bags").doc(bagId);
    const [bagSnap, oldSnap, ...found] = await Promise.all([bagRef, oldRef, ...refs].map((ref) => transaction.get(ref)));
    if (!bagSnap.exists) return null;

    const entries = found.filter((entry) => entry.exists);
    const { bag, changed, returned } = bagAfterUndo(
      { id: bagId, ...bagSnap.data() },
      entries.map((entry) => ({ ...entry.data(), id: entry.id })),
      nowIso
    );
    const changes = { ...changed, ...Object.fromEntries(DONATION_MARKS.map((mark) => [mark, FieldValue.delete()])) };
    transaction.update(bagRef, changes);
    // Bags from the first months can have a second, older record
    if (oldSnap.exists) transaction.update(oldRef, changes);
    entries.forEach((entry) => transaction.delete(entry.ref));
    return { bag, returned, removedIds: [...new Set(entries.map((entry) => entry.id))] };
  });
}

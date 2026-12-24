/**
 * The books. An entry is kept in `bookkeeping`, a donation in `donations` as well, and older expenses in
 * `expenses`. A few older entries are under the same names with a capital letter.
 */

import { bookCategory, givenBag, isMoneyOut, isOtherExpense } from "../src/lib/bookEntry";
import { dallasToday, dayOf } from "../src/lib/dallasDay";
import { isDonationNote } from "../src/lib/orderStatus";

type Db = FirebaseFirestore.Firestore;

export const DONATION_BOOKS = ["donations", "Donations"];
const BOOKS = [...DONATION_BOOKS, "bookkeeping", "Bookkeeping", "expenses", "Expenses"];

/** The three that the studio's pages list. */
const LISTED = ["bookkeeping", "expenses", "donations"] as const;

type Books = Record<(typeof LISTED)[number], any[]>;

/** What is kept of an entry in one of the books, under the record's own name. */
export interface Kept {
  book: string;
  name: string;
  entry: any;
}

/**
 * Whether an entry says for itself what it is or when it was made. Changing an entry used to write it into
 * all three books, so a changed sale also stood among the expenses and the donations. Such a copy says
 * neither, and the entry itself does.
 */
const saysWhatItIs = (entry: any): boolean => Boolean(entry.category || entry.type || entry.createdAt);

/** Every record of these books, under the id the admin knows it by: an older one can carry its id inside it. */
export async function readRecords(db: Db, books: readonly string[] = BOOKS) {
  const read = async (book: string) =>
    (await db.collection(book).get()).docs.map((doc) => ({ book, name: doc.id, ref: doc.ref, entry: { id: doc.id, ...doc.data() } as any }));
  return (await Promise.all(books.map(read))).flat();
}

/** The same out of the server's own copy, which has no names of its own. */
export const recordsIn = (own: any): Kept[] =>
  LISTED.flatMap((book) => (Array.isArray(own[book]) ? own[book] : []).filter(Boolean).map((entry: any) => ({ book, name: String(entry.id), entry })));

/** What the three books hold, without such copies. */
function booksOf(records: Kept[]): Books {
  const known = new Set(records.filter(({ entry }) => saysWhatItIs(entry)).map(({ entry }) => String(entry.id)));
  const entriesOf = (name: string) =>
    records.filter(({ book, entry }) => book === name && (saysWhatItIs(entry) || !known.has(String(entry.id)))).map(({ entry }) => entry);
  return { bookkeeping: entriesOf("bookkeeping"), expenses: entriesOf("expenses"), donations: entriesOf("donations") };
}

/** Everything in the books. Fails when a part can't be read, so half never passes for all. */
export const readBooks = async (db: Db): Promise<Books> => booksOf(await readRecords(db, LISTED));

/** What the bookkeeping page lists of all this. */
export const listedOf = (records: Kept[]): any[] => bookEntries(booksOf(records));

/** A new entry. A donation that was put down without picking its bag only names one, which may still be for sale. */
export const asPutDown = (entry: any): any => (bookCategory(entry) === "donation" && !givenBag(entry).length ? { ...entry, bagTyped: true } : entry);

/** Where an entry is kept: a donation in two places. */
const placesOf = (entry: any): string[] => (bookCategory(entry) === "donation" ? ["bookkeeping", "donations"] : ["bookkeeping"]);

/** Puts an entry down, a donation in both of its places at once. Answers the names of the books it went into. */
export async function addEntry(db: Db, entry: any): Promise<string[]> {
  const books = placesOf(entry);
  const batch = db.batch();
  books.forEach((book) => batch.set(db.collection(book).doc(String(entry.id)), entry, { merge: true }));
  await batch.commit();
  return books;
}

/** Of everything that is kept of one entry, the record that the books list. */
function ownRecord<T extends Kept>(kept: T[]): T {
  const own = kept.filter(({ entry }) => saysWhatItIs(entry));
  const books: string[] = [...LISTED, ...BOOKS];
  return [...(own.length ? own : kept)].sort((a, b) => books.indexOf(a.book) - books.indexOf(b.book))[0];
}

interface Change {
  /** The entry as the books list it, before the change and after it. */
  was: any;
  entry: any;
  /** What is kept of it from then on, and which records go. */
  puts: Kept[];
  gone: Kept[];
}

/**
 * What a change makes of everything that is kept of one entry. One that is made another kind is kept the way an entry of
 * that kind is put down today, so no copy says that it is still something else. Null when nothing is kept of it.
 */
export function planChange(kept: Kept[], updates: Record<string, any>): Change | null {
  if (!kept.length) return null;
  const own = ownRecord(kept);
  const was = asListed(own);
  if (!updates.category) {
    const changed = (each: Kept): Kept => ({ ...each, entry: { ...each.entry, ...updates } });
    const says = kept.filter(({ entry }) => saysWhatItIs(entry));
    return { was, entry: asListed(changed(own)), puts: (says.length ? says : kept).map(changed), gone: [] };
  }
  const { sourceType, vendor, selectedBagId, itemId, bagId, orderId, ...rest } = was;
  // What was put down as something else took no bag out of the shop, so a donation made of it only names one
  const bag = updates.category === "donation" && bookCategory(was) !== "donation" ? { bagTyped: true } : { selectedBagId, itemId, bagId };
  // What was spent is no part of an order: it would go when that is deleted
  const order = isMoneyOut(updates) ? {} : { orderId };
  const entry: any = { ...rest, eventName: rest.eventName || vendor, ...bag, ...order, ...updates, kindChosen: true };
  const puts = placesOf(entry).map((book) => ({ book, name: own.name, entry }));
  return { was, entry: asListed(puts[0]), puts, gone: kept.filter((each) => !puts.some((put) => put.book === each.book && put.name === each.name)) };
}

/** What the order of a donated bag says of it: the same as the entry. */
export function orderOfDonation(entry: any) {
  const { itemName, eventName, date } = entry;
  const [bagId] = givenBag(entry);
  const quantity = Number(entry.quantity) || 1;
  const amount = Number(entry.retailValue ?? entry.amount) || 0;
  return {
    bookkeepingId: String(entry.id),
    ...(bagId ? { items: [{ id: bagId, name: itemName, quantity }] } : {}),
    recipeId: itemName,
    retailValue: amount,
    date,
    customerName: eventName,
    eventName,
    notes: `Donation Receipt:\nItem: ${itemName} (x${quantity})\nRetail Value: $${amount.toFixed(2)}`
  };
}

/** What a changed entry changes in its donation's order. Notes that the studio wrote there itself stay. */
function changesToOrder(order: any, { was, entry }: Change): Record<string, unknown> {
  const before: any = orderOfDonation(was);
  const now = Object.entries(orderOfDonation(entry));
  return Object.fromEntries(now.filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(before[field]) && (field !== "notes" || order.notes === before.notes)));
}

/**
 * Saves a change to an entry wherever it is kept, and to the order of a donated bag, all at once. Null when the entry isn't
 * in the books any more.
 */
export async function changeEntry(db: Db, id: string, updates: Record<string, unknown>): Promise<{ entry: any; kept: Kept[]; order?: any } | null> {
  const found = (await readRecords(db)).filter(({ entry }) => String(entry.id) === id);
  return db.runTransaction(async (transaction) => {
    const now = await Promise.all(found.map(async ({ book, name, ref }) => ({ book, name, doc: await transaction.get(ref) })));
    const change = planChange(now.filter(({ doc }) => doc.exists).map(({ book, name, doc }) => ({ book, name, entry: { id: name, ...doc.data() } })), updates);
    if (!change) return null;
    const { entry, puts, gone } = change;
    const orderRef = entry.orderId ? db.collection("orders").doc(String(entry.orderId)) : null;
    const order = orderRef && (await transaction.get(orderRef)).data();
    const changes = isDonationNote(order) ? changesToOrder(order, change) : {};

    puts.forEach((put) => transaction.set(db.collection(put.book).doc(put.name), put.entry));
    gone.forEach(({ book, name }) => transaction.delete(db.collection(book).doc(name)));
    if (!Object.keys(changes).length) return { entry, kept: puts };
    transaction.update(orderRef!, changes);
    return { entry, kept: puts, order: { id: orderRef!.id, ...order, ...changes } };
  });
}

/** Deletes an entry wherever it is kept, copies included, all at once. */
export async function deleteEntry(db: Db, id: string): Promise<void> {
  const batch = db.batch();
  (await readRecords(db)).filter(({ entry }) => String(entry.id) === id).forEach(({ ref }) => batch.delete(ref));
  await batch.commit();
}

/** The entries that the bookkeeping page counts under "Other expenses", with the doubles that it doesn't list. */
export function expenseIds(records: Kept[]): Set<string> {
  const listed = records.filter(({ book }) => (LISTED as readonly string[]).includes(book));
  const ids = [...new Set(listed.map(({ entry }) => String(entry.id)))];
  return new Set(ids.filter((id) => isOtherExpense(asListed(ownRecord(listed.filter(({ entry }) => String(entry.id) === id))))));
}

/** Deletes every expense, together with the copies of it. Answers which entries went. */
export async function clearExpenses(db: Db): Promise<Set<string>> {
  const records = await readRecords(db);
  const cleared = expenseIds(records);
  const going = records.filter(({ entry }) => cleared.has(String(entry.id)));
  // The database takes at most 500 in one step
  for (let from = 0; from < going.length; from += 500) {
    const batch = db.batch();
    going.slice(from, from + 500).forEach(({ ref }) => batch.delete(ref));
    await batch.commit();
  }
  return cleared;
}

/** What the bookkeeping page lists: every entry once, the newest first. */
export function bookEntries({ bookkeeping, expenses, donations }: Books): any[] {
  const listed = new Map<string, any>();
  const looks = new Set<string>();
  const all = [...bookkeeping.map(fromBookkeeping), ...expenses.map(fromExpenses), ...donations.map(fromDonations)];
  // A donation is kept in two places, and older expenses were sometimes put down twice under two ids. What says which kind
  // was picked for it was put down on purpose: two such sales of one day are two.
  for (const entry of [...all.filter((entry) => entry.kindChosen), ...all.filter((entry) => !entry.kindChosen)]) {
    const who = String(entry.vendor || entry.customerName || entry.eventName || "").trim().toLowerCase();
    const what = String(entry.description || entry.itemName || "").trim().toLowerCase();
    const look = `${String(entry.date || "").trim()}|${Number(entry.amount || 0).toFixed(2)}|${who}|${what}`;
    if (listed.has(String(entry.id)) || (!entry.kindChosen && looks.has(look))) continue;
    looks.add(look);
    listed.set(String(entry.id), entry);
  }
  const when = (entry: any) => new Date(entry.date || entry.createdAt || 0).getTime();
  return [...listed.values()].sort((a, b) => when(b) - when(a));
}

/** An entry is what the studio put it down as. Older ones don't always say they are a donation, but who or what they name does. */
function readsLikeDonation(entry: any): boolean {
  if (/donation/i.test(`${entry.category} ${entry.type}`)) return true;
  if (entry.kindChosen) return false;
  const who = String(entry.eventName || entry.vendor || "");
  const what = String(entry.description || entry.itemName || entry.notes || "");
  return /donation|resource center|bingo/i.test(who) || /donation|two sam clutches/i.test(what);
}

/** An entry the way the pages get it, out of the book it is kept in. */
const asListed = ({ book, entry }: Kept): any => ({ bookkeeping: fromBookkeeping, expenses: fromExpenses, donations: fromDonations })[book.toLowerCase()]!(entry);

function fromBookkeeping(entry: any) {
  const donation = readsLikeDonation(entry);
  const category = donation ? "donation" : entry.category || "expense";
  return {
    date: dayOf(entry) || dallasToday(),
    amount: Number(entry.retailValue ?? entry.totalBill ?? 0),
    ...entry,
    category,
    type: donation ? "donation" : entry.type || category
  };
}

function fromExpenses(entry: any) {
  const donation = readsLikeDonation(entry);
  const amount = Number(entry.amount ?? entry.cost ?? entry.totalBill ?? entry.retailValue ?? 0);
  return {
    date: dayOf(entry) || "2026-08-25",
    amount,
    retailValue: amount,
    totalBill: amount,
    eventName: entry.vendor || (donation ? "Resource Center Dallas" : "Studio expense"),
    itemName: entry.description || (donation ? "Sam Clutch" : entry.category || "Expense"),
    description: entry.notes || "",
    quantity: 1,
    receiptStatus: entry.receiptPhoto || entry.receiptImage ? "Verified Receipt" : "Logged",
    notes: "",
    vendor: "",
    sourceType: donation ? "donation" : "expense",
    ...entry,
    category: donation ? "donation" : entry.category || "expense",
    type: donation ? "donation" : entry.type || "expense"
  };
}

function fromDonations(entry: any) {
  const amount = Number(entry.amount ?? entry.retailValue ?? entry.totalBill ?? 0);
  return {
    date: dayOf(entry) || dallasToday(),
    amount,
    retailValue: amount,
    totalBill: amount,
    category: "donation",
    type: "donation",
    eventName: entry.customerName || "Community Donation",
    itemName: entry.description || "Artisan Goods",
    description: `Donation: ${Number(entry.quantity) || 1}x ${entry.itemName || "Bag"}`,
    quantity: 1,
    receiptStatus: "Completed",
    notes: "",
    sourceType: "donation",
    ...entry
  };
}

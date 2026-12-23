/**
 * The books. An entry is kept in `bookkeeping`, a donation in `donations` as well, and older expenses in
 * `expenses`. A few older entries are under the same names with a capital letter.
 */

type Db = FirebaseFirestore.Firestore;

export const DONATION_BOOKS = ["donations", "Donations"];
export const BOOKS = [...DONATION_BOOKS, "bookkeeping", "Bookkeeping", "expenses", "Expenses"];

interface Books {
  bookkeeping: any[];
  expenses: any[];
  donations: any[];
}

/**
 * Whether an entry says for itself what it is or when it was made. Changing an entry used to write it into
 * all three books, so a changed sale also stood among the expenses and the donations. Such a copy says
 * neither, and the entry itself does.
 */
const saysWhatItIs = (entry: any): boolean => Boolean(entry.category || entry.type || entry.createdAt);

/** Every record of these books, under the id the admin knows it by: an older one can carry its id inside it. */
async function readRecords(db: Db, books: string[]) {
  const read = async (book: string) => (await db.collection(book).get()).docs.map((doc) => ({ book, ref: doc.ref, entry: { id: doc.id, ...doc.data() } as any }));
  return (await Promise.all(books.map(read))).flat();
}

/** Everything in the books, without such copies. Fails when a part can't be read, so half never passes for all. */
export async function readBooks(db: Db): Promise<Books> {
  const records = await readRecords(db, ["bookkeeping", "expenses", "donations"]);
  const known = new Set(records.filter(({ entry }) => saysWhatItIs(entry)).map(({ entry }) => String(entry.id)));
  const entriesOf = (name: string) =>
    records.filter(({ book, entry }) => book === name && (saysWhatItIs(entry) || !known.has(String(entry.id)))).map(({ entry }) => entry);
  return { bookkeeping: entriesOf("bookkeeping"), expenses: entriesOf("expenses"), donations: entriesOf("donations") };
}

/** Puts an entry down, a donation in both of its places at once. Answers the names of the books it went into. */
export async function addEntry(db: Db, entry: any): Promise<string[]> {
  const books = String(entry.category || entry.type || "").toLowerCase().includes("donation") ? ["bookkeeping", "donations"] : ["bookkeeping"];
  const batch = db.batch();
  books.forEach((book) => batch.set(db.collection(book).doc(String(entry.id)), entry, { merge: true }));
  await batch.commit();
  return books;
}

/** Saves a change to an entry wherever it is kept, all at once. False when it isn't in the books any more. */
export async function changeEntry(db: Db, id: string, updates: Record<string, unknown>): Promise<boolean> {
  const records = (await readRecords(db, BOOKS)).filter(({ entry }) => String(entry.id) === id);
  if (!records.length) return false;
  const own = records.filter(({ entry }) => saysWhatItIs(entry));
  const batch = db.batch();
  (own.length ? own : records).forEach(({ ref }) => batch.update(ref, updates));
  await batch.commit();
  return true;
}

/** Deletes an entry wherever it is kept, copies included, all at once. */
export async function deleteEntry(db: Db, id: string): Promise<void> {
  const batch = db.batch();
  (await readRecords(db, BOOKS)).filter(({ entry }) => String(entry.id) === id).forEach(({ ref }) => batch.delete(ref));
  await batch.commit();
}

/** Deletes every expense, together with the copies of it. Answers how many records went. */
export async function clearExpenses(db: Db): Promise<number> {
  const records = await readRecords(db, BOOKS);
  const cleared = new Set(records.filter(({ book, entry }) => isExpense(entry, book) && saysWhatItIs(entry)).map(({ entry }) => String(entry.id)));
  const going = records.filter(({ book, entry }) => isExpense(entry, book) || (!saysWhatItIs(entry) && cleared.has(String(entry.id))));
  // The database takes at most 500 in one step
  for (let from = 0; from < going.length; from += 500) {
    const batch = db.batch();
    going.slice(from, from + 500).forEach(({ ref }) => batch.delete(ref));
    await batch.commit();
  }
  return going.length;
}

/** Whether an entry is an expense. Sales, materials for an order and donations are not, wherever they are kept. */
export function isExpense(entry: any, book: string): boolean {
  if (readsLikeDonation(entry)) return false;
  const category = String(entry.category || entry.type || "").toLowerCase();
  return book === "expenses" || (book === "bookkeeping" && (["expense", "operating expense", "overhead"].includes(category) || entry.sourceType === "expense"));
}

/** What the bookkeeping page lists: every entry once, the newest first. */
export function bookEntries({ bookkeeping, expenses, donations }: Books): any[] {
  const listed = new Map<string, any>();
  const looks = new Set<string>();
  for (const entry of [...bookkeeping.map(fromBookkeeping), ...expenses.map(fromExpenses), ...donations.map(fromDonations)]) {
    // A donation is kept in two places, and older expenses were sometimes put down twice under two ids.
    const who = String(entry.vendor || entry.customerName || entry.eventName || "").trim().toLowerCase();
    const what = String(entry.description || entry.itemName || "").trim().toLowerCase();
    const look = `${String(entry.date || "").trim()}|${Number(entry.amount || 0).toFixed(2)}|${who}|${what}`;
    if (listed.has(String(entry.id)) || looks.has(look)) continue;
    looks.add(look);
    listed.set(String(entry.id), entry);
  }
  const when = (entry: any) => new Date(entry.date || entry.createdAt || 0).getTime();
  return [...listed.values()].sort((a, b) => when(b) - when(a));
}

/** The day an entry was made, for one without a date of its own. */
const dayMade = (entry: any): string => (typeof entry.createdAt === "string" ? entry.createdAt.split("T")[0] : "");
const today = () => new Date().toISOString().split("T")[0];

/** Older entries don't always say they are a donation, but who or what they name does. */
function readsLikeDonation(entry: any): boolean {
  const who = String(entry.eventName || entry.vendor || "").toLowerCase();
  const what = String(entry.description || entry.itemName || entry.notes || "").toLowerCase();
  return (
    [entry.category, entry.type, who, what].some((said) => /donation/i.test(String(said || ""))) ||
    ["resource center", "bingo"].some((name) => who.includes(name)) ||
    what.includes("two sam clutches")
  );
}

function fromBookkeeping(entry: any) {
  const donation = readsLikeDonation(entry);
  const category = donation ? "donation" : entry.category || "expense";
  return {
    date: dayMade(entry) || today(),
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
    date: dayMade(entry) || "2026-08-25",
    amount,
    retailValue: amount,
    totalBill: amount,
    eventName: entry.vendor || (donation ? "Resource Center Dallas" : "Atelier Expense"),
    itemName: entry.description || (donation ? "Sam Clutch" : entry.category ? `Studio ${entry.category}` : "Operational Supply"),
    description: entry.notes || "",
    quantity: 1,
    receiptStatus: entry.receiptPhoto || entry.receiptImage ? "Verified Receipt" : "Logged",
    notes: entry.vendor ? `Vendor: ${entry.vendor}` : "",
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
    date: dayMade(entry) || today(),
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

/**
 * Starts the built server (dist/server.cjs) with a database in memory, then changes and deletes entries in
 * the books the way the bookkeeping page does, and looks at what is saved, what the admin lists and what
 * the shop sells. It can't reach the live database. Run after `npm run build`:  npm run test:books
 */
import assert from "assert";
import { startStudioServer } from "./studioServer";

const { ask, tell, saved, log, stop } = await startStudioServer(Number(process.env.BOOKS_PORT || 3986));

const PHOTO = "https://res.cloudinary.com/k8ue88kp/image/upload/v1/bag.jpg";
const MADE = "2026-12-01T10:00:00.000Z";
const NAVY = {
  "materials/navy": { id: "navy", name: "Chelsea in Navy", category: "Ready-Made", retailType: "ready-made", retailPrice: 140, imageUrl: PHOTO, status: "Available", stock: 1, Current_Stock: 1 }
};

const entry = (id: string, category: string, eventName: string, itemName: string, amount: number, date: string, over: any = {}) => ({
  id, category, type: category, eventName, itemName, amount, retailValue: amount, totalBill: amount, quantity: 1, date, description: `${itemName}, ${eventName}`, createdAt: MADE, ...over
});
const SALE = entry("sale", "sale", "Oak Cliff market", "Chelsea in Navy", 140, "2026-12-01");
const GIFT = entry("gift", "donation", "Dallas Hope Center", "Sam Clutch in Rust", 95, "2026-12-02", { selectedBagId: "rust" });
const BOXES = { id: "boxes", category: "Shipping", vendor: "Paper Co", description: "Boxes", amount: 9, date: "2026-12-03", createdAt: MADE };
// A sale is kept in one place, a donation in two, and older expenses have a list of their own.
const BOOKS: Record<string, any> = { "bookkeeping/sale": SALE, "bookkeeping/gift": GIFT, "donations/gift": GIFT, "expenses/boxes": BOXES };

/** What the pop-up that edits an entry sends. */
const typed = (eventName: string, itemName: string, amount: number, date: string) => ({
  eventName, customerName: "", itemName, retailValue: amount, amount, totalBill: amount, quantity: 1, date, notes: "", receiptStatus: "Completed",
  description: `Updated: 1x ${itemName} (${eventName})`, updatedAt: "2026-12-20T10:00:00.000Z"
});
const TYPED: Record<string, any> = {
  sale: typed("Oak Cliff market", "Chelsea in Navy", 150, "2026-12-01"),
  gift: typed("Dallas Hope Center", "Sam Clutch in Rust", 100, "2026-12-02"),
  boxes: typed("Paper Co", "Boxes", 12, "2026-12-03")
};
const change = (id: string, updates: any = TYPED[id]) => ask("PUT", `/api/bookkeeping/${id}`, updates);
const everything = (): Promise<string[]> => tell({ paths: true });

/** The entries the admin lists, as "sale 150", the newest first. The page opens with the same list that it re-reads. */
async function listed(): Promise<Record<string, string>> {
  const read = async (at: string, rowsOf: (body: any) => any[]) => {
    const rows = rowsOf((await ask("GET", at)).body);
    assert.strictEqual(new Set(rows.map((row) => row.id)).size, rows.length, `${at} lists an entry twice: ${rows.map((row) => row.id)}`);
    const days = rows.map((row) => row.date);
    assert.deepStrictEqual(days, [...days].sort().reverse(), `${at} doesn't start with the newest`);
    return Object.fromEntries(rows.map((row) => [row.id, `${row.category} ${row.amount}`]));
  };
  const opened = await read("/api/db/state", (body) => body.data.bookkeeping);
  assert.deepStrictEqual(opened, await read("/api/bookkeeping", (body) => body.data), "the page opens with one list and re-reads another");
  return opened;
}
async function onSale(): Promise<string[]> {
  return (await ask("GET", `/api/public/catalog?_t=${Date.now()}`)).body.data.readyMadeBags.map((bag: any) => bag.id);
}

const CHECKS: Array<[string, () => Promise<void>]> = [
  ["a changed entry stays what it was, where it was", async () => {
    await tell({ seed: { ...NAVY, ...BOOKS } });
    assert.deepStrictEqual([await listed(), await onSale()], [{ boxes: "Shipping 9", gift: "donation 95", sale: "sale 140" }, ["navy"]]);
    for (const id of ["sale", "gift", "boxes"]) assert.strictEqual((await change(id)).status, 200, id);
    assert.deepStrictEqual(await listed(), { boxes: "Shipping 12", gift: "donation 100", sale: "sale 150" });
    assert.deepStrictEqual(await everything(), Object.keys({ ...BOOKS, ...NAVY }).sort());
    for (const [at, before] of Object.entries(BOOKS)) {
      const after = await saved(at);
      assert.deepStrictEqual({ ...after, updatedAt: "" }, { ...before, ...TYPED[before.id], updatedAt: "" }, at);
    }
  }],
  ["a changed sale doesn't take the bag of that name out of the shop", async () => {
    await tell({ seed: { ...NAVY, ...BOOKS } });
    await change("sale");
    assert.deepStrictEqual(await onSale(), ["navy"]);
  }],
  ["only what was sent changes", async () => {
    const two = { ...SALE, quantity: 2 };
    await tell({ seed: { "bookkeeping/sale": two } });
    assert.strictEqual((await change("sale", { notes: "Paid cash" })).status, 200);
    const { updatedAt, ...sale } = await saved("bookkeeping/sale");
    assert.deepStrictEqual(sale, { ...two, notes: "Paid cash" });
  }],
  ["an older entry kept under a capital letter", async () => {
    await tell({ seed: { "Bookkeeping/sale": SALE } });
    assert.strictEqual((await change("sale")).status, 200);
    assert.deepStrictEqual([(await saved("Bookkeeping/sale")).amount, await everything()], [150, ["Bookkeeping/sale"]]);
  }],
  ["an older entry that carries its id inside it, under another name", async () => {
    const copies = { "expenses/sale": { ...TYPED.sale, id: "sale" }, "donations/sale": { ...TYPED.sale, id: "sale" } };
    await tell({ seed: { ...NAVY, "bookkeeping/a1b2c3": SALE, ...copies } });
    assert.deepStrictEqual([await listed(), await onSale()], [{ sale: "sale 140" }, ["navy"]]);
    assert.strictEqual((await change("sale")).status, 200);
    assert.deepStrictEqual([(await saved("bookkeeping/a1b2c3")).amount, await listed()], [150, { sale: "sale 150" }]);
    assert.strictEqual((await ask("DELETE", "/api/bookkeeping/sale")).status, 200);
    assert.deepStrictEqual(await everything(), Object.keys(NAVY));
  }],
  ["an entry that is gone isn't brought back in pieces", async () => {
    await tell({ seed: BOOKS });
    const gone = await change("nope", TYPED.sale);
    assert.deepStrictEqual([gone.status, gone.body.error], [409, "This entry isn't in your books any more. It may have been deleted on another device."]);
    assert.deepStrictEqual(await everything(), Object.keys(BOOKS).sort());
  }],
  ["copies that older changes left behind are not entries of their own", async () => {
    // A changed entry used to be written into all three books.
    const copies = Object.fromEntries(["sale", "gift", "boxes"].flatMap((id) => ["bookkeeping", "expenses", "donations"].map((book) => [`${book}/${id}`, { ...TYPED[id], id }])));
    const mixed = Object.fromEntries(Object.entries({ ...copies, ...BOOKS }).map(([at, was]) => [at, { ...was, ...TYPED[was.id] }]));
    await tell({ seed: { ...NAVY, ...mixed } });
    assert.deepStrictEqual([await listed(), await onSale()], [{ boxes: "Shipping 12", gift: "donation 100", sale: "sale 150" }, ["navy"]]);
    // Changed once more, it still reads right. Its copies stay copies, even when the change says what it is.
    await change("sale", { ...typed("Oak Cliff market", "Chelsea in Navy", 160, "2026-12-01"), category: "sale" });
    assert.deepStrictEqual([await listed(), await onSale()], [{ boxes: "Shipping 12", gift: "donation 100", sale: "sale 160" }, ["navy"]]);
    // Deleted, it takes its copies along.
    assert.strictEqual((await ask("DELETE", "/api/bookkeeping/sale")).status, 200);
    assert.deepStrictEqual([await listed(), (await everything()).filter((at) => at.endsWith("/sale"))], [{ boxes: "Shipping 12", gift: "donation 100" }, []]);
  }],
  ["an entry says what it is with its category, its kind or the time it was made", async () => {
    for (const says of [{ category: "sale" }, { type: "sale" }, { createdAt: MADE }]) {
      const copy = { ...TYPED.sale, id: "sale" };
      await tell({ seed: { ...NAVY, "bookkeeping/sale": { ...copy, ...says }, "expenses/sale": copy, "donations/sale": copy } });
      assert.deepStrictEqual(await onSale(), ["navy"], JSON.stringify(says));
    }
  }],
  ["an entry is listed once, the way the books have it, and so are two that look alike", async () => {
    const twine = { category: "Yarn", vendor: "Yarn Barn", description: "Twine", amount: 5, date: "2026-08-03" };
    await tell({ seed: { "bookkeeping/gift": GIFT, "donations/gift": { ...GIFT, amount: 90 }, "expenses/twine": twine, "expenses/again": twine } });
    assert.deepStrictEqual(await listed(), { gift: "donation 95", twine: "Yarn 5" });
  }],
  ["clearing the expenses takes their copies along, and leaves every donation and sale", async () => {
    const copy = { ...TYPED.boxes, id: "boxes" };
    const rent = entry("rent", "expense", "Oak Cliff studio", "Rent", 600, "2026-12-01");
    // Older donations: two put down among the expenses, and one that doesn't say what it is
    const older = { category: "expense", vendor: "Resource Center Dallas", description: "Sam Clutch", amount: 95, date: "2026-08-02" };
    const older2 = { ...older, date: "2026-08-03" };
    const plain = { itemName: "Ella B in Rust", eventName: "Dallas Hope Center", retailValue: 140, date: "2026-08-01" };
    const gifts = { "expenses/older": older, "bookkeeping/older2": older2, "donations/plain": plain };
    // More than the database takes in one step
    const many = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`expenses/tag${i}`, { category: "Tags", vendor: "Paper Co", amount: i + 1, date: "2026-07-01" }]));
    await tell({ seed: { ...BOOKS, ...gifts, ...many, "bookkeeping/rent": rent, "bookkeeping/boxes": copy, "donations/boxes": copy } });
    await tell({ refuseSaves: true });
    assert.strictEqual((await ask("POST", "/api/expenses/clear-all")).status, 500);
    await tell({ refuseSaves: false });
    assert.strictEqual(Object.keys(await listed()).length, 507);
    assert.strictEqual((await ask("POST", "/api/expenses/clear-all")).status, 200);
    assert.deepStrictEqual(await listed(), { gift: "donation 95", older: "donation 95", older2: "donation 95", plain: "donation 140", sale: "sale 140" });
    assert.deepStrictEqual(await everything(), ["bookkeeping/gift", "bookkeeping/sale", "donations/gift", ...Object.keys(gifts)].sort());
  }],
  ["an older donation that is kept in one place, and doesn't say what it is", async () => {
    await tell({ seed: { ...NAVY, "donations/old": { itemName: "Chelsea in Navy", eventName: "Dallas Hope Center", retailValue: 140, date: "2026-08-01" } } });
    assert.deepStrictEqual([await onSale(), await listed()], [[], { old: "donation 140" }]);
    assert.strictEqual((await change("old", { retailValue: 150 })).status, 200);
    assert.deepStrictEqual(await listed(), { old: "donation 150" });
  }],
  ["when the records can't be reached, it says so and nothing changes", async () => {
    await tell({ seed: BOOKS, refuseSaves: true });
    assert.deepStrictEqual([(await change("gift")).status, (await ask("DELETE", "/api/bookkeeping/gift")).status], [500, 500]);
    await tell({ refuseSaves: false });
    assert.deepStrictEqual(await listed(), { boxes: "Shipping 9", gift: "donation 95", sale: "sale 140" });
  }]
];

const wrong: string[] = [];
for (const [name, check] of CHECKS) {
  await check().catch((error) => wrong.push(`${name}\n${error.message}`));
}
stop();
if (wrong.length) {
  console.error(`verify-books: ${wrong.length} of ${CHECKS.length} failed\n\n${wrong.join("\n\n")}\n\n${log()}`);
  process.exitCode = 1;
} else {
  console.log("verify-books: passed");
}

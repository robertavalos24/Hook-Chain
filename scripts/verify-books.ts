/**
 * Starts the built server (dist/server.cjs) with a database in memory, then changes and deletes entries in
 * the books the way the bookkeeping page does, and looks at what is saved, what the admin lists and what
 * the shop sells. It can't reach the live database. Run after `npm run build`:  npm run test:books
 */
import assert from "assert";
import { bookEntries } from "../server/books";
import { startStudioServer } from "./studioServer";

const { ask, askAsCustomer, tell, saved, paths, ownCopy, log, stop } = await startStudioServer(Number(process.env.BOOKS_PORT || 3986));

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
/** What the server keeps for itself, to show while the records can't be read: the same entries, the same way. */
const inOwnCopy = () => bookEntries(JSON.parse(ownCopy()));
const byId = (entries: any[]) => Object.fromEntries(entries.map((entry) => [entry.id, entry]));
const listedNow = async () => byId((await ask("GET", "/api/bookkeeping")).body.data);

/** Entries that are another kind than they were put down as: what the books hold, the entry, and what it is made. */
const { selectedBagId: _bag, ...NAMED } = { ...GIFT, itemName: "Chelsea in Navy" };
const COPY = { id: "sale", eventName: "Oak Cliff market", itemName: "Chelsea in Navy", amount: 140, retailValue: 140, date: "2026-12-01" };
const OTHERWISE: Array<[what: string, books: Record<string, any>, id: string, category: string, type: string, listed: string, kept: string]> = [
  ["a fee that was put down as a sale", { "bookkeeping/sale": SALE }, "sale", "market", "market_fee", "market 140", "bookkeeping/sale"],
  ["a sale that was put down as a donation", { "bookkeeping/gift": NAMED, "donations/gift": NAMED }, "gift", "sale", "sale", "sale 95", "bookkeeping/gift"],
  ["a donation among the older expenses", { "expenses/boxes": BOXES }, "boxes", "donation", "donation", "donation 9", "bookkeeping/boxes donations/boxes"],
  ["an older donation that is kept in one place, and doesn't say what it is", { "donations/old": { itemName: "Chelsea in Navy", retailValue: 140, date: "2026-08-01" } }, "old", "expense", "expense", "expense 140", "bookkeeping/old"],
  ["an older one with its id inside it, and its copies", { "bookkeeping/a1b2c3": SALE, "expenses/sale": COPY, "donations/sale": COPY }, "sale", "cogs", "cogs", "cogs 140", "bookkeeping/a1b2c3"],
  ["an older one kept under a capital letter", { "Bookkeeping/sale": SALE }, "sale", "expense", "expense", "expense 140", "bookkeeping/sale"],
  ["a donation whose two records don't agree", { "bookkeeping/gift": NAMED, "donations/gift": { ...NAMED, amount: 90, retailValue: 90, totalBill: 90 } }, "gift", "sale", "sale", "sale 95", "bookkeeping/gift"],
  ["an older expense with a copy among the entries", { "expenses/boxes": BOXES, "bookkeeping/boxes": { ...TYPED.boxes, id: "boxes" } }, "boxes", "market", "market_fee", "market 9", "bookkeeping/boxes"],
  ["one that says who was paid in an older way", { "bookkeeping/boxes": BOXES }, "boxes", "market", "market_fee", "market 9", "bookkeeping/boxes"]
];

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
    await change("boxes", { notes: "Two rolls" });
    assert.deepStrictEqual(byId(inOwnCopy()), await listedNow(), "nor are they in the server's own copy");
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
  ["two that were put down alike on purpose are two", async () => {
    await tell({ seed: { ...NAVY, "materials/navy": { ...NAVY["materials/navy"], stock: 3, Current_Stock: 3 } } });
    const sale = { category: "market", type: "market_sale", eventName: "Oak Cliff market", itemName: "Sam Clutch", amount: 100, retailValue: 100, date: "2026-12-13" };
    for (const id of ["one", "two"]) assert.strictEqual((await ask("POST", "/api/bookkeeping", { ...sale, id })).status, 200);
    const given = { itemId: "navy", itemName: "Chelsea in Navy", eventName: "Dallas Hope Center", quantity: 1, amount: 140, date: "2026-12-12" };
    for (const id of ["first", "second"]) assert.strictEqual((await ask("POST", "/api/donate-ready-made", { ...given, id })).status, 200);
    assert.deepStrictEqual(await listed(), { one: "market 100", two: "market 100", first: "donation 140", second: "donation 140" });
    // An older one that was put down twice, and is changed: its double stays out of the list
    const twine = { category: "Yarn", vendor: "Yarn Barn", description: "Twine", amount: 5, date: "2026-08-03" };
    await tell({ seed: { "expenses/again": twine, "expenses/twine": twine } });
    assert.strictEqual((await change("again", { kindChosen: true, notes: "Two rolls" })).status, 200);
    assert.deepStrictEqual(await listed(), { again: "Yarn 5" });
    await tell({ seed: { "expenses/again": twine, "expenses/twine": { ...twine, kindChosen: true } } });
    assert.deepStrictEqual(await listed(), { twine: "Yarn 5" }, "whichever of them comes first");
  }],
  ["an entry can be made another kind, and is kept like one from then on", async () => {
    for (const [what, books, id, category, type, says, kept] of OTHERWISE) {
      await tell({ seed: { ...NAVY, ...books } });
      await listed();
      const made = await change(id, { category, type, notes: "Lot 12" });
      assert.strictEqual(made.status, 200, what);
      assert.deepStrictEqual([await listed(), (await everything()).join(" "), await onSale()], [{ [id]: says }, `${kept} materials/navy`, ["navy"]], what);
      const { [id]: now } = await listedNow();
      assert.deepStrictEqual(made.body.entry, now, `${what}: the page is told how it is listed now`);
      const [before] = bookEntries({ bookkeeping: [], expenses: [], donations: [], [Object.keys(books)[0].split("/")[0].toLowerCase()]: [{ id, ...(Object.values(books)[0] as any) }] });
      for (const field of ["date", "amount", "itemName", "createdAt", "quantity"]) assert.strictEqual(now[field], before[field], `${what}: ${field}`);
      assert.strictEqual(now.eventName, before.eventName || before.vendor, `${what}: who it names`);
      assert.deepStrictEqual([now.notes, now.type, now.kindChosen, now.sourceType, now.vendor], ["Lot 12", type, true, undefined, undefined], `${what}: nothing says it is something else`);
      assert.deepStrictEqual(byId(inOwnCopy()), { [id]: now }, `${what}: the server's own copy has it the same way`);
    }
  }],
  ["an entry that is made money out belongs to no order any more", async () => {
    // It would go with that order when it is deleted, and until then that order's sale would be missing from the books
    for (const [category, type, orderId] of [["expense", "expense", undefined], ["cogs", "cogs", undefined], ["market", "market_fee", undefined], ["market", "market_sale", "o1"], ["donation", "donation", "o1"]]) {
      await tell({ seed: { "bookkeeping/sale": { ...SALE, orderId: "o1" } } });
      assert.strictEqual((await change("sale", { kindChosen: true, category, type })).status, 200);
      assert.strictEqual((await saved("bookkeeping/sale")).orderId, orderId, type);
    }
  }],
  ["an entry that was deleted on another device while it was made another kind stays gone", async () => {
    for (const updates of [{ kindChosen: true, category: "sale", type: "sale" }, { amount: 5 }]) {
      // The first look finds it, and the next one doesn't
      await tell({ seed: BOOKS, meanwhile: { "bookkeeping/gift": null, "donations/gift": null } });
      assert.deepStrictEqual([(await change("gift", updates)).status, await everything()], [409, ["bookkeeping/sale", "expenses/boxes"]], JSON.stringify(updates));
    }
  }],
  ["the order of a donated bag says what its entry says", async () => {
    await tell({ seed: { ...NAVY, "materials/navy": { ...NAVY["materials/navy"], stock: 3, Current_Stock: 3 } } });
    await ask("POST", "/api/donate-ready-made", { id: "given", itemId: "navy", itemName: "Chelsea in Navy", eventName: "Dallas Hope Center", quantity: 1, amount: 140, date: "2026-12-02" });
    const [at] = await paths("orders");
    const order = await saved(at);
    const updates = { kindChosen: true, category: "donation", type: "donation", eventName: "Gay Bingo", quantity: 2, amount: 200, retailValue: 200, totalBill: 200, date: "2026-12-05", notes: "Lot 12" };
    const reply = await change("given", updates);
    const follows = {
      ...order, customerName: "Gay Bingo", eventName: "Gay Bingo", retailValue: 200, date: "2026-12-05", items: [{ id: "navy", name: "Chelsea in Navy", quantity: 2 }],
      notes: "Donation Receipt:\nItem: Chelsea in Navy (x2)\nRetail Value: $200.00"
    };
    assert.deepStrictEqual([reply.status, await saved(at), reply.body.order], [200, follows, follows]);
    assert.strictEqual((await saved("materials/navy")).stock, 2, "the bags stay as they are");
    assert.deepStrictEqual(JSON.parse(ownCopy()).orders, [follows]);
    // What the studio wrote on the order itself stays
    await tell({ put: { [at]: { ...follows, customerName: "Kim, for the Bingo", notes: "Picked up by Kim" } } });
    await change("given", { ...updates, amount: 150, retailValue: 150, totalBill: 150 });
    assert.deepStrictEqual(await saved(at), { ...follows, customerName: "Kim, for the Bingo", notes: "Picked up by Kim", retailValue: 150 });
    // A customer's own order never follows an entry, and neither does one that is gone come back
    const theirs = { id: "o1", customerName: "Ana Ruiz", status: "Donated", bookkeepingId: "given", items: [{ id: "navy", name: "Chelsea in Navy", quantity: 1 }], total: 140 };
    for (const orderId of ["o1", "gone"]) {
      await tell({ seed: { "orders/o1": theirs, "bookkeeping/given": { ...GIFT, id: "given", orderId } } });
      assert.strictEqual((await change("given", updates)).status, 200);
      assert.deepStrictEqual([await saved("orders/o1"), await paths("orders")], [theirs, ["orders/o1"]]);
    }
  }],
  ["a donation that only names its bag takes none out of the shop", async () => {
    const past = async () => (await askAsCustomer("GET", "/api/public/past-bag/chelsea-in-navy")).status;
    await tell({ seed: NAVY, later: 700 });
    for (const [id, at] of [["typed", "/api/bookkeeping"], ["other", "/api/donations"]]) assert.strictEqual((await ask("POST", at, { ...NAMED, id })).status, 200);
    assert.deepStrictEqual([await listed(), await onSale(), await past()], [{ typed: "donation 95", other: "donation 95" }, ["navy"], 200]);
    // One that was put down with its bag picked does take it
    await ask("POST", "/api/bookkeeping", { ...NAMED, id: "picked", selectedBagId: "navy" });
    assert.deepStrictEqual(await onSale(), []);
    // Made a donation later on, it is only a name too, also when a bag was picked for it once
    await tell({ seed: { ...NAVY, "bookkeeping/sale": { ...SALE, selectedBagId: "navy" } }, later: 1400 });
    assert.strictEqual((await change("sale", { kindChosen: true, category: "donation", type: "donation" })).status, 200);
    assert.deepStrictEqual([await listed(), await onSale(), await past()], [{ sale: "donation 140" }, ["navy"], 200]);
    // An older one doesn't say how it was put down: its bag has left the shop, and stays gone when the entry is changed
    await tell({ seed: { ...NAVY, "bookkeeping/gift": NAMED, "donations/gift": NAMED }, later: 2100 });
    assert.deepStrictEqual([await onSale(), await past()], [[], 404]);
    await change("gift", { kindChosen: true, category: "donation", type: "donation", notes: "Lot 12" });
    await tell({ later: 2800 });
    assert.deepStrictEqual([await onSale(), await past()], [[], 404]);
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
    assert.deepStrictEqual(byId(inOwnCopy()), await listedNow(), "the server's own copy too");
  }],
  ["clearing the expenses clears the market fees too, and leaves what was bought for the bags", async () => {
    const at = (id: string, category: string, type: string) => ({ [`bookkeeping/${id}`]: { ...entry(id, category, "Oak Cliff market", id, 50, "2026-12-13", { type, kindChosen: true }) } });
    const kept = { ...at("stall", "market", "market_sale"), ...at("yarn", "cogs", "cogs"), ...at("gift", "donation", "donation") };
    const wool = { category: "Raw materials", vendor: "Yarn Barn", amount: 44, date: "2026-08-04" };
    const ads = { category: "Marketing", vendor: "Print Co", amount: 12, date: "2026-08-05" };
    await tell({ seed: { ...kept, ...at("fee", "market", "market_fee"), ...at("tags", "expense", "expense"), "donations/tags": entry("tags", "expense", "x", "x", 50, "2026-12-13"), "expenses/wool": wool, "expenses/ads": ads } });
    await listed();
    assert.strictEqual((await ask("POST", "/api/expenses/clear-all")).status, 200);
    assert.deepStrictEqual(await everything(), [...Object.keys(kept), "expenses/wool"].sort());
    assert.deepStrictEqual(byId(inOwnCopy()), await listedNow(), "the server's own copy too");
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

/**
 * The books page: what it lists, what it adds up, and what its form asks for and saves. A market fee is money out, a
 * cancelled entry counts nowhere, every donation counts once, and a row says what can be done with it.
 *
 * Run: npm run test:books-page
 */
import assert from "assert";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { bookEntries, clearExpenses, readBooks } from "../server/books";
import { ReadyMadeDonationModal } from "../src/ReadyMadeDonationModal";
import BookEntryForm from "../src/components/BookEntryForm";
import { BookkeepingLedger } from "../src/components/BookkeepingLedger";
import {
  blankDraft, bookCategory, draftOf, draftToOpen, entryChanges, entryKind, entryToAdd, gaveABag, givenAwayTo, givenBagKeys, howMany, isTouched, kindOf, KINDS,
  marketsToPick, withAmount, withBag, withKind, withMarket, withoutBag, withQuantity, withTypedBag, type EntryDraft, type KindId
} from "../src/lib/bookEntry";
import { bookRows, bookSheet, bookTotals, EVERYTHING, rowActions, rowChanges, shownRows, stitchingIn, type BookFilter } from "../src/lib/bookRows";
import { dallasToday } from "../src/lib/dallasDay";
import { entryPutDownWith, putDownTogether } from "../src/lib/orderEntries";
import { toCsv } from "../src/lib/studioReports";
import { photoAtWidth } from "../src/utils/cloudinary";
import { memoryDb } from "./memoryDb";

(globalThis as any).React = React; // some of the parts leave it to the build
// React warns that what is drawn here can't measure itself. It doesn't matter for the words.
const complain = console.error;
console.error = (...said: unknown[]) => void (String(said[0]).includes("useLayoutEffect") || complain(...said));
const words = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const render = (part: any, props: any) => renderToStaticMarkup(React.createElement(part, props));
const nothing = () => {};

const draw = (records: any[], orders: any[] = [], more: any = {}): string =>
  render(BookkeepingLedger, { records, orders, onAddRecord: nothing, onUpdateRecord: nothing, onDeleteRecord: nothing, showToast: nothing, ...more });
const total = (html: string, what: string) => html.match(new RegExp(`data-testid="bookkeeping-total-${what}"[^>]*>([^<]*)<`))?.[1];
const totals = (html: string) => ["revenue", "cogs", "expenses", "net-profit", "donations"].map((what) => total(html, what)).join(" ");
const tabs = (html: string) => [...html.matchAll(/<button[^>]*>([^<]* \(\d+\))<\/button>/g)].map(([, name]) => words(name)).join(", ");
/** One line for each entry in the table: its cells between bars, without the one that holds its menu. */
const lines = (html: string): string[] =>
  html.match(/<tbody[^>]*>(.*?)<\/tbody>/s)![1].split("</tr>").slice(0, -1).map((row) => row.split("</td>").slice(0, 6).map(words).join(" | ").replace(/ +/g, " "));
/** The same entries as a phone shows them. */
const cards = (html: string): string[] => html.split('data-testid="mobile-bookkeeping-card-list"')[1].split('data-testid="bookkeeping-table"')[0].split('data-testid="bookkeeping-card-').slice(1).map((card) => words(`<${card}`));

const MADE = "2026-12-20T18:00:00.000Z";
const SOLD = "2026-12-19T18:00:00.000Z";
/** An entry the way the form puts it down now. */
const typed = (id: string, category: string, type: string, eventName: string, itemName: string, amount: number, over: any = {}) => ({
  id, category, type, kindChosen: true, eventName, customerName: "", itemName, amount, retailValue: amount, totalBill: amount, quantity: 1, date: "2026-12-20",
  createdAt: MADE, receiptStatus: "Completed", notes: "", ...over
});
/** A bag of $100 that takes $18.01 of yarn and hardware. */
const order = (id: string, over: any = {}) => ({
  id, orderId: id, customerName: "Ana Ruiz", customerEmail: "ana@example.com", bagName: "Sam Clutch - Black", total: 100, status: "Shipped", deliveryMethod: "shipping",
  shippingAddress: "1 Elm Street, Dallas", trackingNumber: "9400", createdAt: SOLD, payments: [{ id: `pay_${id}`, amount: 100, date: SOLD, method: "square", type: "other" }], ...over
});
const FEE = typed("fee", "market", "market_fee", "Oak Cliff market", "Table fee", 50, { notes: "Two tables by the door" });
const STALL = typed("stall", "market", "market_sale", "Oak Cliff market", "Sam Clutch - Red", 200, { quantity: 2, customerName: "Kim Lee", notes: "Paid cash" });
const YARN = typed("yarn", "cogs", "cogs", "Yarn Barn", "10 skeins of black", 60);
const TAGS = typed("tags", "expense", "expense", "Paper shop", "Tags", 10);
const GIFT = typed("gift", "donation", "donation", "Dallas Hope Center", "Sam Clutch - Plum", 80);
/** What the shop's oldest books hold: typed before anybody asked for a kind. */
const older = (id: string, over: any) => ({ id, date: "2026-11-02", amount: 25, ...over });
const listed = (books: any) => bookEntries({ bookkeeping: [], expenses: [], donations: [], ...books });

// ---- What the page adds up ----
function whatItAddsUp() {
  assert.strictEqual(totals(draw([], [order("comm_1")])), "$100.00 $18.01 $0.00 $81.99 $0.00");
  const fee = draw([FEE], [order("comm_1")]);
  assert.strictEqual(totals(fee), "$100.00 $18.01 $50.00 $31.99 $0.00", "a market fee is money out");
  assert.strictEqual(tabs(fee), "All (3), Sales & Orders (1), Bag costs (1), Other expenses (1), Markets (1), Donations (0)", "it is listed with the expenses and with the markets");
  assert.strictEqual(totals(draw([{ ...FEE, type: "market", kindChosen: undefined }])), "$50.00 $0.00 $0.00 $50.00 $0.00", "one put down as a market sale stays one until it is changed");
  assert.strictEqual(totals(draw([FEE, STALL, YARN, TAGS, GIFT])), "$200.00 $60.00 $60.00 $80.00 $80.00");

  // An older expense is one, whatever it was for
  for (const category of ["Marketing", "Market Fees", "Wholesale yarn", "Retail supplies", "Shipping", "Software", "expense", undefined]) {
    assert.strictEqual(totals(draw(listed({ expenses: [older("x", { category, vendor: "Shop", description: "Cards" })] }))), "$0.00 $0.00 $25.00 -$25.00 $0.00", `an older expense for ${category}`);
  }
  assert.strictEqual(totals(draw(listed({ expenses: [older("x", { category: "Raw Materials (wholesale)", vendor: "Shop", description: "Yarn" })] }))), "$0.00 $25.00 $0.00 -$25.00 $0.00");
  assert.strictEqual(totals(draw(listed({ expenses: [older("x", { category: "Other", vendor: "Gay Bingo", description: "Two Sam Clutches" })] }))), "$0.00 $0.00 $0.00 $0.00 $25.00", "an older donation among them still is one");

  // What was cancelled is kept, and counts nowhere
  const off = { receiptStatus: "Voided" };
  const cancelled = draw([FEE, STALL, YARN, TAGS, GIFT].map((entry) => ({ ...entry, ...off })), [order("comm_1")]);
  assert.strictEqual(totals(cancelled), "$100.00 $18.01 $0.00 $81.99 $0.00", "a cancelled entry counts nowhere");
  assert.ok(lines(cancelled).includes("Dec 20, 2026 | Paper shop | Expense | Tags Cancelled, not counted | | $10.00"), lines(cancelled).join("\n"));
  assert.ok(words(draw([STALL, { ...STALL, id: "off", ...off }, GIFT, { ...GIFT, id: "off2", ...off }])).includes("1 sale "), "nor among the sales and the bags it counts");
  for (const word of ["void", "Cancelled", "canceled"]) assert.strictEqual(totals(draw([{ ...TAGS, receiptStatus: word }])), "$0.00 $0.00 $0.00 $0.00 $0.00", word);
  for (const word of ["Pending", "Logged", "Not voided", "", undefined]) assert.strictEqual(totals(draw([{ ...TAGS, receiptStatus: word }])), "$0.00 $0.00 $10.00 -$10.00 $0.00", `"${word}" counts`);
  assert.ok(/line-through[^>]*>\$10\.00</.test(cancelled) && !fee.includes("line-through"), "only the amount of a cancelled one is crossed out");

  // An order that an entry was kept for under the same number, and one that nobody has paid yet
  assert.strictEqual(total(draw([typed("comm_1", "sale", "sale", "Studio", "Sam Clutch - Black", 100)], [order("comm_1")]), "revenue"), "$100.00");
  assert.strictEqual(totals(draw([], [order("remote_inv_1", { origin: "Remote_Invoice", status: "Pending_Payment", payments: [] })])), "$0.00 $0.00 $0.00 $0.00 $0.00", "nothing is sold until a pay link is paid");

  // A few words that go with a number
  const one = words(draw([GIFT], [order("comm_1", { status: "Placed" })]));
  for (const said of ["in one place (2 entries)", "Totals for all 2 entries", "1 sale ", "1 bag ", "1 donation "]) assert.ok(one.includes(said), `${said}: ${one.slice(0, 900)}`);
  const more = words(draw([GIFT, { ...GIFT, id: "g2", quantity: 2 }], [order("comm_1"), order("comm_2")]));
  for (const said of ["2 sales ", "3 bags ", "2 donations "]) assert.ok(more.includes(said), `${said}: ${more.slice(0, 900)}`);
  assert.ok(words(draw([TAGS])).includes("(1 entry)"));
  const none = words(draw([]));
  assert.ok(none.includes("No entries yet") && none.includes("Your orders, bag costs and the entries you add will show here.") && !none.includes("all 0"), none.slice(0, 900));
  assert.deepStrictEqual(bookTotals([]), { sales: 0, costs: 0, expenses: 0, profit: 0, margin: 0, donations: 0, saleCount: 0, donationCount: 0, bagsGiven: 0 });
  assert.deepStrictEqual([[TAGS], [FEE], [STALL, YARN, GIFT]].map((entries) => draw(entries).includes("bookkeeping-more-menu")), [true, true, false], "clearing the expenses is only offered when there are any");
}

// ---- A donation counts once ----
function everyDonationOnce() {
  const bag = { selectedBagId: "red", kindChosen: undefined };
  const entry = { ...GIFT, id: "bk_1793556000000", itemName: "Sam Clutch - Red", amount: 95, retailValue: 95, totalBill: 95, date: "2026-11-01", createdAt: "2026-11-01T18:00:00.000Z", ...bag };
  // The first version of the page put an order down a moment later. Neither names the other.
  const note = (over: any = {}) => ({
    id: "ord_don_1793556002000", status: "Donated", orderType: "DONATION", items: [{ id: "red", name: "Sam Clutch - Red", quantity: 1 }], recipeId: "Sam Clutch - Red", yarnColorName: "Donation",
    totalPrice: 0, customPrice: 0, retailValue: 95, createdAt: "2026-11-01T18:00:02.000Z", date: "2026-11-01", customerName: "Dallas Hope Center", customerContact: "Donation",
    eventName: "Dallas Hope Center", deliveryMethod: "pickup", notes: "Charitable Bag Donation:\nPiece: Sam Clutch - Red (x1)", ...over
  });
  assert.strictEqual(total(draw([entry], [note()]), "donations"), "$95.00", "an entry and its order are one donation");
  assert.strictEqual(total(draw([], [note()]), "donations"), "$95.00", "so is an order alone");
  const same = { ...note(), id: "ord_don_1793556009000", createdAt: "2026-11-01T18:00:09.000Z" };
  assert.strictEqual(total(draw([entry], [note(), same]), "donations"), "$190.00", "one entry stands for one order");
  assert.strictEqual(total(draw([entry, { ...entry, id: "bk_1793556008000" }], [note(), same]), "donations"), "$190.00");
  for (const [what, over] of Object.entries({ "another bag": { items: [{ id: "blue", name: "Sam Clutch - Blue", quantity: 1 }] }, "another day": { date: "2026-11-02" }, "another value": { retailValue: 60 } })) {
    assert.notStrictEqual(total(draw([entry], [note(over)]), "donations"), "$95.00", `${what} is another donation`);
  }
  // Today's say which order they belong to
  const linked = { ...entry, orderId: "d1" };
  assert.strictEqual(total(draw([linked], [note({ id: "d1", bookkeepingId: linked.id, retailValue: 95 })]), "donations"), "$95.00");
  assert.strictEqual(total(draw([{ ...linked, amount: 60, retailValue: 60 }], [note({ id: "d1", bookkeepingId: linked.id })]), "donations"), "$60.00", "the entry is what the books say");
  const together = (one: any, other: any = {}) => putDownTogether(one, { ...entry, ...other });
  const red = note().items[0];
  assert.deepStrictEqual([together(note()), together(note(), { orderId: "d1" }), together(note({ bookkeepingId: "e9" })), together(note(), { category: "sale", type: "sale" }), together(note({ items: [red, { ...red, id: "blue" }] }))], [true, false, false, false, false]);
  assert.strictEqual(together(order("comm_1", { status: "Donated", items: [red], retailValue: 95, createdAt: "2026-11-01T19:00:00.000Z" })), false, "a customer's order that was given away in the end is not the entry's");
  assert.strictEqual(together(order("comm_1", { totalPrice: 95, createdAt: undefined }), { createdAt: undefined }), false, "nor are two alike because neither says when");
  const later = { ...entry, id: "later", createdAt: "2026-11-01T23:00:00.000Z" };
  assert.deepStrictEqual([[later, entry], [entry, later]].map((entries) => entryPutDownWith(note(), entries).id), [entry.id, entry.id], "of two alike it is the nearest one in time");
  assert.strictEqual(lines(draw([], [note({ notes: "Event: Gay Bingo night. Piece: Sam Clutch - Red (x1)" })]))[0].split(" | ")[1], "Gay Bingo night Given to: Dallas Hope Center", "a group that got a bag is no customer");
  // An older sale and its entry were put down in the same second
  const sale = { ...typed("bk_9", "sale", "sale", "Studio", "Sam Clutch - Black", 100), createdAt: SOLD };
  assert.strictEqual(total(draw([sale], [order("ord_1", { totalPrice: 100 })]), "revenue"), "$100.00");
  assert.strictEqual(totals(draw([{ ...sale, category: "expense", type: "expense" }], [order("ord_1", { totalPrice: 100 })])), "$100.00 $18.01 $100.00 -$18.01 $0.00", "what was spent is no sale, however alike they are");
}

// ---- What a row says ----
function whatARowSays() {
  const page = draw([FEE, STALL, YARN, TAGS, GIFT, typed("friend", "sale", "sale", "", "Ella B - Beige", 95, { customerName: "Mo Diaz" }), typed("counter", "sale", "sale", "Bishop Arts shop", "Ella B - Beige", 95)], [
    order("comm_1"), order("pos_order_1", { bagName: undefined, items: [{ id: "navy", name: "Chelsea in Navy", quantity: 2, price: 50 }], customerName: "Walk-up Patron", customerEmail: "", origin: "Market_POS", marketName: "Deep Ellum", tenderType: "SQUARE_CARD", status: "Paid & Complete", deliveryMethod: undefined, shippingAddress: undefined, trackingNumber: undefined }),
    order("comm_2", { status: "Delayed", deliveryMethod: "pickup", shippingAddress: "Dallas Studio Pickup (75219)", trackingNumber: undefined, variationName: "Top Handles", actualMaterialsCost: 20 })
  ]);
  assert.deepStrictEqual(lines(page).sort(), [
    "Dec 19, 2026 | Ana Ruiz | Bag cost | Materials for Sam Clutch - Black Sam Clutch: 1.8 skeins yarn ($12.60) + hardware kit ($5.41) | 1 | $18.01",
    "Dec 19, 2026 | Ana Ruiz Pickup order | Sale | Sam Clutch - Black On hold Top Handles | 1 | $100.00",
    "Dec 19, 2026 | Ana Ruiz Shipping order | Sale | Sam Clutch - Black Shipped Cost to make: $18.01 82% margin | 1 | $100.00",
    "Dec 19, 2026 | Deep Ellum | Market sale | 2 × Chelsea in Navy Paid & Complete Register sale (card) Cost to make: $56.20 44% margin | 2 | $100.00",
    "Dec 19, 2026 | Walk-up customer | Bag cost | Materials for 2 × Chelsea in Navy 2 × Chelsea: 2.8 skeins yarn ($19.60) + hardware kit ($8.50) | 2 | $56.20",
    "Dec 20, 2026 | Bishop Arts shop | Sale | Ella B - Beige | 1 | $95.00",
    "Dec 20, 2026 | Dallas Hope Center | Donation | Sam Clutch - Plum | 1 | $80.00",
    "Dec 20, 2026 | Mo Diaz | Sale | Ella B - Beige | 1 | $95.00",
    "Dec 20, 2026 | Oak Cliff market | Market fee | Table fee Two tables by the door | | $50.00",
    "Dec 20, 2026 | Oak Cliff market Customer: Kim Lee | Market sale | Sam Clutch - Red Paid cash | 2 | $200.00",
    "Dec 20, 2026 | Paper shop | Expense | Tags | | $10.00",
    "Dec 20, 2026 | Yarn Barn | Materials | 10 skeins of black | | $60.00"
  ].sort());
  const onPhone = cards(page);
  assert.strictEqual(onPhone.length, 12);
  for (const said of ["Dec 20, 2026 Table fee Oak Cliff market $50.00 Market fee Two tables by the door", "Dec 20, 2026 Sam Clutch - Red Oak Cliff market Customer: Kim Lee $200.00 Market sale 2 bags Paid cash"]) {
    assert.ok(onPhone.some((card) => card.includes(said)), `${said}\n${onPhone.join("\n")}`);
  }

  // What older entries hold, without what the old form wrote into them by itself
  const old = { quantity: 1, retailValue: 25, date: "2026-11-02", createdAt: MADE };
  const said = (over: any) => lines(draw([{ id: "x", category: "expense", type: "expense", eventName: "Paper shop", itemName: "Tags", amount: 25, ...old, ...over }]))[0];
  for (const description of ["EXPENSE: 1x Tags (Paper shop)", "Updated: 1x Tags (Paper shop, Kim)", "Tags", "", undefined]) assert.strictEqual(said({ description }), "Nov 2, 2026 | Paper shop | Expense | Tags | | $25.00", String(description));
  assert.strictEqual(said({ description: "For the holiday bags", notes: "Two rolls" }), "Nov 2, 2026 | Paper shop | Expense | Tags For the holiday bags. Two rolls | | $25.00");
  assert.strictEqual(said({ description: "For the holiday bags.", notes: "Two rolls" }), "Nov 2, 2026 | Paper shop | Expense | Tags For the holiday bags. Two rolls | | $25.00");
  assert.strictEqual(said({ description: "Two rolls", notes: "Two rolls" }), "Nov 2, 2026 | Paper shop | Expense | Tags Two rolls | | $25.00", "nothing is said twice");
  assert.strictEqual(said({ description: "Expenses of the holiday market" }), "Nov 2, 2026 | Paper shop | Expense | Tags Expenses of the holiday market | | $25.00", "what somebody wrote is shown");
  assert.strictEqual(said({ clientName: "Kim Lee" }), "Nov 2, 2026 | Paper shop Customer: Kim Lee | Expense | Tags | | $25.00", "a name kept in an older place");
  assert.strictEqual(said({ customerName: "Walk-up Patron" }), "Nov 2, 2026 | Paper shop | Expense | Tags | | $25.00", "a name nobody gave is none");
  assert.strictEqual(said({ eventName: "", vendor: "Paper Co" }), "Nov 2, 2026 | Paper Co | Expense | Tags | | $25.00");
  assert.strictEqual(said({ eventName: "", itemName: "" }), "Nov 2, 2026 | Studio expense | Expense | Expense | | $25.00");
  assert.strictEqual(lines(draw([{ ...STALL, itemName: "" }]))[0].split(" | ")[3], "Market sale Paid cash");
  const first = listed({ expenses: [older("x", { category: "Other", vendor: "Gay Bingo", description: "Two Sam Clutches" })] });
  assert.deepStrictEqual(lines(draw(first)), ["Nov 2, 2026 | Gay Bingo | Donation | Two Sam Clutches | 2 | $25.00"]);
  // An older order may only have the code of what its bag was made from
  const coded = (recipeId: string, recipes: any[] = []) => lines(draw([], [order("ord_1", { bagName: undefined, recipeId })], { recipes })).find((line) => line.includes("| Sale |"))!.split(" | ")[3];
  assert.ok(coded("r1787630005249").startsWith("Chelsea Double Shipped") && coded("own", [{ id: "own", name: "Tote" }]).startsWith("Tote Shipped"), coded("own", [{ id: "own", name: "Tote" }]));
  assert.strictEqual(said({ customerName: "Paper shop", quantity: 3 }), "Nov 2, 2026 | Paper shop | Expense | Tags | 3 | $25.00", "nobody is named twice");
  assert.strictEqual(said({ date: "", createdAt: "", id: "x" }), "No date | Paper shop | Expense | Tags | | $25.00");
  const shop = listed({ expenses: [older("x", { category: "Shipping", vendor: "Paper Co", description: "Boxes", notes: "For the market" }), older("y", { date: "2026-11-01" })] });
  assert.deepStrictEqual(lines(draw(shop)), ["Nov 2, 2026 | Paper Co | Expense | Boxes For the market | | $25.00", "Nov 1, 2026 | Studio expense | Expense | Expense | | $25.00"]);
  assert.strictEqual(lines(draw([{ ...STALL, eventName: "", customerName: "" }]))[0].split(" | ")[1], "No name");
  // The form says how an entry stands only when it isn't done
  assert.ok(lines(draw([{ ...TAGS, receiptStatus: "Pending" }]))[0].includes("Tags Pending |"));
}

// ---- Every entry can be reached, and only what is there is said ----
function everyEntryIsReached() {
  const many = Array.from({ length: 30 }, (_, i) => ({ ...TAGS, id: `t${i}`, itemName: `Item ${i}` }));
  const page = draw(many);
  assert.deepStrictEqual([lines(page).length, cards(page).length], [25, 25]);
  const pager = page.split('data-testid="bookkeeping-pager"')[1];
  assert.ok(pager && words(`<${pager}`).startsWith("Showing 1–25 of 30 entries Previous Page 1 of 2 Next"), words(`<${pager}`).slice(0, 200));
  assert.ok(/<\/table><\/div><div[^>]*data-testid="bookkeeping-pager"/.test(page), "the buttons that turn the page aren't part of the table, which a phone doesn't show");
  assert.ok(!draw(many.slice(0, 25)).includes("bookkeeping-pager"));
  assert.ok(!/Ref:|Client|Beneficiary|undefined|NaN/.test(words(draw([FEE, STALL, YARN, TAGS, GIFT], [order("comm_1")]))));
}

// ---- What a filter leaves, and what goes in the spreadsheet ----
function whatIsShown() {
  const leather = order("leather_1", { bagName: "Belgrave 25", items: [{ id: "piece_1", name: "Belgrave 25", quantity: 1, price: 400, material: "leather" }, { id: "navy", name: "Chelsea in Navy", quantity: 1, price: 100 }], total: 500 });
  const rows = bookRows({ entries: [FEE, STALL, YARN, TAGS, GIFT, { ...TAGS, id: "off", receiptStatus: "Voided", itemName: "Cards" }], orders: [order("comm_1", { notes: "", customerName: "Bo Hall" }), leather] });
  const ids = (filter: Partial<BookFilter>) => shownRows(rows, { ...EVERYTHING, ...filter }).map((row) => row.id).sort().join(" ");
  assert.strictEqual(ids({}), rows.map((row) => row.id).sort().join(" "));
  assert.strictEqual(ids({ tab: "expense" }), "fee off tags");
  assert.strictEqual(ids({ tab: "market" }), "fee stall");
  assert.strictEqual(ids({ tab: "cogs" }), "cogs_comm_1 cogs_leather_1 yarn");
  assert.strictEqual(ids({ tab: "sale" }), "comm_1 leather_1");
  assert.strictEqual(ids({ tab: "donation" }), "gift");
  assert.strictEqual(ids({ money: "income" }), "comm_1 leather_1 stall", "a fee is no money in");
  assert.strictEqual(ids({ money: "expense" }), "cogs_comm_1 cogs_leather_1 fee gift off tags yarn");
  assert.strictEqual(ids({ material: "crochet" }), "cogs_comm_1 cogs_leather_1 comm_1 gift leather_1 stall", "what a fee or an expense was for isn't split");
  assert.strictEqual(ids({ material: "leather" }), "leather_1");
  assert.strictEqual(ids({ from: "2026-12-20" }), "fee gift off stall tags yarn");
  assert.strictEqual(ids({ to: "2026-12-19" }), "cogs_comm_1 cogs_leather_1 comm_1 leather_1");
  for (const [search, found] of Object.entries({ "by the DOOR": "fee", "kim lee": "stall", "oak cliff": "fee stall", plum: "gift", "comm_1": "cogs_comm_1 comm_1", "bo hall": "cogs_comm_1 comm_1", "  ": ids({}), "market fee": "fee", cancelled: "off" })) {
    assert.strictEqual(ids({ search }), found, `searching for "${search}"`);
  }
  assert.deepStrictEqual(ids({ search: "updated", tab: "all" }), "");
  const undated = bookRows({ entries: [{ ...TAGS, id: "x", date: "", createdAt: "" }], orders: [] });
  assert.deepStrictEqual([{}, { from: "2020-01-01" }, { to: "2030-01-01" }].map((days) => shownRows(undated, { ...EVERYTHING, ...days }).length), [1, 0, 0]);
  const oneDay = ["09:00", "11:00", "10:00"].map((at) => ({ ...TAGS, id: at, createdAt: `2026-12-20T${at}:00.000Z` }));
  assert.deepStrictEqual(bookRows({ entries: oneDay, orders: [] }).map(({ id }) => id), ["11:00", "10:00", "09:00"], "of one day, the last one put down comes first");
  const [half] = shownRows(rows, { ...EVERYTHING, material: "leather" });
  assert.strictEqual(half.amount, 400, "a sale of both kinds counts its own part under each");
  assert.deepStrictEqual(bookTotals(shownRows(rows, { ...EVERYTHING, material: "leather" })), { sales: 400, costs: 0, expenses: 0, profit: 400, margin: 100, donations: 0, saleCount: 1, donationCount: 0, bagsGiven: 0 });

  const { header, rows: cells } = bookSheet(rows);
  assert.deepStrictEqual(header, ["Date", "Type", "Who or where", "Customer", "Item", "How many", "Amount ($)", "Value ($)", "Description", "Status", "Notes", "Reference", "Crochet or leather", "Leather part ($)", "Counted under"]);
  const line = (id: string) => cells.find((row) => row[11] === id)!.slice(0, 11).concat(cells.find((row) => row[11] === id)!.slice(12)).join("|");
  assert.strictEqual(line("fee"), "2026-12-20|Market fee|Oak Cliff market||Table fee|1|50.00|50.00||Completed|Two tables by the door|||Other expenses");
  assert.strictEqual(line("off"), "2026-12-20|Expense|Paper shop||Cards|1|0.00|0.00||Cancelled, not counted (was $10.00)||||Not counted");
  assert.strictEqual(line("comm_1"), "2026-12-19|Sale|Shipping order|Bo Hall|Sam Clutch - Black|1|100.00|100.00||Shipped|Customer: Bo Hall (ana@example.com), order #comm_1|Crochet|0.00|Sales");
  assert.strictEqual(line("cogs_comm_1").split("|").at(-1), "Bag costs");
  assert.strictEqual(line("gift").split("|").at(-1), "Donations");
  assert.strictEqual(cells.length, rows.length);
  // The amounts add up to what the page shows
  const counted = (name: string) => cells.filter((row) => row.at(-1) === name).reduce((sum, row) => sum + Number(row[6]), 0).toFixed(2);
  const sums = bookTotals(rows);
  assert.deepStrictEqual(["Sales", "Bag costs", "Other expenses", "Donations"].map(counted), [sums.sales, sums.costs, sums.expenses, sums.donations].map((sum) => sum.toFixed(2)));
  assert.ok(toCsv(header, cells).split("\r\n").length === rows.length + 1);
}

// ---- What can be done with a row ----
function whatARowOffers() {
  const gone = { ...GIFT, id: "g3", orderId: "deleted" };
  const given = { ...GIFT, id: "g2", orderId: "d1", selectedBagId: "plum" };
  const note = { id: "d1", bookkeepingId: "g2", status: "Donated", orderType: "DONATION", customerContact: "Donation", items: [{ id: "plum", name: "Sam Clutch - Plum", quantity: 1 }], retailValue: 80, createdAt: MADE };
  const alone = { ...note, id: "d2", bookkeepingId: "", createdAt: SOLD, items: [{ id: "red", name: "Sam Clutch - Red", quantity: 1 }] };
  const done = order("comm_2", { status: "Paid & Complete" });
  const leather = order("leather_1", { bagName: "Belgrave 25", items: [{ id: "piece_1", name: "Belgrave 25", quantity: 1, price: 400, material: "leather" }], total: 400 });
  const rows = bookRows({ entries: [TAGS, given, gone], orders: [note, alone, order("comm_1"), done, leather], leatherBags: [{ id: "piece_1", cost: 120, hours: 9 }] as any });
  const offers = Object.fromEntries(rows.map((row) => [row.id, rowActions(row).join(" ")]));
  assert.deepStrictEqual(offers, {
    tags: "edit delete", g3: "edit delete", g2: "edit delete-order", d2: "details delete-order",
    comm_1: "details delete-order", cogs_comm_1: "cost", comm_2: "details again delete-order", cogs_comm_2: "cost", leather_1: "details delete-order", cogs_leather_leather_1: "leather"
  });
  assert.deepStrictEqual(["g2", "g3", "cogs_comm_1", "tags"].map((id) => rows.find((row) => row.id === id)!.orderId), ["d1", undefined, "comm_1", undefined]);
  // A cost that was typed on the order is changed there, also for a leather bag
  const BELGRAVE = [{ id: "piece_1", cost: 120, hours: 9 }] as any;
  const withCost = (over: any, leatherBags: any = BELGRAVE) => bookRows({ entries: [], orders: [{ ...leather, ...over }], leatherBags }).map((row) => `${row.id} ${row.item} ${row.amount} ${row.cost} ${rowActions(row).join(" ")}`);
  const own = ["leather_1 Belgrave 25 400 90 details delete-order", "cogs_leather_1 Materials for Belgrave 25 90 undefined cost"];
  assert.deepStrictEqual(withCost({ actualMaterialsCost: 90 }), own);
  assert.deepStrictEqual(withCost({ totalCOGS: 90 }), own, "one that an older order kept stands for all of it as well");
  assert.deepStrictEqual(withCost({ actualMaterialsCost: 0 }), ["leather_1 Belgrave 25 400 0 details delete-order"], "a typed 0 is a cost too");
  assert.deepStrictEqual(withCost({}), ["leather_1 Belgrave 25 400 120 details delete-order", "cogs_leather_leather_1 Cost of Belgrave 25 120 undefined leather"]);
  // What was spent on an order isn't the order
  const spent = bookRows({ entries: [{ ...YARN, orderId: "comm_1" }], orders: [order("comm_1")] });
  assert.deepStrictEqual(rowActions(spent.find(({ id }) => id === "yarn")!), ["edit", "delete"]);

  // What an hour of stitching brought, when what the bag cost is known
  const mixed = { ...leather, items: [...leather.items, { id: "navy", name: "Chelsea in Navy", quantity: 1, price: 100 }], total: 500 };
  assert.deepStrictEqual(withCost({ ...mixed, bagName: undefined, actualMaterialsCost: 90 }), ["leather_1 Belgrave 25, Chelsea in Navy 500 90 details delete-order", "cogs_leather_1 Materials for Belgrave 25, Chelsea in Navy 90 undefined cost"], "a typed cost is for all the bags in the sale");
  const hoursIn = (one: any, bag: any = {}, material: BookFilter["material"] = "all") => stitchingIn(shownRows(bookRows({ entries: [], orders: [one], leatherBags: [{ ...BELGRAVE[0], ...bag }] }), { ...EVERYTHING, material }).find(({ id }) => id === one.id)!, material);
  assert.deepStrictEqual([hoursIn(leather), hoursIn(leather, { hours: 1 }), hoursIn(mixed), hoursIn(mixed, {}, "leather")], ["9 hours of stitching, about $31 an hour", "1 hour of stitching, about $280 an hour", "9 hours of stitching, about $31 an hour", "9 hours of stitching, about $31 an hour"]);
  assert.deepStrictEqual([hoursIn(leather, { cost: undefined }), hoursIn(leather, { cost: 500 }), hoursIn({ ...mixed, actualMaterialsCost: 90 })], ["9 hours of stitching", "9 hours of stitching", "9 hours of stitching"], "nothing is made up");
  assert.deepStrictEqual([hoursIn(leather, { hours: undefined }), hoursIn(mixed, {}, "crochet"), hoursIn(order("comm_1"))], ["", "", ""]);
}

// ---- What an entry counts as ----
function whatItCountsAs() {
  const kinds = KINDS.map(({ id, category, type }) => [id, category, type, entryKind({ category, type }), kindOf({ category, type, kindChosen: true })]);
  assert.deepStrictEqual(kinds, [
    ["sale", "sale", "sale", "Sale", "sale"],
    ["market-sale", "market", "market_sale", "Market sale", "market-sale"],
    ["market-fee", "market", "market_fee", "Market fee", "market-fee"],
    ["materials", "cogs", "cogs", "Materials", "materials"],
    ["expense", "expense", "expense", "Expense", "expense"],
    ["donation", "donation", "donation", "Donation", "donation"]
  ]);
  assert.strictEqual(entryKind({ category: "cogs", type: "production_cogs" }), "Bag cost", "what a sold bag took is no purchase");
  const counts = (entry: any) => bookCategory(entry);
  for (const { category, type } of KINDS) assert.strictEqual(counts({ category, type, kindChosen: true, sourceType: "expense", itemName: "Donation table" }), category, "what the studio picked stands");
  assert.deepStrictEqual([{ category: "Marketing" }, { category: "Wholesale" }, { category: "Retail" }, { type: "bespoke_sale" }, { category: "Charity Donation" }, { type: "production_cogs" }, { sourceType: "material" }, {}, null].map(counts), ["market", "sale", "sale", "sale", "donation", "cogs", "cogs", "expense", "expense"]);
  assert.deepStrictEqual([{ category: "sale", type: "market_sale" }, { category: "Charity", type: "donation" }, { category: "Commission", type: "bespoke_sale" }].map(counts), ["market", "donation", "sale"], "nobody picked a kind for these, so their words count");
  assert.strictEqual(counts({ category: "Software", kindChosen: true }), "expense", "an older expense that was edited keeps its own word");
  assert.deepStrictEqual([entryKind({ category: "market", type: "market_expense" }), kindOf({ category: "market", type: "market_expense" })], ["Market fee", "market-fee"], "an older word for a fee");

  // Which bag a donation took out of the shop: the one that was picked. A name that was only typed takes none.
  const red = { itemName: " Sam Clutch - Red " };
  assert.deepStrictEqual([{ ...red, selectedBagId: "a", itemId: "b", bagId: "c" }, red, { ...red, bagTyped: true }].map(givenBagKeys), [["a", "b", "c", "sam clutch - red"], ["sam clutch - red"], []]);
  assert.deepStrictEqual([{ ...GIFT, selectedBagId: "a" }, { ...GIFT, itemId: "a" }, { ...GIFT, bagId: "a" }, GIFT, { ...STALL, selectedBagId: "a" }].map(gaveABag), [true, true, true, false, false]);

  // "Clear all expenses" takes exactly what the page counts under them
  const shapes: Record<string, any> = {
    "bookkeeping/fee": FEE, "bookkeeping/stall": STALL, "bookkeeping/yarn": YARN, "bookkeeping/tags": TAGS, "bookkeeping/gift": GIFT, "donations/gift": GIFT, "bookkeeping/off": { ...TAGS, id: "off", receiptStatus: "Voided" },
    "bookkeeping/was": { ...TAGS, id: "was", itemName: "Donation table" }, "donations/was": { ...TAGS, id: "was", itemName: "Donation table" }, // put down as a donation first
    "bookkeeping/plain": { eventName: "Paper shop", itemName: "Tape", amount: 4, date: "2026-11-05", createdAt: MADE }, "bookkeeping/old": { category: "market", type: "market", eventName: "Oak Cliff", itemName: "Table", amount: 30, date: "2026-11-05" },
    "bookkeeping/hired": { category: "Overhead", eventName: "Studio", itemName: "Rent", amount: 300, date: "2026-11-05" }, "expenses/ads": { category: "Marketing", vendor: "Print Co", amount: 12, date: "2026-11-06" },
    "expenses/raw": { category: "Raw Materials", vendor: "Yarn Barn", description: "Yarn", amount: 44, date: "2026-11-06" }, "expenses/sold": { category: "sale", type: "sale", kindChosen: true, vendor: "Kim", amount: 70, date: "2026-11-06" },
    "expenses/bingo": { category: "Other", vendor: "Gay Bingo", description: "Two Sam Clutches", amount: 160, date: "2026-08-03" }, "donations/first": { itemName: "Ella B in Rust", eventName: "Dallas Hope Center", retailValue: 140, date: "2026-08-01" }
  };
  return (async () => {
    const m = memoryDb(shapes);
    const rowsNow = async () => bookRows({ entries: bookEntries(await readBooks(m.db)), orders: [] });
    const before = await rowsNow();
    const expenses = shownRows(before, { ...EVERYTHING, tab: "expense" }).map((row) => row.id).sort();
    assert.deepStrictEqual(expenses, ["ads", "fee", "hired", "off", "plain", "tags", "was"]);
    await clearExpenses(m.db);
    const after = await rowsNow();
    assert.strictEqual(bookTotals(after).expenses, 0);
    assert.deepStrictEqual(after.map((row) => row.id).sort(), before.map((row) => row.id).filter((id) => !expenses.includes(id)).sort(), "nothing else goes");
    assert.ok(!m.paths().includes("donations/was"), "no copy of one stays behind");
  })();
}

// ---- The form ----
const BAGS = [
  { id: "plum", name: "Sam Clutch - Plum", stock: 0, Current_Stock: 0, retailPrice: 80, status: "Sold" },
  { id: "ink", name: "Sam Clutch - Ink", stock: 2, Current_Stock: 2, retailPrice: 107.5, status: "Available" },
  { id: "ash", name: "Ella B in Ash", stock: 1, Current_Stock: 1, retailPrice: 100, status: "Available" }
];
const MARKETS = [
  { id: "m1", name: "Oak Cliff market", startDate: "2026-11-08", boothFee: 60 }, { id: "m2", name: "Deep Ellum", startDate: "2026-12-26", boothFee: 0 },
  { id: "m3", name: "Oak Cliff market", startDate: "2026-12-13", boothFee: 75 }, { id: "m4", name: "", startDate: "2026-12-20" }, { id: "m5", name: "Spring Fair" }
];
const form = (start: EntryDraft, more: any = {}) => render(BookEntryForm, { start, bags: BAGS, markets: MARKETS, groups: ["Dallas Hope Center"], onSave: nothing, onClose: nothing, ...more });
const labels = (html: string) => [...html.matchAll(/<label[^>]*>(.*?)<\/label>/gs)].map(([, label]) => words(label));
/** The boxes that can't be left empty, by their labels. */
const needed = (html: string) =>
  [...html.matchAll(/<label[^>]*for="([^"]+)"[^>]*>(.*?)<\/label>/gs)].filter(([, id]) => new RegExp(`<(input|select|textarea)[^>]*id="${id}"[^>]*required`).test(html) || new RegExp(`<(input|select|textarea)[^>]*required[^>]*id="${id}"`).test(html)).map(([, , label]) => words(label));

function whatTheFormAsks() {
  const asks = (kind: KindId) => labels(form(blankDraft(kind)));
  const rest = ["Amount ($)", "Notes (optional)"];
  assert.deepStrictEqual(asks("sale"), ["What is it?", "Date", "What was sold", "Customer (optional)", "Where it was sold (optional)", "How many", ...rest]);
  assert.deepStrictEqual(asks("market-sale"), ["What is it?", "Date", "Market", "What was sold", "Customer (optional)", "How many", ...rest]);
  assert.deepStrictEqual(asks("market-fee"), ["What is it?", "Date", "Market", "What for", ...rest]);
  assert.deepStrictEqual(asks("materials"), ["What is it?", "Date", "Bought from", "What you bought", ...rest]);
  assert.deepStrictEqual(asks("expense"), ["What is it?", "Date", "Paid to", "What for", ...rest]);
  assert.deepStrictEqual(asks("donation"), ["What is it?", "Date", "Who it went to", "How many", "What it was worth ($)", "Notes (optional)"]);
  assert.deepStrictEqual(needed(form(blankDraft("sale"))), ["Date", "What was sold", "How many", "Amount ($)"]);
  assert.deepStrictEqual(needed(form(blankDraft("market-fee"))), ["Date", "Market", "What for", "Amount ($)"]);
  assert.deepStrictEqual(needed(form(withTypedBag(blankDraft("donation")))), ["Date", "Which bag", "Who it went to", "How many", "What it was worth ($)"]);

  const chosen = (html: string) => html.match(/<option[^>]*selected=""[^>]*>([^<]*)</)?.[1];
  const names = [...form(blankDraft("expense")).matchAll(/<option[^>]*>([^<]*)</g)].map(([, name]) => name);
  assert.deepStrictEqual(names, ["Sale", "Market sale", "Market fee (table, booth, parking)", "Materials (yarn, hardware)", "Expense (tools, software, postage)", "Donation"]);
  assert.strictEqual(chosen(form(blankDraft("market-fee"))), "Market fee (table, booth, parking)");
  assert.ok(form(blankDraft("expense")).includes(">Add an entry<") && form(blankDraft("donation")).includes(">Add a donation<"));

  // Nothing is filled in or picked before somebody does
  const gift = form(blankDraft("donation"));
  assert.ok(!/aria-pressed="true"/.test(gift) && !/value="(?!donation|sale|market|materials|expense|\d{4}-\d\d-\d\d|1")[^"]+"/.test(gift), gift.match(/value="[^"]*"/g)?.join(" "));
  assert.deepStrictEqual([...gift.matchAll(/data-testid="donated-bag-row-([^"]+)"/g)].map(([, id]) => id), ["ash", "ink", "plum"]);
  const early = form(blankDraft("donation"), { bags: [{ ...BAGS[0], id: "early", name: "Anemone" }, ...BAGS] });
  assert.deepStrictEqual([...early.matchAll(/data-testid="donated-bag-row-([^"]+)"/g)].map(([, id]) => id), ["ash", "ink", "early", "plum"], "the bags in stock come first");
  const seven = Array.from({ length: 7 }, (_, i) => ({ ...BAGS[1], id: `bag_${i}` }));
  assert.deepStrictEqual([seven, seven.slice(1)].map((bags) => form(blankDraft("donation"), { bags }).includes('aria-label="Search your bags"')), [true, false], "only a long list needs a search");
  assert.deepStrictEqual(KINDS.map(({ id }) => id).filter((id) => words(form(blankDraft(id))).includes("Dallas Hope Center")), ["donation"], "who got a bag is only offered for a donation");
  assert.deepStrictEqual(["Ash", "Ink", "Plum"].map((name) => words(gift).match(new RegExp(`${name} (.*? in stock)`))?.[1]), ["Ella B, 1 in stock", "Sam Clutch, 2 in stock", "Sam Clutch, none in stock"]);
  assert.ok(words(gift).includes("Dallas Hope Center") && !words(gift).includes("Resource Center"), "groups they gave to before, and no others");
  assert.ok(/<button[^>]*data-testid="donated-bag-row-ash"/.test(gift), "a bag is picked with a button, so the keyboard reaches it");
  const camera = "https://res.cloudinary.com/k8ue88kp/image/upload/v1/IMG_1.jpg";
  assert.ok(form(blankDraft("donation"), { bags: [{ ...BAGS[0], photoUrl: camera }] }).includes(photoAtWidth(camera, 400)), "a photo is downloaded at the size it is shown, not at camera size");
  const picked = words(form(withBag(blankDraft("donation"), BAGS[1])));
  assert.ok(picked.includes("Sam Clutch - Ink") && picked.includes("Pick another") && !picked.includes("Ella B in Ash"), picked);
  // Once none are left the bag leaves the shop, even one that was sold out already. This window and the one on a bag's card say so
  const becomes = (html: string) => words(html).match(/The other \S+ stays? ready to sell\.|This bag will be marked as donated.*?\./g);
  const inForm = (bag: any, quantity: string) => becomes(form(withQuantity(withBag(blankDraft("donation"), bag), quantity, bag), { bags: [bag] }));
  const onCard = (stock: number) => render(ReadyMadeDonationModal, { bag: { ...BAGS[1], stock }, onClose: nothing, onDonate: nothing });
  const GOES = "This bag will be marked as donated, so your shop won't show it.";
  assert.deepStrictEqual([inForm(BAGS[1], "1"), inForm(BAGS[1], "2"), inForm(BAGS[1], "3"), inForm(BAGS[0], "1"), inForm({ ...BAGS[1], stock: 4 }, "2")], [["The other one stays ready to sell."], [GOES], [GOES], [GOES], ["The other 2 stay ready to sell."]]);
  assert.deepStrictEqual([3, 2, 1, 0].map((stock) => becomes(onCard(stock))), [["The other 2 stay ready to sell."], ["The other one stays ready to sell."], [GOES], [GOES]]);
  assert.ok(!/only/i.test(words(onCard(0))), words(onCard(0)));
  // A bag that was given away already can't be picked again, unless there are more of it
  const given2 = [{ ...BAGS[0], id: "gone", isDonated: true, status: "Donated" }, { ...BAGS[1], id: "more", isDonated: true, status: "Donated" }];
  assert.deepStrictEqual([...form(blankDraft("donation"), { bags: [...BAGS, ...given2] }).matchAll(/data-testid="donated-bag-row-([^"]+)"/g)].map(([, id]) => id).filter((id) => ["gone", "more"].includes(id)), ["more"]);
  // A name typed by hand that is one of the bags on the list
  const byHand = { ...withTypedBag(blankDraft("donation")), what: " sam clutch - INK " };
  assert.ok(words(form(byHand)).includes("This is one of your bags. Pick it, so its count goes down too."), words(form(byHand)));
  assert.ok(!words(form({ ...byHand, what: "Sam Clutch" })).includes("This is one of your bags"));
  assert.ok(!words(form({ ...byHand, what: BAGS[0].name })).includes("This is one of your bags"), "the count of a bag with none in stock can't go down");
  for (const bags of [[], given2.slice(0, 1)]) assert.ok(words(form(blankDraft("donation"), { bags })).includes("There are no ready-made bags to pick from."), words(form(blankDraft("donation"), { bags })));

  // The shop's own markets, the nearest day first. Only a fee says what a table there costs.
  assert.deepStrictEqual(marketsToPick(MARKETS, "2026-12-24").map(({ id }) => id), ["m2", "m3", "m1", "m5"]);
  assert.deepStrictEqual(marketsToPick([{ id: "m0", name: "Long ago", startDate: "2020-05-02" }, ...MARKETS], "2026-12-24").map(({ id }) => id), ["m2", "m3", "m1", "m0"], "four are enough");
  assert.ok(words(form(blankDraft("market-fee"))).includes("Oak Cliff market, Dec 13, 2026"));
  assert.ok(!words(form(blankDraft("expense"))).includes("Oak Cliff"));

  // An entry that is there already
  const edit = (entry: any) => form(draftOf(entry), { entry });
  assert.deepStrictEqual(labels(edit(TAGS)), ["What is it?", "Date", "Paid to", "What for", "Amount ($)", "Status", "Notes (optional)"]);
  assert.ok(edit(TAGS).includes(">Edit entry<") && words(edit(TAGS)).includes("Save changes"));
  assert.ok(labels(edit({ ...TAGS, customerName: "Kim Lee" })).includes("Customer (optional)"), "a name that was typed in can be taken out again");
  assert.ok(!labels(form({ ...blankDraft("expense"), customer: "Kim Lee" })).includes("Customer (optional)"), "a new expense has none, so no box shows one that isn't saved");
  assert.ok(labels(edit({ ...TAGS, quantity: 3 })).includes("How many"), "so can a number");
  assert.deepStrictEqual(labels(edit({ ...GIFT, customerName: "Kim Lee" })).filter((label) => /Customer|Given/.test(label)), ["Given to (optional)"], "named as in the list");
  assert.deepStrictEqual([...edit(TAGS).matchAll(/<option[^>]*>([^<]*)</g)].map(([, name]) => name).slice(6), ["Completed", "Pending", "Cancelled, not counted"]);
  // One that gave a bag away stays a donation: the bag has left the shop
  const given = edit({ ...GIFT, selectedBagId: "plum", orderId: "d1", takenFromStock: 1 });
  assert.ok(/<select[^>]*disabled/.test(given) && words(given).includes("Undo donation") && !given.includes("donated-bag-row-"), words(given));
  assert.ok(!labels(given).includes("Which bag") && words(given).includes("Sam Clutch - Plum"), "nor does it become another bag, which would then leave the shop too");
  assert.ok(!/<select[^>]*disabled/.test(edit(GIFT)), "one that was only written down can be corrected");
  assert.ok(labels(edit(GIFT)).includes("Which bag") && !edit(GIFT).includes("donated-bag-row-") && !words(edit({ ...GIFT, itemName: BAGS[1].name })).includes("This is one of your bags"), "its bag is only a name");

  // Somebody who types a sale could think that the bag leaves the shop with it
  const onlyBooks = (html: string) => words(html).includes("This only goes in your books. The count in your shop stays the same.");
  assert.deepStrictEqual(KINDS.map(({ id }) => onlyBooks(form(blankDraft(id)))), [true, true, false, false, false, false]);
  assert.deepStrictEqual([withTypedBag(blankDraft("donation")), withBag(blankDraft("donation"), BAGS[1])].map((draft) => onlyBooks(form(draft))), [true, false]);
  assert.deepStrictEqual([edit(STALL), given, edit(TAGS)].map(onlyBooks), [true, true, false]);
  // One amount stands for all of them
  assert.ok(words(form({ ...blankDraft("sale"), quantity: "3" })).includes("For all 3 together.") && words(edit(STALL)).includes("For both together."));
  assert.ok(!words(form(blankDraft("sale"))).includes("together"));

  // It opens with the kind of the list it is opened from, or with what was typed before it was put away
  const opens = (["all", "sale", "cogs", "expense", "market", "donation"] as const).map((tab) => draftToOpen(null, tab).kind);
  assert.deepStrictEqual(opens, ["expense", "sale", "materials", "expense", "market-fee", "donation"]);
  const kept = { ...blankDraft("sale"), what: "Ella B" };
  assert.deepStrictEqual((["all", "sale", "donation"] as const).map((tab) => draftToOpen(kept, tab).what), ["Ella B", "Ella B", ""]);
}

function whatTheFormSaves() {
  const at = (draft: EntryDraft) => ({ ...draft, id: "bk_1", date: "2026-12-20" });
  const fill = (kind: KindId, over: Partial<EntryDraft>) => entryToAdd(at({ ...blankDraft(kind), ...over }));
  const plain = { id: "bk_1", date: "2026-12-20", receiptStatus: "Completed" };
  assert.deepStrictEqual(fill("market-fee", { who: " Oak Cliff market ", what: "Table fee", amount: "50", notes: " By the door ", customer: "typed under another kind", quantity: "4" }), {
    ...plain, category: "market", type: "market_fee", eventName: "Oak Cliff market", customerName: "", itemName: "Table fee", quantity: 1, amount: 50, retailValue: 50, totalBill: 50, notes: "By the door"
  });
  assert.deepStrictEqual(fill("sale", { what: "Ella B", customer: "Mo Diaz", quantity: "2", amount: "190.555" }), {
    ...plain, category: "sale", type: "sale", eventName: "", customerName: "Mo Diaz", itemName: "Ella B", quantity: 2, amount: 190.56, retailValue: 190.56, totalBill: 190.56, notes: ""
  });
  const typedGift = entryToAdd(at({ ...withTypedBag(blankDraft("donation")), who: "Dallas Hope Center", what: "Sam Clutch - Ink", amount: "80" }));
  assert.deepStrictEqual([typedGift.selectedBagId, typedGift.itemName], [undefined, "Sam Clutch - Ink"], "a typed name is only a name");
  const gift = entryToAdd(at({ ...withBag(blankDraft("donation"), BAGS[1]), who: "Dallas Hope Center" }));
  assert.deepStrictEqual([gift.selectedBagId, gift.itemName, gift.amount], ["ink", "Sam Clutch - Ink", 107.5]);

  // What a bag is worth follows the bag and how many, until somebody types it
  let draft = withQuantity(withBag(blankDraft("donation"), BAGS[1]), "2", BAGS[1]);
  assert.deepStrictEqual([draft.what, draft.amount], ["Sam Clutch - Ink", "215"]);
  assert.strictEqual(withBag(draft, BAGS[2]).amount, "200");
  assert.strictEqual(withQuantity(draft, "", BAGS[1]).amount, "107.5", "an emptied box counts as one until it is filled");
  draft = withQuantity(withAmount(draft, "150"), "1", BAGS[1]);
  assert.deepStrictEqual([draft.amount, withBag(draft, BAGS[2]).amount], ["150", "150"]);
  assert.strictEqual(withBag(withAmount(draft, ""), BAGS[2]).amount, "100", "emptied, it follows again");
  assert.strictEqual(withBag(blankDraft("donation"), { id: "x", name: "No price" }).amount, "");
  // A market fills in its name, and for a fee what a table costs
  const [near, , old] = [MARKETS[2], MARKETS[1], MARKETS[0]];
  const fee = withMarket(blankDraft("market-fee"), near);
  assert.deepStrictEqual([fee.who, fee.what, fee.amount], ["Oak Cliff market", "Booth fee", "75"]);
  assert.deepStrictEqual([withMarket(fee, old).amount, withMarket(fee, MARKETS[1]).amount, withMarket(withAmount(fee, "80"), old).amount], ["60", "", "80"]);
  assert.strictEqual(withMarket({ ...blankDraft("market-fee"), what: "Parking" }, near).what, "Parking");
  const sale = withMarket(blankDraft("market-sale"), near);
  assert.deepStrictEqual([sale.who, sale.what, sale.amount], ["Oak Cliff market", "", ""], "a sale there isn't the price of the table");
  // Another kind keeps what was typed. A picked bag is only for a donation.
  const other = withKind(withBag({ ...blankDraft("donation"), who: "Kim" }, BAGS[1]), "sale");
  assert.deepStrictEqual([other.kind, other.who, other.what, other.bagId, other.amount], ["sale", "Kim", "Sam Clutch - Ink", "", "107.5"]);
  assert.deepStrictEqual([withKind({ ...blankDraft("sale"), what: "Ella B" }, "donation").typesBag, withKind(blankDraft("sale"), "donation").typesBag], [true, false]);
  assert.deepStrictEqual([isTouched(blankDraft("sale")), isTouched(withKind(blankDraft("sale"), "expense")), isTouched({ ...blankDraft("sale"), notes: "x" }), isTouched(withBag(blankDraft("donation"), BAGS[1]))], [false, false, true, true]);
  assert.ok(/^bk_\d{13}$/.test(blankDraft("sale").id));
  assert.strictEqual(blankDraft("sale").date, dallasToday());
  assert.deepStrictEqual(["", "0", "-3", "2.4", "12", "two"].map(howMany), [1, 1, 1, 2, 12, 1]);
  // Going back to the list of bags takes the picked one out again
  const [back, backTyped] = [withoutBag(withBag(blankDraft("donation"), BAGS[1])), withoutBag(withAmount(withBag(blankDraft("donation"), BAGS[1]), "50"))];
  assert.deepStrictEqual([back.bagId, back.what, back.amount, back.typesBag, backTyped.amount], ["", "", "", false, "50"]);
  assert.deepStrictEqual(givenAwayTo(bookRows({ entries: [GIFT, { ...GIFT, id: "b", eventName: "dallas hope center " }, { ...GIFT, id: "c", eventName: "Gay Bingo", date: "2026-12-22" }, TAGS], orders: [] })), ["Gay Bingo", "Dallas Hope Center"]);

  // An edited entry sends what was changed, and nothing else
  const changes = (entry: any, over: Partial<EntryDraft>) => entryChanges(entry, { ...draftOf(entry), ...over });
  assert.deepStrictEqual(changes(TAGS, {}), { kindChosen: true });
  assert.deepStrictEqual(changes(TAGS, { amount: "12.5", notes: "Two rolls" }), { kindChosen: true, amount: 12.5, retailValue: 12.5, totalBill: 12.5, notes: "Two rolls" });
  assert.deepStrictEqual(changes({ ...STALL, type: "market" }, { kind: "market-fee" }), { kindChosen: true, category: "market", type: "market_fee" }, "a fee that was put down as a sale");
  assert.deepStrictEqual(changes({ ...STALL, type: "market" }, { who: "Deep Ellum" }), { kindChosen: true, eventName: "Deep Ellum" }, "its own words stay");
  assert.deepStrictEqual(changes(GIFT, { date: "2026-12-21" }), { kindChosen: true, category: "donation", type: "donation", date: "2026-12-21" }, "a donation that only reads like one is one from now on");
  assert.deepStrictEqual(changes(STALL, { status: "Voided", quantity: "1", customer: "" }), { kindChosen: true, receiptStatus: "Voided", quantity: 1, customerName: "" });
  assert.deepStrictEqual(changes({ ...STALL, customerName: undefined, clientName: "Kim" }, { customer: "" }), { kindChosen: true, customerName: "", clientName: "" }, "a name kept in an older place goes too");
  assert.deepStrictEqual(changes({ ...TAGS, receiptStatus: "Logged" }, {}), { kindChosen: true });
  assert.deepStrictEqual(changes(TAGS, { what: " Paper tags " }), { kindChosen: true, itemName: "Paper tags" });
  assert.deepStrictEqual(["Pending", "pending", "Logged", undefined].map((receiptStatus) => draftOf({ ...TAGS, receiptStatus }).status), ["Pending", "Pending", "Completed", "Completed"]);
  assert.deepStrictEqual(changes({ ...TAGS, description: "EXPENSE: 1x Tags (Paper shop)" }, {}), { kindChosen: true, description: "" }, "what the old form wrote by itself would go on saying how it was");
  assert.deepStrictEqual(changes({ ...TAGS, description: "For the holiday bags" }, {}), { kindChosen: true });
  // The first donations are told to be one with their order by their day and their value. Once either is changed, the entry has to name it.
  const first = { ...GIFT, id: "bk_1", selectedBagId: "plum", createdAt: "2026-11-01T18:00:00.000Z", date: "2026-11-01" };
  const note = { id: "ord_don_1", status: "Donated", orderType: "DONATION", customerContact: "Donation", items: [{ id: "plum", name: "Sam Clutch - Plum", quantity: 1 }], retailValue: 80, createdAt: "2026-11-01T18:00:02.000Z", date: "2026-11-01" };
  const sent = (orders: any[], entry: any, over: Partial<EntryDraft>) => {
    const row = bookRows({ entries: [entry], orders }).find(({ id }) => id === entry.id)!;
    return (rowChanges(row, { ...draftOf(entry), ...over }) as any).orderId;
  };
  assert.deepStrictEqual([sent([note], first, { amount: "95" }), sent([], first, { amount: "95" }), sent([{ ...note, id: "d1" }], { ...first, orderId: "d1" }, { amount: "95" })], ["ord_don_1", undefined, undefined]);
  const sold = { ...typed("bk_9", "sale", "sale", "Studio", "Sam Clutch - Black", 100), createdAt: SOLD };
  assert.deepStrictEqual((["sale", "market-sale", "expense"] as const).map((kind) => sent([order("ord_1", { totalPrice: 100 })], sold, { kind })), ["ord_1", "ord_1", undefined], "an expense is no sale of that order");
  const drafted = draftOf({ id: "x", vendor: "Paper Co", description: "Boxes", amount: 9, date: MADE, receiptStatus: "voided", clientName: "Kim" });
  assert.deepStrictEqual([drafted.who, drafted.what, drafted.amount, drafted.quantity, drafted.date, drafted.status, drafted.customer], ["Paper Co", "Boxes", "9", "1", "2026-12-20", "Voided", "Kim"]);
}

async function run() {
  whatItAddsUp();
  everyDonationOnce();
  whatARowSays();
  everyEntryIsReached();
  whatIsShown();
  whatARowOffers();
  await whatItCountsAs();
  whatTheFormAsks();
  whatTheFormSaves();
  console.log("Books page checks passed");
}
await run();

/**
 * A bag that was given away is kept with the orders, for the books. This checks that the studio and the shop tell the
 * two apart: nothing a customer writes makes a donation of an order, and neither does a word in the notes of one that
 * somebody paid for or that is still being made. An entry in the books is what the studio put it down as.
 *
 * Run after `npm run build`:  npm run test:donations
 */
import assert from "assert";
import { readdirSync, readFileSync } from "fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BookkeepingLedger } from "../src/components/BookkeepingLedger";
import { computeMoneyDashboardMetrics } from "../src/components/MoneyDashboard";
import { OrderPaymentSummary } from "../src/components/OrderPaymentActions";
import { giftLine } from "../src/lib/gift";
import { dollars } from "../src/lib/money";
import { bagsTaken, putBackOffer } from "../src/lib/orderBags";
import { donationValue } from "../src/lib/orderBooks";
import { latestOrders, orderMenuEntries } from "../src/lib/orderRows";
import { isDonatedBag } from "../src/lib/orderStatus";
import { isOnBoard } from "../src/lib/productionBoard";
import { buildReviewReminders } from "../src/lib/reviewReminders";
import { buildReviewRequests } from "../src/lib/reviewRequests";
import { buildCustomers, buildMonthReport } from "../src/lib/studioReports";
import { buildDueOrders, buildOwedOrders } from "../src/lib/studioTodo";
import { startStudioServer } from "./studioServer";

const MADE = "2026-12-20T18:00:00.000Z";
const WORDS = "For the Hope Center’s charitable bag donation";

const byCard = { total: 95, paymentId: "sqpay1", payments: [{ id: "pay_sqpay1", amount: 95, date: MADE, method: "square", squarePaymentId: "sqpay1", type: "other" }] };
const website = {
  id: "boutique_1", source: "online_boutique", bagId: "ink", bagName: "Sam Clutch - Ink", customerName: "Ana Ruiz", customerEmail: "ana@example.com",
  deliveryMethod: "shipping", shippingAddress: "1 Elm St", status: "Paid In Full", createdAt: MADE, notes: giftLine(WORDS), ...byCard
};
const typedIn = {
  id: "hc_man_1", source: "manual_studio", bagId: "navy", bagName: "Chelsea in Navy", customerName: "Kim Lee", customerEmail: "kim@example.com", status: "Crocheting", total: 110,
  payments: [] as any[], createdAt: MADE, notes: "Won it at the donation auction, pays at pickup"
};
const SOLD: Record<string, any> = {
  "a bag bought on the website, with a gift note": website,
  "the same bag once it is delivered": { ...website, status: "Delivered" },
  "a custom order": { ...website, id: "comm_1", source: undefined, origin: "Commission_Builder", status: "Completed", notes: `Colour: Black.\nFrom the customer: “${WORDS}”` },
  "a customer with the word in the name": { ...website, status: "Delivered", customerName: "Hope Center (Donation)", notes: "" },
  "a pickup nobody wrote a payment down for": { ...website, status: "Picked Up", tenderType: "STUDIO_RESERVATION", total: 0, paymentId: undefined, payments: [] },
  "a pay link nobody paid yet": { id: "remote_inv_1", origin: "Remote_Invoice", status: "Pending_Payment", totalAmount: 95, notes: WORDS },
  "a sale at the register": { id: "pos_order_1", origin: "Market_POS", status: "Paid & Complete", totalAmount: 95, notes: WORDS },
  "a quote that became an order": { id: "comm_2", source: "quote_conversion", status: "Completed", total: 200, payments: [], notes: WORDS },
  "an order the studio is still making": typedIn,
  "an order the studio was paid for in cash": { ...typedIn, status: "Picked Up", payments: [{ id: "pay_1", amount: 110, date: MADE, method: "cash", type: "other" }] },
  "an older sale by card": { id: "ord_1", status: "Completed", totalPrice: 95, squarePaymentId: "sqpay2", notes: WORDS },
  "another one": { id: "ord_2", status: "Completed", totalPrice: 95, paymentId: "sqpay3", notes: WORDS }
};

const given = {
  id: "donation_1", status: "Donated", orderType: "DONATION", customerName: "Dallas Hope Center", customerContact: "Donation", yarnColorName: "Donation", recipeId: "Sam Clutch - Rust",
  items: [{ id: "rust", name: "Sam Clutch - Rust", quantity: 1 }], totalPrice: 0, retailValue: 95, createdAt: MADE, notes: "Donation Receipt:\nItem: Sam Clutch - Rust (x1)\nRetail Value: $95.00"
};
// Before the studio had a button for it, a donation was an order that nobody paid for.
const older = {
  id: "ord_1796100000000", status: "Unpaid & Complete", totalPrice: 80, bagId: "rust", bagName: "Sam Clutch - Rust", customerName: "Gay Bingo", customerEmail: "bingo@example.com",
  notes: "Event: Gay Bingo. A donation. FMV: $80"
};
const GIVEN: Record<string, any> = {
  "a bag given away in the studio": given,
  "the same with another status": { ...given, status: "Picked Up" },
  "an order the studio marked as donated": { ...website, status: "Donated" },
  "its kind": { orderType: "DONATION" },
  "its kind, when it is also paid": { ...website, orderType: "Bag", tenderType: "donation" },
  "its contact": { customerContact: "Donation" },
  "its source": { source: "donation" },
  "its own mark": { isDonation: true },
  "an older one that says so in its notes": older,
  "an older one that says so in the name": { ...older, notes: "", customerName: "Hope Center (Donation)" },
  "an older one written off": { ...older, notes: "Tax write-off for Gay Bingo" },
  "an older one whose price was taken for a payment later": { ...older, status: "Completed", payments: [{ id: "legacy_payment_1", amount: 80, date: MADE, method: "recorded", squarePaymentId: null, type: "deposit", note: "migrated" }] },
  "one the studio typed in as an order": { ...typedIn, status: "Picked Up", notes: "Donation to the Hope Center" }
};

function theRule() {
  for (const [what, order] of Object.entries(SOLD)) assert.strictEqual(isDonatedBag(order), false, `${what} was sold`);
  for (const [what, order] of Object.entries(GIVEN)) assert.strictEqual(isDonatedBag(order), true, `${what} was given away`);
  for (const none of [null, undefined, "", {}, { ...older, notes: "Paid nothing yet" }]) assert.strictEqual(isDonatedBag(none), false);
}

(globalThis as any).React = React; // some of the parts leave it to the build
// React warns that what is drawn here can't measure itself. It doesn't matter for the words.
const complain = console.error;
console.error = (...said: unknown[]) => void (String(said[0]).includes("useLayoutEffect") || complain(...said));
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const render = (part: any, props: any) => renderToStaticMarkup(React.createElement(part, props));
const nothing = () => {};

/** The kinds the books list, one for each line. */
const inBooks = (records: any[], orders: any[] = []): string[] =>
  render(BookkeepingLedger, { records, orders, onAddRecord: nothing, onUpdateRecord: nothing, onDeleteRecord: nothing, showToast: nothing })
    .split("<tr")
    .slice(2)
    .map((row) => words(`<tr${row}`).match(/Donation|Market fee|Market sale|Studio sale|Sale|Bag cost|Materials|Expense/)?.[0] || "");

/** Every page and report goes by that one rule. */
function onEveryPage() {
  const seen = (order: any) => ({
    "the board": isOnBoard(order),
    "the latest orders": latestOrders([order]).length === 1,
    "the row's menu": orderMenuEntries(order).length > 4,
    "its payments": render(OrderPaymentSummary, { order }) !== "",
    "the Money page": computeMoneyDashboardMetrics([order]).totalOrdersCount === 1,
    "the month's report": buildMonthReport([order], order.createdAt ? "2026-12" : "2026-11").ordersPlaced === 1,
    "the customers": buildCustomers([order]).length === 1,
    "the reviews to ask for": buildReviewRequests([order], new Set()).length === 1,
    "the reminder to ask for one": buildReviewReminders([{ ...order, deliveredAt: MADE }], new Set(), new Date("2027-01-15")).length === 1,
    "the books": !inBooks([], [order]).includes("Donation"),
    "the bag it took": bagsTaken(order).length === 1
  });
  const all = (is: boolean) => Object.fromEntries(Object.keys(seen(website)).map((page) => [page, is]));
  assert.deepStrictEqual(seen({ ...website, status: "Delivered" }), all(true), "a sale is a sale everywhere");
  assert.deepStrictEqual(seen(older), all(false), "a donation is one everywhere");
  assert.deepStrictEqual(seen({ ...given, status: "Picked Up" }), all(false), "whatever its status says");

  // What still has to be made, sent or paid
  assert.deepStrictEqual(buildDueOrders([website, typedIn, { ...given, status: "Placed" }], new Date(MADE)).map((due) => due.order.id).sort(), ["boutique_1", "hc_man_1"]);
  assert.deepStrictEqual(buildOwedOrders([website, typedIn, older]).map((owed) => owed.id), ["hc_man_1"]);
  // The box that deletes an order offers to put its bag back, and ticks it while the bag is still in the studio
  const bags = ["ink", "navy"].map((id) => ({ id, name: id, status: "Sold", stock: 0, Current_Stock: 0 }));
  assert.deepStrictEqual([website, typedIn].map((order) => putBackOffer(order, bags)?.ticked), [true, true]);
}

/** What a donated bag was worth, for the taxes: what was noted for it, else the order's own price. The books say the same. */
function whatItWasWorth() {
  const marked = { ...website, status: "Donated" };
  const large = { ...older, notes: "Event: Gay Bingo. A donation. FMV: $1,250.50." };
  const unknown = { ...older, totalPrice: 0, notes: "Event: Gay Bingo. A donation." };
  assert.deepStrictEqual([given, older, { ...older, notes: "Tax write-off for Gay Bingo", totalPrice: 65 }, marked, large, unknown].map(donationValue), [95, 80, 65, 95, 1250.5, 80]);
  for (const order of [given, older, marked, large, unknown]) {
    const listed = words(render(BookkeepingLedger, { records: [], orders: [order], onAddRecord: nothing, onUpdateRecord: nothing, onDeleteRecord: nothing, showToast: nothing }));
    assert.ok(listed.includes(`Donation 1 ${dollars(donationValue(order))}`) || listed.includes(` 1 ${dollars(donationValue(order))}`), `the books say what it was worth: ${dollars(donationValue(order))}`);
  }
}

/** Nobody else decides it by words, so no two pages can disagree. */
function inOnePlace() {
  const files = ["server.ts", ...["src", "server"].flatMap((folder) => (readdirSync(folder, { recursive: true }) as string[]).filter((file) => /\.tsx?$/.test(file)).map((file) => `${folder}/${file}`))];
  const own = files.flatMap((file) => readFileSync(file, "utf8").split("\n").filter((line) => /bag donation['"]|write-off donation|tender: donation|=== ?['"]DONATION|['"]\(donation\)/.test(line)).map((line) => `${file}: ${line.trim()}`));
  assert.deepStrictEqual(own.filter((line) => !line.startsWith("src/lib/orderStatus.ts:")), [], "isDonatedBag in src/lib/orderStatus.ts tells a donation from a sale");
  const worth = files.filter((file) => /fmv:/i.test(readFileSync(file, "utf8")));
  assert.deepStrictEqual(worth, ["src/lib/orderBooks.ts"], "donationValue in src/lib/orderBooks.ts says what a donated bag was worth");
}

const PHOTO = "https://res.cloudinary.com/k8ue88kp/image/upload/v1/bag.jpg";
const bag = (id: string, name: string, stock = 1) => ({
  [`materials/${id}`]: { id, name, category: "Ready-Made", retailType: "ready-made", retailPrice: 95, imageUrl: PHOTO, status: "Available", stock, Current_Stock: stock }
});

/** Through the built server: what the shop still sells, and what the books list. */
async function throughTheServer() {
  const { ask, askAsCustomer, tell, saved, stop } = await startStudioServer(Number(process.env.DONATIONS_PORT || 3978), { SQUARE_ACCESS_TOKEN: "made-up", SQUARE_LOCATION_ID: "made-up" });
  const onSale = async (): Promise<string[]> => (await ask("GET", `/api/public/catalog?_t=${Date.now()}`)).body.data.readyMadeBags.map((item: any) => item.id).sort();
  await tell({
    seed: {
      ...bag("ink", "Sam Clutch - Ink", 2), ...bag("navy", "Chelsea in Navy"), ...bag("rust", "Sam Clutch - Rust"), ...bag("tote", "Gold Tote"),
      "recipes/gold": { name: "Gold Tote", category: "Bags", imageUrl: PHOTO, retailPrice: 100, isProductionReady: true, status: "Live" },
      [`orders/${older.id}`]: older
    }
  });
  assert.deepStrictEqual(await onSale(), ["ink", "navy", "tote"], "the bag of an older donation stays out of the shop");

  // Two customers write that their bag is for a donation
  const ana = { customerName: "Ana Ruiz", customerEmail: "ana@example.com", customerPhone: "2145550100", deliveryMethod: "shipping", shippingAddress: "1 Elm St, Dallas, TX" };
  const ready = await askAsCustomer("POST", "/api/ready-made/checkout", { ...ana, sourceId: "card-1", orderId: "boutique_1796100000001_ana", bagId: "ink", isGift: true, giftNote: WORDS });
  const custom = await askAsCustomer("POST", "/api/commission/checkout", { sourceId: "card-2", orderId: "comm_1796100000002_ana", commissionOrder: { ...ana, styleId: "gold", baseModel: "Gold Tote", customerNotes: WORDS } });
  assert.deepStrictEqual([ready.status, custom.status], [200, 200], JSON.stringify([ready.body, custom.body]));
  const [gift, made] = [await saved("orders/boutique_1796100000001_ana"), await saved("orders/comm_1796100000002_ana")];
  assert.ok(gift.notes.includes(WORDS) && made.notes.includes(WORDS), "their words are in the notes");
  assert.deepStrictEqual([isDonatedBag(gift), isDonatedBag(made), made.bagName], [false, false, "Gold Tote"]);
  assert.deepStrictEqual(await onSale(), ["ink", "navy", "tote"], "the other bag of that name, and the one called like the style, are still for sale");

  // The studio gives its last Chelsea away
  assert.strictEqual((await ask("POST", "/api/donate-ready-made", { id: "d1", itemId: "navy", itemName: "Chelsea in Navy", quantity: 1, amount: 95, eventName: "Dallas Hope Center" })).status, 200);
  assert.deepStrictEqual(await onSale(), ["ink", "tote"]);

  await theBooks(ask, tell);
  stop();
}

/** An entry is what the studio put it down as, whatever its words are. Only the older ones are told by them. */
async function theBooks(ask: any, tell: any) {
  // The older ones say it by who got the bag, by what it was, or by their kind alone
  const entry = { category: "expense", type: "expense", eventName: "Kim Lee", description: "Sam Clutch", date: "2026-08-02" };
  const OLDER: Record<string, any> = {
    "bookkeeping/center": { ...entry, eventName: "Resource Center Dallas", amount: 80 },
    "bookkeeping/bingo": { ...entry, eventName: "Gay Bingo", amount: 81 },
    "bookkeeping/two": { ...entry, description: "Two Sam Clutches", amount: 160 },
    "expenses/said": { ...entry, vendor: "Kim Lee", description: "Donation of a Chelsea", amount: 110 },
    "expenses/kind": { ...entry, category: "Donation", vendor: "Kim Lee", amount: 95 }
  };
  await tell({ seed: OLDER });
  const given = Object.fromEntries(["none", ...Object.keys(OLDER).map((at) => at.split("/")[1])].map((id) => [id, "donation"]));
  const PUT_DOWN = { fee: "market", soap: "expense", yarn: "cogs", sold: "sale", gift: "donation" };
  for (const [id, category] of Object.entries(PUT_DOWN)) {
    const typed = { id, category, type: category, eventName: "Gay Bingo, Resource Center", itemName: id, description: "Next to the donation desk", notes: "Two Sam Clutches", amount: 40, date: `2026-12-0${Object.keys(PUT_DOWN).indexOf(id) + 1}` };
    assert.strictEqual((await ask("POST", "/api/bookkeeping", typed)).status, 200);
  }
  // One that was sent without a kind has only its words
  assert.strictEqual((await ask("POST", "/api/bookkeeping", { id: "none", eventName: "Gay Bingo", itemName: "none", amount: 40, date: "2026-11-30" })).status, 200);
  const listed = async () => (await ask("GET", "/api/bookkeeping")).body.data as any[];
  const kinds = async () => Object.fromEntries((await listed()).map((entry) => [entry.id, entry.category]));
  assert.deepStrictEqual(await kinds(), { ...PUT_DOWN, ...given });
  assert.deepStrictEqual(inBooks(await listed()), ["Donation", "Sale", "Materials", "Expense", "Market sale", ...Object.keys(given).map(() => "Donation")], "the page lists them like that, the newest first");

  assert.strictEqual((await ask("PUT", "/api/bookkeeping/soap", { amount: 45, notes: "Soap for the donation table" })).status, 200);
  assert.strictEqual((await kinds()).soap, "expense", "changing one doesn't change its kind");
  assert.strictEqual((await ask("POST", "/api/expenses/clear-all")).status, 200);
  assert.deepStrictEqual(await kinds(), { fee: "market", yarn: "cogs", sold: "sale", gift: "donation", ...given }, "clearing the expenses takes the expense, and no donation");
}

theRule();
onEveryPage();
whatItWasWorth();
inOnePlace();
await throughTheServer();
console.log("Donation checks passed");

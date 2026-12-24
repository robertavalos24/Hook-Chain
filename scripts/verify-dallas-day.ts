/**
 * The records keep the moment something happened on the clock every computer shares. In the evening that clock is
 * already a day ahead of Dallas. This checks that an order, a payment and an entry in the books belong to the day it
 * was in the studio, on every page and on the server, whatever clock the device or the server follows.
 *
 * Run after `npm run build`:  npm run test:dallas-day
 */
import assert from "assert";
import { readdirSync, readFileSync } from "fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BookkeepingLedger } from "../src/components/BookkeepingLedger";
import { computeMoneyDashboardMetrics } from "../src/components/MoneyDashboard";
import { EditOrderModal, OrderPaymentSummary, RecordPaymentModal, ResendConfirmationEmailModal } from "../src/components/OrderPaymentActions";
import { buildPrintableOrderInvoiceData } from "../src/components/PrintableOrderInvoiceModal";
import ReadyMadeBagCard from "../src/components/ReadyMadeBagCard";
import { dallasDay, dallasToday, dayAfter, dayInWords, dayOf, daysSince, momentOf, placedTime, timeInWords } from "../src/lib/dallasDay";
import { buildCustomers, buildMonthReport, monthKey, reportMonths } from "../src/lib/studioReports";
import { donateBag } from "../server/bagCounts";
import { bookEntries } from "../server/books";
import { memoryDb } from "./memoryDb";
import { startStudioServer } from "./studioServer";

// 9:15 in the evening of Tuesday, December 22 in Dallas, and of June 30, when the clocks are an hour ahead
const EVENING = "2026-12-23T03:15:00.000Z";
const SUMMER = "2026-07-01T02:15:00.000Z";
// Older orders only carry the moment they were placed inside their number.
const NUMBER = `ord_${Date.parse(EVENING)}`;
(globalThis as any).React = React; // some of the parts leave it to the build
// React warns that what is drawn here can't measure itself. It doesn't matter for the words.
const complain = console.error;
console.error = (...said: unknown[]) => void (String(said[0]).includes("useLayoutEffect") || complain(...said));
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const render = (part: any, props: any) => renderToStaticMarkup(React.createElement(part, props));
const nothing = () => {};

const realNow = Date.now;
/** Runs something as if it were this moment. */
function at<T>(moment: string, run: () => T): T {
  Date.now = () => Date.parse(moment);
  try {
    return run();
  } finally {
    Date.now = realNow;
  }
}

function theDay() {
  for (const evening of [EVENING, new Date(EVENING), Date.parse(EVENING)]) assert.strictEqual(dallasDay(evening), "2026-12-22", "an evening belongs to the day it is in Dallas");
  assert.strictEqual(dallasDay(SUMMER), "2026-06-30", "in summer too");
  // The day changes at midnight in Dallas, which is six in the morning on the shared clock, and five in summer.
  assert.deepStrictEqual(["2026-12-23T05:59:59.999Z", "2026-12-23T06:00:00.000Z", "2026-07-01T04:59:59.999Z", "2026-07-01T05:00:00.000Z"].map(dallasDay), ["2026-12-22", "2026-12-23", "2026-06-30", "2026-07-01"]);
  // A day without a time was typed by hand, or picked in a date box. It stays that day.
  assert.deepStrictEqual(["2026-12-23", "2026-07-01"].map(dallasDay), ["2026-12-23", "2026-07-01"]);
  for (const none of [undefined, null, "", "—", "soon", 0, NaN, Infinity]) assert.deepStrictEqual([dallasDay(none), dayInWords(none), timeInWords(none), Number.isNaN(momentOf(none))], ["", "", "", true], `${String(none)} is no day`);
  assert.deepStrictEqual([at(EVENING, dallasToday), at("2026-12-23T06:00:00.000Z", dallasToday)], ["2026-12-22", "2026-12-23"]);

  assert.deepStrictEqual([dayInWords(EVENING), dayInWords("2026-12-23"), dayInWords("2026-01-05")], ["Dec 22, 2026", "Dec 23, 2026", "Jan 5, 2026"]);
  assert.strictEqual(timeInWords(EVENING).replace(/\s/g, " "), "Dec 22, 2026, 9:15 PM");

  assert.deepStrictEqual([dayAfter("2026-12-22", 1), dayAfter("2026-12-31", 1), dayAfter("2026-03-01", -1), dayAfter("2026-12-22", 0)], ["2026-12-23", "2027-01-01", "2026-02-28", "2026-12-22"]);
  // Over the two nights when the clocks change, no day is counted twice and none is left out.
  for (const [from, to] of [["2026-03-07", "2026-03-10"], ["2026-10-31", "2026-11-03"]]) {
    assert.strictEqual(dayAfter(from, 3), to);
    assert.strictEqual(new Set([0, 1, 2, 3].map((days) => dayAfter(from, days))).size, 4);
  }

  // Yesterday evening is a day ago, even when it's only a few hours.
  assert.deepStrictEqual(at("2026-12-23T06:30:00.000Z", () => ["2026-12-23", "2026-12-22", "2026-11-23", "2026-10-31", "2026-12-24", ""].map(daysSince)), [0, 1, 30, 53, 0, 0]);
  assert.deepStrictEqual(at(EVENING, () => ["2026-12-22", "2026-12-21"].map(daysSince)), [0, 1], "today stays today until midnight");

  // An order or an entry: the day typed for it counts before the day it was put down.
  assert.deepStrictEqual([dayOf({ createdAt: EVENING }), dayOf({ date: "2026-12-20", createdAt: EVENING }), dayOf({ date: EVENING }), dayOf({ date: "", createdAt: EVENING }), dayOf({ id: NUMBER }), dayOf({}), dayOf(null)], ["2026-12-22", "2026-12-20", "2026-12-22", "2026-12-22", "2026-12-22", "", ""]);
  for (const record of [{ createdAt: EVENING, date: "2026-12-20", id: "ord_1796100000000" }, { date: EVENING, timestamp: SUMMER }, { orderDate: EVENING, timestamp: SUMMER }, { timestamp: EVENING }, { createdAt: "soon", id: NUMBER }, { orderId: NUMBER }]) assert.strictEqual(placedTime(record), Date.parse(EVENING), JSON.stringify(record));
  assert.deepStrictEqual([{ id: "ord_7" }, { id: "ord_123456789012" }, {}, null].map(placedTime), [0, 0, 0, 0], "a short number is no time");
}

const order = (id: string, createdAt: string, payments: any[], over: any = {}) => ({ id, orderId: id, customerName: `Customer ${id}`, customerEmail: `${id}@example.com`, bagName: "Sam Clutch", total: 100, status: "Paid In Full", createdAt, payments, ...over });
const paid = (id: string, amount: number, date: string, over: any = {}) => ({ id, amount, date, method: "cash", squarePaymentId: null, type: "other", ...over });

function reports() {
  // Paid at 9:15 pm on November 30, and a payment typed in for December 1
  const orders = [order("late", "2026-12-01T03:15:00.000Z", [paid("a", 60, "2026-12-01T03:15:00.000Z"), paid("b", 40, "2026-12-01")])];
  assert.strictEqual(monthKey(Date.parse("2026-12-01T03:15:00.000Z")), "2026-11");
  const [november, december] = ["2026-11", "2026-12"].map((month) => buildMonthReport(orders, month));
  assert.deepStrictEqual([november.collected, november.ordersPlaced, november.rows.map((row) => row.date)], [60, 1, ["2026-11-30"]], "the evening of the 30th is November");
  assert.deepStrictEqual([december.collected, december.ordersPlaced, december.rows.map((row) => row.date)], [40, 0, ["2026-12-01"]], "a payment typed in for the 1st is December");
  assert.deepStrictEqual(at("2027-01-01T03:15:00.000Z", () => reportMonths(orders)), ["2026-12", "2026-11"], "New Year's Eve is still December");
  const older = [{ ...order("typed", "", []), date: "2026-12-01" }, order("ord_1796100000000", "", [])];
  assert.deepStrictEqual(["2026-11", "2026-12"].map((month) => buildMonthReport(older, month).ordersPlaced), [1, 1], "older orders count in the month they were placed");
  const [customer] = buildCustomers([order("one", EVENING, [], { customerEmail: "ana@example.com" }), order("two", "2026-12-25T02:00:00.000Z", [], { customerEmail: "ana@example.com" })]);
  assert.deepStrictEqual([customer.firstOrder, customer.lastOrder], ["2026-12-22", "2026-12-24"]);
}

function money() {
  // It is 9:15 pm on Tuesday, December 22. The week began on Sunday the 20th.
  const orders = [
    order("now", EVENING, [paid("a", 10, EVENING)]),
    order("saturday", "2026-12-20T04:00:00.000Z", [paid("b", 20, "2026-12-20T04:00:00.000Z")]),
    order("sunday", "2026-12-20T06:30:00.000Z", [paid("c", 40, "2026-12-20T06:30:00.000Z")]),
    order("november", "2026-12-01T05:30:00.000Z", [paid("d", 80, "2026-12-01T05:30:00.000Z")]),
    order("typed", "2026-11-15T18:00:00.000Z", [paid("e", 160, "2026-12-01")])
  ];
  const now = new Date(EVENING);
  const bars = (range: any) => computeMoneyDashboardMetrics(orders, range, now).chartBuckets.filter((bar) => bar.count).map((bar) => `${bar.key} ${bar.label}: ${bar.amount}`);
  const week = computeMoneyDashboardMetrics(orders, "week", now);
  assert.deepStrictEqual([week.paidThisWeek, week.depositsCollectedInRange, week.paidThisMonth], [50, 50, 230]);
  assert.deepStrictEqual(week.chartBuckets.map((bar) => bar.key), ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"]);
  assert.deepStrictEqual(bars("week"), ["2026-12-20 Sun, 12/20: 40", "2026-12-22 Tue, 12/22: 10"], "tonight's payment stands on today's bar");
  assert.deepStrictEqual(week.paymentsInRange.map((payment) => [payment.orderId, payment.dateStr]), [["now", "2026-12-22"], ["sunday", "2026-12-20"]]);

  const month = computeMoneyDashboardMetrics(orders, "month", now);
  assert.deepStrictEqual([month.chartBuckets.length, month.chartBuckets[0].key, month.chartBuckets[30].key], [31, "2026-12-01", "2026-12-31"]);
  assert.deepStrictEqual(bars("month"), ["2026-12-01 Dec 1: 160", "2026-12-19 Dec 19: 20", "2026-12-20 Dec 20: 40", "2026-12-22 Dec 22: 10"]);
  assert.strictEqual(month.depositsCollectedInRange, month.chartBuckets.reduce((sum, bar) => sum + bar.amount, 0), "the bars add up to the total");

  assert.deepStrictEqual(bars("all"), ["2026-11-30 Nov 30: 80", "2026-12-01 Dec 1: 160", "2026-12-19 Dec 19: 20", "2026-12-20 Dec 20: 40", "2026-12-22 Dec 22: 10"]);
  assert.deepStrictEqual(computeMoneyDashboardMetrics([], "all", now).chartBuckets, [{ key: "2026-12-22", label: "Dec 22", amount: 0, count: 0 }]);
  // The last fourteen days with a payment
  const many = Array.from({ length: 20 }, (_, n) => order(`o${n}`, dayAfter("2026-12-01", n), [paid(`p${n}`, 5, dayAfter("2026-12-01", n)), paid(`q${n}`, 1, dayAfter("2026-12-01", n))]));
  const all = computeMoneyDashboardMetrics(many, "all", now).chartBuckets;
  assert.deepStrictEqual([all.length, all[0].key, all[13].key, all[13].amount, all[13].count], [14, "2026-12-07", "2026-12-20", 6, 2]);
  // February, and a week over New Year
  assert.strictEqual(computeMoneyDashboardMetrics([], "month", new Date("2027-02-10T18:00:00Z")).chartBuckets.length, 28);
  assert.deepStrictEqual(computeMoneyDashboardMetrics([], "week", new Date("2027-01-02T03:15:00Z")).chartBuckets.map((bar) => bar.key.slice(5)), ["12-27", "12-28", "12-29", "12-30", "12-31", "01-01", "01-02"]);
}

function onAnOrder() {
  const changed = [{ changedBy: "Studio Admin", changedAt: EVENING, oldAmount: 50, newAmount: 60 }];
  const one = order("comm_1", EVENING, [paid("a", 60, EVENING, { editHistory: changed }), paid("b", 40, "2026-12-23")], { confirmationEmailSentAt: EVENING, confirmationEmailStatus: "sent" });

  const bill = buildPrintableOrderInvoiceData(one);
  assert.deepStrictEqual([bill.orderDate, bill.payments.map((payment) => payment.date)], ["Dec 22, 2026", ["Dec 22, 2026", "Dec 23, 2026"]]);
  assert.strictEqual(buildPrintableOrderInvoiceData({ ...one, createdAt: undefined, date: "2026-12-23" }).orderDate, "Dec 23, 2026", "a day without a time isn't the day before");
  assert.strictEqual(buildPrintableOrderInvoiceData({ id: NUMBER, total: 5 }).orderDate, "Dec 22, 2026", "an older order was placed when its number says");
  assert.strictEqual(at(EVENING, () => buildPrintableOrderInvoiceData({ id: "x", total: 5 }).orderDate), "Dec 22, 2026", "an invoice for an order without a day is dated today");

  const sentAt = /Dec 22, 2026, 9:15\sPM/;
  const list = render(OrderPaymentSummary, { order: one });
  assert.ok(words(list).includes("(Dec 22, 2026)") && words(list).includes("(Dec 23, 2026)"), words(list));
  assert.ok(words(list).includes("by Studio Admin on Dec 22, 2026"), words(list));
  assert.ok(sentAt.test(list.match(/title="[^"]*changed[^"]*"/)?.[0] || ""), "when an amount was changed");
  assert.ok(sentAt.test(words(list)), "when the confirmation email went out");

  const windowOf = (order: any) => render(RecordPaymentModal, { order, onClose: nothing, onPaymentRecorded: nothing });
  const dateBox = (html: string) => html.match(/type="date"[^>]*value="([^"]*)"|value="([^"]*)"[^>]*type="date"/)?.slice(1).find(Boolean);
  assert.strictEqual(at(EVENING, () => dateBox(windowOf(order("comm_2", EVENING, [])))), "2026-12-22", "a payment put down in the evening is dated today, not tomorrow");
  assert.strictEqual(dateBox(windowOf({ ...one, __editPayment: one.payments[0] })), "2026-12-22");
  assert.strictEqual(dateBox(windowOf({ ...one, __editPayment: one.payments[1] })), "2026-12-23");

  const paying = words(windowOf(one));
  assert.ok(paying.includes("Dec 22, 2026") && paying.includes("Dec 23, 2026") && paying.includes("by Studio Admin on Dec 22, 2026"), paying);
  for (const shown of [words(list), paying]) assert.ok(!/\d{4}-\d\d-\d\d/.test(shown), `no day is written like a file name: ${shown}`);

  for (const [name, part, props] of [["Edit order", EditOrderModal, { order: one, onClose: nothing, onOrderUpdated: nothing, recipes: [], materials: [] }], ["Send again", ResendConfirmationEmailModal, { order: one, onClose: nothing }]] as const) {
    const shown = words(render(part, props));
    assert.ok(sentAt.test(shown) && !shown.includes("UTC"), `${name}: ${shown}`);
  }
}

function onABag() {
  const card = (donation: any, over: any = {}) => words(render(ReadyMadeBagCard, { bag: { id: "navy", name: "Chelsea in Navy", stock: 0, isDonated: true, status: "Donated", ...over }, state: "donated", donation, onEdit: nothing, onChangeCount: nothing, onShowOrHide: nothing, onSoldOutOrBack: nothing, onDonate: nothing, onUndoDonation: nothing, onDelete: nothing }));
  assert.ok(card({ date: "2026-12-23" }).includes("Dec 23, 2026"));
  assert.ok(card(undefined, { donatedAt: EVENING }).includes("Dec 22, 2026"), card(undefined, { donatedAt: EVENING }));
}

function inTheBooks() {
  const sold = order("comm_3", EVENING, [paid("a", 100, EVENING)], { status: "Picked up", actualMaterialsCost: 20 });
  const gift = order("don_1", EVENING, [], { status: "Donated", date: "2026-12-20", customerName: "Dallas Hope Center" });
  const older = order("ord_1796100000000", "", [], { status: "Donated", customerName: "Older gift" });
  const entries = [
    { id: "typed", date: "2026-12-23", createdAt: EVENING, amount: 1 },
    { id: "older", date: EVENING, amount: 2 },
    { id: "undated", createdAt: EVENING, amount: 3 },
    { id: "unknown", amount: 4 }
  ].map((entry) => ({ category: "expense", eventName: "Yarn shop", itemName: entry.id, ...entry }));
  const page = render(BookkeepingLedger, { records: entries, orders: [sold, gift, older], onAddRecord: nothing, onUpdateRecord: nothing, onDeleteRecord: nothing, showToast: nothing });
  // One line for each entry, and two for the sale: the bag and what it cost to make
  const lines = (html: string) => html.split("<tr").slice(2).map((row) => words(`<tr${row}`).trim());
  const dayOn = (line: string) => line.match(/^(\w{3} \d+, \d{4}|No date) /)?.[1];
  const listed = lines(page).map((line) => `${dayOn(line)}: ${["Materials for", "typed", "older", "undated", "unknown", "Dallas Hope Center", "Older gift"].find((name) => line.includes(name)) || "the sale"}`);
  assert.deepStrictEqual(listed.sort(), ["Dec 20, 2026: Dallas Hope Center", "Dec 22, 2026: Materials for", "Dec 22, 2026: older", "Dec 22, 2026: the sale", "Dec 22, 2026: undated", "Dec 23, 2026: typed", "No date: unknown", "Nov 30, 2026: Older gift"]);
  assert.deepStrictEqual(lines(page).map(dayOn), ["Dec 23, 2026", "Dec 22, 2026", "Dec 22, 2026", "Dec 22, 2026", "Dec 22, 2026", "Dec 20, 2026", "Nov 30, 2026", "No date"], "the newest first");
}

async function onTheServer() {
  const days = (books: any) => Object.fromEntries(bookEntries({ bookkeeping: [], expenses: [], donations: [], ...books }).map((entry) => [entry.id, entry.date]));
  assert.deepStrictEqual(days({ bookkeeping: [{ id: "a", createdAt: EVENING, amount: 1 }], expenses: [{ id: "b", createdAt: EVENING, amount: 2 }], donations: [{ id: "c", createdAt: EVENING, amount: 3 }] }), { a: "2026-12-22", b: "2026-12-22", c: "2026-12-22" });
  assert.deepStrictEqual(at(EVENING, () => days({ bookkeeping: [{ id: "a", amount: 1 }], expenses: [{ id: "exp_1796100000000", amount: 2 }], donations: [{ id: "c", amount: 3 }] })), { a: "2026-12-22", exp_1796100000000: "2026-11-30", c: "2026-12-22" }, "an entry without any date is listed today, unless its number says when");
  assert.deepStrictEqual(days({ bookkeeping: [{ id: "a", date: "2026-12-20", createdAt: EVENING, amount: 1 }] }), { a: "2026-12-20" });

  const m = memoryDb({ "materials/navy": { id: "navy", name: "Chelsea in Navy", stock: 2, Current_Stock: 2, status: "Available" } });
  const given = { bagId: "navy", name: "Chelsea in Navy", quantity: 1, amount: 140, to: "Dallas Hope Center" };
  assert.strictEqual((await donateBag(m.db, given, EVENING))?.entry.date, "2026-12-22", "a bag given away in the evening");
  assert.strictEqual((await donateBag(m.db, { ...given, more: { date: "2026-12-20" } }, EVENING))?.entry.date, "2026-12-20");
}

/** The same through the built server, whose own clock is the shared one: at a quarter past nine tonight in Dallas, and after midnight. */
async function throughTheServer() {
  process.env.TZ = "UTC";
  const tonight = new Date().toISOString().slice(0, 10);
  const evening = (Date.parse(tonight) + 27.25 * 3600_000 - Date.now()) / 1000;
  const { ask, askAsCustomer, signIn, tell, saved, stop } = await startStudioServer(Number(process.env.DALLAS_DAY_PORT || 3979));
  const before = dayAfter(tonight, -1);
  const lastDay = { code: "LASTDAY", type: "amount", value: 10, active: true, appliesTo: "all", uses: 0, expiresOn: tonight };
  await tell({ seed: { [`siteStats/${before}`]: { day: before, visits: 4, pageViews: 9 }, "discountCodes/LASTDAY": lastDay, "discountCodes/KIMSDAY": { ...lastDay, code: "KIMSDAY", customerEmail: "kim@example.com" } }, later: evening });
  await signIn();

  for (const [at, id] of [["/api/bookkeeping", "yarn"], ["/api/donations", "gift"]]) {
    assert.strictEqual((await ask("POST", at, { id, eventName: "Dallas Hope Center", itemName: "Sam Clutch", amount: 5 })).status, 200);
    assert.strictEqual((await saved(`bookkeeping/${id}`)).date, tonight, `${at} in the evening`);
  }

  await askAsCustomer("POST", "/api/public/track", { event: "page_view", path: "/", visit: true });
  const { day, pageViews } = (await saved(`siteStats/${tonight}`)) || {};
  assert.deepStrictEqual([day, pageViews], [tonight, 1], "tonight's visitor");
  const visitors = (await ask("GET", "/api/admin/site-stats?days=3")).body.days.map((day: any) => `${day.day}: ${day.pageViews}`);
  assert.deepStrictEqual(visitors, [`${dayAfter(tonight, -2)}: 0`, `${before}: 9`, `${tonight}: 1`]);

  const tryCode = async () => (await askAsCustomer("POST", "/api/discounts/check", { code: "LASTDAY", kind: "ready", subtotal: 100 })).body.ok;
  const sendCode = async () => (await ask("POST", "/api/discount-codes/KIMSDAY/email")).body.error;
  assert.strictEqual(await tryCode(), true, "a code still works on the evening of its last day");
  assert.notStrictEqual(await sendCode(), "This code has expired.", "and can still be emailed");
  await tell({ later: evening + 3 * 3600 });
  assert.deepStrictEqual([await tryCode(), await sendCode()], [false, "This code has expired."], "it stops at midnight");
  stop();
}

/** Nobody cuts a day out of a moment by hand, which gives the shared clock's day. Only what search engines read still does. */
function nowhereByHand() {
  const files = ["server.ts", ...["src", "server"].flatMap((folder) => (readdirSync(folder, { recursive: true }) as string[]).filter((file) => /\.tsx?$/.test(file)).map((file) => `${folder}/${file}`))];
  const byHand = files.flatMap((file) => readFileSync(file, "utf8").split("\n").filter((line) => /split\((['"])T\1\)|\.slice\(0, ?1[06]\)|America\/Chicago/.test(line)).map((line) => `${file}: ${line.trim()}`));
  const left = byHand.filter((place) => !/<lastmod>|datePublished|^src\/lib\/(dallasDay|emailTemplates)\.ts/.test(place));
  assert.deepStrictEqual(left, [], "a day comes from src/lib/dallasDay.ts");
}

for (const zone of ["America/Chicago", "UTC", "America/New_York", "Asia/Tokyo"]) {
  process.env.TZ = zone;
  try {
    theDay();
    reports();
    money();
    onAnOrder();
    onABag();
    inTheBooks();
    await onTheServer();
  } catch (error: any) {
    error.message = `On a device whose clock follows ${zone}: ${error.message}`;
    throw error;
  }
}
nowhereByHand();
await throughTheServer();
console.log("Dallas days: all checks passed.");

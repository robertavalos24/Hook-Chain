/**
 * Checks the studio "Needs attention today" date math. Run: npm run test:studio-todo
 */
import assert from "assert";
import { addBusinessDays, businessDaysBetween, buildDueOrders, buildOwedOrders } from "../src/lib/studioTodo";

// Thursday 10 Dec 2026, local time.
const today = new Date(2026, 11, 10, 9, 0, 0);

// Business-day arithmetic skips weekends.
assert.strictEqual(addBusinessDays(new Date(2026, 11, 4), 1).getDate(), 7, "Fri + 1 business day is Mon");
assert.strictEqual(businessDaysBetween(today, new Date(2026, 11, 14)), 2, "Thu to Mon is 2 business days");
assert.strictEqual(businessDaysBetween(today, new Date(2026, 11, 8)), -2, "Thu back to Tue is -2");
assert.strictEqual(businessDaysBetween(today, today), 0);

const orders = [
  { id: "late", customerName: "Late", status: "Crocheting", createdAt: new Date(2026, 10, 26).toISOString() },
  { id: "soon", customerName: "Soon", status: "Placed", createdAt: new Date(2026, 11, 2).toISOString() },
  { id: "fresh", customerName: "Fresh", status: "Placed", createdAt: new Date(2026, 11, 10).toISOString() },
  { id: "set", customerName: "Set due", status: "Placed", createdAt: new Date(2026, 11, 10).toISOString(), dueDate: "2026-12-10" },
  { id: "done", customerName: "Done", status: "Completed", createdAt: new Date(2026, 10, 1).toISOString() },
  { id: "boutique_1", customerName: "Ready-made", status: "Placed", createdAt: new Date(2026, 11, 3).toISOString() }
];

const due = buildDueOrders(orders, today);
const byId = Object.fromEntries(due.map((d) => [d.id, d]));
assert.ok(!byId.done, "completed orders are not listed");
assert.strictEqual(byId.late.dueState, "overdue");
assert.strictEqual(byId.soon.dueState, "due-soon", `soon was ${byId.soon.dueState} (${byId.soon.businessDaysLeft})`);
assert.strictEqual(byId.fresh.dueState, "on-track");
assert.strictEqual(byId.set.dueState, "due-today", "an order's own Due Date wins over the estimate");
assert.strictEqual(byId.set.dueDateIsSet, true);
assert.strictEqual(byId.boutique_1.isReadyMade, true);
assert.strictEqual(byId.boutique_1.dueState, "due-today", "ready-made ships 5 business days after the order");
assert.strictEqual(due[0].id, "late", "list is sorted by due date");

// Online orders arrive paid and still need making; a customer's earlier date moves them up.
const online = buildDueOrders([
  { id: "comm_paid", customerName: "Paid", status: "Deposit Paid", createdAt: new Date(2026, 11, 10).toISOString() },
  { id: "comm_rush", customerName: "Rush", status: "Paid In Full", createdAt: new Date(2026, 11, 10).toISOString(), neededBy: "2026-12-11" },
  { id: "comm_later", customerName: "Later", status: "Paid In Full", createdAt: new Date(2026, 11, 10).toISOString(), neededBy: "2027-01-30" },
  { id: "pos_sale", customerName: "Market", status: "Paid & Complete", createdAt: new Date(2026, 11, 10).toISOString() }
], today);
const onlineById = Object.fromEntries(online.map((d) => [d.id, d]));
assert.ok(onlineById.comm_paid, "a paid custom order is on the list");
assert.ok(!onlineById.pos_sale, "a finished market sale is not");
assert.strictEqual(onlineById.comm_rush.dueState, "due-soon", "the customer's earlier date is used");
assert.strictEqual(onlineById.comm_rush.neededBy?.getDate(), 11);
assert.strictEqual(onlineById.comm_later.dueState, "on-track", "a later customer date keeps the usual estimate");
assert.strictEqual(onlineById.comm_later.dueDate.getMonth(), 11);

const owed = buildOwedOrders([
  { id: "a", customerName: "A", totalPrice: 120, amountPaid: 60 },
  { id: "b", customerName: "B", totalPrice: 80, amountPaid: 80 }
]);
assert.deepStrictEqual(owed.map((o) => o.id), ["a"], "only orders with a balance are listed");

console.log("studio to-do checks passed");

// Markets on the public "Find us" page: upcoming, not hidden, soonest first, no private fields.
import { toPublicMarkets, formatMarketDates } from "../src/lib/publicMarkets";
const publicMarkets = toPublicMarkets([
  { id: "past", name: "Old Market", startDate: "2026-12-01", status: "upcoming" },
  { id: "later", name: "Spring Pop-up", startDate: "2027-03-14", venueAddress: "Deep Ellum, Dallas", boothFee: 75, notes: "bring table" },
  { id: "hidden", name: "Private Event", startDate: "2026-12-20", hideFromSite: true },
  { id: "done", name: "Finished", startDate: "2026-12-20", status: "completed" },
  { id: "weekend", name: "Holiday Market", startDate: "2026-12-09", endDate: "2026-12-11", startTime: "10:00 AM", endTime: "4:00 PM" }
], "2026-12-10");
assert.deepStrictEqual(publicMarkets.map((m) => m.id), ["weekend", "later"], "only upcoming, shown markets, soonest first");
assert.ok(!("boothFee" in publicMarkets[1]) && !("notes" in publicMarkets[1]), "booth fees and notes stay private");
assert.ok(formatMarketDates(publicMarkets[0]).includes("to"), "a multi-day market shows its date range");
console.log("public market checks passed");

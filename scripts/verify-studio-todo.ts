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

const owed = buildOwedOrders([
  { id: "a", customerName: "A", totalPrice: 120, amountPaid: 60 },
  { id: "b", customerName: "B", totalPrice: 80, amountPaid: 80 }
]);
assert.deepStrictEqual(owed.map((o) => o.id), ["a"], "only orders with a balance are listed");

console.log("studio to-do checks passed");

/**
 * Checks who the front-page review reminder lists. Run: npm run test:review-reminders
 */
import assert from "assert";
import { buildReviewReminders } from "../src/lib/reviewReminders";

const today = new Date(2026, 11, 21, 9, 0, 0);
const daysAgo = (n: number) => new Date(today.getTime() - n * 24 * 60 * 60 * 1000).toISOString();
const base = { customerEmail: "buyer@example.com", bagName: "Sam Clutch", createdAt: daysAgo(40) };

const orders = [
  { ...base, id: "picked", customerName: "Picked Up", status: "Picked Up", deliveryMethod: "pickup", pickedUpAt: daysAgo(12) },
  { ...base, id: "complete-log", customerName: "Complete", status: "Paid & Complete", activityLog: [
    { action: "status_change", newValue: "Shipped", timestamp: daysAgo(20) },
    { action: "status_change", newValue: "Paid & Complete", timestamp: daysAgo(11) },
  ] },
  { ...base, id: "shipped", customerName: "Shipped", status: "Shipped", shippedAt: daysAgo(15) },
  { ...base, id: "too-soon", customerName: "Too soon", status: "Picked Up", pickedUpAt: daysAgo(9) },
  { ...base, id: "asked", customerName: "Asked", status: "Picked Up", pickedUpAt: daysAgo(30), reviewRequestDispatched: true },
  { ...base, id: "asked-date", customerName: "Asked date", status: "Delivered", deliveredAt: daysAgo(30), reviewRequestDispatchedAt: daysAgo(5) },
  { ...base, id: "skipped", customerName: "Skipped", status: "Delivered", deliveredAt: daysAgo(30), reviewReminderSkippedAt: daysAgo(1) },
  { ...base, id: "reviewed", orderId: "o-reviewed", customerName: "Reviewed", status: "Delivered", deliveredAt: daysAgo(30) },
  { ...base, id: "no-email", customerName: "No email", customerEmail: "", status: "Delivered", deliveredAt: daysAgo(30) },
  { ...base, id: "contact-email", customerName: "Contact", customerEmail: "", customerContact: "c@example.com", status: "Delivered", deliveredAt: daysAgo(25) },
  { ...base, id: "open", customerName: "Still making", status: "Crocheting" },
  { ...base, id: "paid", customerName: "Paid only", status: "Paid In Full" },
  { ...base, id: "refunded", customerName: "Refunded", status: "Refunded", deliveredAt: daysAgo(30) },
  { ...base, id: "old", customerName: "Old order", status: "Paid & Complete", createdAt: daysAgo(120) },
];

const list = buildReviewReminders(orders, new Set(["o-reviewed"]), today);
const ids = list.map((r) => r.id);

assert.deepStrictEqual(ids, ["complete-log", "picked", "shipped", "contact-email", "old"], `listed: ${ids.join(", ")}`);

const picked = list.find((r) => r.id === "picked")!;
assert.strictEqual(picked.daysSince, 12);
assert.strictEqual(picked.finishedHow, "picked up");
assert.strictEqual(list.find((r) => r.id === "complete-log")!.daysSince, 11, "counts from the Paid & Complete date, not the earlier Shipped one");
assert.strictEqual(list.find((r) => r.id === "shipped")!.finishedHow, "shipped");
assert.strictEqual(list.find((r) => r.id === "contact-email")!.email, "c@example.com");

// Exactly 10 days counts; a duplicate copy of the same order is listed once.
const edge = buildReviewReminders(
  [{ ...base, id: "ten", status: "Delivered", deliveredAt: daysAgo(10) }, { ...base, id: "ten", status: "Delivered", deliveredAt: daysAgo(10) }],
  new Set(),
  today
);
assert.deepStrictEqual(edge.map((r) => r.id), ["ten"]);

console.log("Review reminders: ok");

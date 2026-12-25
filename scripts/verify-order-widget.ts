/**
 * Checks the Home Screen widget summary: being made, on hold, orders that stay off,
 * customer details that never leave the studio, and the empty feed.
 * Run: npm run test:order-widget
 */
import assert from "assert";
import fs from "fs";
import path from "path";
import {
  buildOrderWidgetSummary,
  emptyOrderWidgetSummary,
  sanitizeWidgetFeed,
  truncateHoldNote,
  widgetBucketFor,
  widgetFeedHasOnlySafeFields
} from "../src/lib/orderWidgetSummary";
import { fillScriptableWidgetCode } from "../src/lib/scriptableWidgetCode";

const today = new Date(2026, 11, 21, 9, 0, 0);
const iso = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10, 0, 0).toISOString();

const order = (extra: Record<string, any> = {}) => ({
  id: "comm_1788123456789_ab12c",
  orderId: "comm_1788123456789_ab12c",
  customerName: "Ana Ruiz",
  customerEmail: "ana@example.com",
  customerPhone: "214-555-0199",
  shippingAddress: "100 Main Street, Dallas, TX 75219",
  bagName: "The Sam Clutch",
  yarnColorName: "Navy",
  status: "Crocheting",
  createdAt: iso(2026, 12, 10),
  updatedAt: iso(2026, 12, 18),
  payments: [{ id: "pay_secret", amount: 40, method: "square", cardLast4: "4242" }],
  notes: "Please call 214-555-0199 or email ana@example.com",
  ...extra
});

assert.strictEqual(widgetBucketFor(order()), "inProgress");
assert.strictEqual(widgetBucketFor(order({ status: "Placed" })), "inProgress", "a new custom order is still being made");
assert.strictEqual(widgetBucketFor(order({ status: "Paid In Full" })), "inProgress");
assert.strictEqual(widgetBucketFor(order({ status: "Deposit Paid" })), "inProgress");
assert.strictEqual(widgetBucketFor(order({ status: "In Progress" })), "inProgress");
assert.strictEqual(widgetBucketFor(order({ status: "Delayed" })), "onHold");
assert.strictEqual(widgetBucketFor(order({ status: "On hold" })), "onHold");
assert.strictEqual(widgetBucketFor(order({ status: "Shipped" })), null);
assert.strictEqual(widgetBucketFor(order({ status: "Pickup" })), null);
assert.strictEqual(widgetBucketFor(order({ status: "Picked Up" })), null);
assert.strictEqual(widgetBucketFor(order({ status: "Paid & Complete" })), null);
assert.strictEqual(widgetBucketFor(order({ status: "Delivered" })), null);
assert.strictEqual(widgetBucketFor(order({ status: "Cancelled" })), null);
assert.strictEqual(widgetBucketFor(order({ status: "Canceled" })), null);
assert.strictEqual(widgetBucketFor(order({ archivedToBookkeeping: true, status: "Crocheting" })), null);
assert.strictEqual(widgetBucketFor(order({ status: "Donated", orderType: "DONATION" })), null);
assert.strictEqual(widgetBucketFor(order({ origin: "Remote_Invoice", status: "Pending_Payment", payments: [] })), null, "an unpaid pay link is not an order being made");
assert.strictEqual(widgetBucketFor(order({ heldBag: true, status: "Deposit Paid", total: 200, payments: [{ id: "p1", amount: 100 }] })), "onHold");

const mixed = buildOrderWidgetSummary([
  order({ id: "make_1", status: "Crocheting", bagName: "Chelsea", customerName: "Bea Lane" }),
  order({ id: "make_2", status: "Placed", bagName: "The Ella B", yarnColorName: "Sage", customerName: "Cam Ortiz" }),
  order({ id: "hold_1", status: "Delayed", bagName: "Sam Clutch", holdReason: "Waiting on the navy yarn, and a longer wait than usual for this dye lot from the mill." }),
  order({ id: "gone_1", status: "Shipped" }),
  order({ id: "gone_2", status: "Paid & Complete" }),
  order({ id: "gone_3", status: "Cancelled" })
], today);

assert.strictEqual(mixed.inProgressCount, 2);
assert.strictEqual(mixed.onHoldCount, 1);
assert.strictEqual(mixed.inProgress.length, 2);
assert.strictEqual(mixed.onHold.length, 1);
assert.strictEqual(mixed.inProgress[0].bagName.includes("The "), false, "bag names never start with The");
assert.ok(mixed.inProgress.some((card) => card.bagName.startsWith("Chelsea")));
assert.ok(mixed.inProgress.some((card) => card.bagName.startsWith("Ella B")));
assert.strictEqual(mixed.onHold[0].statusLabel, "On hold");
assert.ok(mixed.onHold[0].holdNote.endsWith("…") || mixed.onHold[0].holdNote.length <= 72);
assert.ok(!mixed.onHold[0].holdNote.includes("ana@example.com"));

const dumped = JSON.stringify(mixed);
for (const secret of ["ana@example.com", "214-555-0199", "100 Main Street", "pay_secret", "4242", "cardLast4", "customerEmail", "shippingAddress"]) {
  assert.ok(!dumped.includes(secret), `widget feed leaked ${secret}`);
}
assert.ok(widgetFeedHasOnlySafeFields(mixed));
assert.strictEqual(mixed.inProgress[0].customerFirstName, "Bea");
assert.ok(mixed.inProgress[0].shortCode);
assert.ok(mixed.inProgress[0].createdAt);

// ---- Leather bags on hold that have no order yet ----
const heldBag = (extra: Record<string, any> = {}) => ({ id: "belgrave-25", name: "The Belgrave 25", colour: "Orange", status: "on-hold" as const, ...extra });
const askedFor = heldBag({ holdId: "hold_1", deposit: { customerName: "Ana Ruiz", customerEmail: "ana@example.com", url: "https://square.link/u/secret", status: "sent" } });
const held = buildOrderWidgetSummary([order()], today, [askedFor, heldBag({ id: "bag_2", name: "Mini" }), heldBag({ id: "bag_3", status: "available" }), heldBag({ id: "bag_4", status: "sold-out" })]);
assert.strictEqual(held.inProgressCount, 1);
assert.strictEqual(held.onHoldCount, 2, "only the bags that are on hold");
assert.deepStrictEqual(
  held.onHold.map((card) => [card.bagName, card.customerFirstName, card.holdNote]),
  [["Belgrave 25 - Orange", "Ana", "Deposit not paid"], ["Mini - Orange", "", "No deposit asked for"]]
);
assert.ok(widgetFeedHasOnlySafeFields(held));
for (const secret of ["ana@example.com", "square.link", "Ruiz"]) assert.ok(!JSON.stringify(held.onHold).includes(secret), `a held bag leaked ${secret}`);
const depositPaid = buildOrderWidgetSummary([order({ id: "hold_1", heldBag: true, status: "Deposit Paid", total: 200, payments: [{ id: "p1", amount: 100 }] })], today, [askedFor]);
assert.strictEqual(depositPaid.onHoldCount, 1, "a held bag with an order is counted once");

const empty = buildOrderWidgetSummary([], today);
assert.deepStrictEqual(
  { inProgressCount: empty.inProgressCount, onHoldCount: empty.onHoldCount, inProgress: empty.inProgress, onHold: empty.onHold },
  { inProgressCount: 0, onHoldCount: 0, inProgress: [], onHold: [] }
);
assert.strictEqual(emptyOrderWidgetSummary(today).inProgressCount, 0);

assert.strictEqual(truncateHoldNote("Need the bag by Friday for a trip."), "Need the bag by Friday for a trip.");
assert.ok(!truncateHoldNote("Write to ana@example.com please").includes("@"));

const dirty = sanitizeWidgetFeed({
  ...mixed,
  customerEmail: "leak@example.com",
  inProgress: [{ ...mixed.inProgress[0], customerEmail: "leak@example.com", shippingAddress: "secret" }]
});
assert.ok(widgetFeedHasOnlySafeFields(dirty));
assert.ok(!JSON.stringify(dirty).includes("leak@example.com"));

const rules = fs.readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8");
const feedBlock = rules.split("match /widgetFeeds/{token}")[1]?.split("match /")[0] || "";
assert.ok(feedBlock.length > 0, "widget feed rules are present");
assert.match(feedBlock, /allow get:/);
assert.match(feedBlock, /allow list: if false/);
assert.match(feedBlock, /isAdminUser\(\)/);
assert.doesNotMatch(feedBlock, /allow list: if true/);

const ownerBlock = rules.split("match /widgetFeedOwners/{docId}")[1]?.split("match /")[0] || "";
assert.match(ownerBlock, /isAdminUser\(\)/);
assert.doesNotMatch(ownerBlock, /if true/);

const script = fs.readFileSync(path.join(process.cwd(), "scriptable/HookAndChainOrdersWidget.js"), "utf8");
assert.match(script, /config\.widgetFamily/);
assert.match(script, /FileManager\.local/);
assert.match(script, /Being Made/);
assert.match(script, /On Hold/);
assert.match(script, /#F5F0E8/);
const filled = fillScriptableWidgetCode(script, {
  projectId: "demo-project",
  databaseId: "demo-db",
  apiKey: "demo-key",
  feedToken: "abc123token",
  studioUrl: "https://hookandchain.co/admin"
});
assert.match(filled, /demo-project/);
assert.match(filled, /abc123token/);
assert.doesNotMatch(filled, /YOUR_FEED_TOKEN/);

console.log("order widget checks passed");

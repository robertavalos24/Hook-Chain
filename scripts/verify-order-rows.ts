/**
 * Checks what an order's row says on the Orders page and what the Today page counts:
 * the status box, the one next-step button, the "..." menu, the orders-in-progress numbers, and what the studio calls an
 * order in its windows and messages.
 * Run: npm run test:order-rows
 */
import assert from "assert";
import {
  orderStatusBox,
  orderStatusLabel,
  orderStatusFilterChoices,
  statusMatchesFilter,
  orderRowNextStep,
  needsTrackingNumber,
  orderMenuEntries,
  orderRowDetailLine,
  statusAfterDetailsSave,
  orderTrackingLink,
  orderShippingAddress,
  todayPipeline,
  latestOrders,
  newestFirst,
  customersNumber,
  orderName,
  orderNumbers
} from "../src/lib/orderRows";
import { matchesQuoteSearch, quoteName, quoteNumber } from "../src/lib/quotes";
import { boardNextStep, boardFlags } from "../src/lib/productionBoard";
import { dayOf } from "../src/lib/dallasDay";

const iso = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10, 0, 0).toISOString();
const paid = (amount: number) => [{ id: "p1", amount, date: iso(2026, 12, 1), method: "square", type: "deposit" }];
const order = (extra: Record<string, any> = {}) => ({
  id: "o1",
  customerName: "Ana Ruiz",
  customerEmail: "ana@example.com",
  status: "Placed",
  deliveryMethod: "shipping",
  shippingAddress: "12 Oak St, Dallas, TX 75219",
  total: 100,
  payments: paid(100),
  createdAt: iso(2026, 12, 21),
  ...extra
});
const pickup = (extra: Record<string, any> = {}) => order({ deliveryMethod: "pickup", shippingAddress: "", ...extra });

// ---- The status box always shows the order's real status -----------------------------
const values = (status: unknown) => orderStatusBox(status).choices.map((c) => c.value);
const labels = (status: unknown) => orderStatusBox(status).choices.map((c) => c.label);

assert.deepStrictEqual(values("Placed"), ["Placed", "Crocheting", "Delayed", "Pickup", "Shipped", "Picked Up", "Paid & Complete"]);
assert.deepStrictEqual(
  labels("Placed"),
  ["Placed", "Crocheting", "On hold", "Ready for pickup", "Shipped", "Picked up", "Paid & Complete"],
  "the choices follow the order's journey, in plain words"
);
assert.strictEqual(orderStatusBox("Placed").value, "Placed");
assert.strictEqual(orderStatusBox("").value, "Placed", "an order with no status is a new order");
assert.strictEqual(orderStatusBox(undefined).value, "Placed");
assert.strictEqual(orderStatusBox(" picked up ").value, "Picked Up", "capitals and spaces do not matter");
assert.strictEqual(orderStatusBox("SHIPPED").value, "Shipped");

// The mistake this replaces: any status outside the list used to show as "Placed".
for (const status of ["Paid In Full", "Deposit Paid", "Reserved", "pending_payment"]) {
  const box = orderStatusBox(status);
  assert.strictEqual(box.value, status, `${status} is shown as itself`);
  assert.strictEqual(box.choices[0].value, status, `${status} is listed first`);
  assert.strictEqual(box.choices.length, 8, "the usual seven choices follow it");
  assert.ok(box.choices.some((c) => c.value === box.value), "the box always holds the value it shows");
}
assert.strictEqual(orderStatusBox("Paid In Full").choices[0].label, "Paid In Full");
assert.strictEqual(orderStatusBox("pending_payment").choices[0].label, "Pending payment", "a raw code is put in plain words");

// A status that means one of the seven steps takes that step's place, so no step is listed twice.
const completed = orderStatusBox("Completed");
assert.strictEqual(completed.value, "Completed");
assert.strictEqual(completed.choices.length, 7);
assert.deepStrictEqual(completed.choices[6], { value: "Completed", label: "Completed" });
assert.ok(!completed.choices.some((c) => c.value === "Paid & Complete"), "Completed and Paid & Complete are the same step");
assert.strictEqual(orderStatusBox("Paid & Complete").choices.length, 7);
assert.strictEqual(orderStatusBox("Paid & Complete").value, "Paid & Complete");
assert.deepStrictEqual(orderStatusBox("Unpaid & Complete").choices[6], { value: "Unpaid & Complete", label: "Unpaid & Complete" });
assert.deepStrictEqual(orderStatusBox("Delivered").choices[6], { value: "Delivered", label: "Delivered" });
assert.deepStrictEqual(orderStatusBox("In Progress").choices[1], { value: "In Progress", label: "In Progress" });
assert.deepStrictEqual(orderStatusBox("On Hold").choices[2], { value: "On Hold", label: "On Hold" });
assert.deepStrictEqual(orderStatusBox("Ready for Pickup").choices[3], { value: "Ready for Pickup", label: "Ready for Pickup" });
assert.strictEqual(orderStatusBox("Ready for Pickup").choices.length, 7);

// The Orders rows can also turn an order into a donation record; the Order details pop-up cannot.
assert.deepStrictEqual(orderStatusBox("Placed", { withDonated: true }).choices[7], { value: "Donated", label: "Donated" });
assert.strictEqual(orderStatusBox("Paid In Full", { withDonated: true }).choices.length, 9);
assert.strictEqual(orderStatusBox("Donated", { withDonated: true }).choices.length, 8, "Donated is not listed twice");
assert.strictEqual(orderStatusBox("Donated", { withDonated: true }).value, "Donated");

// The same words wherever a status is written out.
assert.strictEqual(orderStatusLabel("Delayed"), "On hold");
assert.strictEqual(orderStatusLabel("pickup"), "Ready for pickup");
assert.strictEqual(orderStatusLabel("Picked Up"), "Picked up");
assert.strictEqual(orderStatusLabel("Paid In Full"), "Paid In Full");
assert.strictEqual(orderStatusLabel(""), "Placed");
assert.strictEqual(orderStatusLabel("Ready for Pickup"), "Ready for Pickup");

// ---- The status filter above the list --------------------------------------------------
const filterChoices = orderStatusFilterChoices([
  order({ status: "Paid In Full" }),
  order({ status: "Crocheting" }),
  order({ status: "paid in full" }),
  order({ status: "Deposit Paid" }),
  order({ status: "Completed" }),
  order({ status: "In Progress" }),
  order({ status: "Donated" })
]);
assert.deepStrictEqual(
  filterChoices.map((c) => c.label),
  ["All statuses", "Placed", "Crocheting", "On hold", "Ready for pickup", "Shipped", "Picked up", "Done", "Paid In Full", "Deposit Paid", "Donated", "Custom orders only"],
  "statuses the shop's orders really have can be filtered too, each once"
);
assert.deepStrictEqual(
  filterChoices.map((c) => c.value),
  ["all", "Placed", "Crocheting", "Delayed", "Pickup", "Shipped", "Picked Up", "Completed", "Paid In Full", "Deposit Paid", "Donated", "Custom"]
);
assert.strictEqual(orderStatusFilterChoices([]).length, 10);

assert.strictEqual(statusMatchesFilter("Crocheting", "Crocheting"), true);
assert.strictEqual(statusMatchesFilter("In Progress", "Crocheting"), true, "an older wording of the same step is found");
assert.strictEqual(statusMatchesFilter("Ready for Pickup", "Pickup"), true);
assert.strictEqual(statusMatchesFilter("On Hold", "Delayed"), true);
assert.strictEqual(statusMatchesFilter("Paid In Full", "Placed"), false, "paid is not the same as placed");
assert.strictEqual(statusMatchesFilter("paid in full", "Paid In Full"), true);
assert.strictEqual(statusMatchesFilter("", "Placed"), true, "an order with no status is a new order");
assert.strictEqual(statusMatchesFilter("Picked Up", "Completed"), true, "Done means delivered or picked up");
assert.strictEqual(statusMatchesFilter("Paid & Complete", "Completed"), true);
assert.strictEqual(statusMatchesFilter("Shipped", "Completed"), false);
assert.strictEqual(statusMatchesFilter("Picked Up", "Picked Up"), true);
assert.strictEqual(statusMatchesFilter("Paid & Complete", "Picked Up"), false);
assert.strictEqual(statusMatchesFilter("Shipped", "all"), true);

// ---- One next-step button per order ----------------------------------------------------
const start = { kind: "status", label: "Start crocheting", status: "Crocheting" };
assert.deepStrictEqual(orderRowNextStep(order()), start);
assert.deepStrictEqual(orderRowNextStep(order({ status: "Paid In Full" })), start, "paid but not made yet still has to be crocheted");
assert.deepStrictEqual(orderRowNextStep(order({ status: "Deposit Paid" })), start);
assert.deepStrictEqual(orderRowNextStep(order({ status: "Reserved" })), start);
assert.deepStrictEqual(orderRowNextStep(order({ status: "" })), start);
assert.deepStrictEqual(orderRowNextStep(order({ status: "Delayed" })), { kind: "status", label: "Back to crocheting", status: "Crocheting" });
assert.deepStrictEqual(orderRowNextStep(pickup({ status: "Crocheting" })), { kind: "status", label: "Ready for pickup", status: "Pickup" });
assert.deepStrictEqual(orderRowNextStep(pickup({ status: "Pickup" })), { kind: "status", label: "Mark picked up", status: "Picked Up" });
assert.deepStrictEqual(orderRowNextStep(order({ status: "Shipped" })), { kind: "status", label: "Mark delivered", status: "Paid & Complete" });
// Shipping a bag means adding its tracking number, so that step opens the tracking box instead of saving a status.
assert.deepStrictEqual(orderRowNextStep(order({ status: "Crocheting" })), { kind: "ship", label: "Ship order" });
assert.deepStrictEqual(orderRowNextStep(order({ status: "In Progress" })), { kind: "ship", label: "Ship order" });
for (const status of ["Picked Up", "Paid & Complete", "Completed", "Delivered"]) {
  assert.strictEqual(orderRowNextStep(order({ status })), null, `${status}: nothing left to do`);
}
assert.strictEqual(orderRowNextStep(order({ status: "Donated", orderType: "DONATION" })), null);
// A bag from the shop is finished when it sells, so nobody has to start crocheting it.
const fromShop = (extra: Record<string, any> = {}) => order({ id: "boutique_1797500000000_ben1x", source: "online_boutique", bagId: "m1", status: "Paid In Full", ...extra });
assert.deepStrictEqual(orderRowNextStep(fromShop()), { kind: "ship", label: "Ship order" });
assert.deepStrictEqual(orderRowNextStep(fromShop({ deliveryMethod: "pickup" })), { kind: "status", label: "Ready for pickup", status: "Pickup" });
assert.deepStrictEqual(orderRowNextStep(fromShop({ status: "Delayed" })), { kind: "status", label: "Take off hold", status: "Placed" });
assert.ok(!orderMenuEntries(fromShop()).some((entry) => entry.action === "tracking"), "Ship order already opens the tracking box");
assert.ok(orderMenuEntries(fromShop({ status: "Delayed" })).some((entry) => entry.action === "tracking"), "on hold, the tracking box is still in its menu");

// The Orders page and the Production board name every other step the same way.
for (const status of ["", "Placed", "Paid In Full", "Deposit Paid", "Delayed", "On Hold", "Crocheting", "In Progress", "Pickup", "Ready for Pickup", "Shipped", "Picked Up", "Paid & Complete", "Completed"]) {
  for (const make of [order, pickup, fromShop]) {
    const o = make({ status });
    const onBoard = boardNextStep(o);
    const onRow = orderRowNextStep(o);
    if (onBoard && onBoard.label === "Mark shipped") {
      assert.deepStrictEqual(onRow, { kind: "ship", label: "Ship order" });
    } else {
      assert.deepStrictEqual(onRow, onBoard ? { kind: "status", ...onBoard } : null, `"${status}" (${o.deliveryMethod}) matches the board`);
    }
    assert.strictEqual(
      needsTrackingNumber(o),
      boardFlags(o).some((f) => f.text === "No tracking number yet"),
      `"${status}" (${o.deliveryMethod}): the missing-tracking note matches the board`
    );
  }
}
assert.strictEqual(needsTrackingNumber(order({ status: "Shipped" })), true);
assert.strictEqual(needsTrackingNumber(order({ status: "Shipped", trackingNumber: " 9400 " })), false);
assert.strictEqual(needsTrackingNumber(order({ status: "Crocheting" })), false, "not shipped yet");
assert.strictEqual(needsTrackingNumber(pickup({ status: "Pickup" })), false);

// ---- The line under the bag's name -----------------------------------------------------
assert.strictEqual(orderRowDetailLine(order()), "Shipping");
assert.strictEqual(orderRowDetailLine(pickup()), "Studio pickup");
assert.strictEqual(
  orderRowDetailLine(order({ isGift: true, hardwareColor: "Gold", handleStyle: "Braided", estimatedShipTime: "2-3 weeks" })),
  "Shipping, gift, gold hardware, braided handle, ships in 2-3 weeks"
);
assert.strictEqual(orderRowDetailLine(order({ hardwareColor: "None", handleStyle: "" })), "Shipping", "no hardware is not worth a mention");
assert.strictEqual(orderRowDetailLine(order({ hardwareColor: "Silver hardware", handleStyle: "Top Handle" })), "Shipping, silver hardware, top handle", "words already there are not doubled");
assert.strictEqual(orderRowDetailLine(pickup({ estimatedTimeline: "1-2 weeks" })), "Studio pickup, ready in 1-2 weeks", "a pickup order is not shipped");
assert.strictEqual(orderRowDetailLine(order({ status: "Crocheting", estimatedShipTime: "1-2 weeks" })), "Shipping, ships in 1-2 weeks");
// Once it has shipped or is done, the estimate is history.
assert.strictEqual(orderRowDetailLine(order({ status: "Shipped", estimatedShipTime: "1-2 weeks" })), "Shipping");
assert.strictEqual(orderRowDetailLine(order({ status: "Paid & Complete", estimatedShipTime: "1-2 weeks", hardwareColor: "Gold" })), "Shipping, gold hardware");

// ---- The link to the carrier's tracking page --------------------------------------------
// Short words on the row; the long number is in the tooltip and on the carrier's page.
assert.deepStrictEqual(orderTrackingLink(order({ carrier: "usps", trackingNumber: " 9400 1 " })), {
  href: "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400%201",
  label: "Track with USPS",
  title: "USPS 9400 1"
});
assert.strictEqual(orderTrackingLink(order({ carrier: "fedex", trackingNumber: "77" }))?.label, "Track with FedEx");
assert.strictEqual(orderTrackingLink(order({ carrier: "Other", trackingNumber: "ZZ1" }))?.label, "Track parcel");
assert.strictEqual(orderTrackingLink(order({ carrier: "Other", trackingNumber: "ZZ1" }))?.title, "ZZ1");
assert.strictEqual(orderTrackingLink(order()), null, "no number, no link");
assert.strictEqual(orderTrackingLink(pickup({ trackingNumber: "9400" })), null, "a pickup order is not shipped");

// ---- "Order details": the status it saves ----------------------------------------------
// A tracking number on an order still being made marks it shipped...
const withTracking = { pickup: false, trackingNumber: " 9400 " };
assert.strictEqual(statusAfterDetailsSave("Crocheting", withTracking), "Shipped");
assert.strictEqual(statusAfterDetailsSave("Placed", withTracking), "Shipped");
assert.strictEqual(statusAfterDetailsSave("Deposit Paid", withTracking), "Shipped");
assert.strictEqual(statusAfterDetailsSave("Shipped", withTracking), "Shipped");
// ...but saving the details of a delivered order must not open it again.
assert.strictEqual(statusAfterDetailsSave("Paid & Complete", withTracking), "Paid & Complete");
assert.strictEqual(statusAfterDetailsSave("Completed", withTracking), "Completed");
assert.strictEqual(statusAfterDetailsSave("Delivered", withTracking), "Delivered");
// No number, or a pickup order: the status picked is the status saved.
assert.strictEqual(statusAfterDetailsSave("Crocheting", { pickup: false, trackingNumber: "  " }), "Crocheting");
assert.strictEqual(statusAfterDetailsSave("Crocheting", { pickup: true, trackingNumber: "9400" }), "Crocheting");

// ---- The "..." menu ------------------------------------------------------------------------
const actions = (o: any, opts?: any) => orderMenuEntries(o, opts).map((e) => e.action);
const entry = (o: any, action: string, opts?: any) => orderMenuEntries(o, opts).find((e) => e.action === action);

assert.deepStrictEqual(
  actions(order()),
  ["tracking", "label", "copy-address", "email", "edit", "details", "payment", "invoice", "delete"],
  "a new shipping order, paid"
);
assert.deepStrictEqual(
  orderMenuEntries(order()).map((e) => e.label),
  ["Add tracking", "Print address label", "Copy address", "Email customer", "Edit order", "Order details", "Record payment", "Print invoice", "Delete order"]
);
assert.deepStrictEqual(
  orderMenuEntries(order()).map((e) => e.group),
  ["handover", "handover", "handover", "customer", "order", "order", "order", "order", "danger"],
  "grouped so the menu can draw a line between kinds of action"
);
assert.strictEqual(actions(order()).at(-1), "delete", "Delete is always last");

// Tracking: the row's own button opens the same box while the bag is being made, so the menu does not repeat it.
assert.ok(!actions(order({ status: "Crocheting" })).includes("tracking"));
assert.strictEqual(entry(order({ status: "Shipped" }), "tracking")?.label, "Add tracking");
assert.strictEqual(entry(order({ status: "Shipped", trackingNumber: "9400" }), "tracking")?.label, "Edit tracking");
// A delivered order is closed: saving tracking again would mark it shipped, so the menu does not offer it.
assert.ok(!actions(order({ status: "Paid & Complete", trackingNumber: "9400" })).includes("tracking"));
assert.ok(!actions(order({ status: "Completed" })).includes("tracking"));
assert.ok(!actions(order({ status: "Shipped" }), { trackingOpen: true }).includes("tracking"), "not offered while the box is already open");

// Pickup orders have no label, no address and no tracking.
assert.deepStrictEqual(actions(pickup()), ["picked-up", "email", "edit", "details", "payment", "invoice", "delete"]);
assert.strictEqual(entry(pickup(), "picked-up")?.label, "Mark picked up");
assert.ok(actions(pickup({ status: "Crocheting" })).includes("picked-up"), "picked up early, before it was marked ready");
assert.ok(!actions(pickup({ status: "Pickup" })).includes("picked-up"), "the row's button already says Mark picked up");
assert.ok(!actions(pickup({ status: "Picked Up" })).includes("picked-up"));
assert.ok(!actions(pickup({ status: "Paid & Complete" })).includes("picked-up"));

// Ways to reach the customer appear only when there is a way.
assert.ok(!actions(order({ customerEmail: "" })).includes("email"));
assert.ok(actions(order({ customerEmail: "", customerContact: "ana@example.com" })).includes("email"), "older orders keep the email under contact");
assert.ok(!actions(order({ customerEmail: "", customerContact: "Instagram @ana" })).includes("email"));
assert.ok(!actions(order()).includes("text"));
assert.deepStrictEqual(entry(order({ customerPhone: "(214) 555-0142" }), "text"), {
  action: "text",
  label: "Text customer",
  group: "customer",
  href: "sms:2145550142"
});
assert.strictEqual(entry(order({ customerPhone: "+1 214-555-0142" }), "text")?.href, "sms:+12145550142");
assert.ok(!actions(order({ customerPhone: "555-0142" })).includes("text"), "too short to be a phone number");
assert.ok(!actions(order({ shippingAddress: "  " })).includes("copy-address"));

// Money.
assert.ok(!actions(order()).includes("balance-link"), "nothing is owed");
assert.deepStrictEqual(
  actions(order({ payments: paid(40) })),
  ["tracking", "label", "copy-address", "email", "edit", "details", "payment", "balance-link", "invoice", "delete"]
);
assert.strictEqual(entry(order({ payments: paid(40) }), "balance-link")?.label, "Send balance link");
assert.ok(!actions(order({ status: "Shipped" })).includes("bookkeeping"));
assert.strictEqual(entry(order({ status: "Paid & Complete" }), "bookkeeping")?.label, "Move to bookkeeping");
assert.ok(actions(order({ status: "Completed" })).includes("bookkeeping"));
assert.ok(!actions(order({ status: "Paid & Complete", archivedToBookkeeping: true })).includes("bookkeeping"), "already there");
assert.deepStrictEqual(
  actions(order({ status: "Paid & Complete" })),
  ["label", "copy-address", "email", "edit", "details", "payment", "invoice", "bookkeeping", "delete"]
);

// A donated bag has no customer to contact, nothing to ship and nothing to collect.
assert.deepStrictEqual(actions(order({ status: "Donated", orderType: "DONATION" })), ["edit", "details", "invoice", "delete"]);
assert.deepStrictEqual([entry(order({ status: "Donated" }), "delete")?.label, entry(order(), "delete")?.label], ["Delete donation", "Delete order"], "named as the box that asks about it");

// ---- Today: orders in progress ---------------------------------------------------------
const shop = [
  order({ id: "a", status: "Placed", createdAt: iso(2026, 12, 20) }),
  order({ id: "b", status: "Paid In Full", createdAt: iso(2026, 12, 21) }),
  order({ id: "c", status: "Delayed", createdAt: iso(2026, 12, 2) }),
  order({ id: "d", status: "Crocheting", createdAt: iso(2026, 12, 18) }),
  pickup({ id: "e", status: "Crocheting", createdAt: iso(2026, 12, 19) }),
  pickup({ id: "f", status: "Pickup", createdAt: iso(2026, 12, 10) }),
  order({ id: "g", status: "Shipped", createdAt: iso(2026, 12, 11) }),
  order({ id: "h", status: "Paid & Complete", createdAt: iso(2026, 11, 2) }),
  pickup({ id: "i", status: "Picked Up", createdAt: iso(2026, 11, 3) }),
  order({ id: "j", status: "Completed", createdAt: iso(2026, 11, 4) }),
  order({ id: "k", status: "Donated", orderType: "DONATION", createdAt: iso(2026, 12, 21) })
];
assert.deepStrictEqual(todayPipeline(shop), {
  stages: [
    { id: "pending", title: "New", count: 3 },
    { id: "in_production", title: "Crocheting", count: 2 },
    { id: "ready_fulfillment", title: "Ready or shipped", count: 2 }
  ],
  onHold: 1
});
assert.deepStrictEqual(
  todayPipeline([]).stages.map((s) => s.count),
  [0, 0, 0]
);
assert.strictEqual(todayPipeline([]).onHold, 0);
// The old tiles counted every finished shipping order as "Shipped" for ever, and a new paid order as shipped.
assert.strictEqual(todayPipeline([order({ status: "Paid & Complete" }), order({ status: "Paid In Full" })]).stages[2].count, 0);
assert.strictEqual(todayPipeline([order({ status: "Paid In Full" })]).stages[0].count, 1);
assert.deepStrictEqual(todayPipeline(null as any).stages.map((s) => s.count), [0, 0, 0], "no orders loaded yet");

// ---- Today: latest orders -------------------------------------------------------------
assert.deepStrictEqual(latestOrders(shop).map((o) => o.id), ["b", "a", "e", "d", "g"], "newest first, five of them, donated bags left out");
assert.deepStrictEqual(latestOrders(shop, 2).map((o) => o.id), ["b", "a"]);
assert.deepStrictEqual(latestOrders(shop, 50).length, 10);
assert.deepStrictEqual(
  latestOrders([order({ id: "old", createdAt: "", date: "2026-12-01" }), order({ id: "none", createdAt: "" }), order({ id: "new", createdAt: iso(2026, 12, 5) })]).map((o) => o.id),
  ["new", "old", "none"],
  "an order with no date goes last, and an older order's plain date still counts"
);
const sameDay = [order({ id: "first", createdAt: iso(2026, 12, 5) }), order({ id: "second", createdAt: iso(2026, 12, 5) })];
assert.deepStrictEqual(latestOrders(sameDay).map((o) => o.id), ["first", "second"], "orders placed at the same moment keep the order they came in");
assert.deepStrictEqual(latestOrders(null as any), []);
// Older orders have no date of their own; the moment they were placed is inside their id.
assert.deepStrictEqual(
  latestOrders([
    order({ id: "ord_1765000000000", createdAt: "" }),
    order({ id: "ord_1766000000000", createdAt: "" }),
    order({ id: "ord_7", createdAt: "" })
  ]).map((o) => o.id),
  ["ord_1766000000000", "ord_1765000000000", "ord_7"],
  "an older order is placed by the time in its id; a short number is not a time"
);

// ---- The Orders list -------------------------------------------------------------------
// The records come in the order of their numbers, so by the kind of order and the oldest first.
const listed = [
  order({ id: "boutique_1", createdAt: "2026-12-10T18:00:00.000Z" }),
  order({ id: "comm_1", createdAt: "2026-12-23T02:00:00.000Z" }),
  order({ id: "comm_2", createdAt: "2026-12-23T03:00:00.000Z" }),
  order({ id: "donation_1", createdAt: "2026-12-23T04:00:00.000Z", date: "2026-12-05" }),
  order({ id: "none", createdAt: "" }),
  order({ id: "ord_1796100000000", createdAt: "" }),
  order({ id: "pos_order_1", createdAt: "2026-12-23T06:30:00.000Z" })
];
assert.deepStrictEqual(
  newestFirst(listed).map((o) => `${o.id} ${dayOf(o)}`),
  ["pos_order_1 2026-12-23", "comm_2 2026-12-22", "comm_1 2026-12-22", "boutique_1 2026-12-10", "donation_1 2026-12-05", "ord_1796100000000 2026-11-30", "none "],
  "the newest first, by the day in Dallas each row shows and then by the time"
);
assert.strictEqual(listed[0].id, "boutique_1", "the list it was given stays as it was");
assert.deepStrictEqual(newestFirst(null as any), []);

// ---- What the studio calls an order ------------------------------------------------------
// The number on its row and whose it is: the same in every window and message.
const byNumber = [
  order({ id: "comm_2", customerName: "Ben Ito", createdAt: iso(2026, 12, 12) }),
  order({ id: "boutique_1", createdAt: iso(2026, 12, 10) }),
  order({ id: undefined, orderId: "pos_3", customerName: "Walk-up Patron", createdAt: iso(2026, 12, 11) })
];
assert.deepStrictEqual([...orderNumbers(byNumber)], [["boutique_1", 0], ["pos_3", 1], ["comm_2", 2]], "the first one placed is #0");
assert.strictEqual(byNumber[0].id, "comm_2", "the list it was given stays as it was");
assert.strictEqual(orderName(byNumber[0], byNumber), "Order #2 for Ben Ito");
assert.strictEqual(orderName(byNumber[1], byNumber), "Order #0 for Ana Ruiz");
assert.strictEqual(orderName(byNumber[2], byNumber), "Order #1", "a walk-up customer gave no name");
assert.strictEqual(orderName({ ...byNumber[0], customerName: "Ben Ito-Ray" }, byNumber), "Order #2 for Ben Ito-Ray", "with the name it has now");
// One that was only just made isn't in the list yet: it has the number its row is about to show.
assert.strictEqual(orderName(order({ id: "comm_4", customerName: "Cy Old", createdAt: iso(2026, 12, 13) }), byNumber), "Order #3 for Cy Old");
assert.strictEqual(orderName(order({ id: "comm_4", customerName: "Cy Old", createdAt: iso(2026, 12, 1) }), byNumber), "Order #0 for Cy Old", "or the one for the day it was placed");
assert.strictEqual(orderName(order({ id: "comm_4" }), []), "Order #0 for Ana Ruiz");

// Customers know it by another number, the one in their emails. "Order details" has both.
assert.strictEqual(customersNumber(order({ id: "comm_1796100000000_ab12c" })), "#AB12C in the customer's emails");
assert.strictEqual(customersNumber(order({ id: "comm_1796100000000_ab12c", orderNumber: "HC-7" })), "#HC-7 in the customer's emails");
assert.strictEqual(customersNumber(order({ id: "donation_1796100000000", isDonation: true })), "", "nobody is emailed about a donation");
assert.strictEqual(customersNumber(order({ id: "pos_order_1797500000000", customerEmail: "", customerContact: "" })), "", "a walk-up customer who gave no address got no email");
assert.strictEqual(customersNumber(order({ id: "hc_man_9", customerEmail: "", customerContact: "469 555 0199" })), "", "nor did one who only gave a phone number");
assert.strictEqual(customersNumber(order({ id: "comm_1796100000000_ab12c", customerEmail: "", customerContact: "ana@example.com" })), "#AB12C in the customer's emails", "older orders keep the address there");

// ---- The address "Copy address" copies --------------------------------------------------
assert.strictEqual(orderShippingAddress(order({ shippingAddress: "  100 Main St, Dallas, TX 75201 " })), "100 Main St, Dallas, TX 75201");
assert.strictEqual(orderShippingAddress(pickup({ shippingAddress: "100 Main St, Dallas, TX 75201" })), "", "a pickup order is not posted anywhere");
assert.strictEqual(orderShippingAddress(order({ shippingAddress: undefined })), "");
assert.strictEqual(sameDay[0].id, "first", "the list given is not reordered");

// ---- And what it calls a quote: the short number on its row ----
const quote: any = { id: "hc_quote_17881ab2cd", customerName: "Ana Ruiz", customerEmail: "ana@example.com", customerPhone: "214-555-0100", styleName: "Sam Clutch", yarnDisplayLabel: "Navy (Premium)", notes: "For a wedding" };
assert.strictEqual(quoteNumber(quote), "#1AB2CD");
assert.strictEqual(quoteName(quote), "Quote #1AB2CD for Ana Ruiz");
assert.strictEqual(quoteName({ ...quote, customerName: "Atelier Patron" }), "Quote #1AB2CD", "nobody gave that name");
for (const typed of ["", " ", "#", "#1ab2cd", "1AB2CD", "ana", "RUIZ", "ana@", "555-0100", "sam", "navy", "wedding", "hc_quote_17881"]) {
  assert.strictEqual(matchesQuoteSearch(quote, typed), true, `"${typed}" finds the quote`);
}
for (const typed of ["bea", "#ana", "ab2", "17", "patron"]) assert.strictEqual(matchesQuoteSearch(quote, typed), false, `"${typed}" doesn't`);
assert.strictEqual(matchesQuoteSearch({ ...quote, customerName: "Atelier Patron" }, "no name"), true, "its row says so");
assert.strictEqual(matchesQuoteSearch({ ...quote, customerName: "Atelier Patron" }, "patron"), false, "and that is nowhere on the row");

console.log("order row checks passed");

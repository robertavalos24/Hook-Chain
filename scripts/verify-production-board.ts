/**
 * Checks what a Production board card says and what its buttons do:
 * which column an order sits in, its one-line warnings, and the status each move saves.
 * Run: npm run test:production-board
 */
import assert from "assert";
import {
  boardColumnFor,
  isOnBoard,
  boardBagName,
  boardWho,
  boardPrice,
  boardFlags,
  boardNextStep,
  boardPreviousStep,
  statusForColumn,
  sortBoardColumn,
  matchesOrderSearch,
  shownInDone,
  DONE_SHOWN
} from "../src/lib/productionBoard";

// Monday 21 Dec 2026, local time.
const today = new Date(2026, 11, 21, 9, 0, 0);
const iso = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10, 0, 0).toISOString();
const paid = (amount: number) => [{ id: "p1", amount, date: iso(2026, 12, 1), method: "square", type: "deposit" }];
const order = (extra: Record<string, any> = {}) => ({
  id: "o1",
  customerName: "Ana Ruiz",
  status: "Placed",
  deliveryMethod: "shipping",
  total: 100,
  payments: paid(100),
  createdAt: iso(2026, 12, 21),
  ...extra
});
const texts = (o: any) => boardFlags(o, today).map((f) => f.text);

// ---- Which column an order sits in -------------------------------------------------
assert.strictEqual(boardColumnFor(order()), "pending");
assert.strictEqual(boardColumnFor(order({ status: "Paid In Full" })), "pending", "paid but not made yet is still new");
assert.strictEqual(boardColumnFor(order({ status: "Deposit Paid" })), "pending");
assert.strictEqual(boardColumnFor(order({ status: "Delayed" })), "pending");
assert.strictEqual(boardColumnFor(order({ status: "Crocheting" })), "in_production");
assert.strictEqual(boardColumnFor(order({ status: "Pickup" })), "ready_fulfillment");
assert.strictEqual(boardColumnFor(order({ status: "Shipped" })), "ready_fulfillment");
assert.strictEqual(boardColumnFor(order({ status: "Picked Up" })), "completed");
assert.strictEqual(boardColumnFor(order({ status: "Paid & Complete" })), "completed");
assert.strictEqual(boardColumnFor(order({ status: "Completed" })), "completed");
// Older orders carry other wordings of the same steps.
assert.strictEqual(boardColumnFor(order({ status: "In Progress" })), "in_production");
assert.strictEqual(boardColumnFor(order({ status: "Ready for Pickup" })), "ready_fulfillment");
assert.strictEqual(boardColumnFor(order({ status: "Completed (gift sent)" })), "completed");

// A donated bag is not an order to make, so it stays off the board.
assert.strictEqual(isOnBoard(order()), true);
assert.strictEqual(isOnBoard(order({ status: "Donated", orderType: "DONATION" })), false);
assert.strictEqual(isOnBoard(order({ status: "Placed", orderType: "DONATION" })), false);
assert.strictEqual(isOnBoard(order({ status: "Donated" })), false, "the status alone marks a donation");
assert.strictEqual(isOnBoard(order({ isDonation: true })), false);
assert.strictEqual(isOnBoard(order({ tenderType: "donation" })), false);
assert.strictEqual(isOnBoard(null), false);
assert.strictEqual(isOnBoard("ord_123"), false, "only a real order record goes on the board");

// ---- What the card says ------------------------------------------------------------
assert.strictEqual(boardBagName({ bagName: "Chelsea - Beige" }), "Chelsea - Beige");
assert.strictEqual(boardBagName({ recipeName: "Chelsea", yarnColorName: "Beige" }), "Chelsea - Beige", "the colour joins the name");
assert.strictEqual(boardBagName({ bagName: "Chelsea - Beige", color: "Beige" }), "Chelsea - Beige", "a colour already in the name is not said twice");
assert.strictEqual(boardBagName({ bagName: "Custom Commission: The Sam Clutch", selectedColor: "Black" }), "Sam Clutch - Black");
assert.strictEqual(boardBagName({ recipeName: "r1787629928760" }), "Custom bag", "an internal code is never shown as a name");
assert.strictEqual(boardBagName({}), "Custom bag");
assert.strictEqual(boardBagName({ bagName: "ignored" }, "Ella B", "Burgundy"), "Ella B - Burgundy", "names worked out by the Orders page win");
assert.strictEqual(boardBagName({ bagName: "Ella B - Burgundy", color: "Burgundy" }, "Ella B - Burgundy", ""), "Ella B - Burgundy");
assert.strictEqual(boardBagName({ bagName: "Chelsea - beige", color: "Beige" }), "Chelsea - beige", "capital letters do not make it a different colour");
// The Orders page hands over an empty colour when its name already says it. The order's own
// yarn note ("Beige (1.8 skeins)") must not be added on top.
assert.strictEqual(
  boardBagName({ recipeName: "Chelsea", yarnColorName: "Beige (1.8 skeins)" }, "Chelsea - Beige", ""),
  "Chelsea - Beige",
  "an empty colour from the Orders page means add nothing"
);

assert.strictEqual(boardWho(order()), "Ana Ruiz, shipping");
assert.strictEqual(boardWho(order({ deliveryMethod: "pickup" })), "Ana Ruiz, pickup");
assert.strictEqual(boardWho(order({ deliveryMethod: "", shippingAddress: "Dallas Studio Pickup" })), "Ana Ruiz, pickup");
assert.strictEqual(boardWho(order({ deliveryMethod: "" })), "Ana Ruiz, shipping", "no delivery choice counts as shipping, as everywhere else");
assert.strictEqual(boardWho(order({ customerName: "  " })), "No name, shipping", "the same words as on the Orders page");
assert.strictEqual(boardWho(order({ isGift: true })), "Ana Ruiz, shipping, gift");

assert.strictEqual(boardPrice(order()), "$100");
assert.strictEqual(boardPrice(order({ total: 132.5 })), "$132.50");
assert.strictEqual(boardPrice(order({ total: 0, payments: [] })), "$0");

// ---- The money line ----------------------------------------------------------------
assert.deepStrictEqual(boardFlags(order(), today), [], "paid and on time: nothing to warn about");
assert.deepStrictEqual(boardFlags(order({ payments: paid(50) }), today), [{ text: "Owes $50", tone: "owes" }]);
assert.deepStrictEqual(texts(order({ payments: [] })), ["Owes $100"]);
assert.deepStrictEqual(texts(order({ total: 132.5, payments: paid(100) })), ["Owes $32.50"]);
// The reminder names the handover only when the card's next tap hands the bag over.
assert.deepStrictEqual(texts(order({ status: "Crocheting", payments: paid(50) })), ["Owes $50 before shipping"]);
assert.deepStrictEqual(texts(order({ status: "Crocheting", deliveryMethod: "pickup", payments: paid(50) })), ["Owes $50"]);
assert.deepStrictEqual(texts(order({ status: "Pickup", deliveryMethod: "pickup", payments: paid(50) })), ["Owes $50 before pickup"]);
assert.deepStrictEqual(texts(order({ status: "Shipped", trackingNumber: "9400111899", payments: paid(50) })), ["Owes $50"]);
assert.deepStrictEqual(boardFlags(order({ payments: paid(120) }), today), [{ text: "Overpaid by $20", tone: "owes" }]);

// A finished order says "Paid" only when it is.
assert.deepStrictEqual(boardFlags(order({ status: "Paid & Complete" }), today), [{ text: "Paid", tone: "ok" }]);
assert.deepStrictEqual(texts(order({ status: "Picked Up", payments: paid(50) })), ["Owes $50"], "done but not paid still says what is owed");
assert.deepStrictEqual(texts(order({ status: "Completed", total: 0, payments: [] })), [], "nothing to pay is not called paid");

// ---- The timing line ---------------------------------------------------------------
// Placed Tue 1 Dec: 7 business days makes it due Thu 10 Dec, which is 7 business days before Mon 21 Dec.
assert.deepStrictEqual(boardFlags(order({ status: "Crocheting", createdAt: iso(2026, 12, 1) }), today), [{ text: "7 days late", tone: "owes" }]);
assert.deepStrictEqual(boardFlags(order({ dueDate: "2026-12-18" }), today), [{ text: "1 day late", tone: "owes" }]);
assert.deepStrictEqual(boardFlags(order({ dueDate: "2026-12-21" }), today), [{ text: "Due today", tone: "warn" }]);
// Placed Fri 11 Dec: due Tue 22 Dec.
assert.deepStrictEqual(boardFlags(order({ createdAt: iso(2026, 12, 11) }), today), [{ text: "Due in 1 day", tone: "warn" }]);
assert.deepStrictEqual(boardFlags(order({ dueDate: "2026-12-30" }), today), [{ text: "Due Wed, Dec 30", tone: "note" }], "a date you set yourself is shown");
assert.deepStrictEqual(boardFlags(order({ dueDate: "2026-12-23" }), today), [{ text: "Due in 2 days", tone: "warn" }], "once your own date is close, the card counts the days");
// The customer's own date.
assert.deepStrictEqual(
  boardFlags(order({ status: "Crocheting", createdAt: iso(2026, 12, 18), neededBy: "2026-12-25" }), today),
  [{ text: "Needs it by Fri, Dec 25", tone: "note" }]
);
assert.deepStrictEqual(
  boardFlags(order({ status: "Crocheting", createdAt: iso(2026, 12, 18), neededBy: "2026-12-23" }), today),
  [{ text: "Needs it by Wed, Dec 23", tone: "warn" }],
  "two business days away is close"
);
assert.deepStrictEqual(texts(order({ createdAt: iso(2026, 12, 1), neededBy: "2026-12-04" })), ["11 days late"], "a missed date counts as late");
assert.deepStrictEqual(texts(order({ dueDate: "2026-12-30", neededBy: "2026-12-25" })), ["Due Wed, Dec 30"], "your own due date wins over the customer's");
// On hold.
assert.deepStrictEqual(boardFlags(order({ status: "Delayed", createdAt: iso(2026, 12, 1) }), today), [{ text: "On hold, 7 days late", tone: "warn" }]);
assert.deepStrictEqual(boardFlags(order({ status: "Delayed" }), today), [{ text: "On hold", tone: "warn" }]);
assert.deepStrictEqual(texts(order({ status: "On Hold", dueDate: "2026-12-21" })), ["On hold, due today"]);
assert.deepStrictEqual(texts(order({ status: "On Hold", dueDate: "2026-12-30" })), ["On hold"], "a date that is still far off is not repeated");
// Money first, then timing.
assert.deepStrictEqual(
  boardFlags(order({ status: "Crocheting", createdAt: iso(2026, 12, 1), payments: paid(50) }), today),
  [
    { text: "Owes $50 before shipping", tone: "owes" },
    { text: "7 days late", tone: "owes" }
  ]
);
// Once it is ready, shipped or done there is nothing left to be late for.
assert.deepStrictEqual(texts(order({ status: "Pickup", deliveryMethod: "pickup", createdAt: iso(2026, 12, 1) })), []);
assert.deepStrictEqual(texts(order({ status: "Shipped", trackingNumber: "9400111899", createdAt: iso(2026, 12, 1) })), []);
assert.deepStrictEqual(texts(order({ status: "Paid & Complete", createdAt: iso(2026, 12, 1) })), ["Paid"]);

// ---- A shipped order with no tracking number ----------------------------------------
// The customer's "shipped" email goes out when a tracking number is saved, so the card says when one is missing.
assert.deepStrictEqual(boardFlags(order({ status: "Shipped" }), today), [{ text: "No tracking number yet", tone: "note" }]);
assert.deepStrictEqual(texts(order({ status: "Shipped", trackingNumber: "9400 1118 9922" })), []);
assert.deepStrictEqual(texts(order({ status: "Shipped", trackingNumber: "   " })), ["No tracking number yet"], "blank is not a tracking number");
assert.deepStrictEqual(texts(order({ status: "Pickup", deliveryMethod: "pickup" })), [], "a pickup order has no tracking");
assert.deepStrictEqual(texts(order({ status: "Crocheting" })), [], "not shipped yet");
assert.deepStrictEqual(texts(order({ status: "Paid & Complete" })), ["Paid"], "delivered: nothing left to send");
assert.deepStrictEqual(texts(order({ status: "Shipped", payments: paid(50) })), ["Owes $50", "No tracking number yet"], "money first");

// ---- What the card's button does ---------------------------------------------------
assert.deepStrictEqual(boardNextStep(order()), { label: "Start crocheting", status: "Crocheting" });
assert.deepStrictEqual(boardNextStep(order({ status: "Paid In Full" })), { label: "Start crocheting", status: "Crocheting" });
assert.deepStrictEqual(boardNextStep(order({ status: "Delayed" })), { label: "Back to crocheting", status: "Crocheting" });
assert.deepStrictEqual(boardNextStep(order({ status: "Crocheting" })), { label: "Mark shipped", status: "Shipped" });
assert.deepStrictEqual(boardNextStep(order({ status: "Crocheting", deliveryMethod: "pickup" })), { label: "Ready for pickup", status: "Pickup" });
assert.deepStrictEqual(boardNextStep(order({ status: "Crocheting", deliveryMethod: "" })), { label: "Mark shipped", status: "Shipped" });
assert.deepStrictEqual(boardNextStep(order({ status: "Pickup", deliveryMethod: "pickup" })), { label: "Mark picked up", status: "Picked Up" });
// "Paid & Complete" is how this shop records delivered.
assert.deepStrictEqual(boardNextStep(order({ status: "Shipped" })), { label: "Mark delivered", status: "Paid & Complete" });
assert.strictEqual(boardNextStep(order({ status: "Paid & Complete" })), null);
assert.strictEqual(boardNextStep(order({ status: "Picked Up" })), null);

// A bag that was finished before it was sold has nothing to crochet: it goes straight to shipping or pickup.
const finishedBags: [string, Record<string, any>][] = [
  ["bought on the website", { id: "boutique_1797500000000_ben1x", source: "online_boutique", bagId: "m1" }],
  ["held for pickup", { id: "reserve_1797500000000_ben1x", source: "online_boutique", bagId: "m1", tenderType: "STUDIO_RESERVATION" }],
  ["an older website order", { id: "boutique_1766000000003" }],
  ["leather", { material: "leather" }]
];
for (const [what, bag] of finishedBags) {
  for (const status of ["Placed", "Paid In Full", "Reserved"]) {
    assert.deepStrictEqual(boardNextStep(order({ ...bag, status })), { label: "Mark shipped", status: "Shipped" }, `${what}, "${status}"`);
    assert.deepStrictEqual(boardNextStep(order({ ...bag, status, deliveryMethod: "pickup" })), { label: "Ready for pickup", status: "Pickup" }, `${what}, "${status}", pickup`);
  }
  for (const status of ["Delayed", "On hold"]) {
    assert.deepStrictEqual(boardNextStep(order({ ...bag, status })), { label: "Take off hold", status: "Placed" }, `${what}: it doesn't go back to the hook`);
  }
  assert.deepStrictEqual(boardNextStep(order({ ...bag, status: "Crocheting" })), { label: "Mark shipped", status: "Shipped" }, `${what}: moved there for a repair, it goes on from there`);
}
// The same bag made again for a customer isn't made yet, and neither is a custom bag.
const madeAgain = { id: "comm_remake_1797500000000_cy2z", source: "custom_remake", orderType: "Custom (made again)", isRemake: true, sourceBagId: "m1", bagName: "Sam Clutch - Ink" };
for (const bag of [madeAgain, { id: "comm_1797500000000_ana1b", origin: "Commission_Builder", orderType: "Custom" }]) {
  assert.deepStrictEqual(boardNextStep(order({ ...bag, status: "Paid In Full" })), { label: "Start crocheting", status: "Crocheting" }, bag.id);
  assert.deepStrictEqual(boardNextStep(order({ ...bag, status: "Delayed" })), { label: "Back to crocheting", status: "Crocheting" }, bag.id);
}

assert.strictEqual(boardPreviousStep(order()), null, "a new order has nowhere to go back to");
assert.deepStrictEqual(boardPreviousStep(order({ status: "Crocheting" })), { label: "Move back to New", status: "Placed" });
assert.deepStrictEqual(boardPreviousStep(order({ status: "Shipped" })), { label: "Move back to Crocheting", status: "Crocheting" });
assert.deepStrictEqual(boardPreviousStep(order({ status: "Paid & Complete" })), { label: "Move back to Ready or shipped", status: "Shipped" });
assert.deepStrictEqual(
  boardPreviousStep(order({ status: "Picked Up", deliveryMethod: "pickup" })),
  { label: "Move back to Ready or shipped", status: "Pickup" },
  "a pickup order goes back to waiting for pickup, not to shipped"
);
for (const [what, bag] of finishedBags) {
  assert.deepStrictEqual(boardPreviousStep(order({ ...bag, status: "Shipped" })), { label: "Move back to New", status: "Placed" }, `${what}: it never was in Crocheting`);
  assert.deepStrictEqual(boardPreviousStep(order({ ...bag, status: "Pickup", deliveryMethod: "pickup" })), { label: "Move back to New", status: "Placed" }, `${what}, pickup`);
}
assert.deepStrictEqual(boardPreviousStep(order({ ...madeAgain, status: "Shipped" })), { label: "Move back to Crocheting", status: "Crocheting" });

// Dragging a card: the status each column saves.
assert.strictEqual(statusForColumn(order(), "in_production"), "Crocheting");
assert.strictEqual(statusForColumn(order({ status: "Crocheting" }), "ready_fulfillment"), "Shipped");
assert.strictEqual(statusForColumn(order({ status: "Crocheting", deliveryMethod: "pickup" }), "ready_fulfillment"), "Pickup");
assert.strictEqual(statusForColumn(order({ status: "Shipped" }), "completed"), "Paid & Complete");
assert.strictEqual(statusForColumn(order({ status: "Pickup", deliveryMethod: "pickup" }), "completed"), "Picked Up");
assert.strictEqual(statusForColumn(order({ status: "Crocheting" }), "pending"), "Placed");
// Dropping a card back where it already is must not rewrite its status.
assert.strictEqual(statusForColumn(order({ status: "Paid In Full" }), "pending"), null);
assert.strictEqual(statusForColumn(order({ status: "Delayed" }), "pending"), null);
assert.strictEqual(statusForColumn(order({ status: "Shipped" }), "ready_fulfillment"), null);
assert.strictEqual(statusForColumn(order({ status: "Completed" }), "completed"), null);

// ---- The order of the cards --------------------------------------------------------
const making = [
  order({ id: "fresh", createdAt: iso(2026, 12, 21) }),
  order({ id: "late", createdAt: iso(2026, 12, 1) }),
  order({ id: "nodate", createdAt: "" }),
  order({ id: "soon", createdAt: iso(2026, 12, 11) })
];
assert.deepStrictEqual(sortBoardColumn(making, "pending", today).map((o) => o.id), ["late", "soon", "fresh", "nodate"], "most urgent first, undated last");
assert.deepStrictEqual(making.map((o) => o.id), ["fresh", "late", "nodate", "soon"], "the list handed in is left alone");
assert.deepStrictEqual(sortBoardColumn(making, "in_production", today).map((o) => o.id), ["late", "soon", "fresh", "nodate"]);
assert.deepStrictEqual(sortBoardColumn(making, "ready_fulfillment", today).map((o) => o.id), ["fresh", "late", "nodate", "soon"], "waiting orders keep their order");
const sameDay = [
  order({ id: "first", createdAt: iso(2026, 12, 11) }),
  order({ id: "second", createdAt: iso(2026, 12, 11) }),
  order({ id: "earlier", createdAt: iso(2026, 12, 1) }),
  order({ id: "undatedA", createdAt: "" }),
  order({ id: "undatedB", createdAt: "" })
];
assert.deepStrictEqual(
  sortBoardColumn(sameDay, "pending", today).map((o) => o.id),
  ["earlier", "first", "second", "undatedA", "undatedB"],
  "orders due the same day keep the order they arrived in"
);
const done = [
  order({ id: "old", status: "Picked Up", pickedUpAt: iso(2026, 11, 2) }),
  order({ id: "new", status: "Picked Up", pickedUpAt: iso(2026, 12, 19) }),
  order({ id: "mid", status: "Paid & Complete", createdAt: iso(2026, 12, 5) })
];
assert.deepStrictEqual(sortBoardColumn(done, "completed", today).map((o) => o.id), ["new", "mid", "old"], "most recently finished first");

// Done shows the latest few until asked for all, or while searching.
assert.strictEqual(DONE_SHOWN, 5, "Done is history: it shows the latest five until asked for more");
const manyDone = Array.from({ length: DONE_SHOWN + 5 }, (_, i) => order({ id: `d${i}`, status: "Completed" }));
assert.strictEqual(shownInDone(manyDone, false, "").length, DONE_SHOWN);
assert.strictEqual(shownInDone(manyDone, true, "").length, DONE_SHOWN + 5);
assert.strictEqual(shownInDone(manyDone, false, "ana").length, DONE_SHOWN + 5, "a search is never cut short");
assert.strictEqual(shownInDone(manyDone.slice(0, 3), false, "").length, 3);
assert.strictEqual(shownInDone(manyDone, false, "   ").length, DONE_SHOWN, "spaces alone are not a search");

// ---- Search ------------------------------------------------------------------------
const findMe = order({ id: "comm_7781", customerEmail: "ana@example.com", recipeName: "Chelsea", yarnColorName: "Butter Yellow" });
assert.strictEqual(matchesOrderSearch(findMe, "", "Chelsea - Butter Yellow"), true, "no search shows everything");
assert.strictEqual(matchesOrderSearch(findMe, "  RUIZ ", "Chelsea - Butter Yellow"), true);
assert.strictEqual(matchesOrderSearch(findMe, "butter", "Chelsea - Butter Yellow"), true);
assert.strictEqual(matchesOrderSearch(findMe, "ana@example", "Chelsea - Butter Yellow"), true);
assert.strictEqual(matchesOrderSearch(findMe, "7781", "Chelsea - Butter Yellow"), true);
assert.strictEqual(matchesOrderSearch(findMe, "ella", "Chelsea - Butter Yellow"), false);
assert.strictEqual(matchesOrderSearch({ id: "x" }, "sam clutch", "Sam Clutch - Black"), true, "the name shown on the card can be searched");
assert.strictEqual(matchesOrderSearch(findMe, "butter", "Chelsea"), true, "the yarn colour is searched even when the card's name does not say it");
// By the number the studio shows, and by the one the customer reads in the emails.
const numbered = order({ id: "comm_1788000029123_ab12c", customerName: "Ana Ruiz", customerEmail: "ana@example.com" });
for (const [query, found] of [["#29", true], ["29", true], [" #29 ", true], ["#2", false], ["2", false], ["#290", false], ["#AB12C", true], ["#ab12c", true], ["ab12c", true], ["#ab1", false], ["#", true], ["#comm_1788000029123_ab12c", true]] as const) {
  assert.strictEqual(matchesOrderSearch(numbered, query, "Chelsea", 29), found, `order #29, searched as "${query}"`);
}
assert.strictEqual(matchesOrderSearch(numbered, "29", "Chelsea", 4), false, "a few digits are a number, not a piece of the long one in the records");
assert.strictEqual(matchesOrderSearch(numbered, "1788000029", "Chelsea", 4), true, "that one is still found by a good part of it");
assert.strictEqual(matchesOrderSearch(numbered, "#4", "Chelsea", 4), true);
assert.strictEqual(matchesOrderSearch({ ...numbered, orderNumber: "HC-7031" }, "#hc-7031", "Chelsea", 4), true, "the number in the customer's emails isn't always the end of the long one");
assert.strictEqual(matchesOrderSearch({ ...numbered, customerContact: "214 555 0129" }, "#129", "Chelsea", 4), false, "with a # it is a number, not a piece of a phone number");
assert.strictEqual(matchesOrderSearch({ ...numbered, customerContact: "214 555 0129" }, "129", "Chelsea", 4), true, "nor do they hide a phone number");
assert.strictEqual(matchesOrderSearch({ ...numbered, customerPhone: "(214) 555-0129" }, "555-0129", "Chelsea", 4), true, "the phone number of an order from the website");
assert.strictEqual(matchesOrderSearch(numbered, "#0", "Chelsea", 0), true, "the first order");
assert.strictEqual(matchesOrderSearch(numbered, "#0", "Chelsea"), false, "one without a number isn't the first");

console.log("production board checks passed");

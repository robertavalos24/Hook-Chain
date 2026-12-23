/**
 * Checks the in-person register's sale rules: what a tap on a bag does, what the customer is
 * charged, what the "Paid" screen may claim, and how a return from the Square app is read.
 * Run: npm run test:register-sale
 */
import assert from "assert";
import {
  splitBagName,
  toggleBagInSale,
  changeLineQuantity,
  saleTotals,
  visibleBags,
  soldOutCount,
  saleCountLabel,
  placeName,
  soldLines,
  paidMessage,
  readSquareReturn,
  squareReturnDestination,
  squareErrorInWords,
  isSaleFinishedElsewhere,
  pendingSaleRecord,
  readPendingSale,
  readLastSale,
  PENDING_SALE_MAX_AGE_MS,
  unmatchedPaidReturnMessage,
  saleErrorInWords,
  mayHaveChargedCard,
  pendingSaleDiscount,
  pendingSaleMode,
  stockAfterSale,
  holdSoldStock,
  SOLD_STOCK_HOLD_MS,
  changeBagInSale,
  applyRegisterEdits,
  followBagList,
  listInWords,
  registerBagList,
  payLinkReason,
  payLinkRequest,
  registerPlace,
  squareAppNote
} from "../src/lib/registerSale";
import { shopsOwnNote } from "../src/lib/squareNotes";

const ella = { id: "b1", name: "Ella B - Pore Green", price: 100, retailPrice: 100, stock: 1 };
const sam = { id: "b2", name: "Sam Clutch - Black", price: 110, retailPrice: 110, stock: 1 };
const leopard = { id: "b3", name: "Chelsea - Leopard", price: 80, retailPrice: 80, stock: 3 };
const gone = { id: "b4", name: "Sam Clutch - Mint", price: 100, retailPrice: 100, stock: 0 };
const strap = { id: "custom_1", name: "Extra strap", price: 25, retailPrice: 25, stock: 1, isCustom: true };

// A tile shows the style in bold and the colour underneath.
assert.deepStrictEqual(splitBagName("Ella B - Pore Green"), { style: "Ella B", colour: "Pore Green" });
assert.deepStrictEqual(
  splitBagName("Chelsea Double - Greenish-Blue"),
  { style: "Chelsea Double", colour: "Greenish-Blue" },
  "a hyphen inside the colour is not a separator"
);
assert.deepStrictEqual(splitBagName("Belgrave 25"), { style: "Belgrave 25", colour: "" }, "a name with no colour keeps the whole name");
assert.deepStrictEqual(
  splitBagName("Sam Clutch - Black - Large"),
  { style: "Sam Clutch", colour: "Black - Large" },
  "only the first separator splits"
);

// Tapping a bag puts it in the sale; tapping it again takes it out.
const one = toggleBagInSale([], ella);
assert.deepStrictEqual(one, [{ item: ella, quantity: 1 }]);
assert.deepStrictEqual(toggleBagInSale(one, ella), [], "a second tap takes the bag out");
const two = toggleBagInSale(one, sam);
assert.deepStrictEqual(two.map((l) => l.item.id), ["b1", "b2"], "bags stay in the order they were tapped");
assert.deepStrictEqual(toggleBagInSale(two, ella).map((l) => l.item.id), ["b2"]);
assert.strictEqual(one.length, 1, "the list passed in is left alone");
assert.deepStrictEqual(toggleBagInSale([], gone), [], "a sold-out bag cannot be added");

// More than one of the same bag: never more than are in stock; zero takes the line out.
const three = [{ item: leopard, quantity: 1 }];
assert.deepStrictEqual(changeLineQuantity(three, "b3", 2), { cart: [{ item: leopard, quantity: 2 }], cappedAt: null });
assert.deepStrictEqual(
  changeLineQuantity(three, "b3", 4),
  { cart: [{ item: leopard, quantity: 3 }], cappedAt: 3 },
  "asking for 4 of a bag with 3 in stock gives 3"
);
assert.deepStrictEqual(changeLineQuantity(three, "b3", 0), { cart: [], cappedAt: null });
assert.deepStrictEqual(
  changeLineQuantity([{ item: strap, quantity: 1 }], "custom_1", 5),
  { cart: [{ item: strap, quantity: 5 }], cappedAt: null },
  "a custom piece has no stock limit"
);

// What the customer is charged.
assert.deepStrictEqual(saleTotals(two, 0), { count: 2, subtotal: 210, discount: 0, total: 210, canCharge: true });
assert.deepStrictEqual(saleTotals(two, 10), { count: 2, subtotal: 210, discount: 10, total: 200, canCharge: true });
assert.deepStrictEqual(
  saleTotals(two, 500),
  { count: 2, subtotal: 210, discount: 210, total: 0, canCharge: false },
  "a discount bigger than the sale stops at the sale amount, and there is nothing to charge"
);
assert.deepStrictEqual(saleTotals(two, -5), { count: 2, subtotal: 210, discount: 0, total: 210, canCharge: true });
assert.deepStrictEqual(saleTotals(two, Number.NaN), { count: 2, subtotal: 210, discount: 0, total: 210, canCharge: true });
assert.deepStrictEqual(saleTotals([], 0), { count: 0, subtotal: 0, discount: 0, total: 0, canCharge: false });
assert.deepStrictEqual(
  saleTotals([{ item: leopard, quantity: 2 }], 0),
  { count: 2, subtotal: 160, discount: 0, total: 160, canCharge: true },
  "two of an $80 bag is $160"
);
assert.strictEqual(
  saleTotals([{ item: { id: "x", name: "Sale price", price: 90, retailPrice: 75, stock: 1 }, quantity: 1 }], 0).total,
  75,
  "the retail price is the one charged"
);
assert.strictEqual(saleTotals([{ item: { id: "y", name: "No retail", price: 60, stock: 1 }, quantity: 1 }], 0).total, 60);
assert.strictEqual(saleTotals([{ item: { id: "z", name: "Cents", price: 19.99, stock: 3 }, quantity: 3 }], 0).total, 59.97, "totals are whole cents");

// Which bags show as tiles.
const shelf = [gone, ella, sam, leopard];
assert.deepStrictEqual(visibleBags(shelf, { search: "", showSoldOut: false }).map((b) => b.id), ["b1", "b2", "b3"]);
assert.deepStrictEqual(
  visibleBags(shelf, { search: "", showSoldOut: true }).map((b) => b.id),
  ["b1", "b2", "b3", "b4"],
  "sold-out bags come after the ones you can sell"
);
assert.deepStrictEqual(visibleBags(shelf, { search: "  SAM ", showSoldOut: false }).map((b) => b.id), ["b2"]);
assert.deepStrictEqual(visibleBags(shelf, { search: "sam", showSoldOut: true }).map((b) => b.id), ["b2", "b4"]);
assert.deepStrictEqual(visibleBags(shelf, { search: "leopard", showSoldOut: false }).map((b) => b.id), ["b3"], "the colour can be searched too");
assert.strictEqual(soldOutCount(shelf), 1);
assert.strictEqual(soldOutCount([ella, sam]), 0);

// "2 bags at Dallas Atelier Market"
assert.strictEqual(saleCountLabel([{ item: ella, quantity: 1 }]), "1 bag");
assert.strictEqual(saleCountLabel(two), "2 bags");
assert.strictEqual(saleCountLabel([{ item: leopard, quantity: 2 }]), "2 bags");
assert.strictEqual(saleCountLabel([{ item: ella, quantity: 1 }, { item: strap, quantity: 1 }]), "2 items", "a custom piece is not always a bag");
assert.strictEqual(saleCountLabel([{ item: strap, quantity: 1 }]), "1 item");
assert.strictEqual(placeName("market", "Dallas Atelier Market"), "Dallas Atelier Market");
assert.strictEqual(placeName("studio", "Dallas Atelier Studio (In-Person)"), "the studio");
assert.strictEqual(placeName("market", "   "), "a market");

// The "Paid" screen only says what the saved sale shows.
const savedBoth = soldLines(two, [{ id: "b1", newStock: 0 }, { id: "b2", newStock: 0 }]);
assert.strictEqual(paidMessage(savedBoth), "Ella B - Pore Green and Sam Clutch - Black are marked sold.");
assert.strictEqual(paidMessage(soldLines(one, [{ id: "b1", newStock: 0 }])), "Ella B - Pore Green is marked sold.");
assert.strictEqual(
  paidMessage(soldLines(
    [{ item: ella, quantity: 1 }, { item: sam, quantity: 1 }, { item: { ...leopard, stock: 1 }, quantity: 1 }],
    [{ id: "b1", newStock: 0 }, { id: "b2", newStock: 0 }, { id: "b3", newStock: 0 }]
  )),
  "Ella B - Pore Green, Sam Clutch - Black and Chelsea - Leopard are marked sold."
);
assert.strictEqual(
  paidMessage(soldLines([{ item: leopard, quantity: 1 }], [{ id: "b3", newStock: 2 }])),
  "Chelsea - Leopard: 2 left.",
  "a bag with more in stock is not called sold"
);
assert.strictEqual(
  paidMessage(soldLines([{ item: ella, quantity: 1 }, { item: leopard, quantity: 1 }], [{ id: "b1", newStock: 0 }, { id: "b3", newStock: 2 }])),
  "Ella B - Pore Green is marked sold. Chelsea - Leopard: 2 left."
);
assert.strictEqual(paidMessage(soldLines([{ item: strap, quantity: 1 }], [])), "Saved to your sales.", "a custom piece has no stock to mark");
assert.strictEqual(
  paidMessage(soldLines([{ item: ella, quantity: 1 }, { item: strap, quantity: 1 }], [{ id: "b1", newStock: 0 }])),
  "Ella B - Pore Green is marked sold."
);
assert.strictEqual(
  paidMessage(soldLines(two, [{ id: "b1", newStock: 0 }])),
  "Ella B - Pore Green is marked sold.",
  "a bag the saved sale did not touch is not claimed as sold"
);

// Coming back from the Square app.
const paidReturn = "?data=" + encodeURIComponent(JSON.stringify({ transaction_id: "tx_1", status: "ok" }));
const clientReturn = "?data=" + encodeURIComponent(JSON.stringify({ client_transaction_id: "c_1" }));
const cancelReturn = "?data=" + encodeURIComponent(JSON.stringify({ error_code: "payment_canceled" }));
assert.deepStrictEqual(readSquareReturn(""), { outcome: "none" });
assert.deepStrictEqual(readSquareReturn("?tab=orders"), { outcome: "none" });
assert.deepStrictEqual(readSquareReturn(paidReturn), { outcome: "paid" });
assert.deepStrictEqual(readSquareReturn(clientReturn), { outcome: "paid" });
assert.deepStrictEqual(readSquareReturn(cancelReturn), { outcome: "failed", code: "payment_canceled" });
assert.deepStrictEqual(readSquareReturn("?data=not-json"), { outcome: "none" }, "some other link's data is left alone");
assert.deepStrictEqual(
  readSquareReturn("?data=" + encodeURIComponent(JSON.stringify({ status: "ok" }))),
  { outcome: "none" },
  "no payment id means no payment"
);
assert.deepStrictEqual(readSquareReturn("?com.squareup.pos.SERVER_TRANSACTION_ID=abc"), { outcome: "paid" });
assert.deepStrictEqual(readSquareReturn("?com.squareup.pos.CLIENT_TRANSACTION_ID=abc"), { outcome: "paid" });
assert.deepStrictEqual(
  readSquareReturn("?com.squareup.pos.ERROR_CODE=com.squareup.pos.ERROR_TRANSACTION_CANCELED"),
  { outcome: "failed", code: "com.squareup.pos.ERROR_TRANSACTION_CANCELED" }
);

// Square sends the seller back to the shop's front page; the register is where the sale gets saved.
assert.strictEqual(squareReturnDestination("/", paidReturn, true), "/admin/pos" + paidReturn);
assert.strictEqual(squareReturnDestination("/home", cancelReturn, true), "/admin/pos" + cancelReturn);
assert.strictEqual(squareReturnDestination("/admin", paidReturn, true), "/admin/pos" + paidReturn);
assert.strictEqual(squareReturnDestination("/admin/pos", paidReturn, true), null, "already at the register");
assert.strictEqual(squareReturnDestination("/admin/pos/", paidReturn, true), null);
assert.strictEqual(squareReturnDestination("/", paidReturn, false), null, "no sale was started on this device: leave the visitor where they are");
assert.strictEqual(squareReturnDestination("/boutique", "?tab=1", true), null);
assert.strictEqual(squareReturnDestination("/", "", true), null);

// Square's reasons in plain words.
assert.strictEqual(squareErrorInWords("payment_canceled"), "The payment was cancelled in the Square app.");
assert.strictEqual(squareErrorInWords("com.squareup.pos.ERROR_TRANSACTION_CANCELED"), "The payment was cancelled in the Square app.");
assert.strictEqual(squareErrorInWords("no_network_connection"), "The Square app had no connection.");
assert.strictEqual(squareErrorInWords("user_not_logged_in"), "The Square app is not signed in.");
assert.strictEqual(squareErrorInWords("could_not_perform"), "Square could not take the payment (could not perform).");
assert.strictEqual(squareErrorInWords(""), "Square could not take the payment.");

// Two tabs: the sale this tab sent to Square was finished in the other one.
assert.strictEqual(isSaleFinishedElsewhere({ at: 2000 }, 1000), true);
assert.strictEqual(isSaleFinishedElsewhere({ at: 500 }, 1000), false, "an older sale is not this one");
assert.strictEqual(isSaleFinishedElsewhere(null, 1000), false);
assert.strictEqual(isSaleFinishedElsewhere({ at: 2000 }, null), false, "this tab is not waiting on Square");
assert.strictEqual(isSaleFinishedElsewhere({ at: "soon" }, 1000), false);

// Where a sale is filed: under the market, or as made in the studio.
assert.deepStrictEqual(registerPlace("market", "mkt_1", "Oak Lawn Pop-Up"), { marketId: "mkt_1", marketName: "Oak Lawn Pop-Up" });
assert.deepStrictEqual(registerPlace("studio", "mkt_1", "Oak Lawn Pop-Up"), { marketId: "studio-in-person", marketName: "Dallas Atelier Studio (In-Person)" });

// A pay link asks for the total on the screen, with every bag, its price and how many of it.
const linkSale = {
  cart: [{ item: { ...ella, material: "leather" }, quantity: 1 }, { item: { id: "b9", name: "Chelsea - Navy", price: 140 }, quantity: 2 }],
  total: 360,
  mode: "market" as const,
  marketId: "mkt_1",
  marketName: "Oak Lawn Pop-Up",
  customerName: " Ana Ruiz ",
  customerEmail: " ana@example.com ",
  isDeposit: false
};
const linkAsked = {
  cartItems: [
    { item: { id: "b1", name: "Ella B - Pore Green", material: "leather", retailPrice: 100, price: 100 }, quantity: 1 },
    { item: { id: "b9", name: "Chelsea - Navy", retailPrice: 140, price: 140 }, quantity: 2 }
  ],
  totalAmount: 360,
  customerDetails: { name: "Ana Ruiz", email: "ana@example.com" },
  orderType: "Pop-Up Market Remote Sale",
  notes: "Market: Oak Lawn Pop-Up"
};
assert.deepStrictEqual(payLinkRequest(linkSale, true), { ...linkAsked, inPerson: true, marketId: "mkt_1", marketName: "Oak Lawn Pop-Up" });
assert.deepStrictEqual(payLinkRequest(linkSale, false), linkAsked, "a customer who isn't there didn't buy it at the market");
// In the studio, and with nothing typed in about the customer.
const studioLink = payLinkRequest({ ...linkSale, mode: "studio", customerName: " ", customerEmail: " " }, true);
assert.deepStrictEqual(
  [studioLink.customerDetails, studioLink.orderType, studioLink.notes, studioLink.marketId, studioLink.marketName],
  [{ name: "Patron", email: "" }, "Studio In-Person Sale", "Dallas Atelier Studio Direct (In-Person)", "studio-in-person", "Dallas Atelier Studio (In-Person)"]
);
const sentFromStudio = payLinkRequest({ ...linkSale, mode: "studio" }, false);
assert.deepStrictEqual(
  [sentFromStudio.orderType, sentFromStudio.notes, "inPerson" in sentFromStudio, "marketName" in sentFromStudio],
  ["Pop-Up Market Remote Sale", "", false, false],
  "a link sent from the studio names no market"
);
for (const isHere of [true, false]) assert.strictEqual(payLinkRequest({ ...linkSale, isDeposit: true }, isHere).orderType, "Bespoke Commission Deposit");

// What the Square app shows about the sale. The start tells Square's notice of it from other payments.
assert.strictEqual(squareAppNote([{ item: ella, quantity: 1 }, { item: leopard, quantity: 2 }]), "Hook & Chain Pop-up: 1x Ella B - Pore Green, 2x Chelsea - Leopard");
assert.ok(shopsOwnNote(squareAppNote([{ item: ella, quantity: 1 }])));

// The sale handed to the Square app is kept on this device, with the time it was handed over.
const now = Date.parse("2026-12-21T18:00:00Z");
const twoBags = [{ item: ella, quantity: 1 }, { item: sam, quantity: 1 }];
const handed = pendingSaleRecord({
  cart: twoBags,
  total: 210,
  mode: "market",
  marketId: "m1",
  marketName: "Dallas Atelier Market",
  customerName: "  ",
  customerEmail: " ana@example.com ",
  now
});
assert.deepStrictEqual(handed, {
  cart: twoBags,
  cartTotal: 210,
  marketId: "m1",
  marketName: "Dallas Atelier Market",
  origin: "Market_POS",
  customerName: "Walk-up Patron",
  customerEmail: "ana@example.com",
  startedAt: now
});
const handedAtStudio = pendingSaleRecord({
  cart: twoBags,
  total: 210,
  mode: "studio",
  marketId: "m1",
  marketName: "Dallas Atelier Market",
  customerName: "Ana Ruiz",
  customerEmail: "",
  now
});
assert.strictEqual(handedAtStudio.marketId, "studio-in-person", "a studio sale is never filed under a market");
assert.strictEqual(handedAtStudio.marketName, "Dallas Atelier Studio (In-Person)");
assert.strictEqual(handedAtStudio.origin, "Studio_In_Person");
assert.strictEqual(handedAtStudio.customerName, "Ana Ruiz");

// Only a recent hand-over is saved when Square says "paid": an old one belongs to some other day.
assert.deepStrictEqual(readPendingSale(JSON.stringify(handed), now + 60_000), handed);
assert.deepStrictEqual(readPendingSale(JSON.stringify(handed), now + PENDING_SALE_MAX_AGE_MS), handed);
assert.strictEqual(readPendingSale(JSON.stringify(handed), now + PENDING_SALE_MAX_AGE_MS + 1), null, "too old to be this payment");
assert.strictEqual(readPendingSale(JSON.stringify({ ...handed, startedAt: undefined }), now), null, "no hand-over time: not trusted");
assert.strictEqual(readPendingSale(JSON.stringify(handed), now - 10 * 60_000), null, "handed over in the future: not trusted");
assert.strictEqual(readPendingSale(JSON.stringify({ ...handed, cart: [] }), now), null, "nothing in the sale");
assert.strictEqual(readPendingSale(JSON.stringify({ ...handed, cart: "x" }), now), null);
assert.strictEqual(readPendingSale("not json", now), null);
assert.strictEqual(readPendingSale("", now), null);
assert.strictEqual(readPendingSale(null, now), null);

// The note a finished sale leaves for another open register tab.
assert.deepStrictEqual(
  readLastSale(JSON.stringify({ at: now, total: 210, message: "Ella B - Pore Green is marked sold." })),
  { at: now, total: 210, message: "Ella B - Pore Green is marked sold." }
);
assert.strictEqual(readLastSale(JSON.stringify({ at: "soon", total: 210 })), null);
assert.strictEqual(readLastSale("{"), null);
assert.strictEqual(readLastSale(null), null);

// Square says "paid" but this device has no recent sale waiting.
const nothingWaiting =
  "Square approved a payment, but no sale was waiting on this device, so nothing was marked sold. " +
  "Check Orders. If the sale is missing, mark the bags sold out under Ready-made bags.";
assert.strictEqual(unmatchedPaidReturnMessage({ at: now - 60_000 }, now), "That sale is already saved.");
assert.strictEqual(unmatchedPaidReturnMessage(null, now), nothingWaiting);
assert.strictEqual(unmatchedPaidReturnMessage({ at: now - PENDING_SALE_MAX_AGE_MS - 1 }, now), nothingWaiting, "an old sale is not this payment");

// Why a sale was not saved, in plain words.
assert.strictEqual(
  saleErrorInWords("Insufficient stock for Ella B - Pore Green. Available: 0, Requested: 1"),
  "Ella B - Pore Green is already sold out."
);
assert.strictEqual(
  saleErrorInWords("Insufficient stock for Chelsea - Leopard. Available: 2, Requested: 3"),
  "Chelsea - Leopard: only 2 left."
);
assert.strictEqual(
  saleErrorInWords("Ella B - Pore Green is on hold for an online checkout. It is still in inventory, and opens again when that checkout ends."),
  "Ella B - Pore Green is in an online checkout right now. It frees up when that checkout ends."
);
assert.strictEqual(saleErrorInWords("Database not connected. Cannot process atomic transaction."), "The shop's records could not be reached.");
assert.strictEqual(saleErrorInWords("Square payment gateway is not configured."), "Card payments are not set up on the site.");
assert.strictEqual(saleErrorInWords("Failed to fetch"), "No connection. Check the internet and try again.");
assert.strictEqual(saleErrorInWords("Load failed"), "No connection. Check the internet and try again.", "Safari's wording");
assert.strictEqual(
  saleErrorInWords("Square secure card field is initializing. Please wait a moment."),
  "The card form is still loading. Try again in a moment."
);
assert.strictEqual(saleErrorInWords("Card declined."), "Card declined.", "Square's own reason is shown as it is");
assert.strictEqual(saleErrorInWords(""), "The sale could not be saved.");

// With a typed card, the site charges the card before it checks the bag is still there.
assert.strictEqual(mayHaveChargedCard("Insufficient stock for Ella B - Pore Green. Available: 0, Requested: 1"), true);
assert.strictEqual(mayHaveChargedCard("Ella B - Pore Green is on hold for an online checkout. It is still in inventory."), true);
assert.strictEqual(mayHaveChargedCard("Card declined."), false);
assert.strictEqual(mayHaveChargedCard("Database not connected. Cannot process atomic transaction."), false, "this stops before the card is charged");

// A sale handed to Square can be picked up again (the tab was reloaded while the Square app was open).
// The discount is what separates the bags' prices from what was to be charged.
assert.strictEqual(pendingSaleDiscount(handed), 0);
assert.strictEqual(pendingSaleDiscount({ ...handed, cartTotal: 200 }), 10);
assert.strictEqual(
  pendingSaleDiscount({ ...handed, cart: [{ item: { id: "b9", name: "Charm", price: 19.99, retailPrice: 19.99, stock: 5 }, quantity: 3 }], cartTotal: 54.97 }),
  5,
  "worked out in cents"
);
assert.strictEqual(pendingSaleDiscount({ ...handed, cartTotal: 999 }), 0, "never a negative discount");
assert.strictEqual(pendingSaleMode(handed), "market");
assert.strictEqual(pendingSaleMode(handedAtStudio), "studio");
assert.strictEqual(pendingSaleMode({ ...handed, origin: "", marketId: "studio-in-person" }), "studio", "an older record with no origin");
assert.strictEqual(
  pendingSaleMode({ ...handed, origin: "Studio_In_Person", marketId: "market-local" }),
  "studio",
  "a record that says it was a studio sale is one, whatever market id it carries"
);

// After a saved sale each sold bag shows what the sale left; the others are untouched.
const table = [ella, sam, leopard];
const afterSale = stockAfterSale(table, [{ id: "b1", newStock: 0 }, { id: "b3", newStock: 2 }]);
assert.deepStrictEqual(afterSale.map((bag) => [bag.id, bag.stock, bag.Current_Stock]), [["b1", 0, 0], ["b2", 1, undefined], ["b3", 2, 2]]);
assert.strictEqual(afterSale[1], sam, "a bag that was not sold is the same object");
assert.strictEqual(ella.stock, 1, "the list handed in is not changed");
assert.deepStrictEqual(stockAfterSale(table, []), table);
assert.strictEqual(stockAfterSale(table, [{ id: "b1", newStock: -1 }])[0].stock, 0, "a count is never below none");
assert.strictEqual(
  stockAfterSale([{ ...ella, id: 7 as any }], [{ id: "7", newStock: 0 }])[0].stock,
  0,
  "a bag is matched whether its id came back as a number or as text"
);

// Bag data fetched a moment before the sale can still say "1 in stock". For a short while the sale wins,
// so a bag that just sold cannot be tapped into a second sale.
const justSold = [{ id: "b1", newStock: 0, at: now }, { id: "b3", newStock: 2, at: now }];
assert.deepStrictEqual(holdSoldStock(table, justSold, now + 5_000).map((bag) => bag.stock), [0, 1, 2]);
assert.deepStrictEqual(
  holdSoldStock(table, justSold, now + SOLD_STOCK_HOLD_MS + 1).map((bag) => bag.stock),
  [1, 1, 3],
  "after the hold, fresh data is trusted again"
);
assert.deepStrictEqual(
  holdSoldStock([{ ...leopard, stock: 1 }], justSold, now + 5_000).map((bag) => bag.stock),
  [1],
  "fresh data that shows fewer than the sale left is kept"
);
assert.deepStrictEqual(holdSoldStock(table, [], now), table);

// Changing a bag's price or count on the register also changes it in the sale that is open.
const openSale = [{ item: ella, quantity: 1 }, { item: leopard, quantity: 3 }];
assert.deepStrictEqual(
  changeBagInSale(openSale, { ...ella, price: 90, retailPrice: 90 }).map((line) => [line.item.id, line.item.retailPrice, line.quantity]),
  [["b1", 90, 1], ["b3", 80, 3]],
  "the new price is what the customer is charged"
);
assert.deepStrictEqual(
  changeBagInSale(openSale, { ...leopard, stock: 2 }).map((line) => [line.item.id, line.quantity]),
  [["b1", 1], ["b3", 2]],
  "never more in the sale than the new count"
);
assert.deepStrictEqual(
  changeBagInSale(openSale, { ...ella, stock: 0 }).map((line) => line.item.id),
  ["b3"],
  "a bag set to none comes out of the sale"
);
assert.strictEqual(changeBagInSale(openSale, gone), openSale, "a bag that is not in the sale changes nothing");
assert.deepStrictEqual(
  changeBagInSale([{ item: { ...strap, stock: 0 }, quantity: 2 }], { ...strap, stock: 0, price: 30, retailPrice: 30 }).map((line) => [
    line.item.retailPrice,
    line.quantity
  ]),
  [[30, 2]],
  "a custom piece has no count to run out of, so it stays, with as many as were rung up"
);

// A price or count changed on the register is laid over the shop's own list until the register is left.
const shopList = [ella, sam, leopard, gone];
const marketDay = {
  b3: { name: "Chelsea - Leopard", price: 70, stock: 1 },
  b4: { name: "Sam Clutch - Mint", price: 100, stock: 2 }
};
const onRegister = applyRegisterEdits(shopList, marketDay);
assert.deepStrictEqual(
  onRegister.map((bag) => [bag.id, bag.retailPrice, bag.price, bag.stock]),
  [["b1", 100, 100, 1], ["b2", 110, 110, 1], ["b3", 70, 70, 1], ["b4", 100, 100, 0]],
  "a market-day price shows; a count can be lowered (a bag left at home) but never raised above the shop's records"
);
assert.strictEqual((onRegister[2] as any).Current_Stock, 1, "both stock fields carry the register's count");
assert.strictEqual(onRegister[0], ella, "a bag that was not changed is left exactly as it is");
assert.strictEqual(applyRegisterEdits(shopList, {}), shopList, "no changes, same list");
assert.strictEqual(
  applyRegisterEdits(stockAfterSale(shopList, [{ id: "b3", newStock: 0 }]), marketDay)[2].stock,
  0,
  "a bag that has since sold stays sold, whatever was typed"
);
assert.strictEqual(
  applyRegisterEdits(shopList, { b1: { name: "  Ella B - Moss  ", price: 100, stock: 1 } })[0].name,
  "Ella B - Moss",
  "a new name is tidied and shown"
);
const careless = applyRegisterEdits(shopList, { b1: { name: "  ", price: -5, stock: -2 } })[0];
assert.deepStrictEqual(
  [careless.name, careless.retailPrice, careless.stock],
  ["Ella B - Pore Green", 100, 0],
  "a blank name or a price below zero keeps the shop's own; a count below zero is none"
);
assert.strictEqual(
  applyRegisterEdits(shopList, { b3: { name: "Chelsea - Leopard", price: 80, stock: 1.7 } })[2].stock,
  1,
  "a count is a whole number of bags"
);
assert.strictEqual(
  applyRegisterEdits(shopList, { b1: { name: "Ella B - Pore Green", price: 0, stock: 1 } })[0].retailPrice,
  0,
  "a bag can be given away: a price of nothing is kept"
);

// Fresh bag data arrives while a sale is open (a bag sold online a minute ago): the sale follows it.
const steady = followBagList(openSale, [ella, sam, leopard]);
assert.strictEqual(steady.cart, openSale, "nothing changed, so the sale is left exactly as it is");
assert.deepStrictEqual(steady.removed, []);
const soldElsewhere = followBagList(openSale, [{ ...ella, stock: 0 }, sam, leopard]);
assert.deepStrictEqual(soldElsewhere.cart.map((line) => line.item.id), ["b3"], "a bag that sold elsewhere comes out of the sale");
assert.deepStrictEqual(soldElsewhere.removed, ["Ella B - Pore Green"], "and the seller is told which one");
const fewerLeft = followBagList(openSale, [ella, sam, { ...leopard, stock: 2 }]);
assert.deepStrictEqual(fewerLeft.cart.map((line) => line.quantity), [1, 2], "never more in the sale than are left");
assert.deepStrictEqual(fewerLeft.removed, []);
assert.strictEqual(
  followBagList(openSale, [{ ...ella, price: 90, retailPrice: 90 }, sam, leopard]).cart[0].item.retailPrice,
  90,
  "a price changed in the shop is the price charged"
);
const twoChanges = followBagList(openSale, [{ ...ella, price: 90, retailPrice: 90 }, sam, { ...leopard, stock: 0 }]);
assert.deepStrictEqual(
  twoChanges.cart.map((line) => [line.item.id, line.item.retailPrice]),
  [["b1", 90]],
  "two bags changed at once: both changes are followed"
);
assert.deepStrictEqual(twoChanges.removed, ["Chelsea - Leopard"]);
const oneLeopard = [{ item: leopard, quantity: 1 }];
assert.strictEqual(
  followBagList(oneLeopard, [{ ...leopard, stock: 1 }]).cart[0].item.stock,
  1,
  "a lower count is followed even when the sale still fits, so no more can be added than are left"
);
assert.strictEqual(
  followBagList(oneLeopard, [{ ...leopard, name: "Chelsea - Leopard Print" }]).cart[0].item.name,
  "Chelsea - Leopard Print",
  "a bag renamed in the shop shows its new name"
);
const withStrap = [{ item: strap, quantity: 2 }, { item: gone, quantity: 1 }];
assert.strictEqual(followBagList(withStrap, [ella, sam]).cart, withStrap, "custom pieces and bags that are not in the list are left alone");
assert.strictEqual(
  followBagList(withStrap, [{ ...strap, isCustom: false, stock: 0 }]).cart,
  withStrap,
  "a custom piece is never matched against the shop's bags"
);
assert.strictEqual(listInWords(["Ella B", "Sam Clutch", "Chelsea"]), "Ella B, Sam Clutch and Chelsea");
assert.strictEqual(listInWords(["Ella B"]), "Ella B");

// The register's list: the bags you can sell, then the ones the shop has as sold out.
const strayCount = { id: "b9", name: "Sam Clutch - Sky Blue", price: 100, retailPrice: 100, stock: 1, Current_Stock: 1 };
const registerList = registerBagList([ella, sam], [gone, strayCount, ella]);
assert.deepStrictEqual(
  registerList.map((bag) => [bag.id, bag.stock]),
  [["b1", 1], ["b2", 1], ["b4", 0], ["b9", 0]],
  "a bag the shop has as sold out shows none left, whatever stray number its record holds, and no bag is listed twice"
);
assert.strictEqual((registerList[3] as any).Current_Stock, 0, "both stock fields say none left");
assert.deepStrictEqual(
  visibleBags(registerList, { search: "", showSoldOut: false }).map((bag) => bag.id),
  ["b1", "b2"],
  "sold-out bags stay out of the way until asked for"
);
assert.strictEqual(soldOutCount(registerList), 2);
assert.deepStrictEqual(
  registerBagList([ella], [gone, gone]).map((bag) => bag.id),
  ["b1", "b4"],
  "a sold-out bag that comes through twice is listed once"
);

// Why a pay link was not made: only a reason the shop can act on is passed on, in plain words.
assert.strictEqual(payLinkReason({ status: 0, body: null }), "No connection. Check the internet and try again.", "the request never arrived");
assert.strictEqual(
  payLinkReason({ status: 503, body: { error: "Square payment gateway is not configured in studio settings." } }),
  "Card payments are not set up on the site."
);
assert.strictEqual(payLinkReason({ status: 400, body: { error: "Invalid payment amount." } }), "Invalid payment amount.", "the shop's own reason is passed on");
assert.strictEqual(payLinkReason({ status: 409, body: { error: " Ella B - Floral is on hold for an online checkout. " } }), "Ella B - Floral is in an online checkout right now. It frees up when that checkout ends.");
assert.strictEqual(
  payLinkReason({ status: 500, body: { error: "Could not load the default credentials. Browse to https://cloud.google.com/docs/authentication" } }),
  "Try again in a moment.",
  "the server's own trouble is not written for the owner"
);
assert.strictEqual(payLinkReason({ status: 500, body: null }), "Try again in a moment.");
assert.strictEqual(payLinkReason({ status: 400, body: {} }), "Try again in a moment.", "a refusal without a reason");
assert.strictEqual(payLinkReason({ status: 400, body: { error: { code: "BAD" } } }), "Try again in a moment.", "a reason that is not a sentence");
assert.strictEqual(payLinkReason({ status: 200, body: { success: true } }), "Try again in a moment.", "answered, but sent no link");

console.log("register sale checks passed");

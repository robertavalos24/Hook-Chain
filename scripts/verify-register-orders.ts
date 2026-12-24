/**
 * Checks that a sale rung up on the register, a pay link and a payment taken in Square say what was
 * sold, where, and to whom, wherever they are shown: Orders, Today, the board, the reports, the books,
 * the invoice, the reviews and the customer's own page.
 * Run: npm run test:register-orders
 */
import assert from "node:assert";
import { buildPrintableOrderInvoiceData, generateOrderInvoicePdfBytes } from "../src/components/PrintableOrderInvoiceModal";
import { customerLabel, isStandInName } from "../src/lib/customerName";
import { summarizeSalesByPlace } from "../src/lib/marketSales";
import { emailFits } from "../src/lib/emailTemplates";
import { bagToSave, colourToSave, deliveryChoices, deliveryToSave, nameToSave, orderEditStart, yarnInWords } from "../src/lib/orderEdit";
import { entryKind } from "../src/lib/bookEntry";
import { bagsInCost, canWorkOnAgain, countsMaterials, itemInBooks, materialsCost, saleInBooks } from "../src/lib/orderBooks";
import { paymentInWords, paymentNote, paymentPurpose, normalizeOrderPayments } from "../src/lib/orderPayments";
import { statusAfterPayment } from "../src/lib/orderPaymentStatus";
import { deliveryInWords, describeOrderProgress } from "../src/lib/orderProgress";
import { orderMenuEntries, orderRowDetailLine, orderRowNextStep } from "../src/lib/orderRows";
import { boardBagName, boardDelivery, boardNextStep, boardPreviousStep, boardWho, matchesOrderSearch } from "../src/lib/productionBoard";
import { buildReviewReminders } from "../src/lib/reviewReminders";
import { buildReviewRequests } from "../src/lib/reviewRequests";
import { bagColour, bagCount, bagNameFrom, lineNames } from "../src/lib/saleMaterial";
import { deliveryChosen, howSold, orderDelivery, readyMadePayLink, tookItHome, unpaidPayLink } from "../src/lib/salePlace";
import { buildShippingLabelData } from "../src/lib/shippingLabel";
import { buildCustomers, buildMonthReport, customerKey, orderBagName, orderChannel } from "../src/lib/studioReports";
import { buildDueOrders, buildOwedOrders } from "../src/lib/studioTodo";

// ---- The sales, as the server keeps them ----
const sold = (id: string, name: string, price: number, quantity = 1, more = {}) => ({ id, name, quantity, price, ...more });
const linked = (id: string, name: string, price: number, quantity = 1, more = {}) => ({ item: { id, name, retailPrice: price, price, ...more }, quantity });
const named = (id: string, order: any): any => ({ ...order, id, orderId: id });

const atMarket = named("pos_order_1766000000000", {
  origin: "Market_POS",
  marketId: "mkt_1",
  marketName: "Oak Cliff Market",
  status: "Paid & Complete",
  tenderType: "SQUARE_POS",
  paymentId: "sq_1",
  items: [sold("bag_ella", "Ella B - Beige", 95), sold("bag_chelsea", "Chelsea - Navy", 140, 2)],
  totalAmount: 375,
  customerName: "Walk-up Patron",
  customerEmail: "",
  createdAt: "2026-12-05T18:00:00.000Z"
});
const inStudio = named("pos_order_1766000000001", {
  ...atMarket,
  origin: "Studio_In_Person",
  marketId: null,
  marketName: "Dallas Atelier Studio (In-Person)",
  customerName: "Ana Ruiz",
  customerEmail: "ana@example.com"
});
const link = named("remote_inv_1766000000002", {
  origin: "Remote_Invoice",
  orderType: "Pop-Up Market Remote Sale",
  status: "Pending_Payment",
  totalAmount: 95,
  items: [linked("bag_ella", "Ella B - Beige", 95)],
  customerName: "Ana Ruiz",
  customerEmail: "ana@example.com",
  createdAt: "2026-12-05T18:00:00.000Z"
});
const paidWith = (order: any, amount: number, status: string) => ({
  ...order,
  status,
  payments: [{ id: "pay_sq_2", amount, date: "2026-12-05T18:05:00.000Z", method: "square", squarePaymentId: "sq_2", type: "balance", note: "Square Payment Link" }]
});
const paid = (order: any, status = "Paid In Full") => paidWith(order, order.totalAmount, status);
const thereAtMarket = { ...link, inPerson: true, marketId: "mkt_1", marketName: "Oak Cliff Market" };
const thereInStudio = { ...link, orderType: "Studio In-Person Sale", inPerson: true, marketId: "studio-in-person", marketName: "Dallas Atelier Studio (In-Person)" };
const deposit = { ...link, orderType: "Bespoke Commission Deposit", totalAmount: 60, items: [linked("bag_chelsea", "Chelsea - Navy", 140)] };
const typedIn = { ...link, totalAmount: 20, items: [linked("custom_1766", "Strap repair", 20)] };
const squareApp = named("sq_order_9", { origin: "Square", inPerson: true, status: "Paid & Complete", bagName: "", amountPaid: 45, total: 45, deliveryMethod: "", paymentId: "sq_9", customerName: "Square Customer", createdAt: "2026-12-05T18:00:00.000Z" });
const squareBill = named("sq_order_10", { origin: "Square", status: "Paid In Full", bagName: "Chelsea - Red", amountPaid: 140, total: 140, deliveryMethod: "", paymentId: "sq_10", customerName: "Lee Park", createdAt: "2026-12-05T18:00:00.000Z" });
const website = named("boutique_1766000000003", {
  recipeName: "Sam Clutch",
  yarnColorName: "Dark Green",
  deliveryMethod: "shipping",
  shippingAddress: "1 Main St, Austin, TX 78701",
  status: "Paid In Full",
  total: 80,
  customerName: "Maria Lopez",
  customerEmail: "maria@example.com",
  createdAt: "2026-12-05T18:00:00.000Z"
});
// "Edit order" used to save these on any sale it was opened for.
const wronglyEdited = { ...atMarket, recipeName: "Sam Clutch", bagName: "Sam Clutch", yarnColorName: "Natural Linen", selectedColor: "Natural Linen", deliveryMethod: "shipping", shippingAddress: "" };

// ---- Whether anyone chose shipping or pickup ----
assert.strictEqual(deliveryChosen(atMarket), "", "nobody chooses shipping or pickup on a register sale");
assert.strictEqual(deliveryChosen(link), "", "nor on a pay link");
assert.strictEqual(deliveryChosen({ ...link, deliveryMethod: "pickup" }), "pickup");
assert.strictEqual(deliveryChosen({ ...link, deliveryMethod: "shipping" }), "shipping");
assert.strictEqual(deliveryChosen({ ...link, shippingAddress: "1 Main St, Austin, TX 78701" }), "shipping", "an address says it is to be sent");
assert.strictEqual(deliveryChosen({ ...link, trackingNumber: "9400" }), "shipping", "so does a tracking number");
assert.strictEqual(deliveryChosen({ ...link, fulfillmentMethod: "Ship" }), "shipping", "older orders keep the choice under another name");
assert.strictEqual(deliveryChosen({ ...link, shippingMethod: "Standard" }), "shipping");
assert.strictEqual(deliveryChosen({ ...link, status: "Pickup" }), "pickup", "marking it ready for pickup chooses pickup");
assert.strictEqual(deliveryChosen({ ...link, status: "Picked Up" }), "pickup");
assert.strictEqual(deliveryChosen({ ...link, status: "Shipped" }), "shipping", "and marking it shipped chooses shipping");
assert.strictEqual(deliveryChosen({ ...website, status: "Pickup" }), "shipping", "what the customer chose at checkout stays");

// ---- Whether the customer left with the bag ----
assert.ok(tookItHome(atMarket), "a sale at a market went home with the customer");
assert.ok(tookItHome(inStudio), "so did one in the studio");
assert.ok(tookItHome(squareApp), "and one taken in the Square app alone");
assert.ok(tookItHome(paid(thereAtMarket, "Pending_Payment")), "a pay link opened on the register counts as soon as it is paid");
assert.ok(!tookItHome(thereAtMarket), "but not before");
assert.ok(!tookItHome(paid(link)), "a pay link that was sent still has to reach the customer");
assert.ok(!tookItHome(paid({ ...deposit, inPerson: true, marketId: "mkt_1", marketName: "Oak Cliff Market" }, "Pending_Payment")), "a deposit is for a bag that is still to be made");
assert.ok(!tookItHome(squareBill), "a bill sent from Square is not a sale over the counter");
assert.ok(!tookItHome({ ...atMarket, status: "Paid In Full" }), "a sale put back to New is not finished");
assert.ok(!tookItHome({ ...atMarket, deliveryMethod: "pickup" }), "nor is one that is to be picked up");
assert.ok(!tookItHome({ ...atMarket, deliveryMethod: "shipping", shippingAddress: "1 Main St, Austin, TX 78701" }), "nor one with an address to send it to");
assert.ok(!tookItHome({ ...atMarket, trackingNumber: "9400" }), "nor one with a tracking number");
assert.ok(tookItHome(wronglyEdited), "a sale that only says shipping, with nowhere to send it, went home with the customer");
assert.ok(!tookItHome({ ...website, status: "Paid & Complete" }), "a delivered website order was not bought in person");

// ---- How it was sold, for the studio ----
assert.strictEqual(howSold(atMarket), "Sold at Oak Cliff Market");
assert.strictEqual(howSold(inStudio), "Sold in the studio");
assert.strictEqual(howSold({ ...atMarket, marketId: "", marketName: "" }), "Sold at a market", "a market without a name");
assert.strictEqual(howSold({ ...atMarket, marketName: "Dallas Atelier Market" }), "Sold at a market", "the register's stand-in for a market is not a place");
assert.strictEqual(howSold(squareApp), "Sold in person");
assert.strictEqual(howSold(squareBill), "Paid in Square");
assert.strictEqual(howSold(link), "Pay link");
assert.strictEqual(howSold(paid(link)), "Pay link");
assert.strictEqual(howSold(thereAtMarket), "Pay link", "not a sale until it is paid");
assert.strictEqual(howSold(paid(thereAtMarket)), "Sold at Oak Cliff Market");
assert.strictEqual(howSold(paid(thereInStudio)), "Sold in the studio");
assert.strictEqual(howSold(deposit), "Custom order deposit");
assert.strictEqual(howSold(paid({ ...deposit, inPerson: true, marketId: "mkt_1", marketName: "Oak Cliff Market" })), "Deposit taken at Oak Cliff Market");
assert.strictEqual(howSold(paid({ ...deposit, inPerson: true, marketId: "studio-in-person", marketName: "Dallas Atelier Studio (In-Person)" })), "Deposit taken in the studio");
assert.strictEqual(howSold(website), "", "website and custom orders say how they leave the studio instead");
for (const donated of [{ isDonation: true }, { status: "Donated" }, { orderType: "DONATION" }, { tenderType: "DONATION" }]) {
  assert.strictEqual(howSold({ ...atMarket, ...donated }), "", "a donated bag wasn't sold");
  assert.ok(!tookItHome({ ...atMarket, ...donated }));
}

assert.ok(unpaidPayLink(link) && unpaidPayLink(thereAtMarket) && unpaidPayLink(deposit), "a pay link nobody has paid");
assert.ok(!unpaidPayLink(paid(link)) && !unpaidPayLink(atMarket) && !unpaidPayLink({ ...website, status: "Placed" }));
assert.ok(readyMadePayLink(link), "a pay link for a bag from the shop");
assert.ok(!readyMadePayLink(deposit) && !readyMadePayLink(typedIn) && !readyMadePayLink(website) && !readyMadePayLink(atMarket), "not a deposit, a piece typed in, or another kind of sale");
assert.ok(!readyMadePayLink({ ...link, items: [] }), "nor one that lists nothing");
assert.ok(!readyMadePayLink({ ...link, items: [...link.items, ...typedIn.items] }), "one piece typed in is enough: it may still have to be made");

// ---- The bags ----
assert.strictEqual(lineNames(atMarket), "Ella B - Beige, 2 × Chelsea - Navy");
assert.strictEqual(lineNames(link), "Ella B - Beige", "a pay link keeps its bags one level deeper");
assert.strictEqual(lineNames({ items: [sold("a", "The Chelsea", 140), sold("b", "", 10)] }), "Chelsea", "a line without a name is left out");
assert.strictEqual(lineNames({ items: [null, sold("a", "Chelsea", 140)] }), "Chelsea", "and an empty line is passed over");
assert.strictEqual(lineNames(website), "", "a website order has no list");
const both = { ...atMarket, items: [sold("piece_1", "Belgrave 25 - Orange", 400, 1, { material: "leather" }), sold("bag_ella", "Ella B - Beige", 95, 2)], totalAmount: 590 };
assert.strictEqual(lineNames(both), "Belgrave 25 - Orange, 2 × Ella B - Beige");
assert.strictEqual(lineNames(both, "leather"), "Belgrave 25 - Orange", "the books keep leather and yarn apart");
assert.strictEqual(lineNames(both, "crochet"), "2 × Ella B - Beige");
assert.deepStrictEqual([bagCount(both), bagCount(both, "leather"), bagCount(both, "crochet"), bagCount(website)], [3, 1, 2, 1], "an order without a list is for one bag");
assert.strictEqual(bagNameFrom(atMarket, ["recipeName", "bagName"], "Custom bag"), "Ella B - Beige, 2 × Chelsea - Navy");
assert.strictEqual(bagNameFrom({ ...link, bagName: "Ella B - Mocha" }, ["recipeName", "bagName"], "Custom bag"), "Ella B - Mocha", "a name typed in by hand comes first");
assert.strictEqual(bagNameFrom({}, ["recipeName", "bagName"], "Custom bag"), "Custom bag");
assert.strictEqual(bagNameFrom(wronglyEdited, ["recipeName", "bagName"], "Custom bag"), "Ella B - Beige, 2 × Chelsea - Navy", "what the edit box made up doesn't hide what was sold");
assert.strictEqual(bagColour(wronglyEdited), "", "nor does the colour it made up");
assert.strictEqual(bagColour(website), "Dark Green");
for (const yarnColorName of ["As Sold at Market", "Donation"]) assert.strictEqual(bagColour({ yarnColorName }), "", `"${yarnColorName}" on an older order isn't a colour`);
const linen = { recipeName: "Sam Clutch", bagName: "Sam Clutch", yarnColorName: "Natural Linen" };
assert.deepStrictEqual([bagNameFrom(linen, ["recipeName"], ""), bagColour(linen)], ["Sam Clutch", "Natural Linen"], "an order without a list keeps both");
assert.strictEqual(bagNameFrom({ ...atMarket, ...linen, yarnColorName: "Dark Green" }, ["bagName"], ""), "Sam Clutch", "in another colour somebody typed it in");
assert.strictEqual(bagColour({ ...atMarket, ...linen, bagName: "Chelsea" }), "Natural Linen", "and so they did for another bag in that colour");

assert.strictEqual(boardBagName(atMarket), "Ella B - Beige, 2 × Chelsea - Navy");
assert.strictEqual(boardBagName(wronglyEdited), "Ella B - Beige, 2 × Chelsea - Navy");
assert.strictEqual(boardBagName(website), "Sam Clutch - Dark Green");
assert.strictEqual(boardBagName(website, "r1787629928760"), "Sam Clutch - Dark Green", "a recipe's code is no name");
assert.strictEqual(boardBagName({}), "Custom bag");
assert.strictEqual(orderBagName(paid(link)), "Ella B - Beige", "the reports use the same names");
assert.strictEqual(orderBagName(atMarket), "Ella B - Beige, 2 × Chelsea - Navy");
assert.strictEqual(orderBagName({}), "Custom bag");

// ---- The customer ----
for (const name of ["", undefined, "Guest", "Customer", "Client", "Patron", "Walk-up Patron", "Walk-up Customer", "walk-in", "Walk in 2", "Boutique Patron", "Valued Patron", "Atelier Patron", "Anonymous Collector", "Square Customer", "Square Online Customer", "Leather customer"]) {
  assert.ok(isStandInName(name), `nobody gave this name: "${name}"`);
}
for (const name of ["Ana Ruiz", "Guest Martinez", "Patron Lee", "Walker Hill", "Client Eastwood", "Community Donation"]) {
  assert.ok(!isStandInName(name), `a name somebody gave: "${name}"`);
}
assert.strictEqual(customerLabel(inStudio), "Ana Ruiz");
assert.strictEqual(customerLabel(atMarket), "Walk-up customer");
assert.strictEqual(customerLabel(squareApp), "Walk-up customer");
assert.strictEqual(boardBagName(squareApp), "Bag not named", "nobody ordered a custom bag here");
assert.strictEqual(boardBagName({ status: "Placed" }), "Custom bag");
assert.strictEqual(customerLabel(paid({ ...thereAtMarket, customerName: "Patron" })), "Walk-up customer");
assert.strictEqual(customerLabel({ ...link, customerName: "Patron" }), "No name", "somebody was sent this link, so it isn't a walk-up");
assert.strictEqual(customerLabel({ ...website, customerName: "" }), "No name");
assert.strictEqual(customerLabel({ buyerName: "Lee Park" }), "Lee Park", "older orders keep the name elsewhere");

// ---- What a payment does to the status ----
assert.strictEqual(statusAfterPayment("Pending_Payment", "paid_in_full", true), "Paid & Complete", "the customer has the bag, so the sale is done once it is paid");
assert.strictEqual(statusAfterPayment("Pending_Payment", "paid_in_full"), "Paid In Full");
assert.strictEqual(statusAfterPayment("Pending_Payment", "deposit_paid", true), "Deposit Paid", "part of the money doesn't finish it");
assert.strictEqual(statusAfterPayment("Crocheting", "paid_in_full", true), "Crocheting", "the studio's own steps stay");

// ---- A row on the Orders page, and a card on the board ----
assert.strictEqual(orderRowDetailLine(atMarket), "Sold at Oak Cliff Market");
assert.strictEqual(orderRowDetailLine(inStudio), "Sold in the studio");
assert.strictEqual(orderRowDetailLine(wronglyEdited), "Sold at Oak Cliff Market", "a finished sale went home with the customer, whatever the edit box saved");
assert.strictEqual(orderRowDetailLine(paid(link)), "Pay link");
assert.strictEqual(orderRowDetailLine({ ...paid(link), deliveryMethod: "shipping" }), "Pay link, shipping");
assert.strictEqual(orderRowDetailLine({ ...paid(link), deliveryMethod: "pickup" }), "Pay link, studio pickup");
assert.strictEqual(orderRowDetailLine({ ...atMarket, status: "Paid In Full", deliveryMethod: "shipping" }), "Sold at Oak Cliff Market, shipping");
assert.strictEqual(orderRowDetailLine({ ...atMarket, isGift: true }), "Sold at Oak Cliff Market, gift");
assert.strictEqual(orderRowDetailLine(website), "Shipping", "a website order reads as before");
assert.strictEqual(orderRowDetailLine({ ...website, deliveryMethod: "pickup" }), "Studio pickup");
assert.strictEqual(orderRowDetailLine({ ...atMarket, isDonation: true }), "Shipping", "a donated bag wasn't sold");
assert.strictEqual(orderRowDetailLine({ ...paid(deposit), estimatedShipTime: "2 weeks" }), "Custom order deposit, ready in 2 weeks", "it may be picked up, so it isn't said to ship");
assert.strictEqual(orderRowDetailLine({ ...website, estimatedShipTime: "2 weeks" }), "Shipping, ships in 2 weeks");

assert.strictEqual(boardWho(inStudio), "Ana Ruiz, sold in the studio");
assert.strictEqual(boardWho(atMarket), "Walk-up customer, sold at Oak Cliff Market");
assert.strictEqual(boardWho(link), "Ana Ruiz, pay link");
assert.strictEqual(boardWho({ ...paid(link), deliveryMethod: "pickup" }), "Ana Ruiz, pay link, pickup");
assert.strictEqual(boardWho(website), "Maria Lopez, shipping");
assert.strictEqual(boardWho({ ...website, customerName: "" }), "No name, shipping");

assert.strictEqual(boardDelivery(atMarket), "The customer took it home");
assert.strictEqual(boardDelivery(paid(link)), "Not chosen yet");
assert.strictEqual(boardDelivery({ ...paid(link), deliveryMethod: "pickup" }), "Pickup at the studio");
assert.strictEqual(boardDelivery(website), "Shipping to 1 Main St, Austin, TX 78701");
assert.strictEqual(boardDelivery({ ...website, shippingAddress: "" }), "Shipping");

const step = (order: any) => boardNextStep(order)?.label ?? null;
assert.strictEqual(step(link), null, "nothing to do until the link is paid");
assert.strictEqual(step(deposit), null);
assert.strictEqual(step({ ...link, status: "On hold" }), "Take off hold", "a held order keeps its way back");
assert.strictEqual(step({ ...paid(link), status: "On hold" }), "Take off hold", "and a bag that is made waits too");
assert.strictEqual(step({ ...paid(deposit), status: "On hold" }), "Back to crocheting", "a bag still to make goes back to the hook");
assert.strictEqual(step(paid(link)), "Mark shipped", "a bag from the shop is already made");
assert.strictEqual(step({ ...paid(link), deliveryMethod: "pickup" }), "Ready for pickup");
assert.strictEqual(step(paid(deposit)), "Start crocheting", "a deposit is for a bag still to make");
assert.strictEqual(step(paid(typedIn)), "Start crocheting", "nobody knows whether a piece typed in is made");
assert.strictEqual(step({ ...atMarket, status: "Paid In Full" }), "Start crocheting", "a sale put back to New is there because there is work to do");
assert.strictEqual(step({ ...paid(link), status: "Pickup" }), "Mark picked up", "marked ready for pickup, so it will be picked up");
assert.strictEqual(step(website), "Mark shipped", "so is one bought on the website");
assert.deepStrictEqual(orderRowNextStep(paid(link)), { kind: "ship", label: "Ship order" });
assert.strictEqual(orderRowNextStep(link), null);

assert.deepStrictEqual(boardPreviousStep(atMarket), { label: "Move back to New", status: "Placed" }, "it was never on its way");
assert.deepStrictEqual(boardPreviousStep({ ...website, status: "Paid & Complete" }), { label: "Move back to Ready or shipped", status: "Shipped" });
assert.deepStrictEqual(boardPreviousStep({ ...paid(link), status: "Picked Up" }), { label: "Move back to Ready or shipped", status: "Pickup" });

const menu = (order: any) => orderMenuEntries(order).map((entry) => entry.action);
for (const action of ["tracking", "label", "copy-address", "picked-up"]) {
  assert.ok(!menu(atMarket).includes(action as any), `nothing to send for a bag the customer took home: ${action}`);
}
assert.ok(menu(atMarket).includes("invoice") && menu(atMarket).includes("edit"), "the rest of the menu stays");
assert.ok(menu(paid(link)).includes("label"), "a pay link's bag may still be sent");
assert.ok(menu({ ...atMarket, trackingNumber: "9400", status: "Shipped" }).includes("tracking"), "and so may a sale that was shipped after all");

for (const [query, found] of [["ella b", true], ["navy", true], ["oak cliff", true], ["walk-up customer", true], ["pos_order_1766", true], ["sam clutch", false], ["studio", false]] as const) {
  assert.strictEqual(matchesOrderSearch(atMarket, query, boardBagName(atMarket)), found, `searching "${query}"`);
}
assert.ok(matchesOrderSearch({ ...website, customerContact: "214 555 0100" }, "555", ""), "a phone number kept as the contact is found");

// ---- What needs attention today ----
const today = new Date(2026, 11, 9, 9);
assert.strictEqual(buildDueOrders([paid(link)], today)[0].isReadyMade, true, "a paid pay link for a bag from the shop is due like one from the shop");
assert.strictEqual(buildDueOrders([paid(deposit)], today)[0].isReadyMade, false);
assert.deepStrictEqual(buildDueOrders([atMarket, link, squareApp], today), [], "a finished sale and an unpaid link aren't due");
assert.strictEqual(buildOwedOrders([{ ...link, customerName: "Patron" }])[0].customerName, "No name");

// ---- Payments in words ----
const only = (order: any) => normalizeOrderPayments(order).payments[0];
assert.strictEqual(paymentInWords(atMarket, only(atMarket)), "Square", "one payment for the whole price needs no kind");
assert.strictEqual(paymentInWords(paid(link), only(paid(link))), "Square");
const inTwo = { total: 100, payments: [{ id: "a", amount: 40, date: "2026-12-01", method: "square", type: "deposit" }, { id: "b", amount: 60, date: "2026-12-05", method: "zelle", type: "balance" }] };
assert.strictEqual(paymentInWords(inTwo, inTwo.payments[0] as any), "Square, deposit");
assert.strictEqual(paymentInWords(inTwo, inTwo.payments[1] as any), "Zelle, balance");
assert.strictEqual(paymentInWords({ total: 100, payments: [inTwo.payments[0]] }, inTwo.payments[0] as any), "Square, deposit", "part of the price stays a deposit");
assert.strictEqual(paymentInWords(inTwo, { ...inTwo.payments[0], method: "card_in_person", type: "other" } as any), "Card in person");
assert.strictEqual(paymentPurpose(atMarket, only(atMarket)), "full payment");
assert.strictEqual(paymentPurpose(inTwo, inTwo.payments[1] as any), "balance");
assert.strictEqual(paymentNote(only(atMarket)), "", "the mark left by an old import is no note");
assert.strictEqual(paymentNote(only(paid(link))), "Square Payment Link");

// ---- "Edit order" and "Order details" ----
assert.deepStrictEqual(orderEditStart(atMarket), { customerName: "", delivery: "", address: "", bag: "Ella B - Beige, 2 × Chelsea - Navy", yarn: "", premiumYarn: false }, "nothing is made up for a register sale");
assert.deepStrictEqual(orderEditStart(wronglyEdited), orderEditStart(atMarket), "not even when it was made up before");
assert.deepStrictEqual(orderEditStart(website), { customerName: "Maria Lopez", delivery: "shipping", address: "1 Main St, Austin, TX 78701", bag: "Sam Clutch", yarn: "Dark Green", premiumYarn: false });
const forPickup = { ...website, deliveryMethod: "pickup", shippingAddress: "Dallas Studio Pickup (75219)" };
assert.deepStrictEqual([orderEditStart(forPickup).delivery, orderEditStart(forPickup).address], ["pickup", ""], "the studio isn't an address to send a bag to");
for (const shippingAddress of ["Dallas Studio (75219)", "Local pickup"]) assert.strictEqual(orderEditStart({ ...forPickup, shippingAddress }).address, "", `nor is "${shippingAddress}", as other orders have it`);
assert.strictEqual(orderDelivery({ ...forPickup, ...deliveryToSave("shipping", orderEditStart(forPickup).address) }), "shipping", "so an order for pickup can be sent after all");
assert.strictEqual(orderEditStart({ ...website, deliveryMethod: "" , shippingAddress: "" }).delivery, "shipping", "a website order without a choice ships, as before");
assert.strictEqual(orderEditStart({ ...website, yarnColorName: "premium Beige yarn" }).premiumYarn, true);
assert.strictEqual(orderEditStart({ itemizedBreakdown: { styleName: "Chelsea", yarnColorName: "Navy" } }).bag, "Chelsea");
assert.strictEqual(orderEditStart({ itemizedBreakdown: { styleName: "Chelsea", yarnColorName: "Navy" } }).yarn, "Navy");
assert.strictEqual(orderEditStart({}).bag, "", "an order that doesn't say stays empty");

const words = { shipping: "Free shipping", pickup: "Dallas studio pickup (75219)" };
const choices = (order: any) => deliveryChoices(order, words).map((choice) => [choice.value, choice.label]);
assert.deepStrictEqual(choices(website), [["shipping", "Free shipping"], ["pickup", "Dallas studio pickup (75219)"]]);
assert.deepStrictEqual(choices(atMarket)[0], ["", "Customer took it home"]);
assert.deepStrictEqual(choices(wronglyEdited)[0], ["", "Customer took it home"], "so a sale that was saved as shipping can be put right");
assert.deepStrictEqual(choices(paid(link))[0], ["", "Not chosen yet"]);
assert.strictEqual(choices(atMarket).length, 3, "it can still be shipped or picked up");
assert.deepStrictEqual(deliveryToSave("shipping", " 1 Main St "), { deliveryMethod: "shipping", shippingAddress: "1 Main St" });
assert.deepStrictEqual(deliveryToSave("pickup", ""), { deliveryMethod: "pickup", shippingAddress: "Dallas Studio Pickup (75219)" });
assert.deepStrictEqual(deliveryToSave("pickup", "1 Main St"), { deliveryMethod: "pickup", shippingAddress: "1 Main St" }, "the customer's address stays on file, in case it is shipped after all");
assert.deepStrictEqual(deliveryToSave("", "1 Main St"), { deliveryMethod: "", shippingAddress: "" }, "a bag that isn't sent has no address left on it");

const untouched = (order: any) => {
  const { bag, yarn, premiumYarn } = orderEditStart(order);
  return { bag, yarn, premiumYarn };
};
assert.deepStrictEqual(bagToSave(atMarket, untouched(atMarket)), {}, "saving an email address leaves the bags alone");
const shortNamed = { ...website, bagName: "Sam Clutch - Dark Green" };
assert.deepStrictEqual(bagToSave(shortNamed, untouched(shortNamed)), {}, "and doesn't shorten a longer name");
assert.deepStrictEqual(bagToSave(website, { ...untouched(website), bag: "Chelsea " }), { recipeName: "Chelsea", bagName: "Chelsea" });
assert.deepStrictEqual(bagToSave(website, { ...untouched(website), bag: " " }), {}, "a bag can't be emptied");
assert.deepStrictEqual(bagToSave(website, { ...untouched(website), yarn: "Navy" }), { yarnColorName: "Navy", selectedColor: "Navy" });
assert.deepStrictEqual(bagToSave(website, { ...untouched(website), premiumYarn: true }), { yarnColorName: "premium Dark Green yarn", selectedColor: "premium Dark Green yarn" });
assert.deepStrictEqual(bagToSave(website, { ...untouched(website), yarn: "", premiumYarn: true }), { yarnColorName: "premium yarn", selectedColor: "premium yarn" }, "no colour is made up");
assert.deepStrictEqual(bagToSave(website, { ...untouched(website), yarn: "" }), { yarnColorName: "", selectedColor: "" }, "a colour can be taken off");

const nothing = { recipeName: "", bagName: "" };
const noColour = { yarnColorName: "", selectedColor: "" };
assert.deepStrictEqual(bagToSave(wronglyEdited, untouched(wronglyEdited)), { ...nothing, ...noColour }, "what the edit box made up leaves with the next save");
assert.deepStrictEqual(bagToSave(wronglyEdited, { ...untouched(wronglyEdited), bag: "Ella B" }), { recipeName: "Ella B", bagName: "Ella B", ...noColour });
assert.deepStrictEqual(bagToSave(wronglyEdited, { ...untouched(wronglyEdited), yarn: "Beige" }), { ...nothing, yarnColorName: "Beige", selectedColor: "Beige" });
assert.strictEqual(boardBagName({ ...wronglyEdited, ...bagToSave(wronglyEdited, { ...untouched(wronglyEdited), yarn: "Beige" }) }), "Ella B - Beige, 2 × Chelsea - Navy", "so a colour typed later isn't put on a bag nobody sold");

assert.deepStrictEqual(colourToSave(website, " Navy "), { yarnColorName: "Navy", selectedColor: "Navy" });
assert.deepStrictEqual(colourToSave(website, "Dark Green"), {});
assert.deepStrictEqual(colourToSave({ ...website, isPremiumYarn: true }, "Dark Green"), {});
assert.deepStrictEqual(colourToSave({ ...website, yarnColorName: "premium Beige yarn" }, "Navy"), { yarnColorName: "Navy", selectedColor: "Navy" }, "without a box for premium yarn, what was typed is what is saved");
assert.deepStrictEqual(colourToSave(wronglyEdited, ""), { ...nothing, ...noColour });
assert.strictEqual(yarnInWords("Beige yarn", false), "Beige yarn", "what was typed stays");
assert.strictEqual(yarnInWords("premium Beige yarn", true), "premium Beige yarn", "premium is said once");
assert.strictEqual(yarnInWords("premium Beige yarn", false), "Beige", "and not at all once its box is cleared");

assert.deepStrictEqual(nameToSave(atMarket, " "), {}, "a walk-up customer needs no name, and keeps the one on file");
assert.deepStrictEqual(nameToSave(atMarket, " Ana Ruiz "), { customerName: "Ana Ruiz" });
assert.deepStrictEqual(nameToSave(inStudio, ""), { customerName: "" }, "a name on a sale in person can be taken off");
assert.strictEqual(nameToSave(website, ""), null, "an order to send needs a name");
assert.deepStrictEqual(nameToSave({ ...link, customerName: "Patron" }, ""), {}, "one that never had a name can be saved without it");

// ---- The reports ----
assert.strictEqual(orderChannel(atMarket), "In person");
assert.strictEqual(orderChannel(inStudio), "In person");
assert.strictEqual(orderChannel(squareApp), "In person");
assert.strictEqual(orderChannel(paid(thereAtMarket)), "In person");
assert.strictEqual(orderChannel(paid(link)), "Ready-made online");
assert.strictEqual(orderChannel(paid(deposit)), "Custom orders");
assert.strictEqual(orderChannel(paid(typedIn)), "Custom orders");
assert.strictEqual(orderChannel(squareBill), "Custom orders");

assert.strictEqual(customerKey(atMarket), "", "walk-up customers aren't one returning customer");
assert.strictEqual(customerKey({ customerName: "Patron" }), "");
assert.strictEqual(customerKey({ customerName: "Guest Martinez" }), "name:guest martinez");
assert.deepStrictEqual(buildCustomers([atMarket, squareApp]), []);
const cameBack = { ...inStudio, id: "pos_order_later", orderId: "pos_order_later", customerName: "Walk-up Patron", createdAt: "2026-12-08T18:00:00.000Z" };
assert.deepStrictEqual(buildCustomers([inStudio, cameBack]).map((customer) => [customer.name, customer.orders]), [["Ana Ruiz", 2]], "a later sale without a name doesn't take theirs away");

const december = (orders: any[]) => buildMonthReport(orders, "2026-12");
const oneSale = december([atMarket]);
assert.deepStrictEqual(oneSale.topBags.map((bag) => [bag.name, bag.count, bag.value]), [["Chelsea", 2, 280], ["Ella B", 1, 95]], "each bag of a sale is counted");
assert.deepStrictEqual(december([paid({ ...link, items: [linked("bag_chelsea", "Chelsea - Navy", 140, 2)], totalAmount: 280 })]).topBags, [{ name: "Chelsea", count: 2, value: 280 }], "two of one bag are two bags");
assert.strictEqual(oneSale.rows[0].customer, "Walk-up customer");
assert.strictEqual(oneSale.rows[0].bag, "Ella B - Beige, 2 × Chelsea - Navy");
assert.strictEqual(oneSale.rows[0].type, "full payment");
const withoutPrices = { ...atMarket, items: [sold("a", "Ella B - Beige", 0), sold("b", "Chelsea - Navy", 0, 2)], totalAmount: 300 };
assert.deepStrictEqual(december([withoutPrices]).topBags.map((bag) => [bag.name, bag.value]), [["Chelsea", 200], ["Ella B", 100]], "without prices, each bag gets the same share");
assert.strictEqual(december([{ ...website, payments: [{ id: "a", amount: 80, date: "2026-12-06T18:00:00.000Z", method: "card_in_person", type: "balance" }] }]).rows[0].method, "Card in person");
const withUnpaid = december([atMarket, link]);
assert.strictEqual(withUnpaid.ordersPlaced, 1, "a pay link nobody paid isn't an order placed");
assert.strictEqual(withUnpaid.orderValue, 375);
assert.strictEqual(withUnpaid.newCustomers, 0);

const places = summarizeSalesByPlace([atMarket, link, thereAtMarket, paid(link)]);
assert.deepStrictEqual([places.markets.revenue, places.online.revenue, places.online.bags], [375, 95, 1], "nor is it a sale on the markets page");

// ---- The books ----
assert.deepStrictEqual(
  saleInBooks(atMarket),
  { category: "market", type: "market_sale", eventName: "Oak Cliff Market", customerName: "", who: "Walk-up customer", description: "Register sale (Square app)", notes: "Customer: Walk-up customer, order #pos_order_1766000000000" }
);
assert.deepStrictEqual(
  saleInBooks(inStudio),
  { category: "sale", type: "studio_sale", eventName: "Sold in the studio", customerName: "Ana Ruiz", who: "Ana Ruiz", description: "Register sale (Square app)", notes: "Customer: Ana Ruiz (ana@example.com), order #pos_order_1766000000001" }
);
assert.strictEqual(saleInBooks({ ...atMarket, marketName: "" }).eventName, "Sold at a market");
assert.strictEqual(saleInBooks({ ...atMarket, tenderType: "SQUARE_CARD" }).description, "Register sale (card)");
assert.strictEqual(saleInBooks({ ...atMarket, tenderType: "CASH" }).description, "Register sale (cash)");
assert.strictEqual(saleInBooks({ ...atMarket, tenderType: "" }).description, "Register sale", "how it was paid isn't guessed");
assert.strictEqual(saleInBooks(paid(thereAtMarket)).description, "Register sale (pay link)", "the customer's name has a place of its own");
assert.strictEqual(saleInBooks(paid(link)).eventName, "Pay link", "nobody said it was shipped");
assert.strictEqual(saleInBooks(squareBill).eventName, "Paid in Square");
assert.strictEqual(saleInBooks(squareApp).eventName, "Sold in person");
assert.strictEqual(saleInBooks(website).eventName, "Shipping order", "it isn't said to be on its way before it is");
assert.strictEqual(saleInBooks({ ...website, deliveryMethod: "pickup" }).eventName, "Pickup order");
assert.strictEqual(saleInBooks({ ...website, variationName: "Mini" }).description, "Mini", "what the bag's name says already isn't said again");
assert.strictEqual(saleInBooks({ ...website, bagName: "Chelsea Mini", variationName: "Mini", yarnColorName: "" }).description, "");
assert.strictEqual(saleInBooks({ ...website, recipeName: "Ella B", variationName: "Mini", yarnColorName: "Red", items: [sold("bag_1", "Ella B", 90)] }).description, "Mini");
assert.strictEqual(saleInBooks({ ...link, customerName: "Patron", customer: { name: "Patron" } }).customerName, "", "a pay link's customer is a name, never a whole record");
const takenThere = saleInBooks(paid({ ...deposit, inPerson: true, marketId: "mkt_1", marketName: "Oak Cliff Market" }));
assert.deepStrictEqual([takenThere.eventName, takenThere.description], ["Oak Cliff Market", "Custom order deposit (pay link)"]);

const kindOf = (order: any) => [saleInBooks(order).category, entryKind(saleInBooks(order))];
assert.deepStrictEqual(kindOf(atMarket), ["market", "Market sale"]);
assert.deepStrictEqual(kindOf(paid(thereAtMarket)), ["market", "Market sale"]);
assert.deepStrictEqual(kindOf(inStudio), ["sale", "Studio sale"], "a sale in the studio isn't listed under Markets");
assert.deepStrictEqual(kindOf(paid(thereInStudio)), ["sale", "Studio sale"]);
assert.deepStrictEqual(kindOf(squareApp), ["sale", "Sale"], "nobody said where this one was sold");
assert.deepStrictEqual(kindOf(paid(link)), ["sale", "Sale"]);
assert.deepStrictEqual(kindOf(website), ["sale", "Sale"]);
const kind = (category: string, type: string) => entryKind({ category, type });
assert.strictEqual(kind("sale", "sale"), "Sale");
assert.strictEqual(kind("market", "market_fee"), "Market fee");
assert.strictEqual(kind("market", "market"), "Market sale");
assert.strictEqual(kind("donation", "charitable_donation"), "Donation");
assert.strictEqual(kind("cogs", "production_cogs"), "Bag cost");
assert.strictEqual(kind("expense", "expense"), "Expense");
assert.strictEqual(kind("cogs", "Wholesale yarn"), "Materials", "what an entry counts as is what it's called");
assert.strictEqual(kind("cogs", "cogs"), "Materials", "yarn that was bought isn't what one bag took");
assert.strictEqual(kind("", ""), "Entry");

assert.strictEqual(itemInBooks(atMarket), "Ella B - Beige, 2 × Chelsea - Navy");
assert.strictEqual(itemInBooks(paid(link)), "Ella B - Beige", "a pay link's bags have names");
assert.strictEqual(itemInBooks(wronglyEdited), "Ella B - Beige, 2 × Chelsea - Navy");
assert.strictEqual(itemInBooks(website), "Sam Clutch - Dark Green");
assert.strictEqual(itemInBooks({ ...website, bagName: "Sam Clutch - Dark Green" }), "Sam Clutch - Dark Green", "the colour is said once");
assert.strictEqual(itemInBooks({ recipeId: "r1787629928760", model: "r1787629928760", yarnColorName: "Red" }, "Chelsea"), "Chelsea - Red", "an older order's recipe code is looked up");
assert.strictEqual(itemInBooks({ ...website, bagName: "Chelsea", recipeName: "Sam Clutch" }, "Ella B"), "Chelsea - Dark Green");
assert.strictEqual(itemInBooks({ items: [sold("bag_1", "Chelsea - Red", 140)], recipeId: "Chelsea - Red", yarnColorName: "Donation" }, "Sam Clutch"), "Chelsea - Red", "a guess never hides the list");
assert.strictEqual(itemInBooks({}), "Custom bag");

const oneOfEach = { ...atMarket, items: [sold("piece_1", "Belgrave 25", 400, 2, { material: "leather" }), sold("bag_ella", "Ella B - Beige", 95)] };
assert.deepStrictEqual(bagsInCost(oneOfEach, "leather"), { name: "2 × Belgrave 25", quantity: 2 }, "each cost names the bags it is for");
assert.deepStrictEqual(bagsInCost(oneOfEach, "crochet"), { name: "Ella B - Beige", quantity: 1 });
assert.deepStrictEqual(bagsInCost(oneOfEach, "all"), { name: "2 × Belgrave 25, Ella B - Beige", quantity: 3 });
assert.deepStrictEqual(bagsInCost(website, "crochet"), { name: "Sam Clutch - Dark Green", quantity: 1 });
assert.deepStrictEqual(bagsInCost({ ...atMarket, bagName: "Chelsea - Red" }, "crochet"), { name: "Chelsea - Red", quantity: 3 }, "a name typed in by hand comes before the list");
assert.deepStrictEqual(bagsInCost({ material: "leather", bagName: "Belgrave 31" }, "leather"), { name: "Belgrave 31", quantity: 1 });
assert.deepStrictEqual(bagsInCost({ recipeId: "r1787629928760" }, "crochet", "Chelsea"), { name: "Chelsea", quantity: 1 });

for (const status of ["Paid & Complete", "Paid In Full", "Shipped", "Pickup", "Picked Up", "Delivered", "Completed"]) {
  assert.ok(countsMaterials({ status }), `materials are counted for an order that is "${status}"`);
}
for (const status of ["Placed", "Crocheting", "Delayed", ""]) assert.ok(!countsMaterials({ status }), `not yet for "${status}"`);

const recipes = [{ name: "Sam Clutch", totalCOGS: 18 }, { name: "Chelsea", totalCOGS: 30 }];
assert.strictEqual(materialsCost(atMarket, recipes).cost, 80, "each bag by its own recipe, or the usual cost of that bag: 20 + 2 × 30");
const sizes = [{ name: "Chelsea Double", totalCOGS: 60 }, { name: "Chelsea", totalCOGS: 30 }, { name: "Chelsea Mini", totalCOGS: 15 }];
assert.strictEqual(materialsCost({ items: [sold("mini", "Chelsea Mini - Red", 90)], totalAmount: 90 }, sizes).cost, 15, "the recipe that fits best, not the first that looks like it");
assert.strictEqual(materialsCost({ recipeName: "Chelsea", total: 140 }, sizes).cost, 30);
assert.strictEqual(materialsCost({ recipeName: "Double", total: 200 }, sizes).cost, 60, "a shorter name still finds its recipe");
assert.strictEqual(materialsCost(atMarket, []).cost, 76.2, "20 + 2 × 28.10");
assert.strictEqual(materialsCost(paid(typedIn), recipes).cost, 5, "a piece nobody knows is a quarter of its price");
assert.strictEqual(materialsCost(paid(deposit), recipes).cost, 15, "a deposit carries its share, not the whole bag");
assert.strictEqual(materialsCost({ ...atMarket, items: [sold("piece_1", "Belgrave 25", 400, 1, { material: "leather" }), sold("bag_ella", "Ella B - Beige", 95)], totalAmount: 495 }, []).cost, 20, "the leather bag's cost is typed in, not estimated");
assert.strictEqual(materialsCost({ ...atMarket, actualMaterialsCost: 12.5 }, recipes).cost, 12.5, "a cost typed on the order stands");
assert.strictEqual(materialsCost({ ...atMarket, actualMaterialsCost: 0 }, recipes).cost, 0, "even when it is nothing");
assert.strictEqual(materialsCost({ ...atMarket, totalCOGS: 31 }, recipes).cost, 31, "so does one that was recorded");
assert.strictEqual(materialsCost({ material: "leather", bagName: "Sam Clutch in leather", total: 300 }, recipes).cost, 0, "a yarn recipe says nothing about a leather bag");
assert.strictEqual(materialsCost({ ...atMarket, items: [sold("piece_1", "Belgrave 25", 300, 1, { material: "leather" }), sold("b", "", 100)], totalAmount: 400 }, []).cost, 25, "and only the yarn bag's part of a sale is estimated");
assert.strictEqual(materialsCost({ ...atMarket, items: [sold("a", "Tote", 100)], totalAmount: 80 }, []).cost, 20, "a quarter of what was paid, after the discount");
assert.strictEqual(materialsCost({ ...atMarket, items: [sold("a", "Chelsea", 140, 3)], totalAmount: 420 }, []).cost, 84.3, "in whole cents");
assert.strictEqual(materialsCost(website, recipes).cost, 18, "website orders cost what they did");
assert.strictEqual(materialsCost({ ...website, recipeName: "Mystery", total: 100 }, recipes).cost, 25);
assert.strictEqual(materialsCost({ ...website, recipeName: "Mystery", total: 100 }, [{ totalCOGS: 99 }]).cost, 25, "a recipe without a name fits no bag");
assert.strictEqual(materialsCost(squareApp, recipes).cost, 11.25, "a sale that doesn't say what was sold isn't the first recipe on the list");
assert.match(materialsCost(atMarket, []).breakdown, /^Ella B: .*; 2 × Chelsea: /);

// ---- The invoice ----
const bill = buildPrintableOrderInvoiceData;
const list = (order: any) => bill(order).items.map((item) => [item.name, item.quantity, item.amount]);
assert.deepStrictEqual(list(atMarket), [["Ella B - Beige", 1, 95], ["Chelsea - Navy", 2, 280]]);
assert.strictEqual(bill(atMarket).adjustment, null);
assert.deepStrictEqual(bill({ ...atMarket, totalAmount: 360 }).adjustment, { name: "Discount", amount: -15 }, "the lines add up to what was paid");
assert.deepStrictEqual(bill({ ...atMarket, totalAmount: 400 }).adjustment, { name: "Price adjustment", amount: 25 });
assert.deepStrictEqual(list({ ...atMarket, totalAmount: 360 }), list(atMarket));
assert.deepStrictEqual(list(paid(deposit)), [["Deposit: Chelsea - Navy", 1, 60]], "a deposit is not a cheaper bag");
assert.strictEqual(bill(paid(deposit)).adjustment, null);
assert.deepStrictEqual(list(paid(link)), [["Ella B - Beige", 1, 95]]);
assert.deepStrictEqual(list({ ...link, bagName: "Ella B - Mocha" }), [["Ella B - Mocha", 1, 95]], "a name put right by hand");
assert.deepStrictEqual(list(wronglyEdited), list(atMarket));
assert.deepStrictEqual(list({ ...atMarket, items: [sold("a", "Ella B - Beige", 0), sold("b", "Chelsea - Navy", 0)], totalAmount: 235 }), [["Ella B - Beige, Chelsea - Navy", 1, 235]], "older sales without prices show one amount");
assert.ok(bill(atMarket).items.every((item) => !item.details), "no colour or finish is made up");
assert.deepStrictEqual(bill(atMarket).addOns, []);
assert.strictEqual(bill(atMarket).customerName, "Customer");
assert.strictEqual(bill(inStudio).customerName, "Ana Ruiz");

assert.strictEqual(bill(atMarket).deliveryMethodLabel, "Bought at Oak Cliff Market");
assert.strictEqual(bill(inStudio).deliveryMethodLabel, "Bought at our Dallas studio");
assert.strictEqual(bill(squareApp).deliveryMethodLabel, "Bought in person");
assert.strictEqual(bill(atMarket).shippingAddress, "");
assert.strictEqual(bill(atMarket).shippingRow, false, "nothing was shipped, free or not");
assert.ok(!/ship|pickup/i.test(bill(atMarket).footer), "and nothing is promised");
assert.strictEqual(bill(paid(link)).deliveryMethodLabel, "We’ll be in touch about pickup or shipping.");
assert.strictEqual(bill(paid(deposit)).deliveryMethodLabel, "When it’s finished, we’ll be in touch about pickup or shipping.");
assert.strictEqual(bill(paid(link)).shippingRow, false);
assert.ok(!/3–5 business days/.test(bill(paid(link)).footer));
assert.strictEqual(bill({ ...paid(link), deliveryMethod: "shipping" }).shippingRow, true, "once shipping is chosen it reads like any other order");
assert.strictEqual(bill(website).deliveryMethodLabel, "Free Insured Shipping — $0.00");
assert.strictEqual(bill(website).shippingRow, true);
assert.strictEqual(bill(website).shippingAddress, "1 Main St, Austin, TX 78701");
assert.strictEqual(bill({ ...website, deliveryMethod: "pickup" }).deliveryMethodLabel, "Dallas Studio Pickup (75219) — $0.00");
assert.match(bill(website).footer, /3–5 business days/);
assert.deepStrictEqual(bill(website).items.map((item) => [item.name, item.details, item.amount]), [["Sam Clutch", "Colorway: Dark Green", 80]], "a website invoice reads as before");

assert.deepStrictEqual(bill(atMarket).payments.map((payment) => [payment.words, payment.note]), [["Square", undefined]]);
assert.deepStrictEqual(bill(inTwo).payments.map((payment) => payment.words), ["Square, deposit", "Zelle, balance"]);

assert.strictEqual(bill(atMarket).giftBags, "Ella B - Beige, 2 × Chelsea - Navy", "the gift slip names every bag");
assert.strictEqual(bill(atMarket).madeBy, "Crocheted by hand in Dallas, Texas. hookandchain.co");
assert.strictEqual(bill({ ...atMarket, items: [sold("piece_1", "Belgrave 25", 400, 1, { material: "leather" })] }).madeBy, "Handmade in Dallas, Texas. hookandchain.co", "a leather bag isn't crocheted");

const pdf = (order: any) => new TextDecoder("latin1").decode(generateOrderInvoicePdfBytes(order));
const market = pdf({ ...atMarket, customerName: "Begoña Peña" });
assert.ok(market.includes("(Customer: Bego\\361a Pe\\361a)"), "accented letters stay in the PDF");
assert.strictEqual(market.split("/Encoding /WinAnsiEncoding").length - 1, 2, "and both fonts know them");
assert.ok(market.includes("(2x Chelsea - Navy - $280.00)"));
assert.ok(market.includes("Bought at Oak Cliff Market"));
assert.ok(!/undefined|Shipping|migrated|Signature Colorway|Standard Studio Finish/.test(market));
assert.ok(pdf(paid(link)).includes("We\\222ll be in touch about pickup or shipping."), "so do curly quotes");
assert.ok(pdf({ ...atMarket, totalAmount: 360 }).includes("(Discount: -$15.00)"));
const stream = market.match(/\/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/)!;
assert.strictEqual(Number(stream[1]), stream[2].length, "the PDF says how long its page is");
assert.ok(pdf({ ...website, customerName: "Łucja 花 Ő" }).includes("Customer: Lucja"), "a letter the PDF can't draw falls back to its plain form");

// ---- Emails the studio can send ----
assert.ok(!emailFits("shipped", atMarket) && !emailFits("pickup", atMarket), "nothing is on its way or waiting for a bag that went home with the customer");
assert.ok(emailFits("thanks", atMarket) && emailFits("review", atMarket) && emailFits("confirmation", atMarket));
assert.ok(emailFits("shipped", website) && !emailFits("pickup", website));
assert.ok(!emailFits("shipped", { ...website, deliveryMethod: "pickup" }) && emailFits("pickup", { ...website, deliveryMethod: "pickup" }));
assert.ok(emailFits("shipped", paid(link)) && emailFits("pickup", paid(link)), "a pay link's bag may go either way");

// ---- Reviews ----
const later = new Date("2026-12-20T18:00:00.000Z");
const [reminder] = buildReviewReminders([{ ...inStudio, activityLog: [{ action: "status_change", newValue: "Paid & Complete", timestamp: "2026-12-09T18:00:00.000Z" }] }], new Set(), later);
assert.strictEqual(reminder.finishedHow, "bought");
assert.strictEqual(reminder.daysSince, 15, "counted from the day of the sale");
assert.strictEqual(reminder.bagName, "Ella B - Beige, 2 × Chelsea - Navy");
assert.strictEqual(buildReviewReminders([{ ...inStudio, customerName: "Walk-up Patron" }], new Set(), later)[0].customerName, "Walk-up customer");
const [request] = buildReviewRequests([inStudio], new Set());
assert.strictEqual(request.bags[0].finishedHow, "bought");
assert.strictEqual(buildReviewRequests([{ ...inStudio, customerName: "Walk-up Patron" }], new Set())[0].name, "Walk-up customer");
const [regular] = buildReviewRequests([cameBack, inStudio], new Set());
assert.deepStrictEqual([regular.name, regular.bags.length], ["Ana Ruiz", 2], "the name comes from the sale that has one");
assert.strictEqual(buildReviewRequests([{ ...squareApp, customerEmail: "lee@example.com" }], new Set())[0].bags[0].bagName, "bag", "asking about a bag nobody named");

// ---- The address label ----
assert.strictEqual(buildShippingLabelData(paid(link)).itemSummary, "Ella B - Beige");
assert.strictEqual(buildShippingLabelData({ ...paid(link), yarnColorName: "As Sold at Market" }).itemSummary, "Ella B - Beige", "no stand-in is printed as its colour");
assert.strictEqual(buildShippingLabelData({ ...link, customerName: "Patron" }).toName, "", "a label needs a real name");
assert.ok(buildShippingLabelData({ ...link, customerName: "Patron" }).warnings.some((warning) => /name/.test(warning)));

// "Work on it again" puts a finished order back under Crocheting.
for (const order of [atMarket, inStudio, paid(thereAtMarket, "Paid & Complete"), squareApp]) {
  assert.strictEqual(canWorkOnAgain(order), false, `${order.id}: the customer has the bag`);
}
assert.strictEqual(canWorkOnAgain({ ...website, status: "Paid & Complete" }), true);
assert.strictEqual(canWorkOnAgain({ ...paid(link), status: "Picked Up" }), true);
assert.strictEqual(canWorkOnAgain(website), false, "it is in Orders already");

// ---- How a bag gets to the customer, and the customer's own page ----
assert.strictEqual(orderDelivery(atMarket), "in-person");
assert.strictEqual(orderDelivery(paid(link)), "", "nobody asked yet");
assert.strictEqual(orderDelivery({ ...paid(link), status: "Pickup" }), "pickup");
assert.strictEqual(orderDelivery(website), "shipping");
assert.strictEqual(orderDelivery({ ...website, deliveryMethod: "", shippingAddress: "" }), "shipping", "a website order ships unless it is picked up");
assert.strictEqual(orderDelivery({ ...website, deliveryMethod: "pickup" }), "pickup");

const page = (deliveryMethod: string, status: string, more = {}) => describeOrderProgress({ status, deliveryMethod, isMadeToOrder: false, placedAt: "2026-12-05T18:00:00.000Z", ...more }, "Ella B - Beige");
const home = page("in-person", "Paid & Complete");
assert.deepStrictEqual([home.headline, home.detail, home.steps, home.expectedDate], ["Thank you, it’s yours", "We hope you love it.", [], null], "there is nothing to follow for a bag they have");
const waiting = page("", "Paid In Full");
assert.strictEqual(waiting.headline, "Thank you, it’s yours");
assert.strictEqual(waiting.detail, "We’re getting your Ella B - Beige ready, and we’ll be in touch about pickup or shipping.");
assert.strictEqual(waiting.expectedDate, null, "no shipping date is promised");
assert.deepStrictEqual(waiting.steps.map((s) => s.label), ["Order received", "Getting it ready", "Ready for you", "Yours"]);
assert.strictEqual(page("", "Paid & Complete").headline, "It’s yours");
assert.strictEqual(page("", "Paid In Full", { isMadeToOrder: true }).detail, "We’ll start crocheting your Ella B - Beige soon.");
assert.ok(page("", "Paid In Full", { isMadeToOrder: true }).expectedDate, "a bag that is made to order says when it's ready, however it gets there");
assert.deepStrictEqual(page("shipping", "Paid In Full").steps.map((s) => s.label), ["Order received", "Getting it ready", "On its way", "Delivered"], "a website order reads as before");

// A pay link can hold several bags.
const several = { several: true };
assert.deepStrictEqual([page("in-person", "Paid & Complete", several).headline, page("in-person", "Paid & Complete", several).detail], ["Thank you, they’re yours", "We hope you love them."]);
assert.strictEqual(page("", "Paid In Full", several).detail, "We’re getting your bags ready, and we’ll be in touch about pickup or shipping.");
assert.deepStrictEqual([page("shipping", "Crocheting", several).headline, page("shipping", "Crocheting", several).detail], ["We’re getting them ready", "Your bags are being packed."]);
assert.strictEqual(page("pickup", "Pickup", several).detail, "Your bags are ready at our Dallas studio.");
assert.strictEqual(page("shipping", "Shipped", several).detail, "Your bags have shipped.");
assert.strictEqual(page("shipping", "Shipped", { ...several, hasTracking: true }).detail, "Your bags have shipped. Follow them with the tracking link below.");
assert.strictEqual(page("", "Paid & Complete", several).headline, "They’re yours");
assert.strictEqual(page("shipping", "Paid & Complete", several).detail, "We hope you love them.");
assert.strictEqual(page("", "Crocheting", { ...several, isMadeToOrder: true }).detail, "Your bags are on the hook in our Dallas studio.");
assert.strictEqual(page("shipping", "Shipped", { hasTracking: true }).detail, "Your bag has shipped. Follow it with the tracking link below.");
assert.strictEqual(page("shipping", "Crocheting").detail, "Your Ella B - Beige is being packed.");

// Nothing is promised, or thanked for, before a pay link is paid.
const unpaid = page("", "Pending_Payment");
assert.deepStrictEqual([unpaid.headline, unpaid.detail, unpaid.steps, unpaid.expectedDate, unpaid.stage], ["Waiting for your payment", "Once it’s paid, we’ll get your Ella B - Beige ready.", [], null, 0]);
assert.strictEqual(page("", "Pending_Payment", several).detail, "Once it’s paid, we’ll get your bags ready.");
assert.strictEqual(page("", "Pending_Payment", { isMadeToOrder: true }).detail, "Once it’s paid, we’ll start crocheting your Ella B - Beige.");

// How it gets to them, or where they bought it.
assert.deepStrictEqual(deliveryInWords("in-person", "Oak Cliff Market"), ["Bought", "At Oak Cliff Market"]);
assert.deepStrictEqual(deliveryInWords("in-person", "our Dallas studio"), ["Bought", "At our Dallas studio"]);
assert.deepStrictEqual(deliveryInWords("in-person", ""), ["Bought", "In person"], "nobody said where");
assert.deepStrictEqual(deliveryInWords("pickup", ""), ["Delivery", "Pickup at our Dallas studio (75219)"]);
assert.deepStrictEqual(deliveryInWords("shipping", ""), ["Delivery", "Free shipping"]);
assert.deepStrictEqual(deliveryInWords("", ""), ["Delivery", "Pickup or shipping, not chosen yet"]);

console.log("Register orders: checks passed");

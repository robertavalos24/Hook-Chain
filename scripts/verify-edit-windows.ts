/**
 * What the studio's edit windows save. A window can stay open while a bag is sold at the register or an order moves
 * on from the phone, so each one sends only the boxes that were changed: what it opened with is an older copy, and
 * must not go back over the newer one.
 *
 * Run: npm run test:edit-windows
 */
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { bagChanges, bagForm, supplyChanges, supplyForm } from "../src/lib/bagEdit";
import {
  contactToSave, detailsAfterUpdate, detailsToSave, orderDetailsStart, orderEditForm, orderEditToSave, priceNeedsReason, type OrderEditForm
} from "../src/lib/orderEdit";
import { emailOnOrder } from "../src/lib/orderStatusEmail";
import { useNewId } from "../src/lib/useNewId";
import { EditMaterialModal } from "../src/components/EditMaterialModal";
import { EditReadyMadeBagModal } from "../src/components/EditReadyMadeBagModal";
import { EditOrderModal, RecordPaymentModal, SendBalanceLinkModal } from "../src/components/OrderPaymentActions";
import { buildPrintableOrderInvoiceData } from "../src/components/PrintableOrderInvoiceModal";
import { ShippingLabelModal } from "../src/components/ShippingLabelModal";

// ---------- "Edit bag" ----------

const bag = {
  id: "navy", name: "Chelsea - Navy", stock: 3, Current_Stock: 3, retailPrice: 90, price: 90, status: "Available", isProductionReady: true, isDraft: false,
  photoUrl: "https://example.com/navy.jpg", notes: "Soft yarn", measurements: { width: "10", height: "6" }, dimensions: "10″ wide, 6″ tall"
};
const editBag = (typed: Partial<ReturnType<typeof bagForm>>, of: any = bag) => bagChanges(of, { ...bagForm(of), ...typed });

assert.deepEqual(editBag({}), {}, "a bag that nobody changed is not saved");
for (const odd of [{ id: "x", name: "Tote" }, { ...bag, stock: "2", retailPrice: "90", isDraft: true }, { ...bag, dimensions: "About a foot wide", measurements: null }]) {
  assert.deepEqual(editBag({}, odd), {}, "nor is an older record");
}
assert.deepEqual(editBag({ name: " Chelsea - Blue " }), { name: "Chelsea - Blue" });
assert.deepEqual(editBag({ retailPrice: 95 }), { retailPrice: 95, price: 95 }, "a price is kept under both its names, and the count isn't sent along");
assert.deepEqual(editBag({ notes: "With a zipper" }), { notes: "With a zipper", description: "With a zipper" });
assert.deepEqual(editBag({ photoUrl: "https://example.com/new.jpg" }), { photoUrl: "https://example.com/new.jpg", imageUrl: "https://example.com/new.jpg" });
assert.deepEqual(editBag({ colorway: "Navy" }), { colorway: "Navy", color: "Navy" });
assert.deepEqual(editBag({ colorway: "" }, { ...bag, color: "Navy" }), { colorway: "", color: "" }, "a colour that was taken out stays out");
// A bag made with "Add a bag" has its colour in its description only. The window shows it, as the bag's page does.
const described = { id: "x", name: "Chelsea Double - Greenish-Blue", color: "", description: "Base Item: Chelsea Double\nColor/Yarn: Greenish-Blue\nAdditions: Gunmetal Hardware" };
assert.equal(bagForm(described).colorway, "Greenish-Blue", "a colour that only the description names is shown");
assert.equal(bagForm({ ...described, color: "Lime Green" }).colorway, "Lime Green", "a colour that was saved for the bag goes first");
assert.deepEqual(editBag({}, described), {}, "and showing it saves nothing");
assert.deepEqual(editBag({ colorway: "Lime Green" }, described), { colorway: "Lime Green", color: "Lime Green" });
assert.deepEqual(editBag({ baseModel: "Ella B" }), { baseModel: "Ella B" });
for (const [name, kept, shape] of [["Ella B - Floral", {}, "Ella B"], ["Chelsea Double - Black", { baseModel: "Chelsea" }, "Chelsea Double"]] as const) {
  assert.deepEqual(editBag({ name: "Evening bag" }, { id: "x", name, ...kept }), { name: "Evening bag", baseModel: shape }, "a shape that only the old name told is kept");
}
assert.deepEqual(editBag({ handleStyle: "Braided" }), { handleStyle: "Braided" });
assert.deepEqual(editBag({ width: "11" }), { measurements: { width: "11", height: "6", depth: "", handleDrop: "" }, dimensions: "11″ wide, 6″ tall" });
assert.deepEqual(editBag({ width: "", height: "" }), { measurements: { width: "", height: "", depth: "", handleDrop: "" }, dimensions: "" }, "a size that was taken out leaves the bag's page too");

// The count, and whether the shop shows the bag
assert.deepEqual(editBag({ stock: 0 }), { stock: 0, Current_Stock: 0, phasedOut: true, isPhasedOut: true, status: "Phased Out" });
assert.deepEqual(editBag({ stock: 5 }), { stock: 5, Current_Stock: 5, phasedOut: false, isPhasedOut: false, status: "Available" });
assert.deepEqual(editBag({ isDraft: true }), { isDraft: true, isProductionReady: false, isHidden: false, status: "Draft" }, "hiding a bag doesn't bring an old count back");
const hidden = { ...bag, isDraft: true, isProductionReady: false, status: "Draft" };
assert.equal(editBag({ stock: 0 }, hidden).status, "Draft", "a hidden bag stays hidden with another count");
assert.deepEqual(editBag({ isDraft: false }, hidden), { isDraft: false, isProductionReady: true, isHidden: false, status: "Available" });
assert.equal(editBag({ stock: 1 }, { ...bag, stock: 0, Current_Stock: 0, isDonated: true, status: "Donated" }).status, "Donated", "a bag that was given away stays given away");

// ---------- "Edit material" ----------

const yarn = { id: "y1", name: "Blue Yarn", category: "Yarn", unit: "skein", stock: 4, Current_Stock: 4, unitCost: 7, cost: 7, retailSurcharge: 5, hex: "#0000ff" };
const editYarn = (typed: Partial<ReturnType<typeof supplyForm>>, of: any = yarn) => supplyChanges(of, { ...supplyForm(of), ...typed });

assert.deepEqual(editYarn({}), {}, "a supply that nobody changed is not saved");
assert.deepEqual(editYarn({}, { id: "c1", name: "Brass clasp" }), {}, "and what an older record lacks isn't made up");
assert.deepEqual(editYarn({ name: " Navy Yarn " }), { name: "Navy Yarn" }, "another name doesn't bring an old count back");
assert.deepEqual(editYarn({ stock: 11 }), { stock: 11, Current_Stock: 11 }, "a count is kept under both its names");
assert.deepEqual(editYarn({ unitCost: 8.5 }), { unitCost: 8.5, cost: 8.5 });
assert.deepEqual(editYarn({ retailSurcharge: 12 }), { surcharge: 12, retailSurcharge: 12, premiumSurcharge: 12 }, "an extra charge is kept under all three names");
assert.deepEqual(editYarn({ category: "Hardware", unit: " " }), { category: "Hardware", unit: "pcs" });
assert.deepEqual(editYarn({ brand: " Lion ", link: " https://example.com ", hex: "#000080" }), { brand: "Lion", link: "https://example.com", hex: "#000080" });
assert.deepEqual(editYarn({ color: "" }, { ...yarn, color: "Navy" }), { color: "Blue Yarn" }, "a colour without a name goes by the supply's own");

// ---------- "Order details" ----------

const order = {
  id: "o1", customerName: "Ana Ruiz", customerEmail: "", customerPhone: "555 0100", customerContact: "555 0100", recipeName: "Chelsea", bagName: "Chelsea", yarnColorName: "Navy",
  deliveryMethod: "shipping", shippingAddress: "1 Elm St, Dallas, TX", notes: "Gift wrap", status: "Crocheting", total: 120, totalPrice: 120, totalAmount: 120, customPrice: 120, payments: []
};
const details = (typed: Partial<ReturnType<typeof orderDetailsStart>>, of: any = order) => detailsToSave(of, { ...orderDetailsStart(of), ...typed });
const saves = (typed: Partial<ReturnType<typeof orderDetailsStart>>, changes: object, why?: string, of: any = order) => assert.deepEqual(details(typed, of), { changes, problem: "" }, why);

saves({}, {}, "an order that nobody changed is not saved");
saves({ notes: "No wrap " }, { notes: "No wrap" }, "only the notes: its status and total may have moved on elsewhere");
saves({ status: "On Hold" }, { status: "On Hold" });
saves({ customerName: "Ana R. Ruiz" }, { customerName: "Ana R. Ruiz" });
saves({ shippingFee: 9 }, { shippingFee: 9 });
saves({ yarnColorName: "Red" }, { yarnColorName: "Red", selectedColor: "Red" });
saves({ shippingAddress: "2 Oak St" }, { deliveryMethod: "shipping", shippingAddress: "2 Oak St" });
assert.equal(details({ customerName: " " }).problem, "Add the customer's name.");

// A tracking number
saves({ trackingNumber: " 9400 1 " }, { trackingNumber: "9400 1", carrier: "USPS", status: "Shipped" }, "a tracking number marks the order as shipped");
saves({ trackingNumber: "9400 1", status: "Paid & Complete" }, { trackingNumber: "9400 1", carrier: "USPS", status: "Paid & Complete" }, "but doesn't open a delivered one again");
const shipped = { ...order, status: "Shipped", carrier: "UPS", trackingNumber: "1Z" };
saves({ status: "Paid & Complete" }, { status: "Paid & Complete" }, "nor does the number it already has", shipped);
saves({ status: "Crocheting" }, { status: "Crocheting" }, "and an order marked by mistake can go back", shipped);
saves({ carrier: "FedEx" }, { trackingNumber: "1Z", carrier: "FedEx", status: "Shipped" }, undefined, shipped);
saves({ trackingNumber: "" }, { trackingNumber: "", carrier: "UPS" }, "a number typed by mistake can be taken out", shipped);
saves({ delivery: "pickup" }, { deliveryMethod: "pickup", shippingAddress: "1 Elm St, Dallas, TX", trackingNumber: "" }, "an order for pickup has no tracking number", shipped);

// Another total needs a reason, each time
const WHY = 'Say why the price changed, for example "extra yarn" or "design change".';
assert.equal(details({ total: 140 }).problem, WHY);
assert.equal(details({ total: 140, priceReason: "  " }).problem, WHY);
saves({ total: 140, priceReason: " Extra yarn " }, { total: 140, finalPriceReason: "Extra yarn" });
assert.equal(details({ total: 150 }, { ...order, finalPriceReason: "Extra yarn" }).problem, WHY, "an earlier reason isn't used for the next change");
saves({ total: 120, priceReason: "Extra yarn" }, {}, "with the old total back there is nothing to explain");

// How to reach the customer
assert.equal(emailOnOrder(order), "", "a phone number isn't an email address, so it isn't put in the Email box");
assert.equal(emailOnOrder({ customerContact: " ana@example.com " }), "ana@example.com", "an older order may only have it there");
assert.equal(emailOnOrder({ customerEmail: "ana@example.com", customerContact: "555 0100" }), "ana@example.com");
assert.deepEqual([buildPrintableOrderInvoiceData(order).customerEmail, buildPrintableOrderInvoiceData(order).customerPhone], ["", "555 0100"], "nor on the invoice as one");
saves({ customerEmail: "ana@example.com" }, { customerEmail: "ana@example.com", customerContact: "ana@example.com" });
saves({ customerPhone: "555 0199" }, { customerPhone: "555 0199", customerContact: "555 0199" });
const withEmail = { ...order, customerEmail: "ana@example.com", customerContact: "ana@example.com" };
assert.deepEqual(contactToSave(withEmail, "ana@example.com", "555 0199"), { customerPhone: "555 0199" }, "the email stays the way to reach them");
assert.deepEqual(contactToSave(withEmail, "", "555 0100"), { customerEmail: "", customerContact: "555 0100" });
assert.deepEqual(contactToSave({ customerContact: "Donation" }, "rc@example.com", ""), { customerEmail: "rc@example.com" }, 'a donation is told by its "Donation" mark, which stays');
assert.deepEqual(contactToSave(order, "", "555 0100"), {});

// A payment or the other window changed the order while its details were open: boxes that nobody typed in follow
const typed = { ...orderDetailsStart(order), notes: "No wrap" };
const after = detailsAfterUpdate(order, { ...order, total: 140, totalPrice: 140, totalAmount: 140, customPrice: 140, status: "Picked Up", notes: "Gift wrap, red" }, typed);
assert.deepEqual([after.total, after.status, after.notes], [140, "Picked Up", "No wrap"], "what was typed stays, the rest is the order as it is now");

// ---------- "Edit order" ----------

const editOrder = (typed: Partial<OrderEditForm>, of: any = order) => orderEditToSave(of, { ...orderEditForm(of), ...typed });
const edits = (typed: Partial<OrderEditForm>, changes: object, why?: string, of: any = order) => assert.deepEqual(editOrder(typed, of), { changes, problem: "" }, why);

edits({}, {}, "an order that nobody changed is not saved");
edits({ notes: "No wrap " }, { notes: "No wrap" }, "only the notes: a bag, a price or an address changed elsewhere stays");
edits({ customerName: "Ana R. Ruiz", phone: "555 0199" }, { customerName: "Ana R. Ruiz", customerPhone: "555 0199", customerContact: "555 0199" });
edits({ delivery: "pickup" }, { deliveryMethod: "pickup", shippingAddress: "1 Elm St, Dallas, TX" });
edits({ bag: "Ella B" }, { recipeName: "Ella B", bagName: "Ella B" });
edits({ premiumYarn: true }, { yarnColorName: "premium Navy yarn", selectedColor: "premium Navy yarn", isPremiumYarn: true });
edits({ dueDate: "2027-01-05" }, { dueDate: "2027-01-05" });
assert.equal(editOrder({ customerName: "" }).problem, "Add the customer's name.");

// A register sale that an earlier version of "Edit order" changed: what that one made up leaves with the next save
const sale = { id: "pos_order_1", origin: "Market_POS", marketName: "Oak Cliff Market", status: "Paid & Complete", customerName: "Walk-up Patron", totalAmount: 90, items: [{ name: "Ella B - Beige", quantity: 1, price: 90 }] };
const madeUp = { ...sale, recipeName: "Sam Clutch", bagName: "Sam Clutch", yarnColorName: "Natural Linen", selectedColor: "Natural Linen", deliveryMethod: "shipping", shippingAddress: "" };
const takenOff = { deliveryMethod: "", shippingAddress: "", recipeName: "", bagName: "", yarnColorName: "", selectedColor: "" };
for (const save of [saves, edits]) {
  save({ notes: "For a gift" }, { notes: "For a gift" }, "nothing is made up for a register sale", sale);
  save({ notes: "For a gift" }, { notes: "For a gift", ...takenOff }, "the bag, its colour and the delivery", madeUp);
}
edits({ delivery: "shipping", address: "2 Oak St" }, { ...takenOff, deliveryMethod: "shipping", shippingAddress: "2 Oak St" }, "a delivery that was chosen now stays", madeUp);

// Add-ons: from wherever the order keeps them, and one that stays keeps its price
const strap = { stepTitle: "Strap", optionName: "Long strap", surcharge: 10 };
const dressedUp = { ...order, selectedOptions: [strap], itemizedBreakdown: { addOns: [{ name: "Fringe" }] }, addOns: ["Long strap", { name: "Hard bottom" }] };
assert.deepEqual(orderEditForm(dressedUp).addOns, ["Long strap", "Fringe", "Hard bottom"]);
edits({ addOns: ["Long strap", "Gold hardware"] }, { addOns: ["Long strap", "Gold hardware"], selectedOptions: [strap, { stepTitle: "Add-On", optionName: "Gold hardware", surcharge: 0 }] }, undefined, dressedUp);
edits({ addOns: [] }, { addOns: [], selectedOptions: [] }, undefined, dressedUp);

// Hours and materials
edits({ estimatedHours: "5.5", materialsCost: "12.345" }, { estimatedHours: 5.5, actualMaterialsCost: 12.35, materialsCost: 12.35 });
edits({ actualHours: "" }, { actualHours: null }, "hours that were taken out stay out", { ...order, estimatedHours: 5, actualHours: 6 });
edits({ materialsCost: "" }, { actualMaterialsCost: null, materialsCost: null }, undefined, { ...order, materialsCost: 20 });

// The final price
assert.equal(editOrder({ price: "" }).problem, "Type a final price above $0.");
assert.equal(editOrder({ price: "0" }).problem, "Type a final price above $0.");
assert.equal(editOrder({ price: "140" }).problem, WHY);
edits({ price: "140", priceReason: " Extra yarn " }, { total: 140, finalPriceReason: "Extra yarn" });
edits({ price: "120" }, {}, "the same price typed another way is no change");
const dearer = { ...order, estimatedPrice: 100, finalPriceReason: "Extra yarn" };
edits({ notes: "No wrap" }, { notes: "No wrap" }, "a price that was explained before needs nothing more", dearer);
edits({ price: "130" }, { total: 130, finalPriceReason: "Extra yarn" }, undefined, dearer);
edits({ priceReason: "Bigger size" }, { finalPriceReason: "Bigger size" }, "another reason doesn't bring an old total back", dearer);
assert.equal(editOrder({ priceReason: "" }, dearer).problem, WHY, "a price that isn't the first estimate says why");
assert.deepEqual([priceNeedsReason(order, "120"), priceNeedsReason(order, "121"), priceNeedsReason(dearer, "120"), priceNeedsReason(dearer, "100")], [false, true, true, true]);

// ---------- What a window shows in its first moment ----------
// Its own bag, supply or order: a window that fills its boxes only after it opened has other values in them until
// then, and whatever is typed in that moment is saved along with those.

const firstPicture = (window: any, props: object = {}) => renderToStaticMarkup(createElement(window, { isOpen: true, onClose() {}, ...props }));
const shows = (words: string, window: any, props: object) => assert.ok(firstPicture(window, props).includes(words), `the first picture shows ${words}`);

shows('value="Chelsea - Navy"', EditReadyMadeBagModal, { bag });
shows('value="Blue Yarn"', EditMaterialModal, { material: yarn });
shows('value="Ana Ruiz"', EditOrderModal, { order });
shows('value="Ana Ruiz"', ShippingLabelModal, { order });
shows("Making a Square link for $120.00", SendBalanceLinkModal, { order });

const cash = { id: "p1", amount: 50, method: "Zelle", type: "deposit", date: "2026-12-01T12:00:00.000Z", note: "At the market" };
const halfPaid = { ...order, payments: [cash] };
shows('value="70.00"', RecordPaymentModal, { order: halfPaid });
for (const words of ["Edit payment", 'value="50.00"', '<option value="Zelle" selected="">', 'value="2026-12-01"', 'value="At the market"']) {
  shows(words, RecordPaymentModal, { order: { ...halfPaid, __editPayment: cash } });
}
shows("Record payment", RecordPaymentModal, { order: { ...halfPaid, __editPayment: { ...cash, squarePaymentId: "sq1" } } });
for (const words of ["Edit deposit", 'value="60.00"']) shows(words, RecordPaymentModal, { order: { ...order, depositOwed: 60, __editUnpaidDeposit: true } });
shows("Record payment", RecordPaymentModal, { order: { ...halfPaid, __editUnpaidDeposit: true } });

assert.match(firstPicture(() => useNewId("bk", true)), /^bk_\d+$/, "something new has its id from the first moment, not the last one's");

console.log("edit window checks passed");

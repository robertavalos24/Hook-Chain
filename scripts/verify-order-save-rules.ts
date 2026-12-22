/**
 * Checks what saving an order does to its status and to the customer's inbox:
 * a payment never sends an order back to the start, and a status email only
 * goes out with the save that earned it.
 *
 * Run: npx tsx scripts/verify-order-save-rules.ts
 */
import assert from "assert";
import { statusAfterPayment } from "../src/lib/orderPaymentStatus";
import { customerEmailOnFile, statusEmailAfterSave, statusEmailKind } from "../src/lib/orderStatusEmail";

const PAYMENT_STATES = ["paid_in_full", "deposit_paid", "unpaid"] as const;

// ---- While an order is new, its status follows the money ----
for (const status of ["Placed", "Deposit Paid", "Paid In Full", "pending_payment", "unpaid", "Reserved", "", undefined]) {
  assert.strictEqual(statusAfterPayment(status, "paid_in_full"), "Paid In Full", `"${status}" once it is paid in full`);
}
for (const status of ["Placed", "pending_payment", "unpaid", "Paid In Full", "Deposit Paid"]) {
  assert.strictEqual(statusAfterPayment(status, "deposit_paid"), "Deposit Paid", `"${status}" with part of it paid`);
}
assert.strictEqual(statusAfterPayment("Reserved", "deposit_paid"), "Reserved", "a deposit leaves a reserved bag reserved");
assert.strictEqual(statusAfterPayment("Deposit Paid", "unpaid"), "Placed", "the only payment was taken off again");
assert.strictEqual(statusAfterPayment("Paid In Full", "unpaid"), "Placed");
assert.strictEqual(statusAfterPayment("Placed", "unpaid"), "Placed");
assert.strictEqual(statusAfterPayment("Reserved", "unpaid"), "Reserved");
assert.strictEqual(statusAfterPayment("paid in full", "unpaid"), "Placed", "capital letters make no difference");
assert.strictEqual(statusAfterPayment("placed", "paid_in_full"), "Paid In Full");
assert.strictEqual(statusAfterPayment("deposit paid", "deposit_paid"), "Deposit Paid", "the wording is tidied");
assert.strictEqual(statusAfterPayment(undefined, "deposit_paid"), "", "an order with no status is given none by a part payment");
assert.strictEqual(statusAfterPayment(null, "unpaid"), "");

// ---- Once the studio has moved the bag on, a payment changes nothing ----
// Crocheting, on hold, ready, sent or finished: recording the balance must not send the order back to the start.
const MOVED_ON = [
  "Crocheting", "In Progress", "Delayed", "On hold",
  "Pickup", "Ready for Pickup", "Shipped",
  "Picked Up", "Delivered", "Completed", "Paid & Complete", "Unpaid & Complete", "Fulfilled"
];
const pushedBack = MOVED_ON.flatMap((status) =>
  PAYMENT_STATES.filter((paid) => statusAfterPayment(status, paid) !== status).map(
    (paid) => `"${status}" became "${statusAfterPayment(status, paid)}" (${paid})`
  )
);
assert.deepStrictEqual(pushedBack, [], "a payment moved an order the studio had already moved on");
assert.strictEqual(statusAfterPayment("crocheting", "paid_in_full"), "crocheting", "the status keeps its own wording");
assert.strictEqual(statusAfterPayment(" Ready for pickup ", "paid_in_full"), " Ready for pickup ");
assert.strictEqual(statusAfterPayment(" Delayed ", "paid_in_full"), " Delayed ", "a stray space makes no difference");
assert.strictEqual(statusAfterPayment(" Deposit Paid ", "unpaid"), "Placed");

// The studio can still send an order back to the start itself: it then reads as the money stands.
assert.strictEqual(statusAfterPayment("Placed", "paid_in_full"), "Paid In Full", "\"Move back to New\" on a paid order");

// ---- The email address an order has on file ----
assert.strictEqual(customerEmailOnFile({ customerEmail: " ana@example.com " }), "ana@example.com");
assert.strictEqual(customerEmailOnFile({ customerContact: "ana@example.com" }), "ana@example.com", "older orders keep it under contact");
assert.strictEqual(customerEmailOnFile({ customerContact: "214-555-0100" }), "", "a phone number is not an email");
assert.strictEqual(customerEmailOnFile({ customerEmail: "ana@example" }), "");
assert.strictEqual(customerEmailOnFile({ customerEmail: "ana@example.c" }), "", "not a whole address yet");
assert.strictEqual(customerEmailOnFile({}), "");
assert.strictEqual(customerEmailOnFile(null), "");

// ---- Which email a saved order calls for ----
const pickupOrder = (extra: Record<string, unknown> = {}) => ({
  id: "ord_1",
  customerName: "Ana Ruiz",
  customerEmail: "ana@example.com",
  deliveryMethod: "pickup",
  status: "Crocheting",
  ...extra
});
const shippingOrder = (extra: Record<string, unknown> = {}) => pickupOrder({ deliveryMethod: "shipping", ...extra });

assert.strictEqual(statusEmailKind(pickupOrder({ status: "Pickup" })), "pickup");
assert.strictEqual(statusEmailKind(pickupOrder({ status: "Ready for Pickup" })), "pickup");
assert.strictEqual(statusEmailKind(pickupOrder({ status: " pickup ", deliveryMethod: "Pickup" })), "pickup", "capital letters and stray spaces make no difference");
assert.strictEqual(statusEmailKind(pickupOrder({ status: "Crocheting" })), null);
assert.strictEqual(statusEmailKind(pickupOrder({ status: "Picked Up" })), null, "already collected");
assert.strictEqual(statusEmailKind(pickupOrder({ status: "Pickup", customerEmail: "" })), null, "nobody to email");
assert.strictEqual(statusEmailKind(pickupOrder({ status: "Shipped", trackingNumber: "9400" })), null, "a pickup order is not posted");
assert.strictEqual(statusEmailKind(shippingOrder({ status: "Shipped", trackingNumber: "9400" })), "shipped");
assert.strictEqual(statusEmailKind(shippingOrder({ status: "Shipped", trackingNumber: "  " })), null, "no tracking number to send yet");
assert.strictEqual(statusEmailKind(shippingOrder({ status: "Crocheting", trackingNumber: "9400" })), null, "a label was bought but the bag has not gone");
assert.strictEqual(statusEmailKind(shippingOrder({ status: "Pickup" })), null, "a posted order is not collected");
assert.strictEqual(statusEmailKind(null), null);

// ---- The email goes out with the save that earned it ----
assert.strictEqual(
  statusEmailAfterSave(pickupOrder({ status: "Crocheting" }), pickupOrder({ status: "Pickup" })),
  "pickup",
  "\"Ready for pickup\" was pressed"
);
assert.strictEqual(
  statusEmailAfterSave(pickupOrder({ status: "Paid In Full" }), pickupOrder({ status: "Pickup" })),
  "pickup",
  "a bag that was already made and paid for"
);
assert.strictEqual(
  statusEmailAfterSave(shippingOrder({ status: "Crocheting" }), shippingOrder({ status: "Shipped", trackingNumber: "9400" })),
  "shipped",
  "a tracking number was saved"
);
assert.strictEqual(
  statusEmailAfterSave(shippingOrder({ status: "Shipped" }), shippingOrder({ status: "Shipped", trackingNumber: "9400" })),
  "shipped",
  "the tracking number was added after the order was marked shipped"
);
assert.strictEqual(
  statusEmailAfterSave(pickupOrder({ status: "Pickup", customerEmail: "" }), pickupOrder({ status: "Pickup" })),
  "pickup",
  "the customer's email was added after the bag was ready"
);
assert.strictEqual(statusEmailAfterSave(undefined, pickupOrder({ status: "Pickup" })), "pickup", "nothing was saved before");
assert.strictEqual(
  statusEmailAfterSave(shippingOrder({ status: "Shipped", trackingNumber: "9400" }), pickupOrder({ status: "Pickup" })),
  "pickup",
  "a posted order was changed to pickup and marked ready"
);

// Any other edit to an order that was already at that point emails nobody.
assert.strictEqual(
  statusEmailAfterSave(pickupOrder({ status: "Pickup" }), pickupOrder({ status: "Pickup", notes: "Left at the front desk" })),
  null,
  "a note was edited on an order that was already ready for pickup"
);
assert.strictEqual(
  statusEmailAfterSave(pickupOrder({ status: "Pickup" }), pickupOrder({ status: "Pickup", total: 120 })),
  null,
  "the price was changed on an order that was already ready for pickup"
);
assert.strictEqual(
  statusEmailAfterSave(
    shippingOrder({ status: "Shipped", trackingNumber: "9400" }),
    shippingOrder({ status: "Shipped", trackingNumber: "9400", notes: "Signature needed" })
  ),
  null,
  "a note was edited on an order that had already shipped"
);
assert.strictEqual(
  statusEmailAfterSave(pickupOrder({ status: "Pickup" }), pickupOrder({ status: "Picked Up" })),
  null,
  "the bag was collected"
);
assert.strictEqual(
  statusEmailAfterSave(pickupOrder({ status: "Crocheting" }), pickupOrder({ status: "Delayed" })),
  null,
  "put on hold"
);

console.log("order save checks passed");

/**
 * Checks the customer email templates. Run: npm run test:emails
 */
import assert from "assert";
import {
  newReviewNoticeEmail,
  thankYouEmail,
  addPersonalNote,
  discountCodeEmail,
  displayOrderNumber,
  orderConfirmationEmail,
  pickupReadyEmail,
  reviewRequestEmail,
  shippedEmail
} from "../src/lib/emailTemplates";

// Order numbers read cleanly.
assert.strictEqual(displayOrderNumber({ id: "boutique_1797660603_ab12c" }), "AB12C");
assert.strictEqual(displayOrderNumber({ id: "comm_1797660603_cd34e" }), "CD34E");
assert.strictEqual(displayOrderNumber({ id: "order", orderNumber: "hc-104" }), "HC-104");

// Ready-made confirmation: gift line, price, link, and the customer's note is escaped.
const ready = orderConfirmationEmail(
  {
    id: "boutique_1_ab12c",
    bagName: "Ella B - Pore Green",
    customerName: "Sam Rivera",
    amountPaid: 120,
    total: 120,
    deliveryMethod: "shipping",
    isGift: true,
    giftNote: '<script>alert("x")</script>',
    giftFee: 10
  },
  { isCustom: false }
);
assert.ok(ready.subject.includes("#AB12C"), "subject has the order number");
assert.ok(ready.html.includes("Gift wrap &amp; note") && ready.html.includes("$10.00"), "gift line shown");
assert.ok(!ready.html.includes("<script>"), "notes are escaped");
assert.ok(ready.html.includes("https://hookandchain.co/orders/boutique_1_ab12c"), "order status link");
assert.ok(ready.html.includes("/brand/wordmark.png"), "logo in the email");
assert.ok(!/refund/i.test(ready.html), "no custom-order refund line on ready-made");

// Custom confirmation: what's left to pay, turnaround, no-refund note, pickup instructions.
const custom = orderConfirmationEmail(
  { id: "comm_1_cd34e", bagName: "Chelsea", customerName: "Maria", amountPaid: 50, total: 100, balanceDue: 50, deliveryMethod: "pickup" },
  { isCustom: true }
);
assert.ok(custom.html.includes("Left to pay when it’s finished") && custom.html.includes("$50.00"), "balance shown");
assert.ok(custom.html.includes("5–7 business days"), "custom turnaround");
assert.ok(/can’t be refunded/.test(custom.html), "no-refund note");
assert.ok(custom.html.includes("@hook_an_chain"), "pickup: message us");
assert.ok(custom.text.includes("Left to pay when it's finished: $50.00"), "plain-text version too");

// Follow-ups.
const shipped = shippedEmail({ id: "b_1_x1y2z", bagName: "Sam Clutch", carrier: "USPS", trackingNumber: "9400" }, "https://tools.usps.com/x");
assert.ok(shipped.html.includes("Track your package") && shipped.html.includes("https://tools.usps.com/x"));
const pickup = pickupReadyEmail({ id: "c_1_p1", bagName: "Chelsea", balanceDue: 50 });
assert.ok(pickup.html.includes("To pay at pickup") && pickup.html.includes("$50.00"));
const review = reviewRequestEmail({ id: "b_1_r1", bagName: "Sam Clutch" });
assert.ok(review.html.includes("https://hookandchain.co/review/b_1_r1"), "review link");

const notice = newReviewNoticeEmail({ rating: 5, customerFirstName: "Jess <b>", bagName: "Sam Clutch", text: "Love it", photoUrl: "https://res.cloudinary.com/x/y.jpg" });
assert.ok(notice.subject.includes("★★★★★") && notice.html.includes("/admin/reviews"), "review notice links to the admin");
assert.ok(!notice.html.includes("Jess <b>"), "names are escaped");
const thanks = addPersonalNote(thankYouEmail({ id: "b_1", bagName: "Chelsea" }, undefined, { code: "THANKS10", label: "10% off" }), "Thank you!");
assert.ok(thanks.html.includes("THANKS10") && thanks.html.includes("Thank you!"), "thank-you code and note");

const personal = discountCodeEmail({ code: "FORSAM", label: "10% off", appliesTo: "all", maxUses: 1, minSubtotal: 50, expiresOn: "2027-01-31" });
for (const part of ["FORSAM", "10% off", "January 31, 2027", "$50.00", "Once", "https://hookandchain.co/boutique"]) {
  assert.ok(personal.html.includes(part) && personal.text.includes(part), `code email shows ${part}`);
}
assert.ok(/same email address/.test(personal.html), "says which email to check out with");
const customOnly = discountCodeEmail({ code: "FORSAM", label: "$10 off", appliesTo: "custom" });
assert.ok(customOnly.html.includes("https://hookandchain.co/commission") && !customOnly.html.includes("Last day"), "custom codes link to the builder");

console.log("email template checks passed");

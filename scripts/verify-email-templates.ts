/**
 * Checks the customer email templates. Run: npm run test:emails
 */
import assert from "assert";
import {
  newReviewNoticeEmail,
  thankYouEmail,
  addPersonalNote,
  careGuideEmail,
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
const withCode = orderConfirmationEmail({ id: "b_1", bagName: "Chelsea", amountPaid: 85.5, total: 85.5, discountCode: "FIRST10", discountAmount: 9.5, deliveryMethod: "pickup" }, { isCustom: false });
assert.ok(withCode.html.includes("Discount (FIRST10)") && withCode.text.includes("\nDiscount (FIRST10): -$9.50\nPaid: $85.50\n"), withCode.text);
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

// ---- Bought at the register: the bag went home with the customer, so it's a receipt ----
const SHIPS = /ship|tracking|pickup|deliver|set aside/i;
/** The words of an email as a customer reads them. */
const words = (html: string) => html.replace(/<title>.*?<\/title>/, "").replace(/<br>/g, "\n").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/[ \t]+/g, " ");
const atMarket = {
  id: "pos_order_1797880000000_ab12c",
  orderId: "pos_order_1797880000000_ab12c",
  items: [
    { id: "rust", name: "Sam Clutch in Rust", quantity: 1, price: 45 },
    { id: "navy", name: "Chelsea in Navy", quantity: 2, price: 140 }
  ],
  totalAmount: 325,
  status: "Paid & Complete",
  origin: "Market_POS",
  tenderType: "SQUARE_POS",
  marketId: "m1",
  marketName: "Oak Cliff Market",
  customerName: "Ana Ruiz",
  customerEmail: "ana@example.com",
  createdAt: "2026-12-23T18:00:00.000Z"
};
const receipt = (over: any = {}) => orderConfirmationEmail({ ...atMarket, ...over }, { isCustom: false });

const sold = receipt();
assert.strictEqual(sold.subject, "Your Hook & Chain receipt #AB12C");
assert.strictEqual(
  sold.text,
  [
    "Thank you, they’re yours",
    "",
    "Hi Ana, thank you for shopping with us at Oak Cliff Market. Here's your receipt.",
    "",
    "Order: #AB12C",
    "Date: December 23, 2026",
    "Bags: Sam Clutch in Rust, $45.00",
    "2 × Chelsea in Navy, $280.00",
    "Paid: $325.00",
    "",
    "Hook & Chain, Dallas, Texas"
  ].join("\n")
);
for (const part of ["Hi Ana, thank you for shopping with us at Oak Cliff Market. Here’s your receipt.", "Sam Clutch in Rust, $45.00", "2 × Chelsea in Navy, $280.00", "$325.00", "#AB12C"]) {
  assert.ok(words(sold.html).includes(part), `receipt shows ${part}`);
}
for (const mail of [sold.text, words(sold.html)]) assert.ok(!SHIPS.test(mail), "a receipt says nothing about shipping or pickup");
assert.ok(!sold.html.includes("/orders/"), "there is no order left to follow");

// One bag, bought at the studio.
const studioSale = { origin: "Studio_In_Person", marketId: null, marketName: "Dallas Atelier Studio (In-Person)", items: [atMarket.items[0]], totalAmount: 45 };
const one = receipt(studioSale);
assert.ok(one.text.startsWith("Thank you, it’s yours\n"));
// Two of the same bag are bags too.
const pair = receipt({ items: [atMarket.items[1]], totalAmount: 280 });
assert.ok(pair.text.startsWith("Thank you, they’re yours\n") && pair.text.includes("\nBags: 2 × Chelsea in Navy, $280.00\nPaid: $280.00\n"), pair.text);
// The date is the one in Dallas, not the server's, and an order without one doesn't get a made-up one.
assert.ok(receipt({ createdAt: "2026-12-24T03:30:00.000Z" }).text.includes("\nDate: December 23, 2026\n"));
for (const createdAt of [undefined, "", "soon"]) assert.ok(!/Date|Invalid/.test(receipt({ createdAt }).text), `no date: ${createdAt}`);
assert.ok(one.text.includes("shopping with us at our Dallas studio. Here's your receipt.\n") && one.text.includes("\nBag: Sam Clutch in Rust, $45.00\nPaid: $45.00\n"), one.text);
// Older sales, and a register nobody has named a market in.
for (const place of [{ marketName: "" }, { marketName: null }, { marketId: "market-local", marketName: "Dallas Atelier Market" }]) {
  assert.ok(receipt(place).text.includes("thank you for shopping with us. Here's your receipt."), `no made-up place: ${JSON.stringify(place)}`);
}
// Nobody gave a name.
for (const customerName of ["Walk-up Patron", "Walk-up Customer", "Patron", "Customer", "Guest", "Boutique Patron", "Valued Patron", "Anonymous Collector", "Square Customer", "", undefined]) {
  assert.ok(receipt({ customerName }).text.includes("Hi there, thank you"), `no real name: "${customerName}"`);
}
assert.ok(receipt({ customerName: "Patrona Diaz" }).text.includes("Hi Patrona, "), "a real name stays");

// Money taken off at the register.
const less = receipt({ totalAmount: 305 });
assert.ok(less.text.includes("\nDiscount: -$20.00\nPaid: $305.00\n") && words(less.html).includes("−$20.00"), less.text);
assert.ok(!receipt().text.includes("Discount"), "no discount, no line for one");
// A typed amount may not be a bag, and leather isn't crocheted.
const typed = receipt({ items: [{ id: "custom_1797880000000", name: "Keychain", quantity: 1, price: 12 }], totalAmount: 12 });
assert.ok(typed.text.includes("\nItem: Keychain, $12.00\n"), typed.text);
const leatherSale = receipt({ items: [{ id: "l1", name: "Belgrave 25 - Orange", quantity: 1, price: 1200, material: "leather" }], material: "leather", totalAmount: 1200 });
assert.ok(leatherSale.text.includes("Belgrave 25 - Orange, $1200.00") && !/crochet/i.test(leatherSale.html), "leather receipt");
// What a customer or the studio typed can't become part of the page.
const odd = receipt({ marketName: "<b>Pop-up</b>", customerName: "<i>Ana", items: [{ id: "x", name: "<u>Bag</u>", quantity: 1, price: 325 }] });
assert.ok(!/<b>Pop|<i>Ana|<u>Bag/.test(odd.html), "names are escaped");
// A custom order taken at a market still has to be made.
assert.ok(orderConfirmationEmail({ ...atMarket, id: "comm_1", model: "Chelsea" }, { isCustom: true }).subject.startsWith("Your custom Chelsea order #"));
// The studio changed the total afterwards.
assert.ok(receipt({ total: 345, amountPaid: 325, balanceDue: 20 }).text.includes("\nPaid: $325.00\nLeft to pay: $20.00\n"));
// The studio opened the sale and saved it: it stays a receipt with the same amounts.
assert.ok(receipt({ total: 325, amountPaid: 325, balanceDue: 0, payments: [{ id: "p", amount: 325, method: "square", type: "deposit" }] }).text.includes("\nPaid: $325.00\n"));

// ---- A pay link from the register ----
const link = {
  id: "remote_inv_1797880000000_cd34e",
  origin: "Remote_Invoice",
  orderType: "Pop-Up Market Remote Sale",
  status: "Paid In Full",
  totalAmount: 185,
  items: [
    { item: { id: "rust", name: "Sam Clutch in Rust", retailPrice: 45, price: 45 }, quantity: 1 },
    { item: { id: "navy", name: "Chelsea in Navy", retailPrice: 140, price: 140 }, quantity: 1 }
  ],
  customerName: "Patron",
  customerEmail: "ana@example.com",
  notes: "Market: Oak Cliff Market",
  payments: [{ id: "p1", amount: 185, method: "square", type: "balance" }]
};
// The studio wrote down afterwards how the bags get to the customer.
for (const [chosen, says] of [[{ deliveryMethod: "pickup" }, "Pickup in Dallas"], [{ deliveryMethod: "shipping" }, "Free shipping"], [{ shippingAddress: "1 Elm St" }, "Free shipping to 1 Elm St"]] as const) {
  const mail = orderConfirmationEmail({ ...link, ...chosen }, { isCustom: false });
  assert.ok(mail.text.includes(`\nDelivery: ${says}\n`) && !mail.text.includes("in touch about"), mail.text);
}
// Paid with the customer standing there.
const paidThere = orderConfirmationEmail({ ...link, inPerson: true, marketId: "m1", marketName: "Oak Cliff Market" }, { isCustom: false });
assert.strictEqual(paidThere.subject, "Your Hook & Chain receipt #CD34E");
assert.ok(paidThere.text.includes("shopping with us at Oak Cliff Market") && paidThere.text.includes("\nPaid: $185.00\n") && !SHIPS.test(paidThere.text), paidThere.text);
// Sent to somebody who wasn't: nobody has chosen shipping or pickup yet, so nothing is promised.
const sentLink = orderConfirmationEmail(link, { isCustom: false });
assert.strictEqual(sentLink.subject, "Order confirmed #CD34E");
for (const mail of [sentLink.text, words(sentLink.html).replace(/’/g, "'")]) {
  assert.ok(mail.includes("Hi there, thank you for your order. Your bags are set aside for you."), mail);
  assert.ok(mail.includes("We'll be in touch about pickup or shipping."), mail);
  assert.ok(!/free shipping|tracking|ship it free/i.test(mail), "no promise nobody made");
}
assert.ok(sentLink.text.includes("\nBags: Sam Clutch in Rust, $45.00\nChelsea in Navy, $140.00\nPaid: $185.00\n"), sentLink.text);
// A deposit on a custom order: the bag still has to be made. A name typed in by hand can be anything, so it is
// in the list and not in the sentences.
const byHand = { item: { id: "custom_1", name: "Deposit, sage Chelsea for Maria", retailPrice: 60 }, quantity: 1 };
const depositOf = (item: any) =>
  orderConfirmationEmail({ ...link, orderType: "Bespoke Commission Deposit", items: [item], totalAmount: 60, payments: [{ id: "p1", amount: 60, type: "deposit" }], inPerson: true }, { isCustom: true });
const deposit = depositOf(byHand);
assert.strictEqual(deposit.subject, "Your custom order #CD34E");
assert.ok(deposit.text.includes("We'll crochet your bag by hand") && deposit.text.includes("\nItem: Deposit, sage Chelsea for Maria, $60.00\nPaid: $60.00\n"), deposit.text);
assert.ok(deposit.text.includes("When it's finished, we'll be in touch about pickup or shipping.") && !/tracking|free shipping/i.test(deposit.text), deposit.text);
// Part of a bag's price: what is left isn't a discount.
const partPaid = depositOf({ item: { id: "navy", name: "Chelsea in Navy", retailPrice: 140 }, quantity: 1 });
assert.strictEqual(partPaid.subject, "Your custom Chelsea in Navy order #CD34E");
assert.ok(partPaid.text.includes("\nBag: Chelsea in Navy, $140.00\nPaid: $60.00\n"), partPaid.text);
const byHandSent = orderConfirmationEmail({ ...link, items: [byHand] }, { isCustom: false });
assert.ok(byHandSent.subject === "Order confirmed #CD34E" && byHandSent.text.includes("Your order is set aside for you."), byHandSent.text);
// Rung up in the Square app alone. The studio hears of it from Square, which may not say what was sold.
const rungUp = { id: "sq_order_p1", origin: "Square", inPerson: true, customerName: "Square Customer", amountPaid: 140, total: 140 };
const direct = orderConfirmationEmail({ ...rungUp, bagName: "Chelsea in Navy" }, { isCustom: false });
assert.ok(direct.subject.startsWith("Your Hook & Chain receipt #") && direct.text.includes("Hi there, thank you for shopping with us. Here's your receipt.") && direct.text.includes("\nBag: Chelsea in Navy\nPaid: $140.00\n"), direct.text);
assert.ok(!/\nBags?:/.test(orderConfirmationEmail({ ...rungUp, bagName: "" }, { isCustom: false }).text), "a bag nobody named isn't given a name");
// Paid in Square but not in person, and not on the shop's own page: nobody has asked about delivery.
const elsewhere = orderConfirmationEmail({ ...rungUp, inPerson: undefined, bagName: "" }, { isCustom: false });
assert.ok(/^Order confirmed #/.test(elsewhere.subject) && elsewhere.text.includes("Your bag is set aside for you.") && elsewhere.text.includes("We'll be in touch about pickup or shipping."), elsewhere.text);
// The custom order page and the shop ship for free, as they say there, also when the order doesn't repeat it.
const builder = orderConfirmationEmail({ id: "comm_1", origin: "Commission_Builder", model: "Chelsea", amountPaid: 50, total: 100 }, { isCustom: true });
assert.ok(builder.text.includes("\nDelivery: Free shipping\n") && builder.text.includes("tracking"), builder.text);
// Shipping and pickup that were chosen read as before, and so does an older order with only an address.
assert.ok(ready.text.includes("\nDelivery: Free shipping\n") && custom.text.includes("\nDelivery: Pickup in Dallas\n"));
assert.ok(orderConfirmationEmail({ id: "b_1", bagName: "Chelsea", total: 95, amountPaid: 95, shippingAddress: "1 Elm St" }, { isCustom: false }).text.includes("Free shipping to 1 Elm St"));

// ---- The studio's other emails about a register sale name the bag too ----
for (const build of [thankYouEmail, reviewRequestEmail, careGuideEmail, pickupReadyEmail, (o: any) => shippedEmail(o, "")]) {
  const single = build({ ...atMarket, ...studioSale });
  assert.ok(single.subject.includes("Sam Clutch in Rust") && single.text.includes("your Sam Clutch in Rust"), single.subject);
  const strap = build({ ...atMarket, ...studioSale, items: [{ id: "custom_1", name: "Extra strap", quantity: 1, price: 45 }] });
  assert.ok(/\border\b/.test(strap.subject) && !strap.text.includes("Extra strap"), strap.subject);
  const both = build(atMarket);
  assert.ok(/\bbags\b/.test(both.subject) && !/\bbags (is|on its)\b|How.s your bags|bags looking its/.test(`${both.subject} ${both.text} ${words(both.html)}`), `${both.subject}: ${both.text}`);
  for (const mail of [single, strap, both, build({ id: "b_1" })]) assert.ok(!/your your/i.test(mail.subject + mail.text + mail.html), `${mail.subject}: ${mail.text}`);
}

console.log("email template checks passed");

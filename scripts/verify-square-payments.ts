/**
 * Sells bags through the built server with a pretend Square and a pretend mailbox, then sends the server the
 * notices Square sends about those payments. Every sale must be saved once, take its bag off the shelf once,
 * charge what the seller saw, and send the customer one email that is right. The customer's own order page
 * and the studio's emails have to fit how the bag was sold as well.
 * Nothing leaves this computer. Run after `npm run build`:  npm run test:square-payments
 */
import assert from "assert";
import { displayOrderNumber } from "../src/lib/orderNumber";
import { squareAppNote } from "../src/lib/registerSale";
import { shopsOwnNote } from "../src/lib/squareNotes";
import { orderChannel } from "../src/lib/studioReports";
import { isReadyMadeOrder } from "../src/lib/studioTodo";
import { startStudioServer } from "./studioServer";

const KEY = "made-up-key";
const STUDIO = "studio@example.com";
const ANA = "ana@example.com";
const BEA = "bea@example.com";
const { ask, askAsCustomer, tell, saved, paths, notice, log, stop } = await startStudioServer(Number(process.env.SQUARE_PAYMENTS_PORT || 3988), {
  SQUARE_ACCESS_TOKEN: "made-up",
  SQUARE_LOCATION_ID: "made-up",
  SQUARE_WEBHOOK_SIGNATURE_KEY: KEY,
  SMTP_USER: STUDIO,
  SMTP_PASS: "made-up",
  OWNER_NOTIFY_EMAIL: STUDIO
});

const PHOTO = "https://res.cloudinary.com/k8ue88kp/image/upload/v1/navy.jpg";
const bag = (id: string, name: string, price: number, count: number) => ({
  [`materials/${id}`]: { id, name, category: "Ready-Made", retailType: "ready-made", retailPrice: price, imageUrl: PHOTO, status: "Available", stock: count, Current_Stock: count }
});
const SHOP = {
  ...bag("navy", "Chelsea in Navy", 140, 5),
  ...bag("rust", "Sam Clutch in Rust", 45, 5),
  "markets/m1": { id: "m1", name: "Oak Cliff Market", bagsSold: 0, grossRevenue: 0 },
  "recipes/r1": { id: "r1", name: "Chelsea in Navy", retailPrice: 80, isProductionReady: true }
};

/** Sends the server word of a payment. Answers whether the server took it; Square sends it again if not. */
async function sendNotice(payment: any, type?: string) {
  const status = await notice(payment, type);
  assert.ok([200, 500, 503].includes(status), `answered with ${status}`);
  return status === 200;
}
/** Square writes about a payment when it is made and again when it is done. */
async function squareTells(payment: any) {
  for (const type of ["payment.created", "payment.updated"]) assert.ok(await sendNotice(payment, type), "the notice was refused");
}
/** The payment Square made of what the shop asked it. */
const paymentOf = (call: any, over: any = {}) => ({
  id: call.made,
  order_id: `order_of_${call.made}`,
  status: "COMPLETED",
  source_type: "CARD",
  amount_money: call.body.amount_money,
  note: call.body.note,
  reference_id: call.body.reference_id,
  buyer_email_address: call.body.buyer_email_address,
  ...over
});
const asked = async (): Promise<any> => (await tell({ squareAsked: true })).at(-1);
const ago = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

/** The customer's own page: how the bag gets to them, where they bought it, and which bags it names. */
async function customerPage(orderId: string) {
  const { deliveryMethod, boughtAt, bagName, several } = (await ask("GET", `/api/public/orders/${orderId}`)).body;
  return [deliveryMethod, boughtAt, bagName, several];
}
const preview = (orderId: string, kind: string) => ask("POST", `/api/orders/${orderId}/studio-email`, { kind, preview: true });
/** Leaves a review of an order, and says which bag it was kept under. */
async function review(orderId: string) {
  const left = await ask("POST", "/api/public/reviews", { orderId, rating: 5, firstName: "Ana", text: "The stitching is lovely." });
  assert.strictEqual(left.status, 200, JSON.stringify(left.body));
  const { bagId, bagName, bagSlug } = await saved((await paths("reviews"))[0]);
  return [bagId, bagName, bagSlug];
}

/** What the shop has: its orders, how many are left of each bag, and who was emailed what. */
async function shop() {
  // The studio's own email about a new order goes out after the answer.
  await new Promise((done) => setTimeout(done, 60));
  const mails: any[] = await tell({ mails: true });
  return {
    orders: await paths("orders"),
    left: [(await saved("materials/navy")).stock, (await saved("materials/rust")).stock],
    mails: mails.map((mail) => `${mail.to}: ${mail.subject}`)
  };
}
const mailTo = async (to: string) => (await tell({ mails: true })).filter((mail: any) => mail.to === to);
const NOTHING = { orders: [], left: [5, 5], mails: [] };

const NAVY = { id: "navy", name: "Chelsea in Navy", price: 140, retailPrice: 140 };
/** Leather bags: one on the shelf, and one that takes preorders. */
const leatherBag = (id: string, name: string, colour: string, status: string, over: any = {}) => ({ [`leatherPieces/${id}`]: { id, name, colour, price: 300, photos: [PHOTO], visible: true, status, ...over } });
const WITH_LEATHER = { ...SHOP, ...leatherBag("orange", "Belgrave 25", "Orange", "available"), ...leatherBag("caramel", "Belgrave 31", "Caramel", "made-to-order", { preorder: true, preorderReady: "2099-03-15" }) };
const RUST = { id: "rust", name: "Sam Clutch in Rust", price: 45, retailPrice: 45 };
const AT_MARKET = { origin: "Market_POS", marketId: "m1", marketName: "Oak Cliff Market", customerName: "Ana Ruiz", customerEmail: ANA };
const BUYER = { customerName: "Ana Ruiz", customerEmail: ANA, customerPhone: "2145550100", deliveryMethod: "shipping", shippingAddress: "1 Elm St, Dallas, TX" };

async function run() {
  // ---- What the shop writes on a payment tells its own payments from the others ----
  for (const other of [undefined, "", "Chelsea in Navy", "Hook & Chain - Chelsea in Navy", "Hook & Chain Balance Payment (#comm_1)", "Hook & Chain Deposit Payment (#comm_1)", "Gift for a Hook & Chain Pop-up: fan"]) {
    assert.strictEqual(shopsOwnNote(other), false, String(other));
  }

  // ---- Cards the shop charges itself ----
  const CARDS: Array<[string, () => Promise<any>, number[], onWebsite?: true]> = [
    ["a card typed at the register", () => ask("POST", "/api/pos/checkout", { cart: [{ item: NAVY, quantity: 2 }], amount: 280, tenderType: "SQUARE_CARD", sourceId: "card", ...AT_MARKET }), [3, 5]],
    ["a bag bought online", () => ask("POST", "/api/ready-made/checkout", { bagId: "navy", bagName: NAVY.name, sourceId: "card", ...BUYER }), [4, 5], true],
    ["a bag ordered again", () => ask("POST", "/api/ready-made/remake-checkout", { bagId: "navy", sourceId: "card", ...BUYER }), [5, 5], true],
    ["a custom order", () => ask("POST", "/api/commission/checkout", { sourceId: "card", commissionOrder: { baseModel: "Chelsea in Navy", model: "Chelsea in Navy", ...BUYER, deliveryMethod: undefined, shippingAddress: undefined } }), [5, 5], true],
    ["a leather bag bought online", () => ask("POST", "/api/leather/checkout", { bagId: "orange", sourceId: "card", ...BUYER }), [5, 5], true],
    ["a leather bag ordered ahead", () => ask("POST", "/api/leather/preorder", { bagId: "caramel", sourceId: "card", ...BUYER }), [5, 5], true],
    ["a wallet", () => ask("POST", "/api/pos/invoice", { sourceId: "wallet", orderDetails: { id: "comm_wallet", name: "Chelsea in Navy", totalPrice: 95, ...BUYER } }), [5, 5]]
  ];
  for (const [what, pay, left, onWebsite = false] of CARDS) {
    await tell({ seed: WITH_LEATHER, hurry: 100 });
    const paid = await pay();
    assert.strictEqual(paid.status, 200, `${what}: ${JSON.stringify(paid.body)}`);
    const call = await asked();
    const before = await shop();
    assert.deepStrictEqual([before.orders, before.left], [[`orders/${paid.body.orderId}`], left], what);
    assert.strictEqual((await mailTo(ANA)).length, 1, `${what}: one email to the customer`);
    // The studio is told how it goes to the customer, or that nobody has asked yet.
    const [told] = await mailTo(STUDIO);
    if (told) assert.ok(told.text.includes(`\nDelivery: ${what === "a custom order" ? "Not chosen yet. Ask if they'd like it shipped or want to pick it up." : "Shipping"}\n`), told.text);
    await squareTells(paymentOf(call));
    assert.deepStrictEqual(await shop(), before, `${what}: Square's notice adds nothing`);
    // The notice can be here before the sale is saved. It must not take the email's place either.
    await tell({ seed: WITH_LEATHER });
    const first = await sendNotice(paymentOf(call, { id: `${call.made}first` }), "payment.created");
    assert.deepStrictEqual([await shop(), first], [NOTHING, !onWebsite], `${what}: a notice that is first does nothing. Square sends it again until a website order is there`);
  }
  await tell({ hurry: 1 });
  assert.ok(await sendNotice(undefined, "order.updated"), "word of anything but a payment is only read");

  // The register's own number is on the payment, so the two can be matched in Square.
  await tell({ seed: SHOP });
  const typed = await ask("POST", "/api/pos/checkout", { cart: [{ item: RUST, quantity: 1 }], amount: 40, tenderType: "SQUARE_CARD", sourceId: "card", ...AT_MARKET });
  assert.strictEqual((await asked()).body.reference_id, typed.body.orderId);
  const [receipt] = await mailTo(ANA);
  assert.ok(receipt.subject.startsWith("Your Hook & Chain receipt #"), receipt.subject);
  assert.ok(receipt.text.includes("Hi Ana, thank you for shopping with us at Oak Cliff Market. Here's your receipt."), receipt.text);
  assert.ok(receipt.text.includes("\nBag: Sam Clutch in Rust, $45.00\nDiscount: -$5.00\nPaid: $40.00\n"), receipt.text);
  assert.ok(receipt.html.includes("navy.jpg"), "with a photo of the bag");

  // In the studio, with nobody's name.
  await tell({ seed: SHOP });
  const inStudio = await ask("POST", "/api/pos/checkout", { cart: [{ item: RUST, quantity: 1 }], amount: 45, tenderType: "SQUARE_POS", marketId: "studio-in-person", customerEmail: ANA });
  const kept = await saved(`orders/${inStudio.body.orderId}`);
  assert.deepStrictEqual([kept.origin, kept.marketId, kept.marketName, kept.status, kept.tenderType, kept.totalAmount], ["Studio_In_Person", null, "Dallas Atelier Studio (In-Person)", "Paid & Complete", "SQUARE_POS", 45]);
  assert.ok((await mailTo(ANA))[0].text.includes("Hi there, thank you for shopping with us at our Dallas studio."));
  assert.deepStrictEqual(await customerPage(inStudio.body.orderId), ["in-person", "our Dallas studio", "Sam Clutch in Rust", false]);
  const { firstName, bagName } = (await ask("GET", `/api/public/review-eligibility/${inStudio.body.orderId}`)).body;
  assert.deepStrictEqual([firstName, bagName], ["", "Sam Clutch in Rust"], "the review page doesn't greet a stand-in name");
  for (const kind of ["shipped", "pickup"]) {
    const refused = await preview(inStudio.body.orderId, kind);
    assert.deepStrictEqual([refused.status, refused.body.error], [400, "The customer took this bag home, so there’s nothing to ship or pick up."], kind);
  }
  assert.strictEqual((await preview(inStudio.body.orderId, "thanks")).status, 200);
  assert.deepStrictEqual(await review(inStudio.body.orderId), ["rust", "Sam Clutch in Rust", "sam-clutch-in-rust"], "a review shows with the bag that was sold");
  // An older sale of two of one bag, with a stand-in where its colour goes. A pickup may have a tracking number left on it.
  const older = { id: "older1", origin: "Market_POS", status: "Paid & Complete", items: [{ id: "navy", name: NAVY.name, quantity: 2, price: 140 }], yarnColorName: "As Sold at Market", totalAmount: 280, customerName: "Walk-up Patron" };
  const pickup = { id: "pickup1", bagName: NAVY.name, status: "Pickup", deliveryMethod: "pickup", trackingNumber: "9400", total: 140 };
  await tell({ seed: { ...SHOP, "orders/older1": older, "orders/pickup1": pickup } });
  assert.deepStrictEqual(await customerPage("older1"), ["in-person", "", "2 × Chelsea in Navy", true]);
  assert.strictEqual((await ask("GET", "/api/public/orders/older1")).body.colour, "", "nobody bought a bag in \"As Sold at Market\"");
  assert.deepStrictEqual(await review("older1"), ["navy", NAVY.name, "chelsea-in-navy"], "a review is about the bag, however many were bought");
  assert.strictEqual((await ask("GET", "/api/public/orders/pickup1")).body.trackingNumber, "", "there is nothing to follow for a pickup");

  // ---- Paid in the Square app, from the register ----
  const cart = [{ item: NAVY, quantity: 1 }, { item: RUST, quantity: 2 }];
  const note = squareAppNote(cart);
  assert.ok(shopsOwnNote(note));
  const saveSale = () => ask("POST", "/api/pos/checkout", { cart, amount: 230, tenderType: "SQUARE_POS", ...AT_MARKET });
  const lines: Record<string, any> = {
    "on the payment": { note },
    "on the line": { line: { name: "Custom Amount", quantity: "1", note } },
    "as the line's name": { line: { name: note, quantity: "1" } },
    "with how it was paid": { tender: { type: "CARD", note } }
  };
  let tapped = 0;
  for (const [where, { note: onPayment, line, tender }] of Object.entries(lines)) {
    for (const first of ["sale", "notice"]) {
      await tell({ seed: SHOP });
      const id = `tapped${++tapped}`;
      await tell({ squareOrder: { id: `order_${id}`, line_items: line ? [line] : [], tenders: tender ? [tender] : [] } });
      const tell2 = () => squareTells({ id, order_id: `order_${id}`, status: "COMPLETED", source_type: "CARD", amount_money: { amount: 23000 }, note: onPayment, buyer_email_address: ANA, application_details: { square_product: "SQUARE_POS" } });
      if (first === "notice") await tell2();
      const sale = await saveSale();
      if (first === "sale") await tell2();
      assert.strictEqual(sale.status, 200, JSON.stringify(sale.body));
      const after = await shop();
      assert.deepStrictEqual([after.orders, after.left], [[`orders/${sale.body.orderId}`], [4, 3]], `the register's note ${where}, ${first} first: counted once`);
      assert.deepStrictEqual(after.mails.map((mail) => mail.replace(/#.*/, "#")), [`${ANA}: Your Hook & Chain receipt #`], `the register's note ${where}, ${first} first: one receipt`);
    }
  }

  // ---- A pay link charges what the seller saw ----
  const link = (over: any = {}) =>
    ask("POST", "/api/square/create-payment-link", {
      cartItems: [{ item: RUST, quantity: 1 }, { item: NAVY, quantity: 1 }],
      totalAmount: 185,
      customerDetails: { name: "Patron", email: ANA },
      orderType: "Pop-Up Market Remote Sale",
      notes: "Market: Oak Cliff Market",
      ...over
    });
  /** What Square charges for an order: its lines, less its discounts. */
  const charged = (order: any) =>
    order.line_items.reduce((sum: number, line: any) => sum + line.base_price_money.amount * Number(line.quantity), 0) -
    (order.discounts || []).reduce((sum: number, off: any) => sum + off.amount_money.amount, 0);
  for (const [what, over, cents] of [
    ["full price", {}, 18500],
    ["$20 off", { totalAmount: 165 }, 16500],
    ["$20 off two of one bag", { totalAmount: 210, cartItems: [{ item: RUST, quantity: 2 }, { item: NAVY, quantity: 1 }] }, 21000],
    ["a bag without a price", { totalAmount: 140, cartItems: [{ item: { ...RUST, price: 0, retailPrice: 0 }, quantity: 1 }, { item: NAVY, quantity: 1 }] }, 14000],
    ["cents", { totalAmount: 160.55 }, 16055],
    ["more than the prices", { totalAmount: 200 }, 20000]
  ] as Array<[string, any, number]>) {
    await tell({ seed: SHOP });
    const made = await link(over);
    assert.strictEqual(made.status, 200, `${what}: ${JSON.stringify(made.body)}`);
    const { order } = (await asked()).body;
    assert.strictEqual(charged(order), cents, `pay link, ${what}: ${JSON.stringify(order)}`);
    assert.ok(order.line_items.every((line: any) => line.base_price_money.amount > 0), `${what}: Square needs a price on every line`);
    assert.ok((order.discounts || []).every((off: any) => off.scope === "ORDER" && off.uid && off.name && off.amount_money.amount > 0 && off.amount_money.currency === "USD"));
    const named = order.line_items.map((line: any) => line.name).join();
    assert.ok(named.includes(RUST.name) && named.includes(NAVY.name), `${what}: ${named}`);
    assert.strictEqual((await saved(`orders/${made.body.orderId}`)).totalAmount, cents / 100);
  }

  // A deposit on a bag's price: the rest is still to pay, so Square's page doesn't call it a discount.
  await tell({ seed: SHOP });
  await link({ orderType: "Bespoke Commission Deposit", totalAmount: 60, cartItems: [{ item: NAVY, quantity: 1 }] });
  const part = (await asked()).body.order;
  assert.deepStrictEqual([part.line_items.map((line: any) => [line.name, line.base_price_money.amount]), "discounts" in part], [[["Deposit: Chelsea in Navy - Hook & Chain", 6000]], false]);

  // Once it is paid: one payment on its order, and the right email for each kind of link.
  const paidLink = async (over: any = {}) => {
    await tell({ seed: SHOP });
    const made = await link(over);
    const call = await asked();
    assert.deepStrictEqual((await shop()).mails, [], "nobody is emailed before the link is paid");
    assert.strictEqual((await ask("GET", `/api/public/orders/${made.body.orderId}`)).body.status, "Pending_Payment");
    await squareTells(paymentOf(call, { id: `paid_${call.made}`, order_id: call.made, amount_money: { amount: charged(call.body.order) }, note: undefined }));
    const order = await saved(`orders/${made.body.orderId}`);
    const mails = await mailTo(ANA);
    assert.deepStrictEqual([await paths("orders"), order.payments.map((p: any) => p.amount), mails.length], [[`orders/${made.body.orderId}`], [charged(call.body.order) / 100], 1]);
    return { order, mail: mails[0], page: await customerPage(made.body.orderId), fits: [(await preview(order.id, "shipped")).status, (await preview(order.id, "pickup")).status] };
  };
  const BOTH = "Sam Clutch in Rust, Chelsea in Navy";
  const there = await paidLink({ totalAmount: 165, inPerson: true, marketId: "m1", marketName: "Oak Cliff Market" });
  assert.deepStrictEqual([there.order.inPerson, there.order.marketId, there.order.marketName, there.order.origin], [true, "m1", "Oak Cliff Market", "Remote_Invoice"]);
  assert.strictEqual(there.order.status, "Paid & Complete", "they paid and left with it, so nothing is left to do");
  assert.deepStrictEqual([there.page, there.fits], [["in-person", "Oak Cliff Market", BOTH, true], [400, 400]]);
  assert.strictEqual((await review(there.order.id))[0], "", "nobody knows which of the two a review is about");
  assert.ok(there.mail.subject.startsWith("Your Hook & Chain receipt #") && there.mail.text.includes("shopping with us at Oak Cliff Market") && there.mail.text.includes("\nDiscount: -$20.00\nPaid: $165.00\n"), there.mail.text);
  const inTheStudio = await paidLink({ inPerson: true, marketId: "studio-in-person", marketName: "Dallas Atelier Studio (In-Person)" });
  assert.deepStrictEqual([inTheStudio.order.marketId, inTheStudio.order.marketName, inTheStudio.order.status], [null, "Dallas Atelier Studio (In-Person)", "Paid & Complete"]);
  assert.deepStrictEqual(inTheStudio.page, ["in-person", "our Dallas studio", BOTH, true]);
  assert.ok(inTheStudio.mail.text.includes("shopping with us at our Dallas studio."), inTheStudio.mail.text);
  const away = await paidLink();
  assert.deepStrictEqual(["inPerson" in away.order, "marketName" in away.order, away.order.status], [false, false, "Paid In Full"]);
  assert.deepStrictEqual([away.page, away.fits], [["", "", BOTH, true], [200, 200]], "nobody has asked about pickup or shipping, so the page and the emails leave it open");
  assert.ok(away.mail.subject.startsWith("Order confirmed #") && away.mail.text.includes("We'll be in touch about pickup or shipping.") && !/free shipping|tracking/i.test(away.mail.text), away.mail.text);
  assert.ok(away.mail.html.includes("navy.jpg"), "with a photo of the first bag");
  const deposit = await paidLink({ orderType: "Bespoke Commission Deposit", inPerson: true, totalAmount: 60, cartItems: [{ item: { id: "custom_1", name: "Chelsea in Sage", retailPrice: 60, price: 60 }, quantity: 1 }] });
  assert.ok(deposit.mail.subject.startsWith("Your custom order #") && deposit.mail.text.includes("\nItem: Chelsea in Sage, $60.00\nPaid: $60.00\n") && !/tracking|receipt/i.test(deposit.mail.text), deposit.mail.text);
  assert.deepStrictEqual([deposit.order.status, deposit.page], ["Paid In Full", ["", "", "Chelsea in Sage", false]], "that bag still has to be made");

  // A second link for the same bags names them too.
  await tell({ seed: SHOP });
  const again = (await link()).body.orderId;
  assert.strictEqual((await ask("POST", `/api/orders/${again}/balance-link`, {})).status, 200);
  const number = displayOrderNumber({ id: again });
  assert.ok(/^[A-Z0-9]{4,8}$/.test(number), number);
  assert.strictEqual((await asked()).body.order.line_items[0].name, `Remaining Balance — ${BOTH} (#${number})`, "the customer reads the order number of their emails and their order page");

  // A quote that becomes an order gets a link for its deposit. Pressed again, it is the same order with the same link.
  const QUOTE = { id: "q1", customerName: "Ana Ruiz", customerEmail: ANA, status: "accepted", styleId: "s1", styleName: "Ella B", yarnColorName: "Sand", breakdown: { basePrice: 120, addOns: [], finalTotal: 120, depositDue: 60 }, createdAt: ago(2) };
  await tell({ seed: { ...SHOP, "quotes/q1": QUOTE } });
  const become = () => ask("POST", "/api/quotes/q1/convert-to-order", { depositDue: 60 });
  const { order: ordered, depositLinkUrl } = (await become()).body;
  const forDeposit = await asked();
  assert.deepStrictEqual(forDeposit.body.order.line_items.map((line: any) => [line.name, line.base_price_money.amount]), [[`Commission Deposit — Ella B (#${displayOrderNumber(ordered)})`, 6000]]);
  assert.ok(depositLinkUrl.startsWith("https://square.example/") && ordered.balancePaymentLinkUrl === depositLinkUrl, depositLinkUrl);
  const pressedAgain = (await become()).body;
  assert.deepStrictEqual([pressedAgain.order.id, pressedAgain.depositLinkUrl, (await asked()).made], [ordered.id, depositLinkUrl, forDeposit.made], "no second order, and no second link");

  // A link for the rest of a custom order is still added to that order.
  await tell({ seed: { ...SHOP, "orders/comm_1": { id: "comm_1", bagName: "Chelsea", total: 200, payments: [{ id: "p1", amount: 100, method: "square", type: "deposit" }], status: "Ready", customerEmail: ANA, confirmationEmailSentAt: "2026-12-01T10:00:00.000Z" } } });
  await squareTells({ id: "rest1", order_id: "order_rest1", status: "COMPLETED", amount_money: { amount: 10000 }, note: "Hook & Chain Balance Payment (#comm_1)", reference_id: "comm_1" });
  const rest = await saved("orders/comm_1");
  assert.deepStrictEqual([rest.amountPaid, rest.balanceDue, rest.payments.length, (await shop()).left], [200, 0, 2, [5, 5]]);
  // What Square took is changed or given back in Square, not here.
  for (const [method, body] of [["PUT", { amount: 60, method: "cash" }], ["DELETE", undefined]] as const) {
    const { status, body: reply } = await ask(method, `/api/orders/comm_1/payments/${rest.payments[1].id}`, body);
    assert.deepStrictEqual([status, reply.error, await saved("orders/comm_1")], [400, "Square payments are read-only. Change this in Square.", rest]);
  }

  // How a payment finds its order: each way does by itself, because links that were sent long ago don't have them all
  const OWED = { id: "comm_1", bagName: "Chelsea", total: 300, payments: [{ id: "p1", amount: 100, method: "square", type: "deposit" }], status: "Placed", customerEmail: ANA };
  let parts = 0;
  /** Square takes a payment for that order. Answers with the order. */
  const paidPart = async (over: any, inSquare: any, order: any = OWED) => {
    await tell({ seed: { ...SHOP, "orders/comm_1": order } });
    const id = `part${++parts}`;
    await tell({ squareOrder: { id: `order_${id}`, ...inSquare } });
    await squareTells({ id, order_id: `order_${id}`, status: "COMPLETED", amount_money: { amount: 5000 }, ...over });
    return saved("orders/comm_1");
  };
  for (const [way, over, inSquare] of [
    ["the studio's pay link", {}, { metadata: { firebaseOrderId: "comm_1" } }],
    ["its link for the rest", {}, { metadata: { orderId: "comm_1" } }],
    ["the payment's reference", { reference_id: "comm_1" }, {}],
    ["the words on the payment", { note: "Hook & Chain Balance Payment (#comm_1)" }, {}],
    ["the reference of Square's order", {}, { reference_id: "comm_1" }]
  ] as Array<[string, any, any]>) {
    const { payments, balanceDue } = await paidPart(over, inSquare);
    assert.deepStrictEqual([payments.map((p: any) => p.amount), balanceDue], [[100, 50], 150], way);
  }
  // What the studio reads there: what it was for, the day it was paid, and a line in the order's history
  for (const [what, before, amount, paymentType, type] of [
    ["the first part", [], 50, undefined, "deposit"],
    ["one more part", OWED.payments, 50, undefined, "other"],
    ["the rest, when the price has gone up since", OWED.payments, 50, "balance", "balance"],
    ["all that was left", OWED.payments, 200, undefined, "balance"]
  ] as Array<[string, any[], number, string | undefined, string]>) {
    const { payments, activityLog } = await paidPart({ amount_money: { amount: amount * 100 }, created_at: ago(1) }, { metadata: { orderId: "comm_1", paymentType } }, { ...OWED, payments: before });
    const added = payments.at(-1);
    const noted = activityLog.filter(({ summary }: any) => summary === `Square payment received ($${amount}.00)`);
    assert.deepStrictEqual([payments.length, added.amount, added.type, added.date.slice(0, 10), noted.length], [before.length + 1, amount, type, ago(1).slice(0, 10), 1], what);
  }
  // The email goes to the address on the order. Without one, it goes to the address that the customer gave Square
  for (const [contact, to] of [[{ customerEmail: ANA }, ANA], [{ customerEmail: "", customerContact: ANA }, ANA], [{ customerEmail: "", customerContact: "2145550100" }, BEA]] as Array<[any, string]>) {
    await paidPart({ buyer_email_address: BEA }, { reference_id: "comm_1" }, { ...OWED, ...contact });
    assert.deepStrictEqual((await tell({ mails: true })).map((mail: any) => mail.to), [to], JSON.stringify(contact));
  }

  // A customer gets three of these emails a day at the most. A payment after that counts like any other.
  const IN_FULL = { [`email_rate_limits/${Buffer.from(ANA).toString("base64url")}`]: { timestamps: [Date.now(), Date.now(), Date.now()] } };
  await tell({ seed: { ...SHOP, ...IN_FULL, "orders/comm_1": { id: "comm_1", bagName: "Chelsea", total: 200, payments: [], status: "Placed", customerEmail: ANA } } });
  await squareTells({ id: "rest3", order_id: "order_rest3", status: "COMPLETED", amount_money: { amount: 20000 }, note: "Hook & Chain Balance Payment (#comm_1)", reference_id: "comm_1" });
  assert.deepStrictEqual([(await saved("orders/comm_1")).balanceDue, await mailTo(ANA)], [0, []]);

  // ---- Paid on Square's own page, from the shop ----
  for (const [deliveryMethod, says] of [["shipping", "Free shipping to 1 Elm St, Dallas, TX"], ["pickup", "Pickup in Dallas"]]) {
    await tell({ seed: SHOP });
    const session = await ask("POST", "/api/ready-made/checkout-session", { bagId: "navy", ...BUYER, deliveryMethod });
    assert.strictEqual(session.status, 200, JSON.stringify(session.body));
    const call = await asked();
    await squareTells({ id: `page_${deliveryMethod}`, order_id: call.made, status: "COMPLETED", amount_money: { amount: 14000 }, note: call.body.payment_note, buyer_email_address: ANA });
    const after = await shop();
    assert.deepStrictEqual([after.orders, after.left], [[`orders/sq_order_page_${deliveryMethod}`], [4, 5]], deliveryMethod);
    const [mail] = await mailTo(ANA);
    assert.ok(mail.subject.startsWith("Order confirmed: Chelsea in Navy #") && mail.text.includes(`\nDelivery: ${says}\n`), mail.text);
    const [told] = await mailTo(STUDIO);
    assert.ok(told.text.includes(`\nDelivery: ${deliveryMethod === "pickup" ? "Pickup in Dallas" : "Shipping"}`), told.text);
    const order = await saved(`orders/sq_order_page_${deliveryMethod}`);
    assert.deepStrictEqual([order.status, order.origin, "inPerson" in order, order.deliveryMethod], ["Paid In Full", undefined, false, deliveryMethod]);
    assert.deepStrictEqual(await customerPage(order.id), [deliveryMethod, "", "Chelsea in Navy", false]);
    const [fitting, other, reason] = deliveryMethod === "pickup" ? ["pickup", "shipped", "This is a pickup order. Send “Ready for pickup” instead."] : ["shipped", "pickup", "This order ships. Send “It’s on its way” instead."];
    assert.strictEqual((await preview(order.id, fitting)).status, 200);
    assert.deepStrictEqual((await preview(order.id, other)).body, { success: false, error: reason });
  }
  // A payment can take a while to go through. The first notice of it isn't a sale yet, and the last one is.
  const ON_PAGE = { bagId: "navy", bagName: NAVY.name, deliveryMethod: "shipping", holdSessionId: "hold_1" };
  const HELD = { ...SHOP, "materials/navy": { ...SHOP["materials/navy"], checkoutHold: { active: true, sessionId: "hold_1", expiresAt: "2099-01-01T00:00:00.000Z" } } };
  await tell({ seed: HELD });
  await tell({ squareOrder: { id: "order_slow1", metadata: ON_PAGE, line_items: [{ name: NAVY.name, quantity: "1" }] } });
  const slow = { id: "slow1", order_id: "order_slow1", amount_money: { amount: 14000 }, buyer_email_address: ANA };
  // A card that was refused isn't one either, and the bag stays the customer's while they try another
  for (const status of ["PENDING", "FAILED", "CANCELED"]) {
    await squareTells({ ...slow, status });
    assert.deepStrictEqual([await shop(), await saved("materials/navy")], [NOTHING, HELD["materials/navy"]], status);
  }
  // "APPROVED": the card is good for it, and Square collects the money a little later
  for (const status of ["APPROVED", "COMPLETED"]) {
    await squareTells({ ...slow, status });
    assert.deepStrictEqual([(await shop()).left, (await mailTo(ANA)).length, (await saved("materials/navy")).checkoutHold], [[4, 5], 1, undefined], status);
  }
  // Square repeats a notice it got no answer to, and by then the server may have started afresh.
  await tell({ seed: { ...SHOP, "squareTransactions/again1": { id: "again1", bagId: "navy", inventoryDecremented: true } } });
  await tell({ squareOrder: { id: "order_again1", metadata: { bagId: "navy", bagName: NAVY.name, deliveryMethod: "shipping" }, line_items: [{ name: NAVY.name, quantity: "1" }] } });
  await squareTells({ id: "again1", order_id: "order_again1", status: "COMPLETED", amount_money: { amount: 14000 } });
  assert.deepStrictEqual(await shop(), NOTHING, "a payment that was counted before is not counted again");
  // The studio can delete an order, and Square may still write about its payment afterwards.
  await tell({ seed: SHOP });
  await tell({ squareOrder: { id: "order_gone1", metadata: ON_PAGE, line_items: [{ name: NAVY.name, quantity: "1" }] } });
  const gone = { id: "gone1", order_id: "order_gone1", status: "COMPLETED", amount_money: { amount: 14000 }, buyer_email_address: ANA };
  await squareTells(gone);
  assert.strictEqual((await ask("DELETE", "/api/orders/sq_order_gone1")).status, 200);
  const afterDeleting = await shop();
  await squareTells(gone);
  assert.deepStrictEqual([await shop(), afterDeleting.orders], [afterDeleting, []], "a deleted order doesn't come back");
  // Money that was given back, and an old payment that the shop never heard of, aren't new sales.
  for (const [id, over] of Object.entries({ given_back: { refunded_money: { amount: 14000 } }, from_last_week: { created_at: ago(7) } })) {
    await tell({ seed: SHOP });
    await tell({ squareOrder: { id: "order_gone1", metadata: ON_PAGE, line_items: [{ name: NAVY.name, quantity: "1" }] } });
    await squareTells({ ...gone, id, ...over });
    assert.deepStrictEqual(await shop(), NOTHING, id);
  }
  await tell({ squareOrder: { id: "order_gone1", metadata: ON_PAGE, line_items: [{ name: NAVY.name, quantity: "1" }] } });
  await squareTells({ ...gone, id: "a_day_late", created_at: ago(1), refunded_money: { amount: 2000 } });
  assert.deepStrictEqual([(await saved("orders/sq_order_a_day_late")).createdAt.slice(0, 10), (await shop()).left], [ago(1).slice(0, 10), [4, 5]], "Square can be a day late, and part of it may be given back");
  // The customer has had three emails today: that is no reason to lose the sale.
  await tell({ seed: { ...SHOP, ...IN_FULL } });
  await tell({ squareOrder: { id: "order_full1", metadata: { ...ON_PAGE, customerName: "Ana Ruiz", customerEmail: ANA }, line_items: [{ name: NAVY.name, quantity: "1" }] } });
  await squareTells({ id: "full1", order_id: "order_full1", status: "COMPLETED", amount_money: { amount: 14000 } });
  const unmailed = await shop();
  assert.deepStrictEqual([unmailed.orders, unmailed.left, unmailed.mails], [["orders/sq_order_full1"], [4, 5], [`${STUDIO}: New order: Chelsea in Navy ($140.00) from Ana`]]);
  // What was bought is in Square's own order. While that can't be read, Square is asked to write again.
  for (const squareRefuses of [503, 429, "silent"]) {
    await tell({ seed: SHOP });
    await ask("POST", "/api/ready-made/checkout-session", { bagId: "navy", ...BUYER });
    const payment = await tell({ payPage: {} });
    await tell({ squareRefuses, hurry: 100 });
    assert.strictEqual(await sendNotice(payment), false, String(squareRefuses));
    assert.deepStrictEqual(await shop(), NOTHING);
    await tell({ squareRefuses: false, hurry: 1 });
    await squareTells(payment);
    const { shippingAddress, customerName } = await saved(`orders/sq_order_${payment.id}`);
    assert.deepStrictEqual([shippingAddress, customerName, (await shop()).left], [BUYER.shippingAddress, BUYER.customerName, [4, 5]]);
  }

  // ---- Square sends a notice again until the shop says that it has it, so the shop only says so once everything is saved ----
  const LEATHER = { id: "lp-belgrave", name: "Belgrave 25", price: 300, material: "leather" };
  const BELGRAVE = { name: "Belgrave 25", price: 300, photos: [PHOTO], visible: true };
  const STOCKED = {
    ...SHOP,
    "leatherPieces/lp-belgrave": { ...BELGRAVE, id: "lp-belgrave", status: "available" },
    "leatherPieces/lp-other": { ...BELGRAVE, id: "lp-other", status: "available" },
    "leatherPieces/lp-held": { ...BELGRAVE, id: "lp-held", status: "on-hold", holdId: "hold_1" },
    "orders/hold_1": {
      id: "hold_1", heldBag: true, material: "leather", bagName: "Belgrave 25", total: 300, status: "Deposit Paid", customerEmail: ANA,
      items: [{ item: { ...LEATHER, id: "lp-held" }, quantity: 1 }], payments: [{ id: "p2", amount: 150, method: "square", type: "deposit" }]
    }
  };
  const CUSTOM = { id: "comm_1", bagName: "Chelsea", total: 200, payments: [{ id: "p1", amount: 100, method: "square", type: "deposit" }], status: "Ready", customerEmail: ANA };
  const PAID: Array<[what: string, sell: () => Promise<any>, leatherSold?: string[]]> = [
    ["a bag paid for on Square's page", async () => {
      await askAsCustomer("POST", "/api/ready-made/checkout-session", { bagId: "navy", ...BUYER });
      const call = await asked();
      return { order_id: call.made, amount_money: { amount: 14000 }, note: call.body.payment_note, buyer_email_address: ANA };
    }],
    ["a pay link", async () => {
      await link({ inPerson: true, marketId: "m1", marketName: "Oak Cliff Market" });
      return { order_id: (await asked()).made, amount_money: { amount: 18500 } };
    }],
    ["a pay link with two leather bags", async () => {
      await link({ cartItems: [{ item: LEATHER, quantity: 1 }, { item: { ...LEATHER, id: "lp-other" }, quantity: 1 }], totalAmount: 600 });
      return { order_id: (await asked()).made, amount_money: { amount: 60000 } };
    }, ["belgrave", "other"]],
    ["the deposit for a leather bag on hold", async () => {
      await ask("POST", "/api/leather-pieces/lp-belgrave/hold", { name: "Ana Ruiz", email: ANA });
      return { order_id: (await asked()).made, amount_money: { amount: 15000 } };
    }],
    ["the rest for a leather bag on hold", async () => {
      await ask("POST", "/api/orders/hold_1/balance-link", {});
      return { order_id: (await asked()).made, amount_money: { amount: 15000 } };
    }, ["held"]],
    ["the rest of a custom order", async () => ({ order_id: "order_rest2", amount_money: { amount: 10000 }, note: "Hook & Chain Balance Payment (#comm_1)", reference_id: "comm_1" })],
    ["a sale in the Square app alone", async () => {
      await tell({ squareOrder: { id: "order_alone", line_items: [{ name: NAVY.name, quantity: "1" }] } });
      return { order_id: "order_alone", amount_money: { amount: 14000 }, buyer_email_address: ANA, application_details: { square_product: "SQUARE_POS" } };
    }],
    ["several bags in the Square app alone, for a customer who left no email", async () => {
      await tell({ squareOrder: { id: "order_several", line_items: [{ name: NAVY.name, quantity: "2" }, { name: RUST.name, quantity: "1" }, { name: LEATHER.name, quantity: "1" }] } });
      return { order_id: "order_several", amount_money: { amount: 62500 }, application_details: { square_product: "SQUARE_POS" } };
    }, ["belgrave"]],
    ["a pay link whose order the studio has deleted", async () => {
      const made = await link();
      const call = await asked();
      await ask("DELETE", `/api/orders/${made.body.orderId}`);
      return { order_id: call.made, amount_money: { amount: 18500 }, buyer_email_address: ANA };
    }]
  ];
  /** What a payment leaves behind: its order, the bags that are left, and who was emailed. */
  const leftBehind = async () => {
    const orders: any[] = (await ask("GET", "/api/orders")).body.orders;
    const kept = orders.map(({ status, payments, confirmationEmailRecipient }) => [status, payments.map((p: any) => p.amount), confirmationEmailRecipient]);
    const { left, mails } = await shop();
    return { orders: kept, left, leather: await Promise.all(["belgrave", "other", "held"].map(async (id) => `${id} ${(await saved(`leatherPieces/lp-${id}`)).status}`)), mails: mails.map((mail) => mail.replace(/#.*/, "#")).sort() };
  };
  let paidFor = 0;
  for (const [what, sell, leatherSold = []] of PAID) {
    /** Sells it, breaks something, and sends the notice of its payment. */
    const pay = async (trouble: Record<string, unknown> = {}) => {
      await tell({ seed: { ...STOCKED, "orders/comm_1": CUSTOM } });
      await ask("GET", "/api/db/state");
      await ask("DELETE", "/api/leather-pieces/none"); // shoppers get no list from an earlier shop
      await ask("GET", "/api/leather-pieces");
      const payment = { ...(await sell()), id: `kept${++paidFor}`, status: "COMPLETED", source_type: "CARD" };
      await tell({ refuseSaves: false, refuseReads: false, ...trouble });
      return { payment, taken: await sendNotice(payment) };
    };
    const good = await pay();
    assert.ok(good.taken, what);
    const [count, looks, whole] = [await tell({ taken: true }), await tell({ looks: true }), await leftBehind()];
    assert.ok(whole.mails.length && count > 1, `${what}: ${JSON.stringify(whole)}`);
    assert.deepStrictEqual(whole.leather.filter((bag) => / sold-out$/.test(bag)), leatherSold.map((bag) => `${bag} sold-out`), `${what}: the leather bags it sells`);
    for (const refuseReads of [true, false]) {
      await tell({ refuseReads });
      const seen: any[] = (await askAsCustomer("GET", "/api/public/leather-pieces")).body.data;
      assert.deepStrictEqual(seen.map((bag) => `${bag.id.slice(3)} ${bag.status}`).sort(), [...whole.leather].sort(), `${what}: what shoppers see${refuseReads ? " while the records can't be read" : ""}`);
    }
    const troubles: Array<[string, Record<string, unknown>]> = [["nothing can be read", { refuseReads: true }]];
    for (let n = 1; n <= count; n++) troubles.push([`save ${n} of ${count} is refused`, { refuseSaves: n }], [`every save from number ${n} is refused`, { refuseSaves: true, afterTaking: n - 1 }]);
    for (let n = 1; n <= looks; n++) troubles.push([`look ${n} of ${looks} fails`, { refuseReads: n }]);
    for (const [trouble, broken] of troubles) {
      const { payment, taken } = await pay(broken);
      await tell({ refuseSaves: false, refuseReads: false });
      if (taken) assert.deepStrictEqual(await leftBehind(), whole, `${what}, while ${trouble}: the shop says it has the payment, and it isn't all saved`);
      assert.ok(await sendNotice(payment), `${what}, after ${trouble}: refused for good`);
      assert.deepStrictEqual(await leftBehind(), whole, `${what}, after ${trouble}: counted exactly once when Square sends the notice again`);
    }
  }

  // ---- When Square's own order can't be looked up, the shop finds its order by the number Square gave it ----
  const REST_TO_PAY = { ...SHOP, "orders/comm_1": { ...CUSTOM, balanceSquareOrderId: "order_rest3" } };
  /** The server starts afresh and knows no order yet, and the notice of the payment comes in. */
  const paidAfterRestart = async (trouble: Record<string, unknown> = {}) => {
    await tell({ seed: {} });
    await ask("GET", "/api/db/state");
    await tell({ seed: REST_TO_PAY, ...trouble });
    const taken = await sendNotice({ id: `rest${++paidFor}`, order_id: "order_rest3", status: "COMPLETED", source_type: "CARD", amount_money: { amount: 10000 } });
    const looks: number = await tell({ looks: true });
    await tell({ refuseReads: false });
    const orders: any[] = (await ask("GET", "/api/orders")).body.orders;
    return { taken, looks, orders: orders.map(({ id, payments }) => [id, payments.map((p: any) => p.amount)]) };
  };
  const found = await paidAfterRestart();
  assert.deepStrictEqual([found.taken, found.orders], [true, [["comm_1", [100, 100]]]], "the rest of a custom order, paid after a restart");
  for (let n = 1; n <= found.looks; n++) {
    const { taken, orders } = await paidAfterRestart({ refuseReads: n });
    if (taken) assert.deepStrictEqual(orders, found.orders, `the rest of a custom order, paid after a restart, while look ${n} of ${found.looks} fails: the shop says it has the payment, and it isn't on its order`);
  }

  // A pay link keeps Square's number too.
  await tell({ seed: SHOP });
  const linked = `orders/${(await link()).body.orderId}`;
  const inSquare = (await asked()).made;
  await tell({ seed: { ...SHOP, [linked]: await saved(linked) } });
  await squareTells({ id: "linked1", order_id: inSquare, status: "COMPLETED", source_type: "CARD", amount_money: { amount: 18500 }, created_at: ago(20) });
  assert.deepStrictEqual([await paths("orders"), (await saved(linked)).payments.map((p: any) => p.amount), (await shop()).left], [[linked], [185], [5, 5]], "however long ago it was paid");

  // ---- A link is paid after its order was deleted: the money is written down, and the studio finds out whose it was ----
  await tell({ seed: SHOP });
  const deleted = (await link()).body.orderId;
  const forDeleted = paymentOf(await asked(), { id: "late1", order_id: (await asked()).made, amount_money: { amount: 18500 }, buyer_email_address: ANA });
  assert.strictEqual((await ask("DELETE", `/api/orders/${deleted}`)).status, 200);
  await squareTells(forDeleted);
  const late = await saved("orders/sq_order_late1");
  assert.deepStrictEqual([await paths("orders"), late.amountPaid, late.origin, late.notes, late.items.map((line: any) => line.name)], [
    ["orders/sq_order_late1"], 185, "Remote_Invoice", "Check this order: it was deleted in the studio, and then its link was paid.", [RUST.name, NAVY.name]
  ]);
  assert.ok((await mailTo(STUDIO))[0].text.includes("\nType: Pay link\n"));
  assert.deepStrictEqual((await shop()).left, [5, 5], "a pay link's crochet bags are counted by hand");
  // A link for the rest says whose it was.
  await tell({ seed: { ...SHOP, "orders/comm_1": { ...CUSTOM, customerName: "Ana Ruiz" } } });
  assert.strictEqual((await ask("POST", "/api/orders/comm_1/balance-link", {})).status, 200);
  const forRest = await tell({ payPage: {} });
  assert.strictEqual((await ask("DELETE", "/api/orders/comm_1")).status, 200);
  await squareTells(forRest);
  const { customerName: whose, amountPaid: theRest } = await saved(`orders/sq_order_${forRest.id}`);
  assert.deepStrictEqual([await paths("orders"), whose, theRest], [[`orders/sq_order_${forRest.id}`], "Ana Ruiz", 100]);
  // Paid first and deleted afterwards, it stays deleted.
  await tell({ seed: SHOP });
  const done = (await link()).body.orderId;
  const forDone = paymentOf(await asked(), { id: "done1", order_id: (await asked()).made, amount_money: { amount: 18500 } });
  await squareTells(forDone);
  await ask("DELETE", `/api/orders/${done}`);
  await squareTells(forDone);
  assert.deepStrictEqual([await paths("orders"), (await shop()).left], [[], [5, 5]]);

  // ---- Rung up in the Square app alone, without the register ----
  await tell({ seed: SHOP });
  await ask("GET", "/api/db/state");
  await tell({ squareOrder: { id: "order_direct1", line_items: [{ name: NAVY.name, quantity: "1", base_price_money: { amount: 14000 } }] } });
  await squareTells({ id: "direct1", order_id: "order_direct1", status: "COMPLETED", amount_money: { amount: 14000 }, buyer_email_address: ANA, application_details: { square_product: "SQUARE_POS" } });
  assert.deepStrictEqual((await shop()).left, [4, 5], "its bag comes off the shelf");
  const [direct] = await mailTo(ANA);
  assert.ok(direct.subject.startsWith("Your Hook & Chain receipt #") && direct.text.includes("\nBag: Chelsea in Navy, $140.00\nPaid: $140.00\n") && !/ship |shipping:|tracking/i.test(direct.text), direct.text);
  assert.strictEqual((await saved("orders/sq_order_direct1")).status, "Paid & Complete", "the customer has the bag");
  const [directTold] = await mailTo(STUDIO);
  assert.ok(directTold.text.includes("Chelsea in Navy") && !/Delivery|Shipping|Customer:/.test(directTold.text), directTold.text);
  assert.strictEqual(directTold.subject, "New order: Chelsea in Navy ($140.00) from a customer", "a stand-in name isn't the customer's");
  assert.deepStrictEqual(await customerPage("sq_order_direct1"), ["in-person", "", "Chelsea in Navy", false], "nobody said where it was sold");
  // A bill sent from Square: paid, and nobody has asked how the bag gets to the customer.
  await tell({ seed: SHOP });
  await ask("GET", "/api/db/state");
  await tell({ squareOrder: { id: "order_bill1", line_items: [{ name: NAVY.name, quantity: "1" }] } });
  await squareTells({ id: "bill1", order_id: "order_bill1", status: "COMPLETED", amount_money: { amount: 14000 }, buyer_email_address: ANA, application_details: { square_product: "INVOICES" } });
  const bill = await saved("orders/sq_order_bill1");
  assert.deepStrictEqual([bill.status, bill.origin, "inPerson" in bill, bill.deliveryMethod], ["Paid In Full", "Square", false, ""]);
  assert.deepStrictEqual([orderChannel(bill), isReadyMadeOrder(bill)], ["Ready-made online", true], "nobody has to crochet it first");
  assert.deepStrictEqual(await customerPage("sq_order_bill1"), ["", "", "Chelsea in Navy", false]);
  const [billed] = await mailTo(ANA);
  assert.ok(billed.subject.startsWith("Order confirmed: Chelsea in Navy #") && billed.text.includes("We'll be in touch about pickup or shipping.") && !/free shipping|tracking/i.test(billed.text), billed.text);
  assert.ok((await mailTo(STUDIO))[0].text.includes("\nDelivery: Not chosen yet."));
  // An amount without a name: the customer isn't told a made-up one.
  await tell({ seed: SHOP });
  await squareTells({ id: "direct2", order_id: "order_direct2", status: "COMPLETED", amount_money: { amount: 4500 }, buyer_email_address: ANA, application_details: { square_product: "SQUARE_POS" } });
  const [unnamed] = await mailTo(ANA);
  assert.deepStrictEqual((await shop()).left, [5, 5]);
  assert.ok(unnamed.text.includes("\nPaid: $45.00\n") && !/Artisan|\nBags?:/.test(unnamed.text), unnamed.text);

  // Which bags it was. Beside the two bags there are yarns, a bag with a shorter name, one of the same name that is gone,
  // and one that nobody has named yet. Of the leather bags, two come in two colours, and one of those is sold.
  const SHELF: Record<string, any> = {
    "materials/a1": { id: "a1", name: "Navy", category: "Yarn", stock: 9, Current_Stock: 9 },
    ...bag("a2", "Chelsea in Navy", 120, 0),
    ...bag("a3", "Chelsea", 80, 5),
    ...bag("a4", "The Tote Rosé", 60, 5),
    ...bag("a5", "", 50, 5),
    ...SHOP,
    ...leatherBag("lp-25", "Belgrave 25", "", "available"),
    ...leatherBag("lp-31a", "Belgrave 31", "Orange", "available"),
    ...leatherBag("lp-31b", "Belgrave 31", "Caramel", "available"),
    ...leatherBag("lp-40a", "Belgrave 40", "Cognac", "available"),
    ...leatherBag("lp-40b", "Belgrave 40", "Black", "sold-out")
  };
  const ALL_THERE = {
    a1: 9, a2: 0, a3: 5, a4: 5, a5: 5, navy: 5, rust: 5,
    "lp-25": "available", "lp-31a": "available", "lp-31b": "available", "lp-40a": "available", "lp-40b": "sold-out"
  };
  const line = (name: string, dollars: number, quantity = 1, over: any = {}) => ({ name, quantity: String(quantity), base_price_money: { amount: dollars * 100 }, ...over });
  let rungUp = 0;
  /** Rings something up in Square alone. Answers with its order, if it got one, and with what is left on the shelf. */
  const inSquareAlone = async (lines: any[], over: any = {}, shelf = SHELF) => {
    await tell({ seed: shelf });
    const id = `alone${++rungUp}`;
    await tell({ squareOrder: { id: `order_${id}`, line_items: lines } });
    const payment = { id, order_id: `order_${id}`, status: "COMPLETED", amount_money: { amount: 10000 }, application_details: { square_product: "SQUARE_POS" }, ...over };
    await squareTells(payment);
    const left = Object.fromEntries(await Promise.all(Object.keys(ALL_THERE).map(async (each) => [each, each.startsWith("lp-") ? (await saved(`leatherPieces/${each}`)).status : (await saved(`materials/${each}`)).stock])));
    const order = await saved(`orders/sq_order_${id}`);
    return { payment, order, left, items: order?.items?.map((each: any) => [/^custom_/.test(each.id) ? "typed in" : each.id, each.name, each.quantity, each.price]), mails: (await shop()).mails };
  };
  for (const [what, lines, items, left] of [
    ["its name", [line("Chelsea in Navy", 140)], [["navy", "Chelsea in Navy", 1, 140]], { navy: 4 }],
    ["its name, written another way", [line("the chelsea in NAVY!", 130)], [["navy", "Chelsea in Navy", 1, 130]], { navy: 4 }],
    ["its name and more", [line("Hook & Chain - Chelsea in Navy (market price)", 120)], [["navy", "Chelsea in Navy", 1, 120]], { navy: 4 }],
    ["a shorter name", [line("Chelsea", 80)], [["a3", "Chelsea", 1, 80]], { a3: 4 }],
    ["its name without \"The\"", [line("TOTE ROSÉ", 60)], [["a4", "Tote Rosé", 1, 60]], { a4: 4 }],
    ["half a word", [line("Chelseas", 80)], undefined, {}],
    ["half a word with an accent", [line("Tote Rosés", 60)], undefined, {}],
    ["a yarn", [line("Navy", 20)], undefined, {}],
    ["two bags, and two of one", [line("Chelsea in Navy", 140, 2), line("Sam Clutch in Rust", 45)], [["navy", "Chelsea in Navy", 2, 140], ["rust", "Sam Clutch in Rust", 1, 45]], { navy: 3, rust: 4 }],
    ["a bag and something else", [line("Keyring", 12), line("Sam Clutch in Rust", 45)], [["typed in", "Keyring", 1, 12], ["rust", "Sam Clutch in Rust", 1, 45]], { rust: 4 }],
    ["an amount with a note", [line("Custom Amount", 45, 1, { note: "Sam Clutch in Rust" })], [["rust", "Sam Clutch in Rust", 1, 45]], { rust: 4 }],
    ["an amount without a name", [{ quantity: "1", base_price_money: { amount: 4500 }, note: "Sam Clutch in Rust" }], [["rust", "Sam Clutch in Rust", 1, 45]], { rust: 4 }],
    [
      "items from Square's own list, one with its colour",
      [line("Sam Clutch", 45, 1, { variation_name: "in Rust" }), line("Keyring", 12, 1, { variation_name: "Regular" })],
      [["rust", "Sam Clutch in Rust", 1, 45], ["typed in", "Keyring", 1, 12]],
      { rust: 4 }
    ],
    ["a leather bag", [line("Belgrave 25", 300)], [["lp-25", "Belgrave 25", 1, 300]], { "lp-25": "sold-out" }],
    ["a leather bag and its colour", [line("Belgrave 31, caramel", 350)], [["lp-31b", "Belgrave 31 - Caramel", 1, 350]], { "lp-31b": "sold-out" }],
    ["a leather bag that comes in two colours", [line("Belgrave 31", 350)], undefined, {}],
    ["a leather bag that is left in one colour", [line("Belgrave 40", 400)], [["lp-40a", "Belgrave 40 - Cognac", 1, 400]], { "lp-40a": "sold-out" }],
    ["something for a leather bag", [line("Belgrave 25 strap", 40)], undefined, {}]
  ] as Array<[string, any[], any[] | undefined, any]>) {
    const sold = await inSquareAlone(lines);
    assert.deepStrictEqual([sold.items, sold.left], [items, { ...ALL_THERE, ...left }], what);
    assert.deepStrictEqual(sold.mails.length, items ? 1 : 0, `${what}: the studio hears of a bag, and of nothing else`);
  }
  // On the payment itself, when Square's order only has an amount
  const noted = await inSquareAlone([line("Custom Amount", 45)], { note: "Sam Clutch in Rust, thank you" });
  assert.deepStrictEqual([noted.items, noted.left.rust], [[["rust", "Sam Clutch in Rust", 1, 45]], 4]);
  const either = await inSquareAlone([line("Custom Amount", 45), line("Custom Amount", 10)], { note: "Sam Clutch in Rust" });
  assert.deepStrictEqual([either.order, either.left], [undefined, ALL_THERE], "nobody can tell which of the two amounts it was");
  // No bag, but a customer: it is kept, and nothing is counted
  const keyring = await inSquareAlone([line("Keyring", 12)], { buyer_email_address: ANA, amount_money: { amount: 1200 } });
  assert.deepStrictEqual([keyring.items, keyring.left, keyring.order.total, keyring.mails.map((mail) => mail.replace(/#.*/, "#"))], [[["typed in", "Keyring", 1, 12]], ALL_THERE, 12, [`${ANA}: Your Hook & Chain receipt #`]]);
  assert.strictEqual((await inSquareAlone([line("Custom Amount", 12)], { buyer_email_address: ANA })).items, undefined, "nobody wrote down what it was");
  // What the studio reads of it: its material, where it was sold and when, and that the list didn't fit. Somebody is
  // buying the leather bag online right now
  const buying = { active: true, sessionId: "leather_1", expiresAt: "2099-01-01T00:00:00.000Z" };
  const both = await inSquareAlone([line("Belgrave 25", 300), line("Sam Clutch in Rust", 45, 6)], { created_at: ago(1) }, { ...SHELF, ...leatherBag("lp-25", "Belgrave 25", "", "available", { checkoutHold: buying }) });
  const { material, origin, inPerson, status, paymentStatus, customerName: nobody, createdAt, notes } = both.order;
  assert.deepStrictEqual(
    [material, origin, inPerson, status, paymentStatus, nobody, orderChannel(both.order), createdAt.slice(0, 10), both.left.rust, notes],
    ["mixed", "Square", true, "Paid & Complete", "paid_in_full", "Valued Patron", "In person", ago(1).slice(0, 10), 0, "Check this sale: your list didn't have enough of Sam Clutch in Rust and Belgrave 25 left. Look in Orders to see if someone else bought the same bag."]
  );
  const billed2 = await inSquareAlone([line("Keyring", 12)], { buyer_email_address: ANA, application_details: { square_product: "INVOICES" } });
  assert.strictEqual(orderChannel(billed2.order), "Custom orders");
  // The server was stopped right after it had saved a sale. The studio hears of that one when Square repeats itself,
  // although the bag isn't on the shelf any more
  const { order: before, payment: paidBefore } = await inSquareAlone([line("Belgrave 25", 300)]);
  assert.ok((await mailTo(STUDIO))[0].text.includes("\nType: Leather\nBag: Belgrave 25\n"));
  await tell({ seed: { ...SHELF, ...leatherBag("lp-25", "Belgrave 25", "", "sold-out"), "orders/sq_order_stopped": { ...before, id: "sq_order_stopped", orderId: "sq_order_stopped", paymentId: "stopped" }, "squareTransactions/stopped": { id: "stopped", orderId: "sq_order_stopped" } } });
  await tell({ squareOrder: { id: "order_stopped", line_items: [line("Belgrave 25", 300)] } });
  await squareTells({ ...paidBefore, id: "stopped", order_id: "order_stopped" });
  assert.deepStrictEqual((await shop()).mails, [`${STUDIO}: New order: Belgrave 25 ($100.00) from a customer`]);
  // Nobody is written to at an address that the studio typed in later
  const { order: quiet, payment: paidQuietly } = await inSquareAlone([line("Chelsea in Navy", 140)]);
  assert.strictEqual((await ask("PUT", `/api/orders/${quiet.id}`, { customerEmail: ANA })).status, 200);
  await squareTells(paidQuietly);
  assert.deepStrictEqual([(await saved(`orders/${quiet.id}`)).customerEmail, await mailTo(ANA)], [ANA, []]);
  // Deleting it puts all of its bags back
  await inSquareAlone([line("Chelsea in Navy", 140, 2), line("Belgrave 25", 300)]);
  assert.strictEqual((await ask("DELETE", `/api/orders/sq_order_alone${rungUp}?restoreInventory=true`)).status, 200);
  assert.deepStrictEqual([(await saved("materials/navy")).stock, (await saved("leatherPieces/lp-25")).status], [5, "available"]);

  // ---- An order from the website that isn't there although it is paid: the studio is asked to add it ----
  const minutes = (n: number) => new Date(Date.now() - n * 60_000).toISOString();
  const website = { id: "web1", order_id: "order_web1", status: "COMPLETED", amount_money: { amount: 14000 }, buyer_email_address: ANA, note: "Hook & Chain ready-made: Chelsea in Navy (Ana Ruiz)", created_at: minutes(11) };
  let orderNumbers = 1798000000000;
  const newNumber = (start: string) => `${start}${++orderNumbers}_ab12c`;
  /** Sends word of such a payment twice. Each time it is another order, because the studio is written to about each only once. */
  const wrote = async (over: any = {}, more: any = {}) => {
    const payment = { ...website, reference_id: newNumber("boutique_"), ...over };
    await tell({ seed: { ...SHOP, ...more }, hurry: 100 });
    const taken = [await sendNotice(payment), await sendNotice(payment)];
    const { orders, left, mails } = await shop();
    assert.deepStrictEqual([orders, left], [Object.keys(more).filter((at) => at.startsWith("orders/")), [5, 5]], "no order is made up");
    return [...taken, ...mails];
  };
  assert.deepStrictEqual(await wrote({ created_at: minutes(3) }), [false, false], "it may still be on its way");
  const slowly = newNumber("boutique_");
  await tell({ seed: SHOP, meanwhile: { [`orders/${slowly}`]: { id: slowly } } });
  assert.strictEqual(await sendNotice({ ...website, reference_id: slowly, created_at: minutes(1) }), true, "it is saved while the notice waits");
  const missing = newNumber("boutique_");
  assert.deepStrictEqual(await wrote({ reference_id: missing }), [true, true, `${STUDIO}: Add this order by hand: a bag ($140.00) from a customer`]);
  const [byHand] = await mailTo(STUDIO);
  for (const said of [`Order: ${missing}`, "Type: Ready-made", `Email: ${ANA}`, "Square payment: web1", "Notes: Hook & Chain ready-made: Chelsea in Navy (Ana Ruiz)", "This order is paid, but it couldn’t be saved."]) {
    assert.ok(byHand.text.includes(said), `${said}\n${byHand.text}`);
  }
  for (const [inSquare, start, type] of [
    ["boutique_", "boutique_", "Ready-made"],
    ["comm_", "comm_", "Custom order"],
    ["comm_remake_", "comm_remake_", "Made again"],
    ["leather_", "leather_", "Leather"],
    ["leather_dep_", "preorder_", "Leather preorder"]
  ]) {
    const gone = newNumber("");
    assert.strictEqual((await wrote({ reference_id: inSquare + gone })).length, 3, type);
    assert.ok((await mailTo(STUDIO))[0].text.includes(`Order: ${start}${gone}\nType: ${type}\n`), type);
    const there = newNumber("");
    assert.deepStrictEqual(await wrote({ reference_id: inSquare + there }, { [`orders/${start}${there}`]: { id: start + there } }), [true, true], `${type}: it is there`);
  }
  for (const [what, over, more] of [
    ["not paid", { status: "FAILED", created_at: minutes(1) }, {}],
    ["given back", { refunded_money: { amount: 14000 } }, {}],
    ["two days ago", { created_at: minutes(2 * 24 * 60) }, {}],
    ["it was there, and the studio has deleted it", { reference_id: "boutique_1798111111111_ab12c" }, { "ownerNotices/boutique_1798111111111_ab12c": { orderId: "boutique_1798111111111_ab12c" } }],
    ["the register's own number", { reference_id: newNumber("pos_order_"), note: "Hook & Chain POS Sale: Ana" }, {}],
    ["a number that isn't an order's", { reference_id: "boutique_1" }, {}]
  ] as Array<[string, any, any]>) {
    assert.deepStrictEqual(await wrote(over, more), [true, true], what);
  }
  await tell({ seed: SHOP, refuseReads: true });
  assert.strictEqual(await sendNotice({ ...website, reference_id: newNumber("boutique_") }), false, "nobody can tell whether it is there");
  await tell({ refuseReads: false, hurry: 1 });

  // ---- An email that was stopped halfway can be sent again by hand ----
  const resend = async (minutesAgo: number) => {
    const order = { id: "comm_1", bagName: "Chelsea", total: 200, payments: [{ id: "p1", amount: 200, method: "square", type: "other" }], status: "Placed", customerEmail: ANA, confirmationEmailStatus: "sending" };
    await tell({ seed: { ...SHOP, "orders/comm_1": { ...order, confirmationEmailSentAt: minutes(minutesAgo), confirmationEmailLastAttemptAt: minutes(minutesAgo) } } });
    const { status, body } = await ask("POST", "/api/orders/comm_1/resend-confirmation", {});
    return [status, body.error, (await mailTo(ANA)).length];
  };
  assert.deepStrictEqual(await resend(1), [400, "This email is on its way right now. Look again in a few minutes.", 0]);
  assert.deepStrictEqual(await resend(5), [200, undefined, 1]);
  // ---- A receipt that didn't go out counts as sent once the studio sends it from its email window ----
  const sentByHand = async (earlier: any, kind = "confirmation") => {
    const order = { id: "comm_1", bagName: "Chelsea", total: 200, payments: [], status: "Placed", customerEmail: ANA, ...earlier };
    await tell({ seed: { ...SHOP, "orders/comm_1": order } });
    const { status } = await ask("POST", "/api/orders/comm_1/studio-email", { kind });
    const kept = await saved("orders/comm_1");
    return [status, (await mailTo(ANA)).length, kept.confirmationEmailStatus, kept.confirmationEmailError, kept.confirmationEmailSentAt && kept.confirmationEmailSentAt > minutes(1)];
  };
  const FAILED = { confirmationEmailStatus: "failed", confirmationEmailError: "no connection", confirmationEmailSentAt: minutes(60) };
  assert.deepStrictEqual(await sentByHand(FAILED), [200, 1, "sent", null, true]);
  assert.deepStrictEqual(await sentByHand(FAILED, "care"), [200, 1, "failed", "no connection", false], "how to care for the bag is no receipt");
  // The one that goes out by itself when the order is paid isn't used up by a receipt sent before.
  assert.deepStrictEqual(await sentByHand({}), [200, 1, undefined, undefined, undefined]);
  // The studio deletes the order while its email is on the way: it doesn't come back
  await tell({ seed: { ...SHOP, "orders/comm_1": OWED } });
  await tell({ hang: "outside" });
  const onItsWay = ask("POST", "/api/orders/comm_1/resend-confirmation", {});
  for (let tries = 0; tries < 200 && !(await mailTo(ANA)).length; tries++) await new Promise((done) => setTimeout(done, 10));
  assert.strictEqual((await ask("DELETE", "/api/orders/comm_1")).status, 200);
  await tell({ hang: "" });
  assert.deepStrictEqual([(await onItsWay).status, (await mailTo(ANA)).length, await paths("orders")], [200, 1, []]);
}

try {
  await run();
  console.log("Square payment checks passed.");
} catch (error) {
  console.error(error, `\n${log()}`);
  process.exitCode = 1;
} finally {
  stop();
}

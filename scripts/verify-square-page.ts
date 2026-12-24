/**
 * Pays for bags on Square's own page, where a customer goes when the card form can't load in the shop: what Square is
 * asked for, and what becomes of the bag and the sale when the customer pays, comes back without paying, or never comes
 * back. Square may send no word of the payment at all: then the shop asks. A sale is saved once, however it is learned of,
 * and while Square can't say whether a page is paid, its bag is sold to nobody else.
 * Goes through the built server with a pretend Square. Run after `npm run build`:  npm run test:square-page
 */
import assert from "node:assert";
import { orderChannel } from "../src/lib/studioReports";
import { startStudioServer } from "./studioServer";

const ANA = "ana@example.com";
const STUDIO = "studio@example.com";
const { base, ask, askAsCustomer, tell, saved, paths, notice, logged, log, stop } = await startStudioServer(Number(process.env.SQUARE_PAGE_PORT || 3980), {
  SQUARE_ACCESS_TOKEN: "made-up",
  SQUARE_LOCATION_ID: "made-up",
  SQUARE_WEBHOOK_SIGNATURE_KEY: "made-up-key",
  SMTP_USER: STUDIO,
  SMTP_PASS: "made-up",
  OWNER_NOTIFY_EMAIL: STUDIO
});

const PHOTO = "https://res.cloudinary.com/k8ue88kp/image/upload/v1/bag.jpg";
const INK = { id: "ink", name: "The Sam Clutch - Ink", slug: "sam-clutch-ink", category: "Ready-Made", retailType: "ready-made", retailPrice: 95, imageUrl: PHOTO, status: "Available", stock: 1, Current_Stock: 1 };
const code = (name: string, type: string, value: number) => ({ [`discountCodes/${name}`]: { code: name, type, value, appliesTo: "all", active: true, uses: 0 } });
const SHOP: Record<string, any> = { "materials/ink": INK, ...code("TEN", "amount", 10), ...code("ALL", "percent", 100) };
const BUYER = { bagId: "ink", customerName: "Ana Ruiz", customerEmail: ANA, customerPhone: "2145550100", deliveryMethod: "shipping", shippingAddress: "1 Elm St, Dallas, TX" };
const ON_HOLD = "This piece is on hold while another patron finishes checkout. If they don’t complete payment, it opens again in about 15 minutes.";
const SOLD = "Sam Clutch - Ink has already been sold.";

const openPage = (over: any = {}) => askAsCustomer("POST", "/api/ready-made/checkout-session", { ...BUYER, ...over });
const payByCard = () => askAsCustomer("POST", "/api/ready-made/checkout", { ...BUYER, sourceId: "card" });
/** A customer goes to Square's page for the bag. Answers with what their browser keeps meanwhile. */
async function goToSquare(over: any = {}) {
  const { status, body } = await openPage(over);
  assert.strictEqual(status, 200, JSON.stringify(body));
  return { bagId: body.bagId, sessionId: body.sessionId };
}
/** They are back in the shop, with the browser's button, or sent back by Square once they had paid. */
const comeBack = async (visit: any, over: any = {}) => {
  const { status, body } = await askAsCustomer("POST", "/api/ready-made/release-hold", { ...visit, ...over });
  assert.strictEqual(status, 200, JSON.stringify(body));
  return { released: body.released, paid: body.paid };
};
/** They pay on the page that is open. Null when there is none any more. */
const pay = (over: any = {}) => tell({ payPage: over });
const FREE = { released: true, paid: undefined };
const PAID = { released: false, paid: true };
const LEFT_AS_IT_IS = { released: false, paid: undefined };

const lastAsked = async () => (await tell({ squareAsked: true })).at(-1);
const closed = async (): Promise<number> => (await tell({ linksCancelled: true })).length;
const isKept = async () => Boolean((await saved("materials/ink")).checkoutHold);
const statusIn = async (at: string): Promise<string> => (await askAsCustomer("GET", at)).body.data.allReadyMadeBags.find((bag: any) => bag.id === "ink").status;
let visits = 0;
const inShop = () => statusIn(`/api/public/catalog?_t=${++visits}`);
/** The same in the list that the server keeps for a while. */
const inKeptList = () => statusIn("/api/public/catalog");
let ahead = 0;
/** Longer than a bag is kept for a payment. */
const later = () => tell({ later: (ahead += 16 * 60) });

/** What the sale left: the orders, how many of the bag there are, and who was emailed what. */
async function shop() {
  await new Promise((done) => setTimeout(done, 80)); // the studio's email may go out after the answer
  const mails: any[] = await tell({ mails: true });
  const { stock, status } = await saved("materials/ink");
  return { orders: await paths("orders"), stock, status, mails: mails.map((mail) => `${mail.to}: ${mail.subject.replace(/#.*/, "#")}`).sort() };
}
const soldOnce = (payment: any) => ({
  orders: [`orders/sq_order_${payment.id}`],
  stock: 0,
  status: "Sold",
  mails: [`${ANA}: Order confirmed: Sam Clutch - Ink #`, `${STUDIO}: New order: Sam Clutch - Ink ($95.00) from Ana`]
});
const NOTHING_SOLD = { orders: [], stock: 1, status: "Available", mails: [] };

/** What Square is asked for: a page that charges what the shop said, with everything the order will need. */
async function askSquare() {
  for (const [what, typed, cents] of [
    ["a bag to be shipped", {}, 9500],
    ["a bag to be collected", { deliveryMethod: "pickup", customerName: "", shippingAddress: "" }, 9500],
    ["with a code", { discountCode: "ten" }, 8500],
    ["to a long address", { shippingAddress: "1 Elm St, Dallas, TX ".repeat(15) }, 9500],
    ["everything that can be typed", { isGift: true, giftNote: "Happy birthday, Bea! ".repeat(20), discountCode: "TEN" }, 9500]
  ] as Array<[string, any, number]>) {
    await tell({ seed: SHOP });
    const { status, body } = await openPage(typed);
    assert.strictEqual(status, 200, `${what}: ${JSON.stringify(body)}`);
    assert.strictEqual((await pay()).amount_money.amount, cents, what);
  }

  // The card checkout's own sentences, before anything is kept or asked
  for (const [typed, status, error] of [
    [{ customerEmail: "" }, 400, "Add your email so we can send your receipt."],
    [{ customerName: " " }, 400, "Add the name we should put on the parcel."],
    [{ shippingAddress: "" }, 400, "Add the address we should ship to."],
    [{ discountCode: "ALL" }, 409, "This code takes off the whole price, so there’s nothing to pay here. Message us and we’ll set your order up."],
    [{ bagId: "" }, 409, "This bag is no longer in the studio."],
    [{ bagId: "in/k" }, 409, "This bag is no longer in the studio."]
  ] as Array<[any, number, string]>) {
    await tell({ seed: SHOP });
    const reply = await openPage(typed);
    assert.deepStrictEqual([reply.status, reply.body.error, await lastAsked(), await isKept()], [status, error, undefined, false], JSON.stringify(typed));
  }

  // Square makes no page: the bag is free again, and what Square said is written down for whoever looks into it
  await tell({ seed: SHOP, squareRefuses: 401 });
  const noPage = await openPage();
  assert.deepStrictEqual([noPage.status, noPage.body.error, await isKept()], [502, "Checkout couldn’t start. Please try again in a moment.", false]);
  assert.ok((await logged("No page at Square")).includes("Not now."), log());

  // Square sends the customer back to the shop, wherever the question came from, and they don't type their email twice
  for (const from of [undefined, "https://hookandchain.co", "https://shop.example.com"]) {
    await tell({ seed: SHOP });
    const headers = { "Content-Type": "application/json", "X-Forwarded-For": `10.9.0.${++visits}`, ...(from ? { Origin: from } : {}) };
    await fetch(`${base}/api/ready-made/checkout-session`, { method: "POST", headers, body: JSON.stringify(BUYER) });
    const { checkout_options, pre_populated_data } = (await lastAsked()).body;
    assert.deepStrictEqual([checkout_options.redirect_url, pre_populated_data], ["https://hookandchain.co/boutique/sam-clutch-ink?status=order_confirmed", { buyer_email: ANA }], String(from));
  }
}

/** The order of a bag paid for on Square's page is the one a card typed in the shop makes, and so are the emails. */
async function sameOrder() {
  const NOT_THE_SAME = ["id", "orderId", "paymentId", "receiptUrl", "tenderType", "createdAt", "updatedAt", "payments", "messages", "activityLog"];
  const sale = async () => {
    await new Promise((done) => setTimeout(done, 80));
    const [at] = await paths("orders");
    const order = await saved(at);
    const [{ amount, method, type, id, squarePaymentId, date }] = order.payments;
    assert.deepStrictEqual([order.payments.length, id, squarePaymentId], [1, `pay_${order.paymentId}`, order.paymentId]);
    assert.strictEqual(order.receiptUrl, `https://squareup.example/receipt/${order.paymentId}`);
    assert.strictEqual(date, order.createdAt);
    const said = Object.entries(order).filter(([field]) => !NOT_THE_SAME.includes(field) && !/^confirmationEmail|^receiptDispatched/.test(field));
    const without = (text: string) => text.replace(/#[A-Z0-9]+/g, "#").replaceAll(encodeURIComponent(order.id), "").replaceAll(order.id, "");
    return {
      order,
      whole: {
        said: Object.fromEntries(said.sort(([a], [b]) => (a < b ? -1 : 1))),
        payment: [amount, method, type],
        mails: (await tell({ mails: true })).map((mail: any) => [mail.to, without(mail.subject), without(mail.text)]).sort(),
        uses: (await saved("discountCodes/TEN")).uses,
        channel: orderChannel(order)
      }
    };
  };
  for (const typed of [
    {},
    { deliveryMethod: "pickup", customerName: "", shippingAddress: "", customerPhone: "" },
    { isGift: true, giftNote: "For Bea", discountCode: "TEN" },
    { isGift: true }
  ]) {
    await tell({ seed: SHOP });
    assert.strictEqual((await askAsCustomer("POST", "/api/ready-made/checkout", { ...BUYER, ...typed, sourceId: "card" })).status, 200);
    const byCard = await sale();
    await tell({ seed: SHOP });
    await goToSquare(typed);
    const paid = { ...(await pay()), created_at: new Date(Date.now() - 60_000).toISOString() };
    for (const type of ["payment.created", "payment.updated"]) assert.strictEqual(await notice(paid, type), 200);
    const onPage = await sale();
    assert.deepStrictEqual(onPage.whole, byCard.whole, JSON.stringify(typed));
    assert.ok(Math.abs(Date.parse(onPage.order.createdAt) - (Date.now() - 60_000)) < 5_000, "it was sold when it was paid");
    assert.deepStrictEqual([onPage.whole.channel, onPage.order.tenderType], ["Ready-made online", "SQUARE_LINK"]);
  }
}

/** Nobody has paid: the page is closed, and the bag is free for anybody. */
async function backWithoutPaying() {
  await tell({ seed: SHOP });
  assert.strictEqual(await inShop(), "Available");
  const visit = await goToSquare();
  assert.deepStrictEqual([await isKept(), await inKeptList()], [true, "On hold"]);
  for (const other of [{ sessionId: "hold_0123456789abcdef" }, { sessionId: "" }, { bagId: "plum" }, { bagId: "in/k" }, { bagId: "" }]) {
    assert.deepStrictEqual(await comeBack(visit, other), LEFT_AS_IT_IS, `another visit: ${JSON.stringify(other)}`);
  }
  assert.deepStrictEqual([await isKept(), await closed()], [true, 0]);
  assert.deepStrictEqual(await comeBack(visit), FREE);
  assert.deepStrictEqual([await isKept(), await closed(), await inKeptList(), await pay()], [false, 1, "Available", null], "the page is closed");
  assert.deepStrictEqual(await comeBack(visit), LEFT_AS_IT_IS, "twice");
  // They can go there again, or type their card in the shop
  const second = await goToSquare();
  assert.deepStrictEqual(await comeBack(visit), LEFT_AS_IT_IS, "an earlier visit has no say in the next one");
  assert.deepStrictEqual(await comeBack(second), FREE);
  assert.strictEqual((await payByCard()).status, 200);
  // A card that was refused there is no payment. One that Square isn't done with may still become one
  for (const [status, became] of [["FAILED", FREE], ["CANCELED", FREE], ["PENDING", LEFT_AS_IT_IS]] as const) {
    await tell({ seed: SHOP });
    const tried = await goToSquare();
    await pay({ status });
    assert.deepStrictEqual([await comeBack(tried), await closed(), await shop()], [became, became === FREE ? 1 : 0, NOTHING_SOLD], status);
    assert.strictEqual(await isKept(), became !== FREE, status);
  }
  // The studio has given the money back meanwhile, so nothing was sold
  await tell({ seed: SHOP });
  const refunded = await goToSquare();
  await pay({ refunded_money: { amount: 9500 } });
  assert.deepStrictEqual([await comeBack(refunded), await isKept(), await shop()], [FREE, false, NOTHING_SOLD]);
  // Square has no such page any more: the studio can close one there
  await tell({ seed: SHOP });
  const without = await goToSquare();
  await tell({ seed: { ...SHOP, "materials/ink": await saved("materials/ink") } });
  assert.deepStrictEqual([await comeBack(without), await isKept()], [FREE, false]);
  // Sent back by Square, but Square doesn't show the payment yet: the bag stays theirs
  await tell({ seed: SHOP });
  const early = await goToSquare();
  assert.deepStrictEqual([await comeBack(early, { paid: true }), await isKept(), await closed()], [LEFT_AS_IT_IS, true, 0]);
}

/** Square sent no word of the payment, or sends it later: the sale is saved when the customer is back, once. */
async function backHavingPaid() {
  for (const sentBack of [{ paid: true }, {}]) {
    await tell({ seed: SHOP });
    const visit = await goToSquare();
    const payment = await pay();
    assert.deepStrictEqual(await comeBack(visit, sentBack), PAID);
    assert.deepStrictEqual(await shop(), soldOnce(payment));
    assert.deepStrictEqual([await isKept(), await closed()], [false, 0], "a page that was paid isn't closed: that would cancel the order in Square");
    assert.deepStrictEqual(await comeBack(visit, sentBack), LEFT_AS_IT_IS);
    for (const type of ["payment.created", "payment.updated"]) assert.strictEqual(await notice(payment, type), 200);
    assert.deepStrictEqual(await shop(), soldOnce(payment), "Square's word comes later: nothing twice");
  }
  // Square's word is first
  await tell({ seed: SHOP });
  const visit = await goToSquare();
  const payment = await pay();
  assert.strictEqual(await notice(payment), 200);
  assert.deepStrictEqual([await comeBack(visit, { paid: true }), await shop()], [LEFT_AS_IT_IS, soldOnce(payment)]);
  // In another window they pay in the very moment the page is closed for them
  await tell({ seed: SHOP });
  const quick = await goToSquare();
  await tell({ payPage: { asItCloses: true } });
  assert.deepStrictEqual(await comeBack(quick), PAID);
  const id = (await paths("orders"))[0]?.replace("orders/sq_order_", "");
  assert.deepStrictEqual([await shop(), await closed()], [soldOnce({ id }), 1]);
  // Another server has heard of it while this one was still asking Square, and still sees the bag kept
  await tell({ seed: SHOP });
  const twice = await goToSquare();
  const { checkoutHold } = await saved("materials/ink");
  const heardOf = await pay();
  assert.strictEqual(await notice(heardOf), 200);
  await tell({ put: { "materials/ink": { ...(await saved("materials/ink")), checkoutHold } } });
  assert.deepStrictEqual([await comeBack(twice, { paid: true }), await isKept(), await shop()], [PAID, false, soldOnce(heardOf)]);
  // Or it saves the sale just as this one is about to
  await tell({ seed: SHOP });
  const last = await goToSquare();
  const { id: paymentId } = await pay();
  const theirs = `sq_order_${paymentId}`;
  await tell({ meanwhile: { [`orders/${theirs}`]: { id: theirs, orderId: theirs, paymentId, savedBy: "the other server" } } });
  assert.deepStrictEqual([await comeBack(last), await isKept(), (await saved(`orders/${theirs}`)).savedBy], [PAID, false, "the other server"]);
  // The mailbox gives no answer: the customer is thanked all the same
  await tell({ seed: SHOP });
  const thanked = await goToSquare();
  const noAnswer = await pay();
  await tell({ hang: "outside" });
  assert.deepStrictEqual(await comeBack(thanked), PAID);
  await tell({ hang: "" });
  assert.deepStrictEqual(await shop(), soldOnce(noAnswer));
  // All at the same moment
  await tell({ seed: SHOP });
  const busy = await goToSquare();
  const paidNow = await pay();
  await Promise.all([notice(paidNow, "payment.created"), comeBack(busy), notice(paidNow), comeBack(busy, { paid: true }), inShop()]);
  assert.deepStrictEqual(await shop(), soldOnce(paidNow));
}

/** While Square can't say whether the page is paid, or can't close it, the bag stays kept. */
async function squareIsAway() {
  const AWAY: Array<[what: string, trouble: any]> = [
    ["Square is down", 503],
    ["Square is asked too often", 429],
    ["Square doesn't take the shop's key", 401],
    ["Square gives no answer", "silent"],
    ["Square can't close the page", true]
  ];
  for (const [what, squareRefuses] of AWAY) {
    await tell({ seed: SHOP });
    const visit = await goToSquare();
    await tell({ squareRefuses, hurry: 100 });
    assert.deepStrictEqual([await comeBack(visit), await isKept()], [LEFT_AS_IT_IS, true], what);
    // Its time is up, and still nobody knows: it is sold to nobody else
    await later();
    assert.strictEqual(await inShop(), "On hold", what);
    for (const other of [openPage, payByCard]) {
      const { status, body } = await other();
      assert.deepStrictEqual([status, body.error], [409, ON_HOLD], what);
    }
    assert.strictEqual((await tell({ squareTook: true })).length, 0, what);
    const payment = squareRefuses === true ? null : await pay();
    await tell({ squareRefuses: false, hurry: 1 });
    assert.strictEqual(await inShop(), payment ? "Sold Out" : "Available", `${what}, and is back`);
    assert.deepStrictEqual(await shop(), payment ? soldOnce(payment) : NOTHING_SOLD, what);
  }
  // Nobody who opens the shop waits long for Square
  await tell({ seed: SHOP });
  await goToSquare();
  await later();
  await tell({ squareRefuses: "silent" });
  const opened = performance.now();
  assert.strictEqual(await inShop(), "On hold");
  const waited = performance.now() - opened;
  assert.ok(waited < 2_700, `the shop's list took ${Math.round(waited)} milliseconds`);
  await tell({ squareRefuses: false });
  // The shop's own records are out of reach: the sale is saved the next time somebody looks
  await tell({ seed: SHOP });
  const visit = await goToSquare();
  const payment = await pay();
  await tell({ refuseSaves: true });
  const reply = await askAsCustomer("POST", "/api/ready-made/release-hold", visit);
  assert.deepStrictEqual([reply.status, reply.body.released, reply.body.paid], [500, undefined, undefined]);
  await tell({ refuseSaves: false });
  assert.deepStrictEqual([await comeBack(visit), await shop()], [PAID, soldOnce(payment)]);
}

/** The customer never comes back. When the time is up, whoever opens the shop or wants the bag sets things right. */
async function neverBack() {
  await tell({ seed: SHOP });
  await goToSquare();
  await later();
  assert.deepStrictEqual([await inShop(), await isKept(), await closed(), await pay()], ["Available", false, 1, null], "not paid: the page is closed and the bag is for sale");
  await tell({ seed: SHOP });
  await goToSquare();
  const payment = await pay();
  await later();
  assert.strictEqual(await inShop(), "Sold Out", "paid, and no word from Square");
  assert.deepStrictEqual([await shop(), await closed()], [soldOnce(payment), 0]);

  // Nobody has opened the shop since, and somebody buys the bag
  for (const [what, buy] of [["on Square's page", openPage], ["with a card", payByCard]] as const) {
    await tell({ seed: SHOP });
    await goToSquare();
    const order_id = (await lastAsked()).made;
    await later();
    const next = await buy();
    assert.deepStrictEqual([next.status, await pay({ order_id })], [200, null], `${what}: the first page is closed before the bag is somebody else's`);
    await tell({ seed: SHOP });
    await goToSquare();
    const paid = await pay();
    await later();
    const tooLate = await buy();
    assert.deepStrictEqual([tooLate.status, tooLate.body.error], [409, SOLD], `${what}: the first customer has paid for it`);
    assert.deepStrictEqual(await shop(), soldOnce(paid));
  }
  // There were two of it: the second customer gets the other one
  await tell({ seed: { ...SHOP, "materials/ink": { ...INK, stock: 2, Current_Stock: 2 } } });
  await goToSquare();
  await pay();
  await later();
  assert.strictEqual((await payByCard()).status, 200);
  const { orders, stock, status } = await shop();
  assert.deepStrictEqual([orders.length, stock, status], [2, 0, "Sold"]);
}

/** When the server starts, or the studio asks, pages that are left over are closed. A paid one is left alone. */
async function sweep() {
  /** How many pages are looked at and closed, and how many are closed at Square by now. */
  const swept = async () => {
    const { pages, closed: now } = (await ask("POST", "/api/admin/sweep-checkouts")).body.sweep;
    return [pages, now, await closed()];
  };
  assert.ok(await logged("Looked through the pages at Square"), `not when the server starts\n${log()}`);
  await tell({ seed: SHOP });
  await goToSquare();
  assert.deepStrictEqual(await swept(), [1, 0, 0], "the customer is still on it");
  await tell({ put: { "materials/ink": INK } });
  await goToSquare();
  assert.deepStrictEqual(await swept(), [2, 1, 1], "the first one isn't what its bag is kept for any more");
  assert.deepStrictEqual(await swept(), [1, 0, 1]);
  await pay();
  await tell({ put: { "materials/ink": INK } });
  assert.deepStrictEqual(await swept(), [1, 0, 1], "closing a page that is paid would cancel its order in Square");
  // Square calls the order finished, so nothing is left to pay
  await tell({ seed: SHOP });
  await goToSquare();
  const { made, body } = await lastAsked();
  await tell({ put: { "materials/ink": INK }, squareOrder: { ...body.order, id: made, state: "COMPLETED" } });
  assert.deepStrictEqual(await swept(), [1, 0, 0]);
  // Square can't be asked, or doesn't take the shop's key
  for (const squareRefuses of [503, 401]) {
    await tell({ squareRefuses });
    assert.strictEqual((await ask("POST", "/api/admin/sweep-checkouts")).status, 500, String(squareRefuses));
  }
  await tell({ squareRefuses: false });
  // The studio's own pay links stay open until they are paid
  await tell({ seed: SHOP });
  assert.strictEqual((await ask("POST", "/api/square/create-payment-link", { cartItems: [{ item: { id: "ink", name: "Sam Clutch - Ink", price: 95 }, quantity: 1 }], totalAmount: 95 })).status, 200);
  assert.deepStrictEqual(await swept(), [1, 0, 0]);
}

/** Two people want the bag while the first one is on Square's page, and the first one pays all the same. */
async function twoCustomers() {
  await tell({ seed: SHOP });
  await goToSquare();
  const { body } = await payByCard();
  assert.strictEqual(body.error, ON_HOLD);
  // The studio sells it at the market meanwhile, or deletes it
  for (const now of [{ ...INK, stock: 0, Current_Stock: 0, status: "Sold" }, null]) {
    await tell({ seed: SHOP });
    await goToSquare();
    await tell({ put: { "materials/ink": now } });
    const payment = await pay();
    assert.strictEqual(await notice(payment), 200);
    const order = await saved(`orders/sq_order_${payment.id}`);
    assert.deepStrictEqual([order.status, order.notes, (await saved("materials/ink"))?.stock], [
      "Paid In Full",
      "Check this order: the bag was sold or changed while the payment went through. Look in Orders to see if someone else bought the same bag.",
      now?.stock
    ]);
  }
}

try {
  await askSquare();
  await sameOrder();
  await backWithoutPaying();
  await backHavingPaid();
  await squareIsAway();
  await neverBack();
  await sweep();
  await twoCustomers();
  console.log("Square page checks passed");
} catch (error) {
  console.error(error, `\n${log()}`);
  process.exitCode = 1;
} finally {
  stop();
}

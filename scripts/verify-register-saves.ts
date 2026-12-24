/**
 * A sale rung up at the register: once the money is in, it is written down, and only once, whatever goes wrong on the
 * way. The connection drops, Square doesn't answer, the shop's records can't be reached, or a bag was sold online
 * meanwhile. A card is never charged twice for one sale, and the register is told when it was charged.
 * Goes through the built server with a pretend Square. Run after `npm run build`:  npm run test:register-saves
 */
import assert from "assert";
import { chargeCard } from "../server/squareCharge";
import { within } from "../src/lib/timeLimit";
import { startStudioServer } from "./studioServer";

const ANA = "ana@example.com";
const { ask, askAsCustomer, tell, saved, emailed, paths, log, stop } = await startStudioServer(Number(process.env.REGISTER_SAVES_PORT || 3985), {
  SQUARE_ACCESS_TOKEN: "made-up",
  SQUARE_LOCATION_ID: "made-up",
  SMTP_USER: "studio@example.com",
  SMTP_PASS: "made-up",
  OWNER_NOTIFY_EMAIL: "studio@example.com",
  // Out of reach like everything else here, which no sale may be held up by
  GOOGLE_SHEETS_WEBHOOK_URL: "https://sheet.example.com/hook"
});

const crochet = (id: string, name: string, count: number, over: any = {}) => ({
  [`materials/${id}`]: { id, name, category: "Ready-Made", retailType: "ready-made", retailPrice: 45, status: "Available", stock: count, Current_Stock: count, ...over }
});
const leather = (over: any = {}) => ({ "leatherPieces/orange": { id: "orange", name: "Belgrave 25", colour: "Orange", price: 350, status: "available", visible: true, ...over } });
const MARKET = { "markets/m1": { id: "m1", name: "Oak Cliff Market", bagsSold: 3, grossRevenue: 200 } };
const SHOP = { ...crochet("navy", "Chelsea in Navy", 1), ...crochet("rust", "Sam Clutch in Rust", 5), ...leather(), ...MARKET };
/** Somebody is paying for the bag online at this moment. */
const beingBought = () => ({ checkoutHold: { active: true, sessionId: "s1", expiresAt: new Date(Date.now() + 60_000).toISOString() } });

const NAVY = { item: { id: "navy", name: "Chelsea in Navy", price: 45, retailPrice: 45 }, quantity: 1 };
const RUST = { item: { id: "rust", name: "Sam Clutch in Rust", price: 45, retailPrice: 45 }, quantity: 1 };
const ORANGE = { item: { id: "orange", name: "Belgrave 25 - Orange", price: 350, retailPrice: 350, material: "leather" }, quantity: 1 };

let sales = 0;
/** A new sale of the navy bag at the market, with the number the register gives it. */
const newSale = (over: any = {}) => ({
  saleId: `pos_order_1797878787878_t${++sales}`,
  cart: [NAVY],
  amount: 45,
  origin: "Market_POS",
  marketId: "m1",
  marketName: "Oak Cliff Market",
  customerName: "Ana Ruiz",
  customerEmail: ANA,
  ...over
});
const inSquareApp = (over: any = {}) => newSale({ tenderType: "SQUARE_POS", ...over });
/** Every card that is typed gets a token of its own from Square. */
const typedCard = (over: any = {}) => newSale({ tenderType: "SQUARE_CARD", sourceId: `card${sales}`, ...over });
const send = (sale: any) => ask("POST", "/api/pos/checkout", sale);

const took = async (): Promise<any[]> => tell({ squareTook: true });
const mailsToAna = async () => (await tell({ mails: true })).filter((mail: any) => mail.to === ANA).length;
const left = async (id = "navy") => (await saved(`materials/${id}`)).stock;
/** What the shop has of its sales: the orders, the market's bags and money, and how often the customer was emailed. */
async function books() {
  const { bagsSold, grossRevenue } = await saved("markets/m1");
  return { orders: await paths("orders"), market: [bagsSold, grossRevenue], mails: await mailsToAna() };
}
const ONCE = (sale: any) => ({ orders: [`orders/${sale.saleId}`], market: [4, 245], mails: 1 });
const NOTHING = { orders: [], market: [3, 200], mails: 0 };

/** What Square's answers mean, and how often it's asked. */
async function squaresAnswers() {
  const square = { baseUrl: "https://connect.squareup.com", accessToken: "made-up", locationId: "made-up" };
  const payment = { orderId: "pos_order_1797878787878_card1", sourceId: "card1", amount: 45, note: "A sale" };
  const answered = async (status: number, body: any) => {
    let asked = 0;
    const send: any = async () => (asked++, { ok: status < 400, status, json: async () => body });
    return { ...(await chargeCard(square, payment, { send })), asked };
  };
  const no = (code: string, category = "PAYMENT_METHOD_ERROR", detail = "Square's own words.") => ({ errors: [{ category, code, detail }] });
  for (const [status, body, reason] of [
    [400, no("GENERIC_DECLINE"), "The card was declined. Try another one."],
    [402, no("INSUFFICIENT_FUNDS"), "There isn't enough money on the card."],
    [400, no("CVV_FAILURE"), "The card's security code doesn't match."],
    [400, no("ADDRESS_VERIFICATION_FAILURE"), "The ZIP code doesn't match the card."],
    [400, no("INVALID_POSTAL_CODE"), "The ZIP code doesn't match the card."],
    [400, no("CARD_EXPIRED"), "The card has expired, or its date was typed wrong."],
    [400, no("INVALID_EXPIRATION"), "The card has expired, or its date was typed wrong."],
    [400, no("CARD_TOKEN_EXPIRED", "INVALID_REQUEST_ERROR"), "That took too long. Type the card in again."],
    [400, no("PAN_FAILURE"), "The card number isn't right."],
    [400, no("CARD_NOT_SUPPORTED"), "That kind of card can't be used here."],
    [400, no("INVALID_EMAIL_ADDRESS", "INVALID_REQUEST_ERROR"), "That email address doesn't look right. Please check it."],
    [401, no("UNAUTHORIZED", "AUTHENTICATION_ERROR"), "Square refused the payment: Square's own words."],
    [400, no("BAD_REQUEST", "INVALID_REQUEST_ERROR", ""), "Square refused the payment: BAD_REQUEST"]
  ] as Array<[number, any, string]>) {
    const setUp = reason.startsWith("Square refused") ? { setUp: true } : {};
    assert.deepStrictEqual(await answered(status, body), { card: "not charged", reason, ...setUp, asked: 1 }, reason);
  }
  // Nobody knows: it's asked once more, and then the register is told that it isn't clear.
  for (const [status, body] of [
    [500, no("INTERNAL_SERVER_ERROR", "API_ERROR")],
    [503, {}],
    [429, no("RATE_LIMITED", "RATE_LIMIT_ERROR")],
    [409, no("CONFLICT", "INVALID_REQUEST_ERROR")],
    [408, no("REQUEST_TIMEOUT", "INVALID_REQUEST_ERROR")],
    [400, no("TEMPORARY_ERROR")],
    [400, no("CARD_TOKEN_USED", "INVALID_REQUEST_ERROR")],
    [400, no("SOURCE_USED", "INVALID_REQUEST_ERROR")],
    [400, no("IDEMPOTENCY_KEY_REUSED", "INVALID_REQUEST_ERROR")],
    [400, {}],
    [200, {}]
  ] as Array<[number, any]>) {
    assert.deepStrictEqual(await answered(status, body), { card: "unclear", asked: 2 }, `${status} ${JSON.stringify(body)}`);
  }
  // Square never answers: it isn't waited for either.
  const silent: any = (_at: string, { signal }: any) => new Promise((_, fail) => signal?.addEventListener("abort", () => fail(signal.reason)));
  assert.strictEqual((await within(3000, chargeCard(square, payment, { send: silent, answerWithin: 50 }))).card, "unclear");
}

async function run() {
  await squaresAnswers();

  // ---- One sale, one number: the register's own ----
  await tell({ seed: SHOP });
  const card = typedCard();
  const paid = await send(card);
  assert.deepStrictEqual([paid.status, paid.body.success, paid.body.orderId, paid.body.check], [200, true, card.saleId, undefined], JSON.stringify(paid.body));
  const [charge] = await took();
  assert.deepStrictEqual([charge.idempotency_key, charge.reference_id, charge.amount_money, charge.source_id], [card.saleId, card.saleId, { amount: 4500, currency: "USD" }, card.sourceId]);
  const order = await saved(`orders/${card.saleId}`);
  assert.deepStrictEqual(
    [order.id, order.orderId, order.tenderType, order.paymentId, order.receiptUrl, order.status, order.totalAmount, "notes" in order],
    [card.saleId, card.saleId, "SQUARE_CARD", charge.id, charge.receipt_url, "Paid & Complete", 45, false]
  );
  assert.ok(!("sourceId" in order) && !JSON.stringify(order).includes(card.sourceId), "the card's token isn't kept");
  assert.deepStrictEqual([await books(), await left()], [ONCE(card), 0]);

  // The card is charged what the sale says, to the cent, also when that is less than a dollar.
  await tell({ seed: SHOP });
  const small = typedCard({ cart: [{ item: { id: "custom_1", name: "Sticker", price: 0.57, isCustom: true }, quantity: 1 }], amount: 0.57, tenderType: undefined, customerName: "A".repeat(600), customerEmail: "ana@" });
  assert.strictEqual((await send(small)).status, 200);
  const [sticker] = await took();
  assert.deepStrictEqual([sticker.amount_money.amount, "buyer_email_address" in sticker], [57, false], "Square refuses a payment with half an address on it");
  assert.strictEqual((await saved(`orders/${small.saleId}`)).tenderType, "SQUARE_CARD");

  // At the studio, crochet and leather in one sale: what is written down of it.
  await tell({ seed: SHOP });
  const mixed = inSquareApp({ cart: [ORANGE, { ...RUST, quantity: 2 }], amount: 440, origin: "Studio_In_Person", marketId: "studio-in-person", marketName: "Dallas Atelier Studio (In-Person)" });
  assert.strictEqual((await send(mixed)).status, 200);
  const atStudio = await saved(`orders/${mixed.saleId}`);
  assert.deepStrictEqual([atStudio.origin, atStudio.marketId, atStudio.material, atStudio.items], ["Studio_In_Person", null, "mixed", [
    { id: "orange", name: "Belgrave 25 - Orange", quantity: 1, price: 350, material: "leather" },
    { id: "rust", name: "Sam Clutch in Rust", quantity: 2, price: 45 }
  ]]);
  assert.deepStrictEqual((await books()).market, [3, 200], "no market gets a sale of the studio");
  // At a market, each bag counts there.
  await send(inSquareApp({ cart: [{ ...RUST, quantity: 2 }], amount: 90 }));
  assert.deepStrictEqual((await books()).market, [5, 290]);
  // Somebody deleted that market, and the leather bag as well.
  await tell({ put: { "markets/m1": null, "leatherPieces/orange": null } });
  const deleted = inSquareApp({ cart: [ORANGE] });
  assert.strictEqual((await send(deleted)).status, 200);
  const { marketId, notes } = await saved(`orders/${deleted.saleId}`);
  assert.deepStrictEqual([marketId, /Belgrave 25 - Orange/.test(notes)], ["m1", true], "the sale stands all the same");

  // ---- Its answer got lost, so the register sends it again ----
  for (const sale of [typedCard, inSquareApp]) {
    await tell({ seed: SHOP });
    const first = sale();
    await send(first);
    const before = await tell({ everything: true });
    const again = await send({ ...first, again: true });
    assert.deepStrictEqual((await tell({ squareAsked: true })).length, first.sourceId ? 1 : 0, "Square isn't asked about a sale that is there");
    assert.deepStrictEqual((await tell({ elsewhere: true })).map(({ body }: any) => body.orderId), [first.saleId], "the studio's own sheet gets it once");
    assert.deepStrictEqual([again.status, again.body.success, again.body.orderId, again.body.decrementedItems], [200, true, first.saleId, []], JSON.stringify(again.body));
    assert.deepStrictEqual(await tell({ everything: true }), before, "nothing is written a second time");
    assert.deepStrictEqual([await books(), await left(), (await took()).length], [ONCE(first), 0, first.sourceId ? 1 : 0]);
    // Two open registers, or an impatient second press.
    await tell({ seed: SHOP });
    const both = sale({ cart: [RUST] });
    const answers = await Promise.all([send(both), send({ ...both, again: true })]);
    assert.deepStrictEqual(answers.map((answer) => answer.status), [200, 200]);
    assert.deepStrictEqual([await books(), await left("rust")], [ONCE(both), 4], "two at the same time");
  }

  // ---- The seller doesn't wait for long while the mailbox and the studio's sheet give no answer ----
  await tell({ seed: SHOP, hang: "outside" });
  const inTheQueue = inSquareApp({ cart: [RUST] });
  assert.strictEqual((await send(inTheQueue)).status, 200);
  assert.deepStrictEqual([await books(), (await tell({ mails: true })).length], [ONCE(inTheQueue), 1], "the receipt isn't tried again while somebody waits");
  await tell({ hang: "" });
  assert.ok(await emailed(inTheQueue.saleId), "it goes out all the same");

  // ---- The card isn't taken ----
  await tell({ seed: SHOP, cards: { declines: "GENERIC_DECLINE" } });
  const declined = await send(typedCard());
  assert.deepStrictEqual([declined.status, declined.body.card, declined.body.error], [400, "not charged", "The card was declined. Try another one."]);
  assert.deepStrictEqual([await books(), await left()], [NOTHING, 1]);
  // A bag that is gone stops the sale before the card is charged.
  await tell({ seed: { ...SHOP, ...crochet("navy", "Chelsea in Navy", 0, { status: "Sold" }) } });
  for (const [sale, status, words] of [
    [typedCard(), 409, "Chelsea in Navy is sold out."],
    [typedCard({ cart: [{ ...RUST, quantity: 6 }] }), 409, "There are only 5 of Sam Clutch in Rust."],
    [typedCard({ cart: [{ ...ORANGE, quantity: 2 }], amount: 700 }), 409, "There is only one Belgrave 25 - Orange."],
    [typedCard({ cart: [] }), 400, "There is nothing in this sale."]
  ] as Array<[any, number, string]>) {
    const refused = await send(sale);
    assert.deepStrictEqual([refused.status, refused.body.card, refused.body.error], [status, "not charged", words]);
  }
  // Nor is a card charged while the shop's records can't be reached.
  await tell({ refuseReads: true });
  const unread = await send(typedCard({ cart: [RUST] }));
  assert.deepStrictEqual([unread.status, unread.body.card, unread.body.error], [503, "not charged", "The shop's records couldn't be reached."]);
  await tell({ refuseReads: false });
  assert.deepStrictEqual([await took(), await books()], [[], NOTHING]);

  // ---- Square's answer gets lost ----
  // Once: it's asked again under the same number, and charges once.
  for (const before of [false, true]) {
    await tell({ seed: SHOP, cards: { loses: 1, before } });
    const sale = typedCard();
    const answer = await send(sale);
    assert.strictEqual(answer.status, 200, JSON.stringify(answer.body));
    assert.deepStrictEqual([await books(), (await took()).length, (await tell({ squareAsked: true })).length], [ONCE(sale), 1, 2]);
  }
  // Every time: nobody knows whether the card was charged, and that's what the register is told. Then it tries again.
  for (const [trouble, charged] of [[{ cards: { loses: 2 } }, 1], [{ cards: { loses: 2, before: true } }, 0], [{ squareRefuses: true }, 0]] as Array<[any, number]>) {
    await tell({ seed: SHOP, ...trouble });
    const sale = typedCard();
    const unclear = await send(sale);
    assert.deepStrictEqual([unclear.status, unclear.body.card, unclear.body.error], [502, "unclear", "Square didn't answer."], JSON.stringify(unclear.body));
    assert.deepStrictEqual([await books(), (await took()).length], [NOTHING, charged]);
    // Meanwhile somebody buys the bag online. The card may have been charged, so that doesn't stop the sale any more.
    await tell({ squareRefuses: false, put: crochet("navy", "Chelsea in Navy", 0, { status: "Sold" }) });
    const settled = await send({ ...sale, again: true });
    assert.deepStrictEqual([settled.status, settled.body.orderId, /Chelsea in Navy/.test(settled.body.check)], [200, sale.saleId, true], JSON.stringify(settled.body));
    assert.deepStrictEqual([await books(), (await took()).length], [ONCE(sale), 1], "charged once");
  }
  // Tried again while the records can't be reached: nobody knows yet, and nothing is charged now.
  await tell({ seed: SHOP, cards: { loses: 2, before: true } });
  const lostSale = typedCard();
  await send(lostSale);
  await tell({ refuseReads: true });
  const stillUnclear = await send({ ...lostSale, again: true });
  assert.deepStrictEqual([stillUnclear.status, stillUnclear.body.card, (await took()).length], [503, "unclear", 0]);
  // Square knows the card's token or the number already: it may have been charged, so it is never called "not charged".
  await tell({ seed: SHOP });
  const used = typedCard();
  await send(used);
  const twice = await send(typedCard({ cart: [RUST], sourceId: used.sourceId }));
  assert.deepStrictEqual([twice.status, twice.body.card], [502, "unclear"]);

  // ---- Charged, and then the records can't be reached ----
  for (const trouble of [{ refuseSaves: true }, { failNextSaves: 1 }]) {
    await tell({ seed: SHOP, ...trouble });
    const sale = typedCard();
    const unsaved = await send(sale);
    const [payment] = await took();
    assert.deepStrictEqual(
      [unsaved.status, unsaved.body.card, unsaved.body.paymentId, unsaved.body.receiptUrl, unsaved.body.error],
      [500, "charged", payment.id, payment.receipt_url, "The shop's records couldn't be reached."],
      JSON.stringify(unsaved.body)
    );
    await tell({ refuseSaves: false });
    assert.deepStrictEqual([await books(), await left()], [NOTHING, 1]);
    // The register keeps it as paid, and sends it without the card.
    const { sourceId, ...withoutCard } = sale;
    const kept = { ...withoutCard, paymentId: payment.id, receiptUrl: payment.receipt_url };
    const later = await send(kept);
    assert.deepStrictEqual([later.status, later.body.orderId], [200, sale.saleId], JSON.stringify(later.body));
    const { tenderType, paymentId, receiptUrl } = await saved(`orders/${sale.saleId}`);
    assert.deepStrictEqual([tenderType, paymentId, receiptUrl], ["SQUARE_CARD", payment.id, payment.receipt_url]);
    assert.deepStrictEqual([await books(), await left(), (await took()).length], [ONCE(sale), 0, 1]);
  }
  // The records give no answer at all. Nobody waits for minutes at the till: the seller hears what is known by then.
  await tell({ seed: SHOP, hang: "everything" });
  const noAnswer = await send(typedCard());
  assert.deepStrictEqual([noAnswer.status, noAnswer.body.card, (await took()).length], [503, "not charged", 0]);
  await tell({ hang: "saves" });
  const slow = typedCard();
  const givenUp = await send(slow);
  assert.deepStrictEqual([givenUp.status, givenUp.body.card, givenUp.body.paymentId], [500, "charged", (await took())[0].id]);
  await tell({ hang: "" });
  // What was given up on is saved after all, and then the register sends it again.
  const { sourceId: _card, ...isPaid } = slow;
  assert.strictEqual((await send({ ...isPaid, paymentId: givenUp.body.paymentId })).status, 200);
  assert.deepStrictEqual([await books(), await left()], [ONCE(slow), 0]);

  await tell({ seed: SHOP, refuseSaves: true });
  const waiting = inSquareApp();
  const notYet = await send(waiting);
  assert.deepStrictEqual([notYet.status, notYet.body], [500, { error: "The shop's records couldn't be reached." }]);
  await tell({ refuseSaves: false });
  // It is saved an hour later: under the time it was sold.
  const soldAt = Date.now() - 3_600_000;
  assert.strictEqual((await send({ ...waiting, soldMsAgo: 3_600_000 })).status, 200);
  const { createdAt, updatedAt } = await saved(`orders/${waiting.saleId}`);
  assert.ok(Math.abs(Date.parse(createdAt) - soldAt) < 5000 && Date.now() - Date.parse(updatedAt) < 5000, `${createdAt} ${updatedAt}`);
  assert.deepStrictEqual(await books(), ONCE(waiting));
  // A device that says something else sells now.
  for (const soldMsAgo of [undefined, -3_600_000, "soon", 1e15]) {
    await tell({ seed: SHOP });
    const odd = inSquareApp({ soldMsAgo });
    assert.strictEqual((await send(odd)).status, 200);
    assert.ok(Math.abs(Date.now() - Date.parse((await saved(`orders/${odd.saleId}`)).createdAt)) < 5000, String(soldMsAgo));
  }

  // ---- Paid for, and the studio's list says something else: the sale stands, with a note to look into it ----
  const CHECK = (names: string) => `Check this sale: your list didn't have enough of ${names} left. Look in Orders to see if someone else bought the same bag.`;
  const surprises: Array<[string, any, any, string, any]> = [
    ["sold online a minute ago", crochet("navy", "Chelsea in Navy", 0, { status: "Sold" }), { cart: [NAVY] }, "Chelsea in Navy", 0],
    ["marked sold out, with an old count", crochet("navy", "Chelsea in Navy", 2, { status: "Phased Out" }), { cart: [NAVY] }, "Chelsea in Navy", 0],
    ["the last one is being bought online", crochet("navy", "Chelsea in Navy", 1, beingBought()), { cart: [NAVY] }, "Chelsea in Navy", 0],
    ["fewer than were sold", crochet("navy", "Chelsea in Navy", 1), { cart: [{ ...NAVY, quantity: 2 }] }, "Chelsea in Navy", 0],
    ["fewer than were sold, on two lines", crochet("navy", "Chelsea in Navy", 1), { cart: [NAVY, { ...NAVY }] }, "Chelsea in Navy", 0],
    ["a leather bag that is on hold, and a crochet one that is gone", { ...leather({ status: "on-hold" }), ...crochet("navy", "Chelsea in Navy", 0) }, { cart: [NAVY, ORANGE, RUST] }, "Chelsea in Navy and Belgrave 25 - Orange", 0]
  ];
  for (const [what, records, over, names, count] of surprises) {
    await tell({ seed: { ...SHOP, ...records } });
    const sale = inSquareApp(over);
    const answer = await send(sale);
    assert.deepStrictEqual([answer.status, answer.body.check], [200, CHECK(names)], `${what}: ${JSON.stringify(answer.body)}`);
    const written = await saved(`orders/${sale.saleId}`);
    assert.deepStrictEqual([written.notes, written.status, written.items.length, await left()], [CHECK(names), "Paid & Complete", sale.cart.length, count], what);
    assert.notStrictEqual((await saved("materials/navy")).status, "Available", `${what}: the shop doesn't sell it any more`);
    assert.strictEqual((await send(sale)).body.check, CHECK(names), `${what}: said again when it is sent again`);
  }
  assert.deepStrictEqual([(await saved("leatherPieces/orange")).status, await left("rust")], ["sold-out", 4], "the rest of that sale is taken off too");
  await tell({ seed: { ...SHOP, ...leather(beingBought()) } });
  assert.strictEqual((await send(inSquareApp({ cart: [ORANGE] }))).body.check, CHECK("Belgrave 25 - Orange"), "a leather bag somebody is paying for online");
  // The studio's own notes on a sale aren't that.
  await tell({ seed: SHOP });
  const gift = inSquareApp();
  await send(gift);
  await tell({ put: { [`orders/${gift.saleId}`]: { ...(await saved(`orders/${gift.saleId}`)), notes: "Gift wrap, please" } } });
  assert.strictEqual((await send(gift)).body.check, undefined);
  // There are enough for both: no note, and the one paying online keeps their hold.
  await tell({ seed: { ...SHOP, ...crochet("navy", "Chelsea in Navy", 2, beingBought()) } });
  const enough = await send(inSquareApp());
  const { stock, checkoutHold } = await saved("materials/navy");
  assert.deepStrictEqual([enough.body.check, stock, checkoutHold?.sessionId], [undefined, 1, "s1"]);
  // A hold that ran out goes with the sale.
  await tell({ seed: { ...SHOP, ...crochet("navy", "Chelsea in Navy", 2, { checkoutHold: { active: true, sessionId: "old", expiresAt: "2026-01-01T00:00:00.000Z" } }) } });
  assert.strictEqual((await send(inSquareApp())).body.check, undefined);
  assert.ok(!("checkoutHold" in (await saved("materials/navy"))));

  // ---- The number ----
  // Only a register's own: no sale can end up in the place of another order.
  await tell({ seed: { ...SHOP, "orders/boutique_1": { id: "boutique_1", total: 95, status: "Paid In Full" } } });
  const numbers: string[] = [];
  for (const saleId of [undefined, "", "boutique_1", "pos_order_", "pos_order_a/b", `pos_order_${"1".repeat(40)}`, 7]) {
    const { status, body } = await send(inSquareApp({ saleId, cart: [RUST], customerEmail: "" }));
    assert.ok(status === 200 && /^pos_order_\d{13}_[a-z0-9]{5}$/.test(body.orderId), `${saleId}: ${JSON.stringify(body)}`);
    numbers.push(body.orderId);
  }
  assert.strictEqual(new Set(numbers).size, numbers.length, "a register page from before still gets one from the server");
  assert.strictEqual((await saved("orders/boutique_1")).total, 95);
  // And only the studio rings things up.
  assert.strictEqual((await askAsCustomer("POST", "/api/pos/checkout", inSquareApp())).status, 401);

  console.log("Register saving checks passed.");
}

try {
  await run();
} catch (error) {
  console.error(error);
  console.error(log().slice(-1500));
  process.exitCode = 1;
} finally {
  stop();
}

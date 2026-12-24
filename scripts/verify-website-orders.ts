/**
 * An order paid for on the website, each of the five ways the shop sells: a ready-made bag, a bag made again, a custom
 * order, a leather bag and a leather preorder. Once a card is charged the order is written down, and only once, whatever
 * goes wrong on the way: the connection drops, Square doesn't answer, or the shop's records can't be reached. A card is
 * never charged twice for one order, nobody pays another amount than the page said, and the studio is told whatever
 * can't be settled without it.
 * Goes through the built server with a pretend Square. Run after `npm run build`:  npm run test:website-orders
 */
import assert from "node:assert";
import { startStudioServer } from "./studioServer";

const ANA = "ana@example.com";
const STUDIO = "studio@example.com";
const PORT = Number(process.env.WEBSITE_ORDERS_PORT || 3982);
const { ask, askAsCustomer, tell, saved, emailed, paths, ownCopy, logged, log, stop } = await startStudioServer(PORT, {
  SQUARE_ACCESS_TOKEN: "made-up",
  SQUARE_LOCATION_ID: "made-up",
  SMTP_USER: STUDIO,
  SMTP_PASS: "made-up",
  OWNER_NOTIFY_EMAIL: STUDIO,
  // Out of reach like everything else here, which no order may be held up by
  GOOGLE_SHEETS_WEBHOOK_URL: "https://sheet.example.com/hook"
});

const PHOTO = "https://res.cloudinary.com/k8ue88kp/image/upload/v1/bag.jpg";
const bag = (id: string, over: any) => ({ [`materials/${id}`]: { id, category: "Ready-Made", retailType: "ready-made", imageUrl: PHOTO, status: "Available", ...over } });
const leather = (id: string, over: any) => ({ [`leatherPieces/${id}`]: { id, photos: [PHOTO], visible: true, ...over } });
const code = (name: string, type: string, value: number) => ({ [`discountCodes/${name}`]: { code: name, type, value, appliesTo: "all", active: true, uses: 0 } });
const SHOP: Record<string, any> = {
  // Its price was typed as text once
  ...bag("ink", { name: "The Sam Clutch - Ink", retailPrice: "95", stock: 1, Current_Stock: 1 }),
  ...bag("plum", { name: "Chelsea - Plum", colorway: "Plum", retailPrice: 110, stock: 0, Current_Stock: 0, status: "Phased Out" }),
  // Its photo comes with the site
  ...leather("orange", { name: "Belgrave 25", colour: "Orange", price: 1100, status: "available", photos: ["/leather/orange.jpg"] }),
  ...leather("caramel", { name: "Belgrave 31", colour: "Caramel", price: 350, status: "made-to-order", preorder: true, preorderReady: "2099-03-15" }),
  "recipes/gold": {
    name: "Gold Tote", category: "Bags", imageUrl: PHOTO, retailPrice: 100, isProductionReady: true, status: "Live",
    yarnVariants: [{ id: "v1", name: "Small", retailPrice: 100, isDefault: true }, { id: "v2", name: "Gold Tote Mini", retailPrice: 60 }]
  },
  "materials/green": { name: "Dark Green", category: "Yarn", surcharge: 20 },
  "materials/beige": { name: "Beige", category: "Yarn" },
  "commissionSteps/handle": { title: "Handle", order: 0, options: [{ id: "braid", name: "Braided", surcharge: 4.5 }, { id: "flat", name: "Flat", surcharge: 0 }] },
  "settings/general": { depositPercent: 50 },
  ...code("TEN", "amount", 10),
  ...code("ALL", "percent", 100),
  ...code("NEARLY", "amount", 94.4)
};

const CONTACT = { customerName: "Ana Ruiz", customerEmail: ANA, customerPhone: "2145550100", deliveryMethod: "shipping", shippingAddress: "1 Elm St, Dallas, TX" };
const BRAIDED = { stepId: "handle", optionId: "braid", title: "Handle", name: "Braided", price: 4.5 };
const UNCLEAR = "We couldn’t confirm the payment with Square. Please message us before trying again, so you aren’t charged twice.";
const NO_CARDS = "Card payments aren’t working right now. Nothing was charged. Message us and we’ll help.";

interface Kind {
  what: string;
  at: string;
  /** How its numbers start. */
  start: string;
  /** What the page sends of it, with what the customer typed. */
  sends: (typed: any) => any;
  total: number;
  /** What is paid now. */
  due: number;
  /** The bag it takes, and what that bag is like afterwards. */
  takes?: string;
  gone?: any;
  /** The bag as the customer reads it, and what the customer reads when it isn't there. */
  bagName: string;
  noBag?: string;
  /** What the payment is called in Square. */
  inSquare: string;
  /** What the order says of it, beside the payment and the customer. */
  order: any;
}
const shipped = { deliveryMethod: "shipping", shippingAddress: "1 Elm St, Dallas, TX", customerPhone: "2145550100", isGift: false };
const KINDS: Kind[] = [
  {
    what: "a ready-made bag",
    at: "/api/ready-made/checkout",
    start: "boutique_",
    sends: (typed) => ({ bagId: "ink", ...CONTACT, ...typed }),
    total: 95,
    due: 95,
    takes: "materials/ink",
    gone: { stock: 0, Current_Stock: 0, status: "Sold" },
    bagName: "Sam Clutch - Ink",
    noBag: "This bag is no longer in the studio.",
    inSquare: "Hook & Chain ready-made: Sam Clutch - Ink (Ana Ruiz)",
    order: { source: "online_boutique", bagId: "ink", bagName: "Sam Clutch - Ink", status: "Paid In Full", ...shipped }
  },
  {
    what: "a bag made again",
    at: "/api/ready-made/remake-checkout",
    start: "comm_remake_",
    sends: (typed) => ({ bagId: "plum", ...CONTACT, ...typed }),
    total: 110,
    due: 110,
    bagName: "Chelsea - Plum",
    noBag: "This bag can’t be ordered again online. Message us and we’ll help.",
    inSquare: "Hook & Chain made again: Chelsea - Plum (Ana Ruiz)",
    order: {
      source: "custom_remake", orderType: "Custom (made again)", isRemake: true, sourceBagId: "plum", bagId: undefined, bagName: "Chelsea - Plum", model: "Chelsea - Plum", yarnColorName: "Plum",
      bagPhoto: PHOTO, basePrice: 110, status: "Paid In Full", notes: "Make another just like this one: Chelsea - Plum in Plum.", ...shipped
    }
  },
  {
    what: "a custom order",
    at: "/api/commission/checkout",
    start: "comm_",
    sends: ({ sourceId, orderId, amount, again, ...typed }) => ({
      sourceId, orderId, amount, again,
      commissionOrder: { customerName: "Ana Ruiz", customerEmail: ANA, styleId: "gold", baseModel: "Gold Tote", variation: "Small", yarnId: "green", selectedColor: "Dark Green", selectedBreakdown: [BRAIDED], customerNotes: "A longer strap, please", ...typed }
    }),
    total: 124.5,
    due: 62.25,
    bagName: "Gold Tote (Small)",
    inSquare: "Hook & Chain Bespoke Commission: Ana Ruiz (Gold Tote (Small))",
    order: {
      origin: "Commission_Builder", bagName: "Gold Tote (Small)", model: "Gold Tote (Small)", baseModel: "Gold Tote", variation: "Small", styleId: "gold", yarnId: "green", yarnColorName: "Dark Green",
      basePrice: 100, selectedBreakdown: [BRAIDED], status: "Deposit Paid", notes: "Colour: Dark Green (+$20).\nHandle: Braided (+$4.50).\nFrom the customer: “A longer strap, please”"
    }
  },
  {
    what: "a leather bag",
    at: "/api/leather/checkout",
    start: "leather_",
    sends: (typed) => ({ bagId: "orange", ...CONTACT, ...typed }),
    total: 1100,
    due: 1100,
    takes: "leatherPieces/orange",
    gone: { status: "sold-out" },
    bagName: "Belgrave 25 - Orange",
    noBag: "This bag is no longer in the studio.",
    inSquare: "Hook & Chain leather: Belgrave 25 - Orange",
    order: { source: "online_boutique", material: "leather", bagId: "orange", bagName: "Belgrave 25 - Orange", bagPhoto: "https://hookandchain.co/leather/orange.jpg", status: "Paid In Full", ...shipped }
  },
  {
    what: "a leather preorder",
    at: "/api/leather/preorder",
    start: "preorder_",
    sends: (typed) => ({ bagId: "caramel", ...CONTACT, ...typed }),
    total: 350,
    due: 175,
    bagName: "Belgrave 31 - Caramel",
    noBag: "This bag isn’t taking preorders right now. Nothing was charged.",
    inSquare: "Hook & Chain leather preorder, deposit: Belgrave 31 - Caramel",
    order: { source: "online_boutique", material: "leather", preorder: true, dueDate: "2099-03-15", bagId: "caramel", bagName: "Belgrave 31 - Caramel", status: "Deposit Paid", ...shipped }
  }
];
const [READY, AGAIN, CUSTOM, LEATHER, PREORDER] = KINDS;

let numbers = 0;
const newNumber = (kind: Kind) => `${kind.start}1797878787878_t${++numbers}`;
/** What Square knows the payment by. The rest of a preorder is paid under the order's own number later. */
const referenceOf = (kind: Kind, id: string) => (kind === PREORDER ? id.replace("preorder_", "leather_dep_") : id);
/** What the page sends when the button is pressed: a new number, a new card token, and what the button said. */
const press = (kind: Kind, typed: any = {}) => ({ orderId: newNumber(kind), sourceId: `card${numbers}`, amount: kind.due, ...typed });
const send = (kind: Kind, pressed: any) => askAsCustomer("POST", kind.at, kind.sends(pressed));
/** As a gift, which costs $10. Half of that is paid now for a preorder. */
const asGift = (kind: Kind, giftNote: string) => press(kind, { giftNote, amount: kind.due + (kind === PREORDER ? 5 : 10) });

const took = async (): Promise<any[]> => tell({ squareTook: true });
const mailsTo = async (to: string): Promise<any[]> => (await tell({ mails: true })).filter((mail: any) => mail.to === to);
const places = async () => Object.keys((await saved("leatherPreorders/places"))?.held || {});
/** Who the bag, or the preorder place, is kept for right now. */
const keptFor = async (kind: Kind) => (kind === PREORDER ? (await places())[0] : kind.takes && (await saved(kind.takes))?.checkoutHold?.sessionId);
/** What the shop has: its orders, how many cards were charged, how many emails went out, and who the bag is kept for. */
async function shop(kind: Kind) {
  const [toAna, toStudio] = [await mailsTo(ANA), await mailsTo(STUDIO)];
  return { orders: await paths("orders"), charges: (await took()).length, emails: toAna.length, notices: toStudio.length, keptFor: await keptFor(kind) };
}
const ONCE = (id: string) => ({ orders: [`orders/${id}`], charges: 1, emails: 1, notices: 1, keptFor: undefined });
const NOTHING = { orders: [], charges: 0, emails: 0, notices: 0, keptFor: undefined };
/** Nothing is charged, ordered or kept, and the customer reads why. */
async function refused(kind: Kind, pressed: any, status: number, error: string, why: string) {
  const reply = await send(kind, pressed);
  const about = `${kind.what}, ${why}`;
  assert.deepStrictEqual([reply.status, reply.body], [status, { error, card: "not charged" }], about);
  assert.deepStrictEqual(await shop(kind), NOTHING, about);
}
const fieldsOf = (record: any, like: any) => Object.fromEntries(Object.keys(like).map((field) => [field, record?.[field]]));

/** One order, from the button to the studio. */
async function anOrder(kind: Kind) {
  await tell({ seed: SHOP });
  // Prices and names that the browser sends don't count
  const pressed = press(kind, { total: 1, price: 1, bagName: "Another bag", status: "Paid & Complete", paymentId: "x" });
  const { orderId: id } = pressed;
  const reply = await send(kind, pressed);
  assert.strictEqual(reply.status, 200, `${kind.what}: ${JSON.stringify(reply.body)}`);
  assert.deepStrictEqual(await shop(kind), ONCE(id), kind.what);

  // Its number is Square's key for the payment
  const [charge] = await took();
  const reference = referenceOf(kind, id);
  assert.deepStrictEqual(
    [charge.idempotency_key, charge.reference_id, charge.amount_money, charge.source_id, charge.buyer_email_address, charge.note],
    [reference, reference, { amount: Math.round(kind.due * 100), currency: "USD" }, pressed.sourceId, ANA, kind.inSquare],
    kind.what
  );
  const balance = kind.total - kind.due;
  assert.deepStrictEqual(
    reply.body,
    { success: true, orderId: id, bagName: kind.bagName, receiptUrl: charge.receipt_url, total: kind.total, amountPaid: kind.due, balanceDue: balance },
    kind.what
  );

  const order = await saved(`orders/${id}`);
  const expected = {
    ...kind.order,
    id, orderId: id, customerName: "Ana Ruiz", customerEmail: ANA, paymentId: charge.id, receiptUrl: charge.receipt_url, tenderType: "SQUARE_CARD",
    total: kind.total, totalPrice: kind.total, amountPaid: kind.due, balanceDue: balance, paymentStatus: balance ? "deposit_paid" : "paid_in_full"
  };
  assert.deepStrictEqual(fieldsOf(order, expected), expected, kind.what);
  const [payment] = order.payments;
  assert.deepStrictEqual(
    [order.payments.length, payment.id, payment.squarePaymentId, payment.amount, payment.method, payment.type, payment.date],
    [1, `pay_${charge.id}`, charge.id, kind.due, "square", balance ? "deposit" : "other", order.createdAt],
    kind.what
  );
  assert.ok(!JSON.stringify(order).includes(pressed.sourceId), `${kind.what}: the card's token isn't kept`);
  if (kind.takes) assert.deepStrictEqual(fieldsOf(await saved(kind.takes), kind.gone), kind.gone, kind.what);
  const [[told], [receipt]] = [await mailsTo(STUDIO), await mailsTo(ANA)];
  // Not every bag has its colour in its name, and the studio needs it to make one again
  const forStudio = kind === AGAIN ? `${kind.bagName} (Plum)` : kind.bagName;
  assert.ok(told.subject.startsWith(`New order: ${forStudio} (`) && told.text.includes(`Order: ${id}\n`) && told.text.includes(`Email: ${ANA}\n`), `${kind.what}: ${told.subject}\n${told.text}`);
  assert.ok(receipt.subject.includes(kind.bagName) && receipt.text.includes(`Bag: ${kind.bagName}`), `${kind.what}: ${receipt.subject}\n${receipt.text}`);

  // ---- Sent again, because the page never heard back: the same answer, and nothing more happens ----
  const everything = async () => [await shop(kind), await saved(`orders/${id}`), kind.takes && (await saved(kind.takes)), (await tell({ squareAsked: true })).length];
  const before = await everything();
  for (const again of [true, undefined]) {
    const second = await send(kind, { ...pressed, again, customerEmail: " Ana@Example.com " });
    assert.deepStrictEqual([second.status, second.body], [200, reply.body], `${kind.what}, sent again`);
    assert.deepStrictEqual(await everything(), before, `${kind.what}, sent again`);
  }
  // Somebody else's order doesn't answer to its number
  const stranger = await send(kind, { ...pressed, sourceId: "another card", customerEmail: "bea@example.com" });
  assert.deepStrictEqual(
    [stranger.status, stranger.body],
    [409, { error: "This order couldn’t be placed. Refresh the page and try again. Nothing was charged.", card: "not charged" }],
    `${kind.what}, another customer`
  );
  assert.deepStrictEqual(await everything(), before, `${kind.what}, another customer`);

  // ---- Twice at the same moment ----
  await tell({ seed: SHOP });
  const twice = press(kind);
  const both = await Promise.all([send(kind, twice), send(kind, twice)]);
  assert.deepStrictEqual(both.map(({ status, body }) => [status, body.orderId]), [[200, twice.orderId], [200, twice.orderId]], `${kind.what}, twice at once: ${JSON.stringify(both)}`);
  assert.deepStrictEqual(await shop(kind), ONCE(twice.orderId), `${kind.what}, twice at once`);
  const written = { notes: "", ...kind.order };
  assert.deepStrictEqual(fieldsOf(await saved(`orders/${twice.orderId}`), written), written, `${kind.what}, twice at once: the second one doesn't write over the first`);

  // ---- Twice, and the other one is through when this one has only just looked ----
  const several = { ...SHOP, ...bag("ink", { name: "The Sam Clutch - Ink", retailPrice: 95, stock: 3, Current_Stock: 3 }) };
  for (const seed of [SHOP, several]) {
    await tell({ seed });
    const late = press(kind);
    const at = `orders/${late.orderId}`;
    const first = await send(kind, late);
    const order = await saved(at);
    const left = async () => kind.takes && fieldsOf(await saved(kind.takes), kind.gone);
    const before = await left();
    await tell({ put: { [at]: null }, meanwhile: { [at]: order } });
    const second = await send(kind, late);
    assert.deepStrictEqual([second.status, second.body, await shop(kind)], [200, first.body, ONCE(late.orderId)], `${kind.what}: it is the same order, and nothing stays on hold`);
    assert.deepStrictEqual([await saved(at), await left()], [order, before], `${kind.what}: nothing is written over, and nothing is taken twice`);
  }
}

/** What Square says of the card, and what it doesn't say. */
async function squaresAnswers(kind: Kind) {
  await tell({ seed: SHOP, cards: { declines: "CVV_FAILURE" } });
  await refused(kind, press(kind), 400, "The card's security code doesn't match.", "a card that is declined");
  await tell({ cards: { declines: "INVALID_LOCATION", category: "INVALID_REQUEST_ERROR" } });
  await refused(kind, press(kind), 503, NO_CARDS, "a shop that isn't set up right with Square");
  await tell({ cards: {} });
  const next = press(kind);
  assert.deepStrictEqual([(await send(kind, next)).status, await shop(kind)], [200, ONCE(next.orderId)], `${kind.what}, with another card`);

  // An answer that gets lost once is asked for again
  for (const before of [false, true]) {
    await tell({ seed: SHOP, cards: { loses: 1, before } });
    const pressed = press(kind);
    assert.deepStrictEqual([(await send(kind, pressed)).status, await shop(kind)], [200, ONCE(pressed.orderId)], `${kind.what}, one answer lost`);
  }

  // Square doesn't answer at all, or is in trouble itself: nobody knows. The bag is kept, and the studio is told.
  for (const [trouble, over] of [[{ cards: { loses: 2 } }, { cards: {} }], [{ cards: { loses: 2, before: true } }, { cards: {} }], [{ squareRefuses: true }, { squareRefuses: false }]]) {
    const about = `${kind.what}, ${JSON.stringify(trouble)}`;
    await tell({ seed: SHOP, ...trouble });
    const pressed = press(kind);
    const reply = await send(kind, pressed);
    assert.deepStrictEqual([reply.status, reply.body], [502, { error: UNCLEAR, card: "unclear" }], about);
    const { orders, emails, notices, keptFor: whose } = await shop(kind);
    const holder = kind.takes ? pressed.orderId : kind === PREORDER ? pressed.orderId.replace("preorder_", "") : undefined;
    assert.deepStrictEqual([orders, emails, notices, whose], [[], 0, 1, holder], about);
    const [told] = await mailsTo(STUDIO);
    assert.ok(told.subject.startsWith(`Check a payment: ${kind.bagName}`), `${about}: ${told.subject}`);
    for (const part of [pressed.orderId, "Ana Ruiz", ANA, "Square didn’t say whether this card was charged.", `Amount: $${kind.due.toFixed(2)}`]) assert.ok(told.text.includes(part), `${about}: ${told.text}`);

    // The page asks again, and gets there. The studio's email about the new order isn't held back by the one before.
    await tell(over);
    const second = await send(kind, { ...pressed, again: true });
    assert.deepStrictEqual([second.status, second.body.orderId, await shop(kind)], [200, pressed.orderId, { ...ONCE(pressed.orderId), notices: 2 }], `${about}, asked again`);
    if (kind.takes) assert.deepStrictEqual(fieldsOf(await saved(kind.takes), kind.gone), kind.gone, `${about}, asked again`);
  }

  // Asked again, a clear no is a no
  await tell({ seed: SHOP, cards: { loses: 2, before: true } });
  const nobody = press(kind);
  assert.strictEqual((await send(kind, nobody)).body.card, "unclear", kind.what);
  await tell({ cards: { declines: "INSUFFICIENT_FUNDS" } });
  const no = await send(kind, { ...nobody, again: true });
  assert.deepStrictEqual([no.status, no.body], [400, { error: "There isn't enough money on the card.", card: "not charged" }], kind.what);
  assert.deepStrictEqual({ ...(await shop(kind)), notices: 0 }, NOTHING, `${kind.what}: the bag is free again`);
}

/** The shop's records can't be read, or don't take a save, at any one moment. */
async function recordsInTrouble(kind: Kind) {
  const NOT_NOW = "Checkout isn’t available right now. Nothing was charged. Please try again in a moment.";
  /** It is kept for the customer before the card is charged. */
  const isKept = Boolean(kind.takes) || kind === PREORDER;
  await tell({ seed: SHOP });
  await send(kind, press(kind));
  const [looks, saves]: number[] = [await tell({ looks: true }), await tell({ taken: true })];
  const troubles = [
    ...Array.from({ length: looks }, (_, nth) => ({ refuseReads: nth + 1 })),
    ...Array.from({ length: saves }, (_, nth) => ({ refuseSaves: nth + 1 })),
    { refuseReads: true },
    { hang: "everything" },
    ...(isKept ? [{ hang: "saves" }] : [])
  ];
  for (const trouble of troubles) {
    const about = `${kind.what}, ${JSON.stringify(trouble)}`;
    await tell({ seed: SHOP, ...trouble });
    const pressed = press(kind);
    const reply = await send(kind, pressed);
    await tell({ hang: "", refuseReads: false, refuseSaves: false });
    const { charges, ...rest } = await shop(kind);
    if (!charges) {
      assert.deepStrictEqual([reply.status, reply.body, { charges, ...rest }], [503, { error: NOT_NOW, card: "not charged" }, NOTHING], about);
      continue;
    }
    // It was about something else, or came after the charge. Then the order is there, and everybody hears of it.
    assert.deepStrictEqual([reply.status, reply.body.success, "saved" in reply.body, { charges, ...rest }], [200, true, false, ONCE(pressed.orderId)], `${about}: ${JSON.stringify(reply.body)}`);
    assert.strictEqual((await saved(`orders/${pressed.orderId}`)).total, kind.total, about);
    if (kind.takes) assert.deepStrictEqual(fieldsOf(await saved(kind.takes), kind.gone), kind.gone, about);
  }

  // A page that asks again hears that it still isn't clear, whatever stops the order before Square is asked
  await tell({ seed: SHOP, refuseReads: true });
  const waiting = press(kind, { again: true });
  const still = await send(kind, waiting);
  assert.deepStrictEqual([still.status, still.body], [503, { error: UNCLEAR, card: "unclear" }], kind.what);
  const [toCheck] = await mailsTo(STUDIO);
  assert.ok(toCheck?.subject.startsWith("Check a payment: "), `${kind.what}: ${toCheck?.subject}`);
  for (const part of [waiting.orderId, "Ana Ruiz", ANA]) assert.ok(toCheck.text.includes(part), `${kind.what}: ${toCheck.text}`);

  // ---- Paid, and nothing takes the order: the customer is told that it worked, and the studio gets all of it ----
  await tell({ seed: SHOP, refuseSaves: true, afterTaking: isKept ? 1 : 0 });
  const pressed = kind === CUSTOM ? press(kind) : asGift(kind, "Happy birthday");
  const reply = await send(kind, pressed);
  assert.deepStrictEqual([reply.status, reply.body.success, reply.body.saved, reply.body.orderId], [200, true, false, pressed.orderId], `${kind.what}: ${JSON.stringify(reply.body)}`);
  assert.deepStrictEqual([(await took()).length, await paths("orders"), (await mailsTo(ANA)).length], [1, [], 0], `${kind.what}: the customer's email comes with the order`);
  const [told, ...more] = await mailsTo(STUDIO);
  assert.ok(told?.subject.startsWith(`Add this order by hand: ${kind.bagName}`) && !more.length, `${kind.what}: ${told?.subject}`);
  const [{ id: paymentId }] = await took();
  const details = kind === CUSTOM ? ["A longer strap, please", "Dark Green", "Braided"] : ["Happy birthday", "1 Elm St, Dallas, TX", "2145550100"];
  for (const part of [pressed.orderId, paymentId, "Ana Ruiz", ANA, ...details]) assert.ok(told.text.includes(part), `${kind.what}, "${part}" is missing: ${told.text}`);
  // Should that email get lost as well, the server's log still has the whole order
  const line = await logged(`A paid order wasn't saved: {"id":"${pressed.orderId}"`);
  for (const part of [paymentId, "Ana Ruiz", ANA, ...details]) assert.ok(line.includes(part), `${kind.what}, "${part}" is missing in the log: ${line}`);
  // Once the records are back and it's asked again, it is saved like any other
  await tell({ refuseSaves: false });
  const later = await send(kind, { ...pressed, again: true });
  assert.deepStrictEqual([later.status, "saved" in later.body, await shop(kind)], [200, false, { ...ONCE(pressed.orderId), notices: 2 }], `${kind.what}, once the records are back`);
}

/** The records stop answering while the card is charged. The customer still hears how it stands, and so does the studio. */
async function silentRecords(kind: Kind) {
  for (const [loses, status, said, subject] of [[0, 200, false, "Add this order by hand: "], [2, 502, "unclear", "Check a payment: "]] as Array<[number, number, unknown, string]>) {
    const about = `${kind.what}, ${subject}`;
    await tell({ seed: SHOP, cards: { loses }, whileCharging: { hang: "everything" } });
    const pressed = press(kind);
    const reply = await send(kind, pressed);
    assert.deepStrictEqual([reply.status, reply.body.saved ?? reply.body.card], [status, said], `${about}: ${JSON.stringify(reply.body)}`);
    assert.deepStrictEqual((await mailsTo(STUDIO)).map((mail) => mail.subject.startsWith(subject)), [true], about);
    // The page asks again when they are back
    await tell({ hang: "" });
    const later = await send(kind, { ...pressed, again: true });
    assert.deepStrictEqual([later.status, "saved" in later.body, await shop(kind)], [200, false, { ...ONCE(pressed.orderId), notices: 2 }], about);
  }
}

/** What the customer typed, and what the page said is due. */
async function whatWasTyped(kind: Kind) {
  await tell({ seed: SHOP });
  const EMAIL = "Add your email so we can send your receipt.";
  await refused(kind, press(kind, { customerEmail: "" }), 400, EMAIL, "no email");
  await refused(kind, press(kind, { customerEmail: "ana@" }), 400, EMAIL, "half an email");
  // Sent like this before, it was refused then as well: nobody has to look for a payment
  await refused(kind, press(kind, { customerEmail: "", again: true }), 400, EMAIL, "no email, sent again");
  await refused(kind, press(kind, { sourceId: "" }), 400, "The card details are missing. Refresh the page and try again.", "no card");
  const empty = await askAsCustomer("POST", kind.at, { sourceId: "card" });
  assert.deepStrictEqual([empty.status, empty.body], [400, { error: EMAIL, card: "not charged" }], `${kind.what}, nothing typed`);
  if (kind === CUSTOM) await refused(kind, press(kind, { customerName: " " }), 400, "Add your name so we know who the bag is for.", "no name");
  else {
    await refused(kind, press(kind, { customerName: "" }), 400, "Add the name we should put on the parcel.", "no name");
    await refused(kind, press(kind, { shippingAddress: " " }), 400, "Add the address we should ship to.", "no address");
    for (const bagId of ["gone", "in/k", ""]) await refused(kind, press(kind, { bagId }), 409, kind.noBag!, `the bag "${bagId}"`);
  }
  const inDollars = (amount: number) => `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  for (const amount of [41, kind.due + 0.01, kind.due - 0.01]) {
    await refused(kind, press(kind, { amount }), 409, `The price has changed: ${inDollars(kind.due)} is due today, not ${inDollars(amount)}. Refresh the page and try again. Nothing was charged.`, "another amount than the page said");
  }
  // Something that nobody thought of. Whether it was charged isn't known then, and the customer isn't told that it is.
  const odd = await send(kind, press(kind, { customerName: { toString: "" } }));
  assert.deepStrictEqual([odd.status, odd.body], [500, { error: UNCLEAR, card: "unclear" }], kind.what);
  // However much is typed, what is kept has a sensible length
  await tell({ seed: SHOP });
  const endless = "a".repeat(5_000);
  const long = press(kind, { ...(kind === CUSTOM ? {} : asGift(kind, endless)), customerName: endless, customerPhone: endless, shippingAddress: endless, customerNotes: endless });
  assert.strictEqual((await send(kind, long)).status, 200, `${kind.what}, with endless words`);
  const kept = Object.entries(await saved(`orders/${long.orderId}`)).map(([field, value]) => [field, String(value).length]);
  assert.deepStrictEqual(kept.filter(([, length]) => Number(length) > 1_100), [], kind.what);
  await tell({ seed: SHOP });
  assert.strictEqual((await send(kind, press(kind, { amount: undefined }))).status, 200, `${kind.what}, from a page that doesn't say what is due`);

  // A page from before it sent its number, or something that isn't a number of its kind: the server gives the order one
  const others = KINDS.filter((each) => each !== kind).map((each) => `${each.start}1797878787878_abcde`);
  const numbered: string[] = [];
  for (const orderId of [undefined, "", 7, kind.start, `${kind.start}a/b`, `${kind.start}1797878787878_`, `${kind.start}1797878787878_abcde/x`, `${kind.start}${"1".repeat(40)}`, "pos_order_1797878787878_abcde", ...others]) {
    await tell({ seed: SHOP });
    const { status, body } = await send(kind, press(kind, { orderId }));
    assert.ok(status === 200 && new RegExp(`^${kind.start}\\d{13}_[a-z0-9]{5}$`).test(body.orderId), `${kind.what}, ${orderId}: ${JSON.stringify(body)}`);
    numbered.push(body.orderId);
  }
  assert.strictEqual(new Set(numbered).size, numbered.length);
  if (kind === CUSTOM) return;

  // Collected at the studio, by somebody who only left an email
  await tell({ seed: SHOP });
  const collected = press(kind, { deliveryMethod: "pickup", customerName: "", shippingAddress: "" });
  assert.strictEqual((await send(kind, collected)).status, 200);
  const { deliveryMethod, shippingAddress, customerName } = await saved(`orders/${collected.orderId}`);
  assert.deepStrictEqual([deliveryMethod, shippingAddress, Boolean(customerName)], ["pickup", "Dallas Studio Pickup (75219)", true], kind.what);
  // As a gift
  await tell({ seed: SHOP });
  const wrapped = asGift(kind, " Happy  birthday ");
  assert.strictEqual((await send(kind, wrapped)).status, 200);
  const gift = await saved(`orders/${wrapped.orderId}`);
  assert.deepStrictEqual([gift.total, gift.isGift, gift.giftNote, gift.giftFee], [kind.total + 10, true, "Happy birthday", 10], kind.what);
  assert.ok(gift.notes.endsWith('Gift wrap & note (+$10) - note: "Happy birthday"'), gift.notes);
}

/** Discount codes come off crochet bags. */
async function withACode(kind: Kind) {
  const uses = async (name = "TEN") => (await saved(`discountCodes/${name}`)).uses;
  await tell({ seed: SHOP });
  const share = kind === CUSTOM ? 0.5 : 1;
  await refused(kind, press(kind, { discountCode: "NOPE" }), 400, "That code isn’t valid. Check the spelling. Remove the code to continue.", "a code that isn't one");
  // There is nothing for Square to charge. It isn't given away without a word, and it doesn't cost a dollar instead.
  await refused(kind, press(kind, { discountCode: "ALL", amount: 0 }), 409, "This code takes off the whole price, so there’s nothing to pay here. Message us and we’ll set your order up.", "a code for the whole price");
  assert.strictEqual(await uses("ALL"), 0);

  const pressed = press(kind, { discountCode: "ten", amount: (kind.total - 10) * share });
  assert.strictEqual((await send(kind, pressed)).status, 200);
  await send(kind, { ...pressed, again: true });
  const order = await saved(`orders/${pressed.orderId}`);
  assert.deepStrictEqual([order.total, order.discountCode, order.discountAmount, await uses()], [kind.total - 10, "TEN", 10, 1], `${kind.what}: the use is counted once`);
  assert.strictEqual((await took())[0].amount_money.amount, Math.round((kind.total - 10) * share * 100));
}

/** Which bags can be bought, by whom, and what is left of them. */
async function whoGetsTheBag() {
  const bea = { customerName: "Bea Cole", customerEmail: "bea@example.com" };
  for (const kind of [READY, LEATHER]) {
    await tell({ seed: SHOP });
    const both = await Promise.all([send(kind, press(kind)), send(kind, press(kind, bea))]);
    assert.deepStrictEqual(both.map(({ status }) => status).sort(), [200, 409], kind.what);
    const { orders, charges } = await shop(kind);
    assert.deepStrictEqual([orders.length, charges], [1, 1], `${kind.what}: one of two customers is charged`);
    const late = await send(kind, press(kind, bea));
    assert.deepStrictEqual([late.status, late.body], [409, { error: `${kind.bagName} has already been sold.`, card: "not charged" }]);
  }

  // It was sold elsewhere, or deleted, while the card was being charged: the order stands, and the studio is asked to look
  for (const [kind, sold] of [[READY, { stock: 0, Current_Stock: 0, status: "Sold" }], [LEATHER, { status: "sold-out", soldOrderId: "pos_1" }], [READY, null], [LEATHER, null]] as Array<[Kind, any]>) {
    const about = `${kind.what}, ${sold ? "sold" : "deleted"} meanwhile`;
    await tell({ seed: SHOP, whileCharging: { put: { [kind.takes!]: sold && { ...SHOP[kind.takes!], ...sold } } } });
    const pressed = press(kind);
    const reply = await send(kind, pressed);
    assert.deepStrictEqual([reply.status, reply.body.success], [200, true], `${about}: a customer who paid isn't told that it is sold out`);
    const check = "Check this order: the bag was sold or changed while the payment went through. Look in Orders to see if someone else bought the same bag.";
    assert.strictEqual((await saved(`orders/${pressed.orderId}`)).notes, check, about);
    if (sold) assert.deepStrictEqual(fieldsOf(await saved(kind.takes!), sold), sold, `${about}: the bag stays with whoever has it`);
    assert.ok((await mailsTo(STUDIO))[0].text.includes(check), `${about}: the studio's email says so too`);
  }
  // It went to somebody else while nobody knew whether the card was charged. That still isn't a no.
  for (const kind of [READY, LEATHER]) {
    await tell({ seed: SHOP, cards: { loses: 2 } });
    const pressed = press(kind);
    await send(kind, pressed);
    await tell({ cards: {}, put: { [kind.takes!]: { ...SHOP[kind.takes!], ...kind.gone } } });
    const reply = await send(kind, { ...pressed, again: true });
    assert.deepStrictEqual([reply.status, reply.body, (await took()).length, (await mailsTo(STUDIO)).length], [409, { error: UNCLEAR, card: "unclear" }, 1, 1], `${kind.what}: the studio knows already`);
  }

  // One of several is bought: the rest stay for sale
  await tell({ seed: { ...SHOP, ...bag("ink", { name: "The Sam Clutch - Ink", retailPrice: 95, stock: 3, Current_Stock: 3 }) } });
  await send(READY, press(READY));
  const rest = await saved("materials/ink");
  assert.deepStrictEqual([rest.stock, rest.Current_Stock, rest.status, await keptFor(READY)], [2, 2, "Available", undefined]);

  const notForSale = async (kind: Kind, over: any, error: string) => {
    const at = { [READY.at]: "materials/ink", [AGAIN.at]: "materials/plum", [LEATHER.at]: "leatherPieces/orange" }[kind.at]!;
    await tell({ seed: { ...SHOP, [at]: { ...SHOP[at], ...over } } });
    await refused(kind, press(kind), 409, error, JSON.stringify(over));
  };
  const NOT_FOR_SALE = "This piece isn’t available to purchase right now.";
  await notForSale(READY, { status: "Draft", isDraft: true }, NOT_FOR_SALE);
  await notForSale(READY, { status: "Donated", isDonated: true }, NOT_FOR_SALE);
  await notForSale(READY, { retailPrice: 0 }, "Sam Clutch - Ink doesn’t have a price yet. Message us and we’ll help.");
  await notForSale(READY, { stock: 0, Current_Stock: 0 }, "Sam Clutch - Ink has already been sold.");
  for (const over of [{ imageUrl: "" }, { status: "Draft", isDraft: true }, { isDonated: true }]) await notForSale(AGAIN, over, AGAIN.noBag!);
  await notForSale(AGAIN, { retailPrice: "" }, "Chelsea - Plum doesn’t have a price yet. Message us and we’ll help.");
  await notForSale(LEATHER, { status: "on-hold" }, "Belgrave 25 - Orange is on hold for someone. Message us to be next in line.");
  // Somebody else is paying for it right now, on Square's own page
  await tell({ seed: SHOP });
  assert.strictEqual((await askAsCustomer("POST", "/api/ready-made/checkout-session", { bagId: "ink", ...CONTACT, ...bea })).status, 200);
  const waits = await send(READY, press(READY));
  assert.deepStrictEqual([waits.status, waits.body.card, /is on hold while another/.test(waits.body.error), (await took()).length], [409, "not charged", true, 0]);
  // What is sold shows as sold at once
  await tell({ seed: SHOP });
  const onSale = async (fresh = "") => (await askAsCustomer("GET", `/api/public/catalog${fresh}`)).body.data.readyMadeBags.length;
  assert.strictEqual(await onSale(), 1);
  await send(READY, press(READY));
  // Also when the records can't be read from then on, because the server's own copy follows
  await tell({ refuseReads: true });
  assert.strictEqual(await onSale("?_t=1"), 0);
  await tell({ refuseReads: false });
  assert.strictEqual(await onSale(), 0);
  // The leather page: what is sold, and how many preorder places are open
  await tell({ seed: SHOP });
  const onLeatherPage = async () => {
    const [bags, places] = [await askAsCustomer("GET", "/api/public/leather-pieces"), await askAsCustomer("GET", "/api/public/leather-preorders")];
    return [bags.body.data.find((each: any) => each.id === "orange").status, places.body.data.open];
  };
  assert.deepStrictEqual(await onLeatherPage(), ["available", 10]);
  await send(LEATHER, press(LEATHER));
  await send(PREORDER, press(PREORDER));
  assert.deepStrictEqual(await onLeatherPage(), ["sold-out", 9]);

  // ---- The last preorder place ----
  await tell({ seed: { ...SHOP, "leatherPreorders/places": { limit: 1, held: {} } }, cards: { loses: 2 } });
  const first = press(PREORDER);
  assert.strictEqual((await send(PREORDER, first)).body.card, "unclear");
  const full = await send(PREORDER, press(PREORDER, bea));
  assert.deepStrictEqual([full.status, full.body.full, full.body.card, /Join the waitlist/.test(full.body.error)], [409, true, "not charged", true], "the place is kept while nobody knows");
  assert.strictEqual((await send(PREORDER, { ...first, again: true })).status, 200, "for the one who may have paid");
  // Somebody from the waitlist, with an invitation that is good for one bag
  const inAnHour = new Date(Date.now() + 3_600_000).toISOString();
  const invited = { id: "w1", name: "Ana", email: ANA, bagId: "caramel", bagName: "Belgrave 31 - Caramel", status: "invited", token: "invitation", inviteExpiresAt: inAnHour, joinedAt: "2026-12-01" };
  await tell({ seed: { ...SHOP, "leatherPreorders/places": { limit: 1, held: { w1: { until: inAnHour } } }, "leatherWaitlist/w1": invited }, cards: { loses: 2 } });
  const mine = press(PREORDER, { inviteToken: "invitation" });
  assert.strictEqual((await send(PREORDER, mine)).body.card, "unclear");
  const other = await send(PREORDER, press(PREORDER, { inviteToken: "invitation" }));
  assert.deepStrictEqual([other.status, other.body.card, /already going through/.test(other.body.error)], [409, "not charged", true]);
  assert.strictEqual((await send(PREORDER, { ...mine, again: true })).status, 200, "the payment that has the place gets it");
  assert.deepStrictEqual([(await saved("leatherWaitlist/w1")).status, await places(), (await took()).length], ["ordered", [], 1]);
}

/** The other two ways to get a ready-made bag, a hold for pickup and Square's own page, say what stops them in words for the customer. */
async function otherWays() {
  const hold = { bagId: "ink", bagName: "Sam Clutch - Ink", ...CONTACT };
  const asksFor = async (at: string) => {
    const { status, body } = await askAsCustomer("POST", at, hold);
    return [status, body.error];
  };
  const HOLD = "/api/ready-made/reserve";
  const SQUARES_PAGE = "/api/ready-made/checkout-session";
  const ON_HOLD = "This piece is on hold while another patron finishes checkout. If they don’t complete payment, it opens again in about 15 minutes.";

  await tell({ seed: SHOP, refuseSaves: true });
  assert.deepStrictEqual(await asksFor(HOLD), [500, "We couldn’t place the hold. Please try again in a moment."]);
  await tell({ seed: { ...SHOP, "materials/ink": { ...SHOP["materials/ink"], stock: 0, Current_Stock: 0 } } });
  assert.deepStrictEqual(await asksFor(HOLD), [409, "Sorry, Sam Clutch - Ink just sold out. We can make you another as a custom order."]);

  for (const trouble of [{ refuseReads: true }, { refuseSaves: true }]) {
    await tell({ seed: SHOP, ...trouble });
    assert.deepStrictEqual(await asksFor(SQUARES_PAGE), [503, "Checkout isn’t available right now. Nothing was charged. Please try again in a moment."], JSON.stringify(trouble));
  }
  await tell({ seed: SHOP, squareRefuses: true });
  assert.deepStrictEqual(await asksFor(SQUARES_PAGE), [502, "Checkout couldn’t start. Please try again in a moment."]);
  assert.strictEqual(await keptFor(READY), undefined, "nobody else has to wait for a payment that never started");
  await tell({ seed: SHOP, squareRefuses: false });
  await tell({ refuseSaves: true, afterTaking: 1 });
  assert.deepStrictEqual(await asksFor(SQUARES_PAGE), [500, "Checkout couldn’t start. Please try again in a moment."]);

  await tell({ seed: SHOP });
  assert.strictEqual((await askAsCustomer("POST", SQUARES_PAGE, hold)).status, 200);
  for (const at of [HOLD, SQUARES_PAGE]) assert.deepStrictEqual(await asksFor(at), [409, ON_HOLD]);
}

/** A custom order holds what was chosen and paid for, and nothing else that the browser sends. */
async function customOrders() {
  const soon = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await tell({ seed: SHOP });
  const pressed = press(CUSTOM, {
    variation: "Gold Tote Mini", yarnId: "beige", selectedColor: "Dark Green", selectedBreakdown: [{ ...BRAIDED, title: "Sequins", name: "Sequins", price: 0 }], amount: 32.25, neededBy: soon,
    id: "comm_1", status: "Paid & Complete", archived: true, paymentId: "x", origin: "Market_POS", total: 1, basePrice: 1, notes: "Sequins, already paid", cogs: { yarnCost: 1 }, customerContact: "Donation", items: [{ name: "Sequins" }]
  });
  assert.strictEqual((await send(CUSTOM, pressed)).status, 200);
  const order = await saved(`orders/${pressed.orderId}`);
  const [payment] = order.payments;
  const expected = {
    id: pressed.orderId, orderId: pressed.orderId, origin: "Commission_Builder", customerName: "Ana Ruiz", customerEmail: ANA,
    bagName: "Gold Tote Mini", model: "Gold Tote Mini", baseModel: "Gold Tote", variation: "Gold Tote Mini", styleId: "gold", yarnId: "beige", yarnColorName: "Beige", selectedBreakdown: [BRAIDED],
    notes: "Colour: Beige.\nHandle: Braided (+$4.50).\nFrom the customer: “A longer strap, please”", neededBy: soon, basePrice: 60, total: 64.5, totalPrice: 64.5,
    tenderType: "SQUARE_CARD", paymentId: payment.squarePaymentId, receiptUrl: order.receiptUrl, payments: [payment],
    amountPaid: 32.25, balanceDue: 32.25, paymentStatus: "deposit_paid", status: "Deposit Paid", createdAt: payment.date
  };
  assert.deepStrictEqual(fieldsOf(order, expected), expected);
  assert.deepStrictEqual(Object.keys(CUSTOM.sends(pressed).commissionOrder).filter((field) => field in order && !(field in expected)), []);
  const [told] = await mailsTo(STUDIO);
  assert.ok(told.text.includes("Colour: Beige.") && told.text.includes("“A longer strap, please”"), `the studio reads at once what to make: ${told.text}`);
  assert.ok((await mailsTo(ANA))[0].html.includes("Gold Tote Mini, Beige"), "and the customer which colour they chose");

  // Paid in full, with nothing chosen but the bag. Pages from before had the number in the order, and the customer's words among the notes.
  await tell({ seed: SHOP });
  const older = press(CUSTOM, {
    orderId: undefined, id: newNumber(CUSTOM), payFull: true, amount: 100, yarnId: null, selectedColor: "", selectedBreakdown: [], customerNotes: undefined,
    notes: "Patron Notes: For my mother | she loves green | Authorized Via: Apple Pay | Colorway: Black (Standard Included)"
  });
  assert.strictEqual((await send(CUSTOM, older)).body.orderId, older.id);
  const inFull = await saved(`orders/${older.id}`);
  assert.deepStrictEqual([inFull.notes, inFull.status, inFull.payments[0].type, inFull.balanceDue], ["From the customer: “For my mother | she loves green”", "Paid In Full", "other", 0]);
  // Nothing typed, and nothing chosen
  await tell({ seed: SHOP });
  const bare = press(CUSTOM, { variation: null, yarnId: null, selectedColor: "", selectedBreakdown: [], customerNotes: "", notes: "Colorway: Black (Standard Included)", amount: 50 });
  assert.strictEqual((await send(CUSTOM, bare)).status, 200);
  const simple = await saved(`orders/${bare.orderId}`);
  assert.deepStrictEqual([simple.bagName, simple.yarnColorName, simple.notes], ["Gold Tote", "", ""]);

  // A bag that is made again can have a day as well
  await tell({ seed: SHOP });
  const inTime = press(AGAIN, { neededBy: soon });
  assert.strictEqual((await send(AGAIN, inTime)).status, 200);
  assert.strictEqual((await saved(`orders/${inTime.orderId}`)).neededBy, soon);
}

/** Nobody waits for the emails, or for the studio's sheet. */
async function whatFollows() {
  for (const kind of KINDS) {
    await tell({ seed: SHOP });
    const pressed = press(kind);
    await send(kind, pressed);
    await send(kind, { ...pressed, again: true });
    const heard: any[] = await tell({ elsewhere: true });
    const expected = kind === CUSTOM ? [["COMMISSION_ORDER_CREATED", pressed.orderId, 62.25, 124.5]] : [];
    assert.deepStrictEqual(heard.map(({ body }) => [body.event, body.orderId, body.amount, body.totalPrice]), expected, `${kind.what}: the sheet hears of a custom order, once`);
    if (kind === CUSTOM) assert.ok(await logged(`It didn't hear of ${pressed.orderId}`), "a sheet that is out of reach is mentioned in the log");

    await tell({ seed: SHOP, hang: "outside" });
    const since = Date.now();
    const waiting = press(kind);
    assert.strictEqual((await send(kind, waiting)).status, 200);
    const mails: any[] = await tell({ mails: true });
    assert.deepStrictEqual(mails.map((mail) => mail.to).sort(), [ANA, STUDIO], `${kind.what}: the customer waits while the emails are tried again`);
    // Twelve seconds, ten times as fast. Once it has answered, the server may be put to sleep, so it doesn't answer first.
    assert.ok(Date.now() - since > 1_100, `${kind.what}: the emails aren't given the time they may need`);
    assert.ok(JSON.parse(ownCopy()).orders.some((order: any) => order.id === waiting.orderId), `${kind.what}: the server's own copy has it before the emails are out`);
    await tell({ hang: "" });
    assert.ok(await emailed(waiting.orderId), `${kind.what}: the customer's email goes out all the same`);

    await tell({ seed: SHOP, hang: "outside", cards: { loses: 2 } });
    assert.strictEqual((await send(kind, press(kind))).body.card, "unclear");
    assert.strictEqual((await mailsTo(STUDIO)).length, 1, `${kind.what}: the customer waits while the studio's email is tried again`);
    await tell({ hang: "" });
  }

  // The records take their time over a paid order: the studio is told, and then it is there after all
  await tell({ seed: SHOP, hang: "saves" });
  const slow = press(CUSTOM);
  assert.strictEqual((await send(CUSTOM, slow)).body.saved, false);
  await tell({ hang: "" });
  const settled = await send(CUSTOM, { ...slow, again: true });
  assert.deepStrictEqual([settled.status, "saved" in settled.body, await shop(CUSTOM)], [200, false, { ...ONCE(slow.orderId), notices: 2 }]);
}

async function run() {
  for (const kind of KINDS) {
    await anOrder(kind);
    await squaresAnswers(kind);
    await recordsInTrouble(kind);
    await silentRecords(kind);
    await whatWasTyped(kind);
  }
  for (const kind of [READY, AGAIN, CUSTOM]) await withACode(kind);
  // Less than a dollar is charged as it is
  await tell({ seed: SHOP });
  assert.strictEqual((await send(READY, press(READY, { discountCode: "NEARLY", amount: 0.6 }))).status, 200);
  assert.strictEqual((await took())[0].amount_money.amount, 60);

  await whoGetsTheBag();
  await otherWays();
  await customOrders();
  await whatFollows();

  // ---- Too many tries from one connection ----
  for (const [kind, tries] of [[READY, 10], [LEATHER, 20]] as Array<[Kind, number]>) {
    for (let nth = 0; nth < tries; nth++) await ask("POST", kind.at, {});
    for (const [again, card] of [[undefined, "not charged"], [true, "unclear"]]) {
      const { status, body } = await ask("POST", kind.at, kind.sends(press(kind, { again })));
      assert.deepStrictEqual([status, body.card, typeof body.error], [429, card, "string"], kind.what);
    }
  }

  // ---- A shop that isn't connected with Square ----
  const without = await startStudioServer(PORT + 100);
  try {
    for (const kind of KINDS) {
      for (const [again, answer] of [[undefined, { error: "Card payments aren’t available right now. Please message us and we’ll help.", card: "not charged" }], [true, { error: UNCLEAR, card: "unclear" }]]) {
        const { status, body } = await without.askAsCustomer("POST", kind.at, kind.sends(press(kind, { again })));
        assert.deepStrictEqual([status, body], [503, answer], `${kind.what}, without Square`);
      }
    }
  } finally {
    without.stop();
  }
}

try {
  await run();
  console.log("Website order checks passed");
} catch (error) {
  console.error(error);
  console.error(log());
  process.exitCode = 1;
} finally {
  stop();
}

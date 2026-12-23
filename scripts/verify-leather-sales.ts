/**
 * Checks how leather bags are sold: holds, declined cards, two buyers at once, the register,
 * and telling leather from crochet in the reports. Run: npm run test:leather-sales
 * Uses an in-memory database and stands in for Square's answers, so no card is ever charged.
 */
import assert from "assert";
import {
  LEATHER_COLLECTION,
  leatherRegisterProblem,
  lockLeatherForRegister,
  markOrderLeatherSold,
  readLeatherCheckout,
  sellLeatherOnline
} from "../server/leatherSales";
import { CHECKOUT_HOLD_MS } from "../src/lib/checkoutHold";
import { FIRST_LEATHER_BAGS, leatherBagName, leatherRegisterBag, type LeatherPiece } from "../src/lib/leatherPieces";
import { leatherShare, matchesMaterial, materialPart, orderMaterial } from "../src/lib/saleMaterial";
import { orderMenuEntries, orderRowNextStep } from "../src/lib/orderRows";
import { boardNextStep } from "../src/lib/productionBoard";
import { buildMonthReport, monthKey, orderBagName, orderChannel } from "../src/lib/studioReports";
import { careGuideEmail, orderConfirmationEmail, thankYouEmail } from "../src/lib/emailTemplates";
import { mayHaveChargedCard, paidMessage, pendingSaleRecord, readPendingSale, saleErrorInWords, soldLines } from "../src/lib/registerSale";

// ── A small in-memory database with one-at-a-time transactions ──
function memoryDb(seed: Record<string, any>) {
  const store = new Map<string, any>(Object.entries(structuredClone(seed)));
  let queue: Promise<any> = Promise.resolve();
  let failWrites = false;
  const isDelete = (v: any) => v?.constructor?.name === "DeleteTransform";
  const refFor = (path: string) => ({
    path,
    get: async () => ({ exists: store.has(path), data: () => structuredClone(store.get(path)) })
  });
  const db: any = {
    collection: (name: string) => ({ doc: (id: string) => refFor(`${name}/${id}`) }),
    runTransaction: (work: any) => {
      const run = queue.then(async () => {
        const writes: Array<() => void> = [];
        const result = await work({
          get: (ref: any) => {
            assert.equal(writes.length, 0, "Firestore needs every read before the first write");
            return ref.get();
          },
          set: (ref: any, data: any) => writes.push(() => store.set(ref.path, structuredClone(data))),
          update: (ref: any, data: any) =>
            writes.push(() => {
              const next = { ...store.get(ref.path) };
              for (const [k, v] of Object.entries(data)) {
                if (isDelete(v)) delete next[k];
                else next[k] = v;
              }
              store.set(ref.path, next);
            })
        });
        if (failWrites && writes.length > 1) throw new Error("database unavailable");
        writes.forEach((write) => write());
        return result;
      });
      queue = run.catch(() => undefined);
      return run;
    }
  };
  return {
    db,
    bag: (id: string) => store.get(`${LEATHER_COLLECTION}/${id}`),
    orders: () => [...store.entries()].filter(([k]) => k.startsWith("orders/")).map(([, v]) => v),
    breakSaves: () => { failWrites = true; }
  };
}

const [orange, caramel] = FIRST_LEATHER_BAGS as LeatherPiece[];
const seed = (over: any = {}) => ({
  [`${LEATHER_COLLECTION}/${orange.id}`]: { ...orange, ...over },
  [`${LEATHER_COLLECTION}/${caramel.id}`]: { ...caramel }
});
const buyer = { bagId: orange.id, sourceId: "tok", customerName: "Sam Lee", customerEmail: "sam@example.com", shippingAddress: "1 Main St, Dallas TX", deliveryMethod: "shipping" };
const input = (over: any = {}) => {
  const read = readLeatherCheckout({ ...buyer, ...over }, (v) => String(v ?? "").trim());
  assert.ok("input" in read, "error" in read ? read.error : "");
  return (read as any).input;
};

function square(answer: (body: any, call: number) => any) {
  const sent: any[] = [];
  const unsaved: any[] = [];
  const unclear: any[] = [];
  return {
    sent, unsaved, unclear,
    deps: (db: any) => ({
      db,
      square: { baseUrl: "https://square.test", accessToken: "t", locationId: "L" },
      fetch: (async (_url: any, init: any) => {
        const body = JSON.parse(init.body);
        sent.push(body);
        const reply = await answer(body, sent.length);
        return { ok: !reply.errors, json: async () => reply };
      }) as any,
      onUnsavedPaidOrder: (order: any) => { unsaved.push(order); },
      onUnclearPayment: (d: any) => { unclear.push(d); }
    })
  };
}
const approved = (_body: any, call: number) => ({ payment: { id: `pay${call}`, receipt_url: "https://square.test/r" } });

async function run() {
  // ── Buying online ──
  {
    const m = memoryDb(seed());
    const sq = square((body) => {
      assert.ok(m.bag(orange.id).checkoutHold?.active, "the bag is held while the card is charged");
      assert.equal(m.bag(orange.id).status, "available", "a hold is not a sale");
      return approved(body, 1);
    });
    const result: any = await sellLeatherOnline(input({ amount: 1, price: 1, isGift: true, giftNote: "Enjoy" }), sq.deps(m.db));
    assert.ok(result.ok);
    assert.equal(sq.sent[0].amount_money.amount, 111000, "the studio's price plus gift wrap, whatever the browser sent");
    assert.ok(sq.sent[0].reference_id.startsWith("leather_") && sq.sent[0].reference_id.length <= 40);
    assert.equal(m.bag(orange.id).status, "sold-out");
    assert.equal(m.bag(orange.id).checkoutHold, undefined, "the hold is cleared by the sale");
    const [order] = m.orders();
    assert.equal(order.material, "leather");
    assert.equal(order.bagName, "Belgrave 25 - Orange");
    assert.equal(order.total, 1110);
    assert.equal(order.balanceDue, 0);
    assert.match(order.notes, /Enjoy/);
    assert.equal(orderChannel(order), "Ready-made online");

    const again: any = await sellLeatherOnline(input(), sq.deps(m.db));
    assert.equal(again.status, 409);
    assert.match(again.error, /already been sold/);
    assert.equal(sq.sent.length, 1, "a sold bag never reaches Square");
  }

  // Two people pay at the same moment: one card is charged.
  {
    const m = memoryDb(seed());
    const sq = square(async (b, c) => { await new Promise((r) => setTimeout(r, 20)); return approved(b, c); });
    const results: any[] = await Promise.all([sellLeatherOnline(input(), sq.deps(m.db)), sellLeatherOnline(input({ customerEmail: "b@example.com" }), sq.deps(m.db))]);
    assert.equal(results.filter((r) => r.ok).length, 1);
    assert.equal(results.find((r) => !r.ok).status, 409);
    assert.equal(sq.sent.length, 1);
    assert.equal(m.orders().length, 1);
  }

  // A declined card lets go of the bag straight away.
  {
    const m = memoryDb(seed());
    const sq = square((_b, c) => (c === 1 ? { errors: [{ detail: "Card declined." }] } : approved(_b, c)));
    const declined: any = await sellLeatherOnline(input(), sq.deps(m.db));
    assert.deepEqual([declined.ok, declined.status, declined.error], [false, 400, "Card declined."]);
    assert.equal(m.bag(orange.id).status, "available");
    assert.equal(m.bag(orange.id).checkoutHold, undefined);
    assert.equal(m.orders().length, 0);
    assert.ok((await sellLeatherOnline(input(), sq.deps(m.db))).ok, "the same buyer can try another card");
  }

  // Square drops the connection once: the retry uses the same key, so it can't charge twice.
  {
    const m = memoryDb(seed());
    const sq = square((b, c) => { if (c === 1) throw new Error("reset"); return approved(b, c); });
    assert.ok((await sellLeatherOnline(input(), sq.deps(m.db))).ok);
    assert.equal(sq.sent[0].idempotency_key, sq.sent[1].idempotency_key);
  }
  // Square never answers: the bag stays held and the studio is told.
  {
    const m = memoryDb(seed());
    const sq = square(() => { throw new Error("down"); });
    const result: any = await sellLeatherOnline(input(), sq.deps(m.db));
    assert.equal(result.status, 502);
    assert.match(result.error, /message us before trying again/);
    assert.equal(sq.unclear.length, 1);
    assert.ok(Date.parse(m.bag(orange.id).checkoutHold.expiresAt) - Date.now() <= CHECKOUT_HOLD_MS);
  }
  // Paid, but the database wouldn't save: the customer is still told they paid.
  {
    const m = memoryDb(seed());
    const sq = square((b, c) => { m.breakSaves(); return approved(b, c); });
    assert.ok((await sellLeatherOnline(input(), sq.deps(m.db))).ok);
    assert.equal(sq.unsaved.length, 1);
  }

  // Bags that can't be bought, and an old hold that has run out.
  for (const over of [{ status: "on-hold" }, { status: "made-to-order" }, { status: "sold-out" }, { visible: false }, { price: 0 }]) {
    const m = memoryDb(seed(over));
    const sq = square(approved);
    assert.equal(((await sellLeatherOnline(input(), sq.deps(m.db))) as any).status, 409, JSON.stringify(over));
    assert.equal(sq.sent.length, 0);
  }
  const hold = (ms: number) => ({ checkoutHold: { active: true, sessionId: "other", createdAt: "x", expiresAt: new Date(Date.now() + ms).toISOString() } });
  assert.ok(!(await sellLeatherOnline(input(), square(approved).deps(memoryDb(seed(hold(60000))).db))).ok);
  assert.ok((await sellLeatherOnline(input(), square(approved).deps(memoryDb(seed(hold(-1000))).db))).ok);

  const problem = (over: any) => (readLeatherCheckout({ ...buyer, ...over }, String) as any).error;
  assert.match(problem({ customerEmail: "nope" }), /email/);
  assert.match(problem({ shippingAddress: "" }), /address/);
  assert.match(problem({ sourceId: "" }), /missing/);
  assert.match(problem({ bagId: "a/b" }), /missing/);
  assert.equal(problem({ deliveryMethod: "pickup", shippingAddress: "", customerName: "" }), undefined);

  // ── The register ──
  const crochet = { id: "mat1", name: "Ella B - Pore Green", price: 100, retailPrice: 100, stock: 1 };
  const tile = leatherRegisterBag(orange);
  assert.deepEqual([tile.name, tile.price, tile.stock, tile.material], ["Belgrave 25 - Orange", 1100, 1, "leather"]);
  assert.deepEqual([leatherRegisterBag({ ...orange, status: "on-hold" }).stock, leatherRegisterBag({ ...orange, status: "on-hold" }).unavailableLabel], [0, "On hold"]);
  assert.equal(leatherRegisterBag({ ...orange, status: "sold-out" }).unavailableLabel, undefined);
  assert.equal(leatherBagName({ name: "The Orange Tote", colour: "Orange" }), "Orange Tote");
  const cart = [{ item: tile, quantity: 1 }, { item: crochet, quantity: 1 }];

  // The mark survives the trip to the Square app and back.
  const kept = readPendingSale(JSON.stringify(pendingSaleRecord({ cart, total: 1200, mode: "studio", marketId: "", marketName: "", customerName: "", customerEmail: "", now: 1000 })), 2000);
  assert.equal(orderMaterial({ items: kept!.cart }), "mixed");

  {
    const m = memoryDb(seed());
    assert.equal(await leatherRegisterProblem(m.db, cart), "");
    const sell = () => m.db.runTransaction(async (t: any) => (await lockLeatherForRegister(m.db, t, cart))("pos1", "2026-12-23T00:00:00.000Z"));
    const sold = await sell();
    assert.deepEqual(sold, [{ id: orange.id, name: "Belgrave 25 - Orange", quantity: 1, newStock: 0, material: "leather" }]);
    assert.equal(m.bag(orange.id).status, "sold-out");
    assert.equal(paidMessage(soldLines([cart[0]], sold)), "Belgrave 25 - Orange is marked sold.");
    const refused = await sell().then(() => "", (e: any) => e.message);
    assert.equal(saleErrorInWords(refused), "Belgrave 25 - Orange is already sold out.");
    const before = await leatherRegisterProblem(m.db, cart);
    assert.match(before, /Nothing was charged/);
    assert.ok(!mayHaveChargedCard(before), "a check made before the charge must not say the card may have been charged");
    assert.ok(!(await sellLeatherOnline(input(), square(approved).deps(m.db))).ok, "a bag sold in person can't be bought online");
  }
  {
    const m = memoryDb(seed(hold(60000)));
    const refused = await m.db.runTransaction((t: any) => lockLeatherForRegister(m.db, t, cart)).then(() => "", (e: any) => e.message);
    assert.match(saleErrorInWords(refused), /in an online checkout right now/);
    assert.match(await leatherRegisterProblem(m.db, cart), /being bought online/);
    assert.match(await leatherRegisterProblem(memoryDb(seed()).db, [{ item: tile, quantity: 2 }]), /only one/);
    assert.equal(await leatherRegisterProblem(m.db, [{ item: crochet, quantity: 1 }]), "", "crochet sales are not touched");
  }
  // A pay link marks the bag sold once, and a repeated notice doesn't undo putting it back on sale.
  {
    const m = memoryDb(seed());
    const link = { id: "remote1", items: cart };
    assert.deepEqual(await markOrderLeatherSold(m.db, link), [orange.id]);
    m.bag(orange.id).status = "available";
    assert.deepEqual(await markOrderLeatherSold(m.db, link), []);
  }

  // ── Telling them apart ──
  const at = "2026-12-10T18:00:00.000Z";
  const both = { id: "pos1", origin: "Market_POS", totalAmount: 1080, status: "Paid & Complete", createdAt: at, items: [{ name: "Belgrave 25 - Orange", quantity: 1, price: 1100, material: "leather" }, { name: "Ella B - Pore Green", quantity: 1, price: 100 }] };
  const oldCrochet = { id: "boutique_1", source: "online_boutique", bagName: "Sam Clutch - Ink", total: 95, status: "Paid In Full", createdAt: at, payments: [{ amount: 95, date: at, method: "square" }] };
  const leather = { id: "leather_1", material: "leather", source: "online_boutique", bagId: "x", bagName: "Belgrave 31 - Caramel", total: 350, createdAt: at, payments: [{ amount: 350, date: at, method: "square" }] };
  assert.deepEqual([both, oldCrochet, leather].map(orderMaterial), ["mixed", "crochet", "leather"]);
  assert.ok(matchesMaterial("mixed", "leather") && matchesMaterial("mixed", "crochet") && !matchesMaterial("crochet", "leather"));
  assert.equal(orderMaterial({}), "crochet");
  for (const amount of [1080, 99.99, 0.01, 33.33]) {
    const share = leatherShare(both);
    assert.equal(Math.round((materialPart(amount, share, "leather") + materialPart(amount, share, "crochet")) * 100), Math.round(amount * 100));
  }
  const month = monthKey(Date.parse(at));
  const [all, yarn, hide] = (["all", "crochet", "leather"] as const).map((only) => buildMonthReport([both, oldCrochet, leather], month, only));
  assert.equal(all.collected, 1525);
  assert.deepEqual([yarn.collected, hide.collected], [185, 1340], "$1,080 for a $1,100 and a $100 bag is $990 leather and $90 crochet");
  assert.deepEqual([all.byMaterial.crochet, all.byMaterial.leather], [185, 1340]);
  assert.deepEqual([all.ordersPlaced, yarn.ordersPlaced, hide.ordersPlaced], [3, 2, 2]);
  assert.deepEqual(all.topBags.map((bag) => [bag.name, bag.count, bag.value]), [["Belgrave 25", 1, 990], ["Belgrave 31", 1, 350], ["Sam Clutch", 1, 95], ["Ella B", 1, 90]]);
  assert.deepEqual(hide.topBags.map((bag) => [bag.name, bag.value]), [["Belgrave 25", 990], ["Belgrave 31", 350]]);
  assert.equal(orderChannel(both), "In person");
  assert.equal(orderChannel({ origin: "Commission_Builder" }), "Custom orders");
  assert.equal(orderBagName(both), "Belgrave 25 - Orange, Ella B - Pore Green");
  assert.equal(orderBagName({}), "Custom bag");

  // ── The next step on an order: a leather bag is already made ──
  const paid = { ...leather, status: "Paid In Full" };
  assert.deepEqual(orderRowNextStep(paid), { kind: "ship", label: "Ship order" });
  assert.ok(!orderMenuEntries(paid).some((entry) => entry.action === "tracking"), "Ship order already opens the tracking box");
  assert.deepEqual(boardNextStep({ ...paid, fulfillmentMethod: "pickup", deliveryMethod: "pickup" }), { label: "Ready for pickup", status: "Pickup" });
  assert.deepEqual(boardNextStep(oldCrochet), { label: "Start crocheting", status: "Crocheting" });

  // ── Emails ──
  for (const mail of [orderConfirmationEmail(leather, { isCustom: false }), thankYouEmail(leather), careGuideEmail(leather)]) {
    assert.ok(!/crochet|mild soap|tumble/i.test(mail.html + mail.text), `a leather email talks about crochet: ${mail.subject}`);
  }
  assert.match(orderConfirmationEmail(oldCrochet, { isCustom: false }).html, /Crocheted by hand/);
  assert.match(careGuideEmail(oldCrochet).html, /mild soap/);

  console.log("Leather sales checks passed.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

/**
 * Checks leather preorders: the limit, two buyers racing for the last place, declined cards, the waitlist
 * and its invitations. Run: npm run test:leather-preorders
 * Uses an in-memory database and stands in for Square's answers, so no card is ever charged.
 */
import assert from "node:assert/strict";
import {
  inviteFromWaitlist,
  joinPreorderWaitlist,
  PREORDER_BOOK,
  preorderSale,
  publicPreorderPlaces,
  removeFromWaitlist,
  setPreorderLimit,
  studioPreorders,
  WAITLIST_COLLECTION
} from "../server/leatherPreorders";
import { LEATHER_COLLECTION, LEATHER_ORDER_PREFIX } from "../server/leatherSales";
import { placeOrder } from "../server/websiteOrders";
import { orderConfirmationEmail, preorderInviteEmail } from "../src/lib/emailTemplates";
import { cleanLeatherPieceInput, FIRST_LEATHER_BAGS } from "../src/lib/leatherPieces";
import { normalizeOrderPayments } from "../src/lib/orderPayments";
import { statusAfterPayment } from "../src/lib/orderPaymentStatus";
import { describeOrderProgress } from "../src/lib/orderProgress";
import { orderMenuEntries, orderRowDetailLine, orderRowNextStep } from "../src/lib/orderRows";
import { cleanReadyDate, formatReadyDate, isPreorderOpen, preorderAmounts, readPreorderLimit, takesPreorders } from "../src/lib/preorders";
import { orderChannel } from "../src/lib/studioReports";
import { orderMaterial } from "../src/lib/saleMaterial";

/** Documents and one-field searches, with transactions that run one at a time and read before they write. */
function memoryDb(seed: Record<string, any>) {
  const store = new Map<string, any>(Object.entries(structuredClone(seed)));
  let turn: Promise<any> = Promise.resolve();
  let failing = 0;
  const docsIn = (collection: string, matches: (data: any) => boolean) => ({
    get: async () => ({
      docs: [...store.entries()]
        .filter(([path, data]) => path.startsWith(`${collection}/`) && matches(data))
        .map(([path, data]) => ({ id: path.slice(collection.length + 1), data: () => structuredClone(data) }))
    })
  });
  const db: any = {
    collection: (name: string) => ({
      ...docsIn(name, () => true),
      where: (field: string, _is: string, value: any) => docsIn(name, (data) => data[field] === value),
      doc: (id: string) => ({
        path: `${name}/${id}`,
        get: async () => ({ exists: store.has(`${name}/${id}`), data: () => structuredClone(store.get(`${name}/${id}`)) })
      })
    }),
    runTransaction: (work: any) => {
      const run = turn.then(async () => {
        const writes: Array<() => void> = [];
        const result = await work({
          get: (target: any) => {
            assert.equal(writes.length, 0, "Firestore needs every read before the first write");
            return target.get();
          },
          set: (ref: any, data: any) => writes.push(() => store.set(ref.path, structuredClone(data))),
          update: (ref: any, data: any) => writes.push(() => store.set(ref.path, { ...store.get(ref.path), ...structuredClone(data) })),
          delete: (ref: any) => writes.push(() => store.delete(ref.path))
        });
        if (failing > 0 && failing--) throw new Error("database unavailable");
        writes.forEach((write) => write());
        return result;
      });
      turn = run.catch(() => undefined);
      return run;
    }
  };
  const all = (collection: string) => [...store.entries()].filter(([path]) => path.startsWith(`${collection}/`)).map(([, data]) => data);
  return {
    db,
    store,
    orders: () => all("orders"),
    people: () => all(WAITLIST_COLLECTION),
    held: () => Object.keys(store.get(`${PREORDER_BOOK.collection}/${PREORDER_BOOK.doc}`)?.held || {}),
    failNextSaves: (n: number) => { failing = n; }
  };
}

const READY = "2099-03-15";
const bag = { ...FIRST_LEATHER_BAGS[0], preorder: true, preorderReady: READY, status: "sold-out" };
const bagPath = `${LEATHER_COLLECTION}/${bag.id}`;
const openPreorder = (n: number) => ({ id: `p${n}`, preorder: true, status: "Deposit Paid" });
const seed = (open: number, over: any = {}) => ({
  [bagPath]: { ...bag, ...over },
  "orders/crochet": { id: "crochet", status: "Placed" },
  ...Object.fromEntries(Array.from({ length: open }, (_, i) => [`orders/p${i}`, openPreorder(i)]))
});
const buyer = (over: any = {}) => ({
  bagId: bag.id, sourceId: "tok", deliveryMethod: "shipping" as const, customerName: "Sam Lee", customerEmail: "sam@example.com",
  customerPhone: "", shippingAddress: "1 Main St, Dallas TX", isGift: false, giftNote: "", ...over
});
function shop(db: any, answer: (call: number) => any = (call) => ({ payment: { id: `pay${call}` } })) {
  const sent: any[] = [];
  const told: string[] = []; // what the studio is asked to look into
  const deps = {
    db,
    square: { baseUrl: "https://square.test", accessToken: "t", locationId: "L" },
    send: (async (_url: any, init: any) => {
      sent.push(JSON.parse(init.body));
      await new Promise((done) => setTimeout(done, 5));
      const reply = answer(sent.length);
      return { ok: !reply.errors, status: reply.errors ? 400 : 200, json: async () => reply };
    }) as any,
    tell: (about: string) => void told.push(about)
  };
  return { sent, told, order: (over: any = {}) => placeOrder("preorder", buyer(over), preorderSale, deps) as Promise<any> };
}
const declinedCard = { errors: [{ category: "PAYMENT_METHOD_ERROR", code: "CARD_DECLINED", detail: "Authorization error: 'CARD_DECLINED'" }] };
const DECLINED = "The card was declined. Try another one.";
const person = (name: string) => ({ name, email: `${name.toLowerCase()}@example.com`, bagId: bag.id });
const tokenOf = (m: ReturnType<typeof memoryDb>, name: string) => m.people().find((p) => p.name === name).token;
const idOf = (m: ReturnType<typeof memoryDb>, name: string) => m.people().find((p) => p.name === name).id;
const delivered = async () => true;

async function run() {
  // ── The small rules ──
  assert.deepEqual([readPreorderLimit("10"), readPreorderLimit(0), readPreorderLimit("101"), readPreorderLimit("2.5"), readPreorderLimit("")], [10, 0, null, null, null]);
  for (const total of [1100, 1110, 350, 333.33, 0.01]) {
    const { deposit, balance } = preorderAmounts(total);
    assert.equal(Math.round((deposit + balance) * 100), Math.round(total * 100));
  }
  assert.deepEqual([cleanReadyDate("2099-02-31"), cleanReadyDate("soon"), cleanReadyDate(READY), formatReadyDate(READY)], ["", "", READY, "March 15, 2099"]);
  const lateEvening = new Date("2027-03-16T03:00:00Z"); // still March 15 in Dallas
  assert.ok(takesPreorders({ ...bag, preorderReady: "2027-03-16" }, lateEvening));
  assert.ok(!takesPreorders({ ...bag, preorderReady: "2027-03-15" }, lateEvening));
  assert.ok(!takesPreorders({ ...bag, preorder: false }) && !takesPreorders({ ...bag, price: 0 }));
  for (const status of ["Deposit Paid", "Paid In Full", "Crocheting", "Delayed", "Pickup", "Placed"]) assert.ok(isPreorderOpen({ preorder: true, status }), status);
  for (const status of ["Shipped", "Picked Up", "Paid & Complete", "Delivered", "Cancelled", "Refunded"]) assert.ok(!isPreorderOpen({ preorder: true, status }), status);
  assert.ok(!isPreorderOpen({ status: "Placed" }), "other orders never use a preorder place");

  const saved = (over: any) => cleanLeatherPieceInput({ name: "Belgrave", price: 350, ...over }) as any;
  assert.match(saved({ preorder: true }).error, /date/);
  assert.equal(saved({ preorder: true, preorderReady: READY }).piece.preorderReady, READY);
  assert.ok(!("preorder" in saved({}).piece), "a save that doesn't mention preorders leaves them alone");

  // ── The tenth order, and the eleventh ──
  {
    const m = memoryDb(seed(9));
    const s = shop(m.db);
    assert.equal((await publicPreorderPlaces(m.db)).open, 1);
    const tenth = await s.order({ isGift: true, giftNote: "Enjoy" });
    assert.ok(tenth.ok);
    assert.equal(s.sent[0].amount_money.amount, 55500, "half of $1,100 plus $10 gift wrap");
    assert.ok(s.sent[0].reference_id.startsWith(LEATHER_ORDER_PREFIX) && s.sent[0].reference_id.length <= 40);
    assert.ok(!tenth.order.id.startsWith(LEATHER_ORDER_PREFIX) && tenth.order.id.length <= 40, "the balance link uses the order number, and Square's notice about it must be read");
    assert.deepEqual([tenth.order.total, tenth.order.amountPaid, tenth.order.balanceDue, tenth.order.dueDate], [1110, 555, 555, READY]);
    assert.equal(normalizeOrderPayments(tenth.order).balanceDue, 555);
    assert.deepEqual(m.held(), [], "the order takes over the held place");
    assert.equal(m.store.get(bagPath).status, "sold-out", "a preorder doesn't touch the bag on the shelf");

    const eleventh = await s.order();
    assert.deepEqual([eleventh.ok, eleventh.status, eleventh.answer.full, s.sent.length], [false, 409, true, 1], "the 11th is never charged");
    // Shipping one opens a place; deleting one does too.
    m.store.get("orders/p0").status = "Shipped";
    assert.equal((await publicPreorderPlaces(m.db)).open, 1);
    m.store.delete("orders/p1");
    assert.equal((await publicPreorderPlaces(m.db)).open, 2);

    // How the order reads everywhere else in the shop.
    const order = tenth.order;
    assert.deepEqual([orderMaterial(order), orderChannel(order)], ["leather", "Ready-made online"]);
    assert.match(orderRowDetailLine(order), /^Preorder, Shipping/);
    assert.equal(orderRowNextStep(order)?.label, "Ship order");
    assert.ok(orderMenuEntries(order).some((entry) => entry.action === "balance-link"));
    assert.equal(statusAfterPayment(order.status, "paid_in_full"), "Paid In Full");
    const progress = describeOrderProgress({ status: order.status, deliveryMethod: "shipping", isMadeToOrder: false, isPreorder: true, placedAt: order.createdAt, dueDate: order.dueDate }, "Belgrave 25");
    assert.equal(progress.headline, "Your preorder is in");
    assert.equal(progress.expectedDate?.getFullYear(), 2099);
    const mail = orderConfirmationEmail(order, { isCustom: false });
    for (const part of [mail.html, mail.text]) {
      assert.match(part, /March 15, 2099/);
      assert.match(part, /555\.00/);
      assert.match(part, /can.t be refunded/);
      assert.ok(!/3–5 business days|set aside|crochet/i.test(part));
    }
  }

  // ── Two people pay for the last place at the same moment ──
  {
    const m = memoryDb(seed(9));
    const s = shop(m.db);
    const results = await Promise.all([s.order(), s.order({ customerEmail: "b@example.com" })]);
    assert.equal(results.filter((r) => r.ok).length, 1);
    assert.equal(results.find((r) => !r.ok).answer.full, true);
    assert.deepEqual([s.sent.length, m.orders().filter(isPreorderOpen).length], [1, 10]);
  }

  // ── Cards ──
  {
    const m = memoryDb(seed(9));
    const s = shop(m.db, (call) => (call === 1 ? declinedCard : { payment: { id: `pay${call}` } }));
    const declined = await s.order();
    assert.deepEqual([declined.status, declined.answer.error, m.held()], [400, DECLINED, []]);
    assert.ok((await s.order()).ok, "the place is free again for another card");
  }
  {
    const m = memoryDb(seed(9));
    const s = shop(m.db, (call) => { if (call === 1) throw new Error("reset"); return { payment: { id: "p" } }; });
    assert.ok((await s.order()).ok);
    assert.equal(s.sent[0].idempotency_key, s.sent[1].idempotency_key, "asking twice can't charge twice");
  }
  {
    const m = memoryDb(seed(9));
    const s = shop(m.db, () => { throw new Error("down"); });
    assert.equal((await s.order()).status, 502);
    assert.deepEqual([s.told, m.held().length, (await publicPreorderPlaces(m.db)).open], [["unclear"], 1, 0], "the place stays held while nobody knows");
  }
  {
    const m = memoryDb(seed(9));
    const s = shop(m.db, () => { m.failNextSaves(2); return { payment: { id: "p" } }; });
    assert.ok((await s.order()).ok, "a customer who paid is told so");
    assert.deepEqual(s.told, ["unsaved"]);
  }
  for (const over of [{ preorder: false }, { preorderReady: "2020-01-01" }, { visible: false }, { price: 0 }]) {
    const s = shop(memoryDb(seed(0, over)).db);
    const refused = await s.order();
    assert.deepEqual([refused.status, Boolean(refused.answer.full), s.sent.length], [409, false, 0], JSON.stringify(over));
  }

  // ── The waitlist ──
  {
    const m = memoryDb(seed(9));
    const early: any = await joinPreorderWaitlist(m.db, person("Ana"));
    assert.ok(!early.ok && early.placesOpen, "nobody waits while a place is open");
    m.store.set("orders/p9", openPreorder(9));
    for (const bad of [{ name: "" }, { email: "nope" }, { bagId: "a/b" }]) assert.equal(((await joinPreorderWaitlist(m.db, { ...person("Ana"), ...bad })) as any).status, 400);
    assert.ok((await joinPreorderWaitlist(m.db, person("Ana"))).ok);
    await new Promise((done) => setTimeout(done, 5));
    assert.ok((await joinPreorderWaitlist(m.db, person("Ben"))).ok);
    assert.ok((await joinPreorderWaitlist(m.db, { ...person("Ana"), email: "ANA@example.com" })).ok);
    assert.deepEqual((await studioPreorders(m.db)).waitlist.map((e) => e.name), ["Ana", "Ben"], "joining twice keeps one turn");

    const s = shop(m.db);
    const noRoom: any = await inviteFromWaitlist(m.db, idOf(m, "Ana"), delivered);
    assert.match(noRoom.error, /All 10 places are taken/);
    m.store.get("orders/p0").status = "Picked Up";
    assert.equal((await publicPreorderPlaces(m.db)).open, 0, "an open place goes to the waitlist first");
    assert.ok((await s.order()).answer.full);

    // The email fails: nothing is held and Ana keeps her turn.
    const unsent: any = await inviteFromWaitlist(m.db, idOf(m, "Ana"), async () => false);
    assert.equal(unsent.status, 502);
    assert.deepEqual([m.held(), m.people().find((p) => p.name === "Ana").status], [[], "waiting"]);

    let link = "";
    assert.ok((await inviteFromWaitlist(m.db, idOf(m, "Ana"), async (_e, token) => { link = token; return true; })).ok);
    assert.match(((await inviteFromWaitlist(m.db, idOf(m, "Ana"), delivered)) as any).error, /already has/);
    assert.match(((await inviteFromWaitlist(m.db, idOf(m, "Ben"), delivered)) as any).error, /places are taken/);
    const desk = await studioPreorders(m.db);
    assert.deepEqual([desk.taken, desk.held, desk.free], [9, 1, 0]);
    assert.ok(!JSON.stringify(desk).includes(link), "the private link never reaches the admin page");
    assert.equal((await publicPreorderPlaces(m.db, link)).invite?.name, "Ana");
    assert.equal((await publicPreorderPlaces(m.db, "guess")).invite, undefined);
    assert.equal((await publicPreorderPlaces(m.db, "")).invite, undefined);

    // Two tabs, one invitation: one card is charged.
    const both = await Promise.all([s.order({ inviteToken: link }), s.order({ inviteToken: link })]);
    assert.deepEqual([both.filter((r) => r.ok).length, s.sent.length], [1, 1]);
    assert.ok(!(await s.order({ inviteToken: link })).ok, "a used invitation is finished");
    assert.deepEqual([(await studioPreorders(m.db)).taken, m.held(), (await studioPreorders(m.db)).waitlist.map((e) => e.name)], [10, [], ["Ben"]]);
  }
  // A declined card keeps the invitation; one that ran out gives the place back and can be sent again.
  {
    const m = memoryDb(seed(10));
    await joinPreorderWaitlist(m.db, person("Ana"));
    m.store.delete("orders/p0");
    await inviteFromWaitlist(m.db, idOf(m, "Ana"), delivered);
    const token = tokenOf(m, "Ana");
    const s = shop(m.db, (call) => (call === 1 ? declinedCard : { payment: { id: `pay${call}` } }));
    assert.equal((await s.order({ inviteToken: token })).answer.error, DECLINED);
    assert.equal((await publicPreorderPlaces(m.db, token)).invite?.name, "Ana");

    const past = new Date(Date.now() - 1000).toISOString();
    m.store.get(`${WAITLIST_COLLECTION}/${idOf(m, "Ana")}`).inviteExpiresAt = past;
    m.store.get(`${PREORDER_BOOK.collection}/${PREORDER_BOOK.doc}`).held[idOf(m, "Ana")].until = past;
    assert.match((await s.order({ inviteToken: token })).answer.error, /run out/);
    assert.equal((await publicPreorderPlaces(m.db)).open, 1);
    assert.equal((await studioPreorders(m.db)).waitlist[0].inviteRanOut, true);
    assert.ok((await inviteFromWaitlist(m.db, idOf(m, "Ana"), delivered)).ok);
    assert.notEqual(tokenOf(m, "Ana"), token);
    assert.ok(!(await s.order({ inviteToken: token })).ok, "the old link stays dead");
    await removeFromWaitlist(m.db, idOf(m, "Ana"));
    assert.deepEqual([m.held(), m.people().length, (await publicPreorderPlaces(m.db)).open], [[], 0, 1]);
  }
  // The studio's own limit.
  {
    const m = memoryDb(seed(3));
    await setPreorderLimit(m.db, 3);
    assert.ok((await shop(m.db).order()).answer.full);
    await setPreorderLimit(m.db, 5);
    assert.deepEqual([(await publicPreorderPlaces(m.db)).limit, (await publicPreorderPlaces(m.db)).open], [5, 2]);
  }

  const invite = preorderInviteEmail({ name: "Ana <b>", bagName: "Belgrave 25 - Orange", price: 1100, readyDate: READY, token: "abc123", expiresAt: "2027-01-02T18:00:00Z" });
  for (const part of [invite.html, invite.text]) {
    assert.match(part, /hookandchain\.co\/leather\?invite=abc123/);
    assert.match(part, /January 2 at 12:00 PM Dallas time/);
  }
  assert.ok(!invite.html.includes("<b>"));

  console.log("Leather preorder checks passed.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

/**
 * Checks that a bag's count goes down and back up by the right number: a sale, a hold for pickup,
 * a donation, and an order that is deleted.
 *
 * Run: npx tsx scripts/verify-bag-counts.ts
 */
import assert from "assert";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { deleteOrder, lockBagsForSale, registerBagProblem, undoDonation } from "../server/bagCounts";
import { bagsTaken, fieldsToPutBack, putBackOffer, putBackResult } from "../src/lib/orderBags";
import { isItemPublished } from "../src/lib/publishedFilter";
import { donationMessage, fieldsAfterReturn, fieldsAfterTaking, isDonatedReadyMadePiece, isSoldOut, readyCount, readyMadePieceStock } from "../src/lib/readyMadeStock";
import { isBagAvailable, isBagDonated } from "../src/lib/shopBag";
import { memoryDb } from "./memoryDb";

// ---- One way to read a count ----
// A register sale used to save only the first name. The old number under the second one must not
// bring a sold bag back: a customer could still put it on hold.
assert.strictEqual(readyMadePieceStock({ stock: 0, Current_Stock: 1 }), 0, "sold at the register, with the old number left under the second name");
assert.strictEqual(readyMadePieceStock({ stock: 2, Current_Stock: 0 }), 2, "the second name holds a zero that was never filled in");
assert.strictEqual(readyMadePieceStock({ Current_Stock: 3 }), 3, "an older bag only has the second name");
assert.strictEqual(readyMadePieceStock({ stock: null, Current_Stock: 3 }), 3);
assert.strictEqual(readyMadePieceStock({ stock: "", quantity: 2 }), 2);
assert.strictEqual(readyMadePieceStock({ stock: "2" }), 2, "older bags keep it as text");
assert.strictEqual(readyMadePieceStock({}), 0);
assert.strictEqual(readyMadePieceStock(null), 0);

// ---- A sale, a hold for pickup or a donation takes bags off the count ----
const bag = (count: number, more: any = {}) => ({ id: "b1", name: "Sam Clutch in Rust", price: 95, status: "Available", stock: count, Current_Stock: count, ...more });
const after = (was: any, quantity: number, as: "Sold" | "Reserved" | "Donated"): any => ({ ...was, ...fieldsAfterTaking(was, quantity, as) });

for (const as of ["Sold", "Reserved", "Donated"] as const) {
  const some = after(bag(3), 1, as);
  assert.deepStrictEqual([some.stock, some.Current_Stock], [2, 2], `${as}: both counts go down`);
  assert.strictEqual(isBagAvailable(some), true, `${as} one of three: the other two stay on sale`);

  const none = after(bag(1), 1, as);
  assert.deepStrictEqual([none.stock, none.Current_Stock, none.status], [0, 0, as], `${as}: the last one marks the bag`);
  assert.strictEqual(isBagAvailable(none), false, `${as}: the shop no longer sells it`);

  assert.strictEqual(after(bag(1), 3, as).stock, 0, `${as}: never under zero`);
  assert.strictEqual(after(bag(1, { current_stock: 1 }), 1, as).current_stock, 0, `${as}: the oldest name follows too`);
  assert.strictEqual(after(bag(0, { stock: undefined, Current_Stock: 2 }), 1, as).stock, 1, `${as}: an older bag gets the name the shop reads first`);

  const hidden = after(bag(1, { status: "Draft" }), 1, as);
  assert.strictEqual(isItemPublished(hidden), false, `${as}: a hidden bag stays hidden`);
}

// A donation is kept in the books and the orders under the bag's name, and the shop takes such a bag for
// a donated one. While some are left the bag itself has to say otherwise.
const donated = (b: any) => isBagDonated(b) || isDonatedReadyMadePiece(b);
const oneGiven = after(bag(3), 1, "Donated");
assert.strictEqual(donated(oneGiven), false, "one of three given away: the bag is not a donated one");
assert.strictEqual(oneGiven.donationCleared, true, "and its entry in the books must not make it one");
const lastGiven = after(bag(1), 1, "Donated");
assert.deepStrictEqual([donated(lastGiven), lastGiven.donationCleared], [true, false], "the last one given away: donated");
assert.strictEqual(donated(after(bag(1, { status: "Draft" }), 1, "Donated")), true, "a hidden bag too");
const againDonated = after(bag(2, { status: "Donated", isDonated: true }), 1, "Donated");
assert.deepStrictEqual([donated(againDonated), againDonated.donationCleared], [true, false], "a bag marked as donated stays so until that is undone");
assert.strictEqual("donationCleared" in fieldsAfterTaking(bag(1), 1, "Sold"), false, "a sale says nothing about donations");

// Marked sold out by hand, with an old number left on it: its card says none, so there are none to take.
const byHand = bag(3, { status: "Phased Out", phasedOut: true, isPhasedOut: true });
assert.strictEqual(readyCount(byHand), 0);
assert.strictEqual(after(byHand, 1, "Donated").stock, 0);

// ---- A deleted order or an undone donation puts bags back ----
const back = (was: any, quantity: number, how?: { donationUndone?: boolean }): any => ({ ...was, ...fieldsAfterReturn(was, quantity, how) });

for (const as of ["Sold", "Reserved"] as const) {
  for (const [had, taken] of [[1, 1], [3, 1], [3, 3], [2, 2]]) {
    const was = bag(had, { current_stock: had });
    const again = back(after(was, taken, as), taken);
    const what = `${as} ${taken} of ${had}, then put back`;
    assert.deepStrictEqual([again.stock, again.Current_Stock, again.current_stock], [had, had, had], `${what}: the count is what it was`);
    assert.strictEqual(isBagAvailable(again), true, `${what}: on sale again`);
  }
  const hiddenAgain = back(after(bag(1, { status: "Draft" }), 1, as), 1);
  assert.deepStrictEqual([hiddenAgain.stock, isItemPublished(hiddenAgain)], [1, false], `${as}: a hidden bag comes back hidden`);
}
// The old "sold out" marks go, or the shop would still call it sold out.
const oldSale = back({ id: "b1", name: "Chelsea in Navy", price: 140, status: "Sold", stock: 0, Current_Stock: 1, phasedOut: true, isPhasedOut: true }, 1);
assert.deepStrictEqual([oldSale.stock, isSoldOut(oldSale), isBagAvailable(oldSale)], [1, false, true]);
assert.strictEqual(back(byHand, 1).stock, 1, "one comes back to a bag marked sold out: there is one, not four");

// An undone donation takes the mark off as well. A returned sale of a bag that was given away since does not.
for (const [had, given] of [[1, 1], [3, 3]]) {
  const undone = back(after(bag(had), given, "Donated"), given, { donationUndone: true });
  assert.deepStrictEqual([undone.stock, donated(undone), undone.donationCleared, isBagAvailable(undone)], [had, false, true, true], `${given} of ${had} given away, then undone`);
}
const stillGiven = back(after(bag(1), 1, "Donated"), 1);
assert.deepStrictEqual([stillGiven.stock, donated(stillGiven), isBagAvailable(stillGiven)], [1, true, false]);
const nothingBack = back(after(bag(0), 1, "Donated"), 0, { donationUndone: true });
assert.deepStrictEqual([nothingBack.stock, donated(nothingBack), isSoldOut(nothingBack)], [0, false, true], "given away with none on the list: undone, and still none");

// ---- Which bags an order took ----
const crochet = (id: string, quantity = 1) => ({ id, quantity, leather: false });
const took = (order: any, entries?: any[]) => bagsTaken(order, entries).map(({ name, ...line }) => line);
const registerSale = (items: any[], over: any = {}) => ({ id: "pos_order_1", orderId: "pos_order_1", origin: "Market_POS", status: "Paid & Complete", items, ...over });
const payLink = (items: any[], over: any = {}) => ({ id: "remote_inv_1", origin: "Remote_Invoice", status: "Pending_Payment", items, ...over });

assert.deepStrictEqual(took({ id: "boutique_1", bagId: "b1", status: "Paid In Full" }), [crochet("b1")], "bought in the shop");
assert.deepStrictEqual(took({ id: "reserve_1", bagId: "b1", tenderType: "STUDIO_RESERVATION", status: "Reserved" }), [crochet("b1")], "held for pickup");
assert.deepStrictEqual(took({ id: "leather_1", bagId: "l1", material: "leather" }), [{ id: "l1", quantity: 1, leather: true }], "a leather bag");
assert.deepStrictEqual(
  took(registerSale([
    { id: "b1", name: "Sam Clutch in Rust", quantity: 2, price: 45 },
    { id: "custom_1712", name: "Gift wrap", quantity: 1, price: 5 },
    { id: "l1", name: "Belgrave 25", quantity: 1, price: 250, material: "leather" }
  ])),
  [crochet("b1", 2), { id: "l1", quantity: 1, leather: true }],
  "a register sale: every bag in it, and not the amounts typed by hand"
);
assert.deepStrictEqual(took(registerSale([{ id: "b1", quantity: 1 }, { id: "b1", quantity: 2 }])), [crochet("b1", 3)], "one bag on two lines");

// A pay link takes no crochet bag: those are marked sold out by hand. Leather is marked sold once it's paid.
const linkLines = [
  { item: { id: "b1", name: "Sam Clutch in Rust", retailPrice: 45 }, quantity: 1 },
  { item: { id: "l1", name: "Belgrave 25", retailPrice: 250, material: "leather" }, quantity: 1 }
];
assert.deepStrictEqual(took(payLink(linkLines)), [], "a pay link nobody has paid");
assert.deepStrictEqual(took(payLink(linkLines, { amountPaid: 295 })), [{ id: "l1", quantity: 1, leather: true }]);

for (const [what, order] of Object.entries({
  "a custom order": { id: "comm_1", recipeName: "Chelsea", status: "Placed" },
  "another one of a sold bag, made to order": { id: "remake_1", sourceBagId: "b1", status: "Placed" },
  "a leather preorder, which is made for the customer": { id: "preorder_1", bagId: "l1", material: "leather", preorder: true, amountPaid: 125 },
  "a donation that has been undone, which removes its entry": { id: "d1", orderType: "DONATION", status: "Donated", bookkeepingId: "e1", items: [{ id: "b1", quantity: 1 }] },
  "a donation from an older record, with no entry of its own": { id: "d2", status: "Donated", bagId: "b1" },
  "a register sale of typed amounts only": registerSale([{ id: "custom_1", name: "Repair", quantity: 1, price: 20 }]),
  "nothing": null
})) assert.deepStrictEqual(took(order), [], `${what} took no bag`);

// The books say how many a donation took: none when it was only written down.
const gift = { id: "d1", orderType: "DONATION", status: "Donated", bookkeepingId: "e1", items: [{ id: "b1", name: "Sam Clutch in Rust", quantity: 2 }] };
const giftEntry = (over: any = {}) => ({ id: "e1", category: "donation", selectedBagId: "b1", itemName: "Sam Clutch in Rust", quantity: 2, ...over });
assert.deepStrictEqual(took(gift, [giftEntry({ id: "e0", quantity: 5 }), giftEntry()]), [{ ...crochet("b1", 2), donated: true }]);
assert.deepStrictEqual(took(gift, [giftEntry({ takenFromStock: 1 })]), [{ ...crochet("b1", 1), donated: true }]);
assert.deepStrictEqual(took(gift, [giftEntry({ takenFromStock: 0 })]), []);

// ---- What putting one back saves ----
const soldOne = { ...bag(1), ...fieldsAfterTaking(bag(1), 1, "Reserved"), reservedBy: "Ana", reservedAt: "2026-12-20" };
const line = (id: string, quantity = 1, over: any = {}) => ({ id, name: "", quantity, leather: false, ...over });
const returned: any = { ...soldOne, ...fieldsToPutBack(line("b1"), soldOne, "reserve_1") };
assert.deepStrictEqual([returned.stock, isBagAvailable(returned), returned.reservedBy, returned.reservedAt], [1, true, null, null], "a hold that is deleted leaves nobody's name on the bag");
assert.strictEqual(fieldsToPutBack(line("b1", 2), bag(1), "pos_order_1")?.stock, 3);
assert.strictEqual(fieldsToPutBack(line("b1"), null, "boutique_1"), null, "the bag was taken off the list since");

// A donation that didn't happen after all: its mark goes too, and the shop sells the bag again.
const wrongGift: any = { ...bag(2), ...fieldsAfterTaking(bag(2), 2, "Donated"), donatedTo: "Dallas Hope Center", donatedAt: "2026-12-01", donationEvent: "Dallas Hope Center" };
const kept: any = { ...wrongGift, ...fieldsToPutBack(line("b1", 2, { donated: true }), wrongGift, "d1") };
assert.deepStrictEqual([donated(wrongGift), donated(kept), kept.stock, isBagAvailable(kept), kept.donatedTo, kept.donatedAt, kept.donationEvent], [true, false, 2, true, null, null, null]);

const leatherLine = line("l1", 1, { leather: true });
const soldLeather = { id: "l1", status: "sold-out", soldOrderId: "leather_1", soldAt: "2026-12-20" };
assert.deepStrictEqual(fieldsToPutBack(leatherLine, soldLeather, "leather_1"), { status: "available", soldOrderId: null, soldAt: null });
assert.strictEqual(fieldsToPutBack(leatherLine, soldLeather, "leather_2"), null, "sold again since, to somebody else");
assert.strictEqual(fieldsToPutBack(leatherLine, { id: "l1", status: "sold-out" }, "leather_1"), null, "marked sold out by hand since");
assert.strictEqual(fieldsToPutBack(leatherLine, { id: "l1", status: "available", soldOrderId: "leather_1" }, "leather_1"), null, "already back");

// ---- What the box that deletes an order offers ----
const list = [
  { ...bag(0), id: "navy", name: "Chelsea in Navy", status: "Sold" },
  { ...bag(1), id: "rust", name: "Sam Clutch in Rust" },
  { ...bag(0), id: "draft", name: "Ella B in Sage", status: "Draft" },
  { ...bag(0), id: "given", name: "Ella B in Plum", status: "Donated", isDonated: true }
];
const offer = (order: any, entries: any[] = []) => {
  const o = putBackOffer({ status: "Paid In Full", ...order }, list, entries);
  return o && [o.ticked, o.label, o.hint];
};
assert.deepStrictEqual(offer({ id: "boutique_1", bagId: "navy" }), [
  true,
  "Put the bag back on sale",
  'Tick this only if you still have it. "Chelsea in Navy" goes from 0 to 1 ready to sell.'
]);
assert.deepStrictEqual(offer(registerSale([{ id: "navy", quantity: 1 }, { id: "rust", quantity: 2 }])), [
  false,
  "Put the bags back on sale",
  'Tick this only if you still have them. "Chelsea in Navy" goes from 0 to 1 ready to sell. "Sam Clutch in Rust" goes from 1 to 3 ready to sell.'
], "a finished sale: the customer has them, unless you say so");
assert.deepStrictEqual(offer(registerSale([{ id: "rust", quantity: 2 }]))?.slice(1), [
  "Put the bags back on sale",
  'Tick this only if you still have them. "Sam Clutch in Rust" goes from 1 to 3 ready to sell.'
], "two of one bag are bags");
assert.deepStrictEqual(offer({ id: "b", bagId: "draft" }), [
  true,
  "Put the bag back",
  'Tick this only if you still have it. "Ella B in Sage" goes from 0 to 1 ready to sell, and stays hidden from the shop.'
]);
assert.strictEqual(offer({ id: "b", bagId: "given" })?.[2], 'Tick this only if you still have it. "Ella B in Plum" goes from 0 to 1 ready to sell, and stays marked as donated.');
assert.deepStrictEqual(offer({ id: "leather_1", bagId: "l1", bagName: "Belgrave 25 - Orange", material: "leather" }), [
  true,
  "Put the bag back on sale",
  'Tick this only if you still have it. "Belgrave 25 - Orange" is marked available again.'
]);
assert.deepStrictEqual(offer({ ...gift, items: [] }, [giftEntry({ selectedBagId: "given", quantity: 1 })]), [
  false,
  "Put the bag back on sale",
  'Tick this only if you still have it. "Ella B in Plum" goes from 0 to 1 ready to sell.'
], "a donation: it was given away, unless you say so");
// On when the bag is still in the studio, off once the customer has it.
for (const [status, on] of Object.entries({ Reserved: true, "Paid In Full": true, Pickup: true, "": true, Shipped: false, "Picked Up": false, Delivered: false, "Paid & Complete": false, Completed: false })) {
  assert.strictEqual(offer({ id: "b", bagId: "navy", status })?.[0], on, status);
}
assert.strictEqual(offer({ id: "b", bagId: "gone" }), null, "the bag has been taken off the list");
assert.strictEqual(offer({ id: "comm_1", recipeName: "Chelsea" }), null, "a custom order took none");

// ---- What the page says once a donation is saved ----
const rust = "Sam Clutch in Rust";
assert.strictEqual(donationMessage(rust, { quantity: 1, to: "Resource Center Dallas", left: 2 }), 'Donated 1 bag to Resource Center Dallas. It\'s in your books, and "Sam Clutch in Rust" now has 2 ready to sell.');
assert.strictEqual(donationMessage(rust, { quantity: 2, to: "Dallas Hope Center", left: 0 }), 'Donated 2 bags to Dallas Hope Center. It\'s in your books, and "Sam Clutch in Rust" is marked as donated.');

// ---- What the page says once the order is gone ----
const cameBack = (over: any = {}) => ({ id: "navy", name: "Chelsea in Navy", quantity: 1, count: 1, leather: false, fields: { status: "Available" }, ...over });
const asked = [line("navy", 1, { name: "Chelsea in Navy" })];
assert.deepStrictEqual(putBackResult(asked, [cameBack()]), { ok: true, text: '"Chelsea in Navy" is back on sale with 1 ready to sell.' });
assert.deepStrictEqual(putBackResult(asked, [cameBack({ count: 3, quantity: 1 })]), { ok: true, text: '"Chelsea in Navy" now has 3 ready to sell.' });
assert.deepStrictEqual(putBackResult(asked, [cameBack({ fields: { status: "Draft" } })]), { ok: true, text: `"Chelsea in Navy" now has 1 ready to sell. It's still hidden from the shop.` });
assert.deepStrictEqual(putBackResult(asked, [cameBack({ leather: true, name: "Belgrave 25 - Orange" })]), { ok: true, text: '"Belgrave 25 - Orange" is available again.' });
assert.deepStrictEqual(putBackResult(asked, []), { ok: false, text: `The "Ready to sell" count of "Chelsea in Navy" may not have changed. Check it under Ready-made bags.` });
assert.deepStrictEqual(putBackResult([...asked, line("l1", 1, { name: "Belgrave 25 - Orange", leather: true })], [cameBack()]), {
  ok: false,
  text: `"Chelsea in Navy" is back on sale with 1 ready to sell. "Belgrave 25 - Orange" may still show as sold. Check it under Leather bags.`
});

async function onTheServer() {
  const NOW = "2026-12-23T18:00:00.000Z";
  const navy = (over: any = {}) => ({ id: "navy", name: "Chelsea in Navy", price: 140, status: "Available", stock: 1, Current_Stock: 1, current_stock: 1, ...over });
  const rust = (over: any = {}) => ({ id: "rust", name: "Sam Clutch in Rust", price: 45, status: "Available", stock: 3, Current_Stock: 3, current_stock: 3, ...over });
  const counts = (b: any) => [b.stock, b.Current_Stock, b.current_stock];

  // ---- The database in memory refuses what the real one refuses ----
  // The real one is asked here with no project behind it: it looks at the record, and nothing is sent.
  const app = initializeApp({ projectId: "checks" }, "checks");
  const [full, ...withGaps] = [{ a: 1, b: null, c: [1, { d: "x" }] }, { a: 1, b: undefined }, { a: { b: undefined } }, { a: [{ b: undefined }] }, { a: [undefined] }];
  for (const leaveOut of [false, true]) {
    const real = getFirestore(app, `checks-${leaveOut}`);
    const memory = memoryDb();
    for (const db of [real, memory.db]) db.settings({ ignoreUndefinedProperties: leaveOut });
    for (const record of [full, ...withGaps]) {
      const takes = [
        await (async () => real.batch().set(real.doc("orders/x"), record))().then(() => true, () => false),
        await memory.db.runTransaction(async (transaction: any) => transaction.set(memory.db.collection("orders").doc("x"), record)).then(() => true, () => false)
      ];
      assert.deepStrictEqual(takes, record === full || leaveOut ? [true, true] : [false, false], JSON.stringify([leaveOut, record]));
    }
  }

  // ---- A register sale ----
  const line = (item: any, quantity = 1) => ({ item, quantity });
  let missing: string[] = [];
  const sell = (m: ReturnType<typeof memoryDb>, cart: any[]) =>
    m.db.runTransaction(async (transaction: any) => {
      const bags = await lockBagsForSale(m.db, transaction, cart);
      missing = bags.missing;
      return bags.take(NOW).map(({ fields, ...bag }) => bag);
    });

  let m = memoryDb({ "materials/navy": navy({ checkoutHold: { active: false } }), "materials/rust": rust(), "leatherPieces/l1": { id: "l1", status: "available" } });
  const sold = await sell(m, [
    line({ id: "navy", name: "Chelsea in Navy" }),
    line({ id: "rust", name: "Sam Clutch in Rust" }, 2),
    line({ id: "custom_9", name: "Gift wrap", isCustom: true }),
    line({ id: "l1", name: "Belgrave 25", material: "leather" })
  ]);
  assert.deepStrictEqual(sold, [
    { id: "navy", name: "Chelsea in Navy", quantity: 1, newStock: 0 },
    { id: "rust", name: "Sam Clutch in Rust", quantity: 2, newStock: 1 }
  ], "each crochet bag, with how many are left");
  assert.deepStrictEqual(missing, []);
  assert.deepStrictEqual([...counts(m.saved("materials/navy")), m.saved("materials/navy").status], [0, 0, 0, "Sold"], "the last one: sold out under every name of the count");
  assert.deepStrictEqual([...counts(m.saved("materials/rust")), m.saved("materials/rust").status], [1, 1, 1, "Available"], "one left, still on sale");
  assert.ok(!("checkoutHold" in m.saved("materials/navy")) && m.saved("materials/navy").updatedAt === NOW);
  assert.strictEqual(m.saved("leatherPieces/l1").status, "available", "leather bags are sold by their own code");

  // A typed amount or a leather bag never takes a crochet bag off, even one with the same number.
  m = memoryDb({ "materials/l1": rust({ id: "l1" }), "materials/custom_9": rust({ id: "custom_9" }) });
  const notCrochet = [line({ id: "custom_9", isCustom: true }), line({ id: "l1", material: "leather" }, 4)];
  assert.deepStrictEqual([await sell(m, notCrochet), await registerBagProblem(m.db, notCrochet), m.saved("materials/l1").stock, m.saved("materials/custom_9").stock], [[], "", 3, 3]);

  // The names of a count that older bags have, and a bag the records don't know (sold from a saved list).
  m = memoryDb({ "materials/old": { id: "old", name: "Ella B in Sage", Current_Stock: 1 } });
  await sell(m, [line({ id: "old", name: "Ella B in Sage" }), line({ id: "unknown", name: "A bag" })]);
  assert.deepStrictEqual([m.saved("materials/old").stock, m.paths()], [0, ["materials/old"]]);

  // There aren't enough. Before a typed card is charged, that is a reason not to. Once a sale is paid, its bags are
  // gone: the count goes to what is left, and the names are given back for a note on the sale.
  const later = new Date(Date.now() + 60_000).toISOString();
  const paying = { checkoutHold: { active: true, sessionId: "s1", expiresAt: later } };
  const NAME = "Sam Clutch in Rust";
  const short: Array<[string, Record<string, any>, any[], string, string[], number]> = [
    ["more than there are", rust(), [line(rust(), 4)], `There are only 3 of ${NAME}.`, [NAME], 0],
    ["more than there are, on two lines", rust(), [line(rust(), 2), line(rust(), 2)], `There are only 3 of ${NAME}.`, [NAME], 0],
    ["two, and one is left", rust({ stock: 1, Current_Stock: 1 }), [line(rust(), 2)], `There is only 1 of ${NAME}.`, [NAME], 0],
    ["a bag that just sold online", rust({ stock: 0, Current_Stock: 0, status: "Sold" }), [line(rust())], `${NAME} is sold out.`, [NAME], 0],
    ["a bag marked sold out, with an old count", rust({ status: "Phased Out" }), [line(rust())], `${NAME} is sold out.`, [NAME], 0],
    ["the last one, which somebody is paying for online", rust({ stock: 1, Current_Stock: 1, ...paying }), [line(rust())], `${NAME} is being bought online right now. Try again in a few minutes.`, [NAME], 0],
    ["one of several, while somebody is paying for one online", rust(paying), [line(rust())], `${NAME} is being bought online right now. Try again in a few minutes.`, [], 2]
  ];
  for (const [what, bag, cart, words, names, left] of short) {
    m = memoryDb({ "materials/rust": bag, "materials/other": rust({ id: "other" }) });
    assert.strictEqual(await registerBagProblem(m.db, cart), words, what);
    await sell(m, [line({ id: "other", name: "Other" }), ...cart]);
    const now = m.saved("materials/rust");
    assert.deepStrictEqual([missing, now.stock, now.status], [names, left, left ? "Available" : "Sold"], what);
    assert.strictEqual("checkoutHold" in now, left > 0, `${what}: whoever is paying online keeps their hold while there is one for them`);
    assert.strictEqual(m.saved("materials/other").stock, 2, `${what}: the rest of the sale is taken off too`);
  }
  assert.strictEqual(await registerBagProblem(memoryDb({ "materials/rust": rust() }).db, [line(rust(), 3), line({ id: "unknown" }), line({ id: "custom_1", isCustom: true }), line({ id: "l1", material: "leather" })]), "");

  // ---- Deleting an order ----
  const shopOrder = { id: "boutique_1", orderId: "boutique_1", bagId: "navy", bookkeepingId: "bk1", status: "Paid In Full" };
  const gone = navy({ stock: 0, Current_Stock: 0, current_stock: 0, status: "Sold" });
  m = memoryDb({ "orders/boutique_1": shopOrder, "orders/other": { id: "other", bagId: "navy" }, "materials/navy": gone });
  let done = await deleteOrder(m.db, "boutique_1", true, NOW);
  assert.deepStrictEqual(done.returned.map(({ fields, ...rest }) => rest), [{ id: "navy", name: "Chelsea in Navy", quantity: 1, count: 1, leather: false }]);
  assert.deepStrictEqual([done.orders.map((o) => o.bookkeepingId), m.paths()], [["bk1"], ["materials/navy", "orders/other"]]);
  assert.deepStrictEqual([counts(m.saved("materials/navy")), isBagAvailable(m.saved("materials/navy"))], [[1, 1, 1], true]);
  for (const [name, value] of Object.entries(done.returned[0].fields)) assert.deepStrictEqual(m.saved("materials/navy")[name], value, "the page is told what was saved");

  // Pressed twice, or on two screens at once: there is no order the second time, so nothing comes back twice.
  done = await deleteOrder(m.db, "boutique_1", true, NOW);
  assert.deepStrictEqual([done.orders, done.returned, m.saved("materials/navy").stock], [[], [], 1]);
  m = memoryDb({ "orders/boutique_1": shopOrder, "materials/navy": gone });
  const both = await Promise.all([deleteOrder(m.db, "boutique_1", true, NOW), deleteOrder(m.db, "boutique_1", true, NOW)]);
  assert.deepStrictEqual([both.flatMap((d) => d.returned).length, m.saved("materials/navy").stock], [1, 1]);

  // Without the tick the bag stays sold.
  m = memoryDb({ "orders/boutique_1": shopOrder, "materials/navy": gone });
  assert.deepStrictEqual((await deleteOrder(m.db, "boutique_1", false, NOW)).returned, []);
  assert.deepStrictEqual([m.paths(), m.saved("materials/navy")], [["materials/navy"], gone]);

  // A register sale brings back every bag in it, added to what is there now.
  m = memoryDb({
    "orders/pos_order_1": { id: "pos_order_1", origin: "Studio_In_Person", status: "Paid & Complete", items: [{ id: "navy", quantity: 1 }, { id: "rust", quantity: 2 }, { id: "l1", quantity: 1, material: "leather" }, { id: "custom_9", quantity: 1 }] },
    "materials/navy": gone, "materials/rust": rust({ stock: 1, Current_Stock: 1, current_stock: 1 }),
    "leatherPieces/l1": { id: "l1", name: "Belgrave 25", colour: "Orange", status: "sold-out", soldOrderId: "pos_order_1", soldAt: "2026-12-20" }
  });
  done = await deleteOrder(m.db, "pos_order_1", true, NOW);
  assert.deepStrictEqual(done.returned.map((r) => [r.name, r.quantity, r.count, r.leather]), [["Chelsea in Navy", 1, 1, false], ["Sam Clutch in Rust", 2, 3, false], ["Belgrave 25 - Orange", 1, 1, true]]);
  assert.deepStrictEqual([m.saved("materials/navy").stock, m.saved("materials/rust").stock, m.saved("leatherPieces/l1").status, m.saved("leatherPieces/l1").soldOrderId], [1, 3, "available", null]);

  // An order kept under another name than its own, and one saved twice.
  m = memoryDb({ "orders/abc": { ...shopOrder }, "orders/boutique_1": { id: "boutique_1", customerName: "Ana" }, "materials/navy": gone });
  done = await deleteOrder(m.db, "boutique_1", true, NOW);
  assert.deepStrictEqual([done.orders.length, done.returned.length, m.paths(), m.saved("materials/navy").stock], [2, 1, ["materials/navy"], 1]);
  m = memoryDb({ "orders/abc": shopOrder, "orders/boutique_1": shopOrder, "materials/navy": gone });
  done = await deleteOrder(m.db, "boutique_1", true, NOW);
  assert.deepStrictEqual([done.returned.map((r) => r.count), m.paths(), m.saved("materials/navy").stock], [[1], ["materials/navy"], 1], "both copies name the bag: it comes back once");

  // A donation put down by mistake: the order, its entry and the bag's mark go together.
  const gave = navy({ stock: 0, Current_Stock: 0, current_stock: 0, status: "Donated", isDonated: true, donationCleared: false, donatedTo: "Dallas Hope Center" });
  const giftOrder = { id: "d1", orderType: "DONATION", status: "Donated", bookkeepingId: "e1", items: [{ id: "navy", quantity: 1 }] };
  const giftInBooks = { id: "e1", category: "donation", selectedBagId: "navy", quantity: 1, takenFromStock: 1 };
  m = memoryDb({ "orders/d1": giftOrder, "bookkeeping/e1": giftInBooks, "materials/navy": gave });
  done = await deleteOrder(m.db, "d1", true, NOW);
  assert.deepStrictEqual([done.returned.length, m.paths(), isBagAvailable(m.saved("materials/navy")), donated(m.saved("materials/navy"))], [1, ["materials/navy"], true, false]);
  // It was undone on the bag before: the order goes, and the bag doesn't come back a second time.
  m = memoryDb({ "orders/d1": giftOrder, "materials/navy": navy() });
  done = await deleteOrder(m.db, "d1", true, NOW);
  assert.deepStrictEqual([done.returned, m.saved("materials/navy").stock], [[], 1]);

  // An order with no number is never the one meant, whatever the page asks for.
  m = memoryDb({ "orders/a": { customerName: "Ana" }, "orders/b": { id: "b" }, "orders/c": { orderId: "c" } });
  for (const id of ["undefined", "null", ""]) await deleteOrder(m.db, id, true, NOW);
  assert.deepStrictEqual(m.paths(), ["orders/a", "orders/b", "orders/c"]);

  // The bag has been taken off the list: the order still goes.
  m = memoryDb({ "orders/boutique_1": shopOrder });
  assert.deepStrictEqual([(await deleteOrder(m.db, "boutique_1", true, NOW)).returned, m.paths()], [[], []]);
  // Nothing half done: if it can't be saved, the order and the bag both stay as they were.
  m = memoryDb({ "orders/boutique_1": shopOrder, "materials/navy": gone });
  m.failNextSaves(1);
  await assert.rejects(deleteOrder(m.db, "boutique_1", true, NOW));
  assert.deepStrictEqual([m.saved("orders/boutique_1"), m.saved("materials/navy")], [shopOrder, gone]);

  // Its entries in the books go with it in the same step, wherever they are kept, and nobody else's do.
  const books = {
    "bookkeeping/o1": { amount: 140 }, "bookkeeping/order_sale_o1": {}, "expenses/order_cogs_o1": {}, "Bookkeeping/cogs_o1": {}, "bookkeeping/cogs_leather_o1": { id: "bk_7" },
    "donations/linked": {}, "Donations/by_order": { orderId: "o1" }, "Expenses/by_reference": { referenceOrderId: "o1" }, "bookkeeping/new_name": { id: "o1" },
    "bookkeeping/old_note": { notes: "Direct materials consumed for Order #o1 (Ana Ruiz)" }, "expenses/old_text": { description: "Yarn, Order #o1" }
  };
  const others = { "bookkeeping/o12": {}, "bookkeeping/cogs_o12": { orderId: "o12" }, "bookkeeping/other_note": { notes: "Direct materials consumed for Order #o12 (Ben)" }, "bookkeeping/plain": { amount: 5, orderId: "" }, "orders/o12": { id: "o12" } };
  m = memoryDb({ "orders/o1": { id: "o1", bookkeepingId: "linked" }, ...books, ...others });
  done = await deleteOrder(m.db, "o1", false, NOW);
  assert.deepStrictEqual(m.paths(), Object.keys(others).sort());
  assert.deepStrictEqual(done.entryIds.sort(), ["bk_7", "by_order", "by_reference", "cogs_leather_o1", "cogs_o1", "linked", "new_name", "o1", "old_note", "old_text", "order_cogs_o1", "order_sale_o1"]);
  // One entry kept in two books is still one entry.
  m = memoryDb({ "orders/o1": { id: "o1" }, "bookkeeping/e9": { orderId: "o1" }, "donations/e9": { orderId: "o1" } });
  assert.deepStrictEqual([(await deleteOrder(m.db, "o1", false, NOW)).entryIds, m.paths()], [["e9"], []]);
  // The first donations were put down twice: in the books, and a moment later with the orders. Neither names the other.
  const first = { id: "bk_1", category: "donation", type: "donation", selectedBagId: "navy", itemName: "Chelsea in Navy", retailValue: 95, amount: 95, date: "2026-11-01", createdAt: "2026-11-01T18:00:00.000Z" };
  const itsOrder = { id: "ord_don_2", orderType: "DONATION", status: "Donated", customerContact: "Donation", items: [{ id: "navy", name: "Chelsea in Navy", quantity: 1 }], retailValue: 95, date: "2026-11-01", createdAt: "2026-11-01T18:00:02.000Z" };
  const theirOwn = {
    "bookkeeping/bk_3": { ...first, id: "bk_3", createdAt: "2026-11-01T18:00:09.000Z" }, "bookkeeping/bk_4": { ...first, id: "bk_4", date: "2026-11-02" },
    "bookkeeping/bk_5": { ...first, id: "bk_5", orderId: "d9" }, "bookkeeping/bk_6": { ...first, id: "bk_6", selectedBagId: "rust" }
  };
  m = memoryDb({ "orders/ord_don_2": itsOrder, "bookkeeping/bk_1": first, "donations/bk_1": first, ...theirOwn });
  assert.deepStrictEqual([(await deleteOrder(m.db, "ord_don_2", false, NOW)).entryIds, m.paths()], [["bk_1"], Object.keys(theirOwn)], "one of two alike goes with it");
  m = memoryDb({ "orders/ord_don_2": { ...itsOrder, bookkeepingId: "e1" }, "bookkeeping/bk_1": first });
  assert.deepStrictEqual([(await deleteOrder(m.db, "ord_don_2", false, NOW)).entryIds, m.paths()], [[], ["bookkeeping/bk_1"]], "an order that names its entry has no other");
  // If it can't be saved, they all stay.
  m = memoryDb({ "orders/o1": { id: "o1" }, ...books });
  m.failNextSaves(1);
  await assert.rejects(deleteOrder(m.db, "o1", false, NOW));
  assert.strictEqual(m.paths().length, Object.keys(books).length + 1);

  // ---- Undoing a donation ----
  const given = navy({ stock: 0, Current_Stock: 0, current_stock: 0, status: "Donated", isDonated: true, donationCleared: false, donatedTo: "Dallas Hope Center", donatedAt: "2026-12-01", taxWriteOff: true, writeOffAmount: 280 });
  const entry = (id: string, over: any = {}) => ({ id, category: "donation", selectedBagId: "navy", quantity: 2, ...over });
  m = memoryDb({
    "materials/navy": given,
    "bookkeeping/e1": entry("e1"),
    // The same entry is also kept with the donations: it counts once.
    "donations/e1": entry("e1", { category: undefined }),
    "bookkeeping/e2": entry("e2", { selectedBagId: undefined, bagId: "navy", quantity: 1, orderId: "named" }),
    "bookkeeping/other": entry("other", { selectedBagId: "rust" }),
    "bookkeeping/sale": { id: "sale", category: "sale", bagId: "navy", quantity: 1 },
    // The orders that are only there for these donations go too, by what they name, by what names them or by their bag
    "orders/note": { id: "note", orderType: "DONATION", status: "Donated", bookkeepingId: "e1", items: [] },
    "orders/named": { id: "named", orderType: "DONATION", status: "Donated" },
    "orders/older": { id: "older", customerContact: "Donation", status: "Picked Up", items: [{ id: "navy", quantity: 2 }] },
    // Another bag's, and a customer's own order that was marked as donated, stay
    "orders/rust": { id: "rust", orderType: "DONATION", status: "Donated", items: [{ id: "rust", quantity: 1 }] },
    "orders/two": { id: "two", orderType: "DONATION", status: "Donated", items: [{ id: "navy", quantity: 1 }, { id: "rust", quantity: 1 }] },
    "orders/none": { id: "none", orderType: "DONATION", status: "Donated" },
    "orders/theirs": { id: "theirs", status: "Donated", customerName: "Ana Ruiz", bookkeepingId: "e2", items: [{ id: "navy", quantity: 1 }] }
  });
  const undone = await undoDonation(m.db, "navy", NOW);
  assert.ok(undone);
  assert.deepStrictEqual([undone.returned, [...undone.removedIds].sort(), m.paths()], [3, ["e1", "e2"], ["bookkeeping/other", "bookkeeping/sale", "materials/navy", "orders/none", "orders/rust", "orders/theirs", "orders/two"]]);
  assert.deepStrictEqual([...undone.removedOrderIds].sort(), ["named", "note", "older"], "the page is told which");
  const after1 = m.saved("materials/navy");
  assert.deepStrictEqual([counts(after1), donated(after1), after1.donationCleared, isBagAvailable(after1), after1.price], [[3, 3, 3], false, true, true, 140]);
  for (const mark of ["donatedTo", "donatedAt", "taxWriteOff", "writeOffAmount"]) assert.ok(!(mark in after1) && !(mark in undone.bag), `${mark} goes`);
  assert.deepStrictEqual(undone.bag, after1, "the page is given the bag as it was saved");
  // A bag from the first months has a second, older record. Only the donation changes there.
  m = memoryDb({ "materials/navy": given, "bags/navy": { id: "navy", price: 120, isDonated: true, donatedTo: "Dallas Hope Center" }, "bookkeeping/e1": entry("e1") });
  await undoDonation(m.db, "navy", NOW);
  const old = m.saved("bags/navy");
  assert.deepStrictEqual([old.price, old.name, old.stock, old.isDonated, "donatedTo" in old], [120, undefined, 2, undefined, false]);
  m = memoryDb({ "materials/navy": after1 });
  // A second press finds no donation in the books, so nothing comes back twice.
  assert.strictEqual((await undoDonation(m.db, "navy", NOW))?.returned, 0);
  assert.strictEqual(m.saved("materials/navy").stock, 3);

  // An order that becomes a customer's own while the donation is undone stays
  const note = { id: "note", orderType: "DONATION", status: "Donated", items: [{ id: "navy", quantity: 1 }] };
  const became = { id: "note", status: "Placed", customerName: "Ana Ruiz", items: [{ id: "navy", quantity: 1 }] };
  m = memoryDb({ "materials/navy": given, "bookkeeping/e1": entry("e1"), "orders/note": note });
  m.meanwhile({ "orders/note": became });
  assert.deepStrictEqual([(await undoDonation(m.db, "navy", NOW))?.removedOrderIds, m.saved("orders/note")], [[], became]);

  // Changing an entry also keeps a copy of it with the donations, whatever it is. A sale is still a sale there.
  const sale = { id: "s1", category: "sale", selectedBagId: "navy", quantity: 1 };
  const inBooks = { "bookkeeping/s1": sale, "donations/s1": sale, "donations/s2": { type: "expense", itemId: "navy" } };
  m = memoryDb({ "materials/navy": given, "bookkeeping/e1": entry("e1"), ...inBooks });
  assert.deepStrictEqual([(await undoDonation(m.db, "navy", NOW))?.returned, m.saved("materials/navy").stock], [2, 2]);
  assert.deepStrictEqual(m.paths(), [...Object.keys(inBooks), "materials/navy"].sort(), "a sale is never removed with a donation");

  // Given away with none on the list: none was taken, so none comes back.
  m = memoryDb({ "materials/navy": given, "bookkeeping/e1": entry("e1", { takenFromStock: 0 }) });
  assert.deepStrictEqual([(await undoDonation(m.db, "navy", NOW))?.returned, m.saved("materials/navy").stock, isSoldOut(m.saved("materials/navy"))], [0, 0, true]);
  // A hidden bag comes back hidden.
  m = memoryDb({ "materials/navy": { ...given, status: "Draft" }, "bookkeeping/e1": entry("e1", { quantity: 1 }) });
  await undoDonation(m.db, "navy", NOW);
  assert.deepStrictEqual([m.saved("materials/navy").stock, isItemPublished(m.saved("materials/navy"))], [1, false]);
  // No such bag, and a save that fails.
  assert.strictEqual(await undoDonation(m.db, "nope", NOW), null);
  m = memoryDb({ "materials/navy": given, "bookkeeping/e1": entry("e1", { orderId: "d1" }), "orders/d1": giftOrder });
  m.failNextSaves(1);
  await assert.rejects(undoDonation(m.db, "navy", NOW));
  assert.deepStrictEqual([m.saved("materials/navy"), m.saved("bookkeeping/e1"), m.saved("orders/d1")], [given, entry("e1", { orderId: "d1" }), giftOrder]);
}

await onTheServer();
console.log("Bag counts: all checks passed.");

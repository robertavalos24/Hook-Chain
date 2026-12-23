/**
 * Checks what the register does with a sale that is paid but not in the shop's records yet: it stays on this device and
 * is sent again until the shop has it. And what it makes of a typed card when the answer about it gets lost.
 *
 * Run: npm run test:unsaved-sales
 */
import assert from "assert";
import { clearStored, readStored, writeStored } from "../src/lib/deviceStore";
import { pendingSaleRecord } from "../src/lib/registerSale";
import {
  bagsLessUnsaved,
  cardOutcome,
  finishedSale,
  keepSale,
  paymentQuestion,
  readUnsavedSales,
  saleBags,
  saleRequest,
  savedNowMessage,
  unsavedCountLabel,
  unsavedSalesQueue,
  whatSavesIt,
  whyNotSavedYet,
  withoutSale,
  type PaidSale
} from "../src/lib/unsavedSales";

const now = new Date(2026, 11, 22, 14, 14).getTime();
const navy = { id: "navy", name: "Chelsea in Navy", price: 45, retailPrice: 45, stock: 1, Current_Stock: 1 };
const rust = { id: "rust", name: "Sam Clutch in Rust", price: 45, retailPrice: 45, stock: 5, Current_Stock: 5 };
const strap = { id: "custom_1", name: "Strap", price: 20, retailPrice: 20, isCustom: true };
const sale = (over: any = {}): PaidSale => ({
  ...pendingSaleRecord({ cart: [{ item: navy, quantity: 1 }], total: 45, mode: "market", marketId: "m1", marketName: "Oak Cliff Market", customerName: "Ana Ruiz", customerEmail: "ana@example.com", tenderType: "SQUARE_POS", now }),
  ...over
});

// ---- The list on this device ----
const first = sale();
const second = sale({ paymentId: "pay1", receiptUrl: "https://squareup.com/r/1", tenderType: "SQUARE_CARD" });
const kept = keepSale(keepSale([], first), second);
assert.deepStrictEqual(readUnsavedSales(JSON.stringify(kept)), [first, second], "what is kept is what is read, in the order it was sold");
assert.deepStrictEqual(keepSale(kept, { ...first, paymentId: "p" }).map((s) => [s.saleId, s.paymentId]), [[first.saleId, "p"], [second.saleId, "pay1"]], "a sale is on it once");
assert.deepStrictEqual(withoutSale(kept, first.saleId), [second]);
assert.deepStrictEqual(withoutSale(kept, "pos_order_other"), kept);
// Whatever else is found there never stops the register from opening.
for (const raw of [null, "", "{", "7", "null", '{"cart":[]}', JSON.stringify([null, 7, {}, { ...first, cart: [] }, { ...first, cart: [null] }, { ...first, startedAt: "soon" }])]) {
  assert.deepStrictEqual(readUnsavedSales(raw), [], String(raw));
}

// ---- What the shop is sent ----
assert.deepStrictEqual(saleRequest(second, now + 90_000), {
  saleId: second.saleId,
  cart: second.cart,
  amount: 45,
  origin: "Market_POS",
  marketId: "m1",
  marketName: "Oak Cliff Market",
  customerName: "Ana Ruiz",
  customerEmail: "ana@example.com",
  tenderType: "SQUARE_CARD",
  paymentId: "pay1",
  receiptUrl: "https://squareup.com/r/1",
  soldMsAgo: 90_000
});
assert.strictEqual(saleRequest(first, now - 5000).soldMsAgo, 0, "a clock that was set back doesn't sell in the future");

// ---- A typed card ----
const reply = (status: number, body: any = null) => ({ ok: status === 200, status, body });
const outcomes: Array<[string, any, boolean, string]> = [
  ["it is saved", reply(200, { success: true }), false, "saved"],
  ["declined", reply(400, { card: "not charged", error: "The card was declined." }), false, "not charged"],
  ["the records didn't answer after the charge", reply(500, { card: "charged", paymentId: "p1" }), false, "charged"],
  ["Square didn't answer", reply(502, { card: "unclear" }), false, "unclear"],
  ["no answer came back", reply(0), false, "unclear"],
  ["an answer that isn't the shop's", reply(502), false, "unclear"],
  ["a word it doesn't know", reply(500, { card: "maybe" }), false, "unclear"],
  ["the studio is locked: the sale never got to the card", reply(401, { error: "Unauthorized" }), false, "not charged"],
  ["the studio is locked, but the card may have been charged the first time", reply(401, { error: "Unauthorized" }), true, "unclear"],
  ["declined the second time", reply(400, { card: "not charged" }), true, "not charged"]
];
for (const [what, answer, again, outcome] of outcomes) assert.strictEqual(cardOutcome(answer, again), outcome, what);

// ---- Nobody knows yet: what the register asks ----
const typed = sale({ tenderType: "SQUARE_CARD" });
assert.deepStrictEqual(paymentQuestion(first, now + 60_000, false), {
  title: "Did the payment go through?",
  text: "$45.00 for 1 bag went to the Square app. Answer once the customer has paid.",
  yes: "Yes, it was paid"
});
assert.deepStrictEqual(paymentQuestion(typed, now + 60_000, true), {
  title: "Was the card charged?",
  text: "The answer about the $45.00 got lost. Try again: the card is never charged twice. Or look for it in the Square app, under Transactions.",
  yes: "Yes, it was charged"
});
// Found when the register is opened again.
assert.strictEqual(paymentQuestion(typed, now + 60_000, false).text, "$45.00 for 1 bag was being charged when this page closed. Look for it in the Square app, under Transactions.");
const DAY = 24 * 60 * 60 * 1000;
assert.strictEqual(paymentQuestion(first, now + DAY, false).text, "$45.00 for 1 bag went to the Square app on Dec 22, 2:14 PM. Look for it there, under Transactions.");
assert.strictEqual(paymentQuestion(typed, now + DAY, false).text, "$45.00 for 1 bag was being charged on Dec 22, 2:14 PM, when this page closed. Look for it in the Square app, under Transactions.");

// ---- Paid, and not saved yet ----
assert.strictEqual(whyNotSavedYet(0), "The shop couldn't be reached. Check your connection.");
assert.strictEqual(whyNotSavedYet(401), "The studio has locked itself.");
for (const status of [400, 500, 503]) assert.strictEqual(whyNotSavedYet(status), "The shop's records couldn't be reached.");
assert.strictEqual(whatSavesIt(401), "Enter your PIN, and the studio tries again.", "left open, a locked studio never gets it through");
for (const status of [0, 400, 500, 503]) assert.strictEqual(whatSavesIt(status), "Leave the studio open: it keeps trying by itself.");
assert.deepStrictEqual([1, 2].map(unsavedCountLabel), ["1 paid sale isn't saved yet.", "2 paid sales aren't saved yet."]);
assert.strictEqual(savedNowMessage(first, {}), "The sale of $45.00 is saved now.");
assert.strictEqual(savedNowMessage(sale({ cartTotal: 1200 }), { check: "Check this sale: look in Orders." }), "The sale of $1,200.00 is saved now. Check this sale: look in Orders.");

// What the "Paid" screen says once the shop has it, here and in another open tab.
const answered = { decrementedItems: [{ id: "navy", newStock: 0 }], check: "Check this sale." };
assert.deepStrictEqual(finishedSale(first, answered, now), { at: now, total: 45, message: "Chelsea in Navy is marked sold.", saleId: first.saleId, check: "Check this sale." });
assert.deepStrictEqual(finishedSale(first, {}, now), { at: now, total: 45, message: "Saved to your sales.", saleId: first.saleId, check: "" });

// The shop's list doesn't know of these sales yet, so their bags can't be sold a second time.
const shelf = [navy, rust, strap];
const twoRust = sale({ cart: [{ item: rust, quantity: 2 }, { item: strap, quantity: 1 }] });
assert.deepStrictEqual([first, twoRust].map(saleBags), ["Chelsea in Navy", "2x Sam Clutch in Rust and Strap"]);
assert.deepStrictEqual(bagsLessUnsaved(shelf, [first, twoRust, twoRust]).map((bag: any) => [bag.id, bag.stock, bag.Current_Stock]), [["navy", 0, 0], ["rust", 1, 1], ["custom_1", undefined, undefined]]);
assert.strictEqual(bagsLessUnsaved([{ ...navy, stock: 0, Current_Stock: 0 }], [first])[0].stock, 0, "never fewer than none");
assert.strictEqual(bagsLessUnsaved(shelf, []), shelf);
assert.strictEqual(bagsLessUnsaved(shelf, [first])[1], rust, "a bag that wasn't sold stays as it is");
assert.strictEqual(bagsLessUnsaved([{ ...navy, id: 7 as any }], [sale({ cart: [{ item: { ...navy, id: "7" }, quantity: 1 }] })])[0].stock, 0);

// ---- Where they are kept: on the device, or in the open page when the browser won't take them ----
const stored = new Map<string, string>();
let noRoom = false;
(globalThis as any).window = {
  localStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (noRoom) throw new Error("The quota has been exceeded.");
      stored.set(key, value);
    },
    removeItem: (key: string) => void stored.delete(key)
  }
};
writeStored("sales", "one");
assert.deepStrictEqual([readStored("sales"), stored.get("sales")], ["one", "one"]);
noRoom = true;
writeStored("sales", "one and two");
assert.strictEqual(readStored("sales"), "one and two");
noRoom = false;
writeStored("sales", "all three");
stored.set("sales", "from another tab");
assert.strictEqual(readStored("sales"), "from another tab", "there is room again, so what is on the device counts");
noRoom = true;
writeStored("sales", "four");
clearStored("sales");
assert.deepStrictEqual([readStored("sales"), stored.size], [null, 0]);
// A browser that keeps nothing at all, not even to look at
(globalThis as any).window = {};
writeStored("sales", "one");
assert.deepStrictEqual([readStored("sales"), readStored("other")], ["one", null]);
clearStored("sales");
assert.strictEqual(readStored("sales"), null);

// ---- Sending them again ----
/** A device with these sales on it, and a shop that answers when it's told to. */
function device(sales: PaidSale[]) {
  const here = {
    raw: JSON.stringify(sales) as string | null,
    list: () => readUnsavedSales(here.raw).map((s) => s.saleId),
    shown: [] as string[][],
    heard: [] as Array<[string, number]>,
    waiting: [] as Array<{ saleId: string; answer: (status: number) => Promise<void> }>
  };
  const queue = unsavedSalesQueue(
    { read: () => here.raw, write: (raw) => void (here.raw = raw) },
    (s) =>
      new Promise((resolve) => {
        here.waiting.push({
          saleId: s.saleId,
          answer: async (status) => {
            resolve({ ok: status === 200, status, body: {} });
            await new Promise((done) => setTimeout(done, 0));
          }
        });
      }),
    { changed: (list) => here.shown.push(list.map((s) => s.saleId)), sent: (s, { status }) => here.heard.push([s.saleId, status]) }
  );
  return { here, queue, asked: () => here.waiting.map((one) => one.saleId) };
}
const [a, b, c] = [first.saleId, second.saleId, twoRust.saleId];

async function main() {
  // One after the other, and each stays until the shop has it.
  {
    const { here, queue, asked } = device([first, second]);
    void queue.sendAll();
    assert.deepStrictEqual(asked(), [a]);
    void queue.sendAll();
    assert.deepStrictEqual(asked(), [a], "one round at a time");
    await here.waiting[0].answer(500);
    assert.deepStrictEqual([asked(), here.list()], [[a, b], [a, b]], "one that isn't taken doesn't hold up the next");
    void queue.sendAll();
    assert.deepStrictEqual(asked(), [a, b], "nor does another round begin in the middle of one");
    await here.waiting[1].answer(200);
    assert.deepStrictEqual([here.list(), here.shown, here.heard], [[a], [[a]], [[a, 500], [b, 200]]]);
    // The next round only has what is left.
    void queue.sendAll();
    assert.deepStrictEqual(asked(), [a, b, a]);
    await here.waiting[2].answer(200);
    assert.deepStrictEqual(here.list(), []);
    await queue.sendAll();
    await queue.sendAll();
    queue.keep(twoRust);
    void queue.sendAll();
    assert.deepStrictEqual(asked().slice(3), [c], "a round with nothing to send doesn't stop later ones");
  }
  // Pressed while it is being sent: the shop is asked once, and the screen hears of it once.
  {
    const { here, queue, asked } = device([]);
    queue.keep(first);
    void queue.send(first);
    void queue.sendAll();
    void queue.send(first);
    assert.deepStrictEqual([asked(), here.list(), here.shown], [[a], [a], [[a]]]);
    await here.waiting[0].answer(0);
    assert.deepStrictEqual([here.list(), here.heard], [[a], [[a, 0]]]);
    void queue.send(first);
    await here.waiting[1].answer(200);
    assert.deepStrictEqual([here.list(), here.heard], [[], [[a, 0], [a, 200]]]);
  }
  // Another open tab put a sale on the list, or took one off, while this one was waiting.
  {
    const { here, queue } = device([first]);
    void queue.send(first);
    here.raw = JSON.stringify([first, second]);
    await here.waiting[0].answer(200);
    assert.deepStrictEqual(here.list(), [b]);
    here.raw = JSON.stringify([second, twoRust]);
    queue.remove(b);
    assert.deepStrictEqual([here.list(), here.shown.at(-1)], [[c], [c]]);
    queue.keep(first);
    assert.deepStrictEqual(here.list(), [c, a]);
  }
  console.log("Unsaved sales checks passed.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

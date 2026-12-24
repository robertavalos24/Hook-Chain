/**
 * Checks what a checkout page does with a payment: one press is one payment, an answer that got lost is asked for
 * again under the same order number, and the customer only ever reads words that were meant for them.
 * Also that Square's card form can be loaded again after it failed once, and that a customer who paid on Square's own page
 * instead is told so once they are back. Run: npm run test:card-payment
 */
import assert from "node:assert";
import { mock } from "node:test";
import { createPayments, type Payment, type PaymentState } from "../src/lib/cardPayment";
import { isOrderNumber, newOrderNumber, type WebsiteOrder } from "../src/lib/orderNumber";
import { fetchPublicCatalog } from "../src/lib/publicCatalogFetch";
import { goToSquare, isBackFromSquare, settleVisit } from "../src/lib/squareVisit";
import { initializeSquarePayments } from "../src/utils/squarePayment";

mock.timers.enable({ apis: ["setTimeout"] });
// The real one goes by a clock of its own
AbortSignal.timeout = (ms) => {
  const limit = new AbortController();
  setTimeout(() => limit.abort(new DOMException("It took too long", "TimeoutError")), ms);
  return limit.signal;
};
console.warn = () => {}; // what the page writes down when a card can't be read
/** Lets everything that is ready go on. */
const settle = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
const later = async (seconds: number) => {
  mock.timers.tick(seconds * 1000);
  await settle();
};

type Answer = { status: number; body?: unknown } | "lost" | "never";
const PAID = { status: 200, body: { success: true, orderId: "from the shop", receiptUrl: "https://squareup.example/r" } };
const DECLINED = { status: 400, body: { error: "The card was declined. Try another one.", card: "not charged" } };
const UNCLEAR = { status: 502, body: { error: "We couldn’t confirm the payment with Square.", card: "unclear" } };

let sent: Array<{ at: string; body: any }> = [];
let answers: Answer[] = [];
globalThis.fetch = (async (at: string, init: any) => {
  sent.push({ at, body: JSON.parse(init.body) });
  const answer = answers.shift() ?? "lost";
  if (answer === "lost") throw new TypeError("Failed to fetch");
  if (answer === "never") return new Promise((_, stop) => init.signal?.addEventListener("abort", () => stop(init.signal.reason)));
  return new Response(answer.body === undefined ? "<html>Bad gateway</html>" : JSON.stringify(answer.body), { status: answer.status });
}) as any;

/** A checkout: what it shows, what was paid, and how often the card was read. */
function checkout(...answered: Answer[]) {
  sent = [];
  answers = answered;
  const shown: PaymentState[] = [];
  const paid: any[] = [];
  let reads = 0;
  let full = 0;
  const payments = createPayments((state) => shown.push(state));
  const card = (result: () => any = () => ({ status: "OK", token: `token${reads}` })) => ({ tokenize: async () => (reads++, result()) });
  const press = (over: Partial<Payment> = {}) =>
    payments.pay({ kind: "ready", method: card(), order: { bagId: "navy", amount: 95 }, onPaid: (order) => paid.push(order), onFull: () => full++, ...over });
  return { ...payments, card, press, shown, paid, now: () => shown[shown.length - 1], steps: () => shown.map(({ step }) => step), reads: () => reads, full: () => full };
}

async function run() {
  // ---- One press, one payment ----
  let shop = checkout(PAID);
  void shop.press();
  await settle();
  assert.deepStrictEqual(shop.steps(), ["reading", "charging", "idle"]);
  assert.deepStrictEqual(shop.paid, [PAID.body], "the page is given the order as the shop answered it");
  const [{ at, body }] = sent;
  const { orderId, ...rest } = body;
  assert.deepStrictEqual([at, rest], ["/api/ready-made/checkout", { bagId: "navy", amount: 95, sourceId: "token1" }]);
  assert.ok(isOrderNumber("ready", orderId), `the order has its number before it is sent: ${orderId}`);
  assert.strictEqual(new Set(Array.from({ length: 10 }, () => newOrderNumber("ready"))).size, 10, "customers who press at the same moment have different numbers");

  const PLACES: Array<[WebsiteOrder, string]> = [
    ["again", "/api/ready-made/remake-checkout"],
    ["custom", "/api/commission/checkout"],
    ["leather", "/api/leather/checkout"],
    ["preorder", "/api/leather/preorder"]
  ];
  for (const [kind, place] of PLACES) {
    shop = checkout(PAID);
    void shop.press({ kind });
    await settle();
    assert.deepStrictEqual([sent[0].at, isOrderNumber(kind, sent[0].body.orderId)], [place, true], kind);
  }

  // Pressed again while the card is read, and while it is charged
  shop = checkout("never", PAID);
  void shop.press();
  void shop.press();
  await settle();
  void shop.press();
  await settle();
  assert.deepStrictEqual([shop.reads(), sent.length, shop.now().step], [1, 1, "charging"]);
  // An answer that takes longer than a minute counts as lost
  await later(59);
  assert.strictEqual(shop.now().step, "charging");
  await later(2);
  assert.strictEqual(shop.now().step, "checking");
  await later(2);
  assert.deepStrictEqual([shop.now().step, shop.paid.length, sent.length], ["idle", 1, 2]);

  // ---- A clear no: the customer reads why, and can try again. That is another payment, with another number ----
  shop = checkout(DECLINED, PAID);
  void shop.press();
  await settle();
  assert.deepStrictEqual([shop.now(), shop.paid], [{ step: "idle", problem: "The card was declined. Try another one." }, []]);
  void shop.press();
  assert.deepStrictEqual(shop.now(), { step: "reading", problem: "" }, "the old reason goes with the next press");
  await settle();
  assert.deepStrictEqual([shop.paid.length, sent.length, new Set(sent.map((each) => each.body.orderId)).size, sent[1].body.sourceId], [1, 2, 2, "token2"]);

  const FULL = { status: 409, body: { error: "All the preorder places are taken.", card: "not charged", full: true } };
  shop = checkout(FULL, FULL);
  void shop.press({ kind: "preorder" });
  await settle();
  assert.deepStrictEqual([shop.full(), shop.now()], [1, { step: "idle", problem: "" }], "the page has its own words when every place is taken");
  void shop.press({ kind: "preorder", onFull: undefined });
  await settle();
  assert.deepStrictEqual(shop.now(), { step: "idle", problem: "All the preorder places are taken." }, "a page without such words shows the shop's");

  // ---- The card can't be read: nothing is sent ----
  const NOT_READ: Array<[string, () => any, string | undefined, string]> = [
    [
      // As Square's own form answers when nothing was typed into it
      "an empty form",
      () => ({
        status: "Invalid",
        errors: [
          { field: "cardNumber", message: "Credit card number is not valid", type: "VALIDATION_ERROR" },
          { field: "cvv", message: "CVV is not valid", type: "VALIDATION_ERROR" },
          { field: "expirationDate", message: "Expiration date is not valid", type: "VALIDATION_ERROR" }
        ]
      }),
      undefined,
      "Enter your card number, expiry date and security code."
    ],
    ["an answer without a reason", () => ({ status: "Invalid", errors: [] }), undefined, "Enter your card number, expiry date and security code."],
    [
      "a wrong number",
      () => ({ status: "Invalid", errors: [{ field: "cardNumber", message: "Credit card number is not valid." }, { field: "postalCode", message: "Postal code is not valid" }, {}] }),
      undefined,
      "Check your card details: Credit card number is not valid, Postal code is not valid."
    ],
    ["a form that broke", () => { throw new Error("postMessage target is gone"); }, undefined, "The card couldn’t be read. Nothing was charged. Try again, or message us and we’ll help."],
    ["a wallet that is closed", () => ({ status: "Cancel" }), "Google Pay", "Google Pay closed before the payment went through. Nothing was charged. Try again or pay by card."],
    ["a wallet with an error", () => ({ status: "Error", errors: [{ message: "OR_BIBED_06" }] }), "Google Pay", "Google Pay closed before the payment went through. Nothing was charged. Try again or pay by card."],
    ["a wallet that broke", () => { throw new Error("NotAllowedError"); }, "Apple Pay", "Apple Pay closed before the payment went through. Nothing was charged. Try again or pay by card."],
    ["Afterpay, over its limit", () => { throw Object.assign(new Error("x"), { name: "AfterpayClearpayAmountError" }); }, "Afterpay", "Afterpay isn’t available for this total. Please pay by card instead."],
    ["a card without its token", () => ({ status: "OK" }), undefined, "Enter your card number, expiry date and security code."]
  ];
  for (const [what, result, wallet, words] of NOT_READ) {
    shop = checkout(PAID);
    void shop.press({ method: shop.card(result), wallet });
    await settle();
    assert.deepStrictEqual([shop.now(), sent.length], [{ step: "idle", problem: words }, 0], what);
  }
  // A card form that doesn't answer can't keep the customer waiting. A wallet may: they are reading its window.
  shop = checkout(PAID);
  void shop.press({ method: { tokenize: () => new Promise(() => {}) } });
  await later(29);
  assert.strictEqual(shop.now().step, "reading");
  await later(2);
  assert.deepStrictEqual(shop.now(), { step: "idle", problem: "The card couldn’t be read. Nothing was charged. Try again, or message us and we’ll help." });
  shop = checkout(PAID);
  void shop.press({ method: { tokenize: () => new Promise(() => {}) }, wallet: "Apple Pay" });
  await later(300);
  assert.strictEqual(shop.now().step, "reading");

  // ---- The answer got lost: the same order is sent again, and says so ----
  for (const first of ["lost", UNCLEAR, { status: 502 }, { status: 500, body: { error: "Internal Server Error" } }, { status: 200, body: { success: true } }, { status: 200, body: {} }] as Answer[]) {
    const what = JSON.stringify(first);
    shop = checkout(first, PAID);
    void shop.press();
    await settle();
    assert.deepStrictEqual([shop.now(), sent.length], [{ step: "checking", problem: "" }, 1], `${what}: the customer is told at once that it is being looked into`);
    await later(1.9);
    assert.strictEqual(sent.length, 1, what);
    await later(0.2);
    assert.deepStrictEqual([shop.now().step, shop.paid.length, shop.reads()], ["idle", 1, 1], what);
    assert.deepStrictEqual(sent[1], { at: sent[0].at, body: { ...sent[0].body, again: true } }, `${what}: the same order with the same number`);
    assert.ok(!("again" in sent[0].body));
  }
  // What the second answer says counts
  shop = checkout("lost", DECLINED);
  void shop.press();
  await settle();
  await later(2);
  assert.deepStrictEqual(shop.now(), { step: "idle", problem: "The card was declined. Try another one." });

  // No answer at all: after three tries the customer has a button, and nothing else can be paid until it is settled
  shop = checkout("lost", UNCLEAR, "lost", "lost", PAID);
  void shop.press();
  await settle();
  await later(2);
  assert.deepStrictEqual([sent.length, shop.now().step], [2, "checking"]);
  await later(5.9);
  assert.strictEqual(sent.length, 2);
  await later(0.2);
  assert.deepStrictEqual([sent.length, shop.now()], [3, { step: "unclear", problem: "" }]);
  await later(600);
  void shop.press();
  await settle();
  assert.deepStrictEqual([sent.length, shop.reads(), shop.now().step], [3, 1, "unclear"], "paying again waits until this one is settled");
  void shop.checkAgain();
  void shop.checkAgain();
  assert.strictEqual(shop.now().step, "checking");
  await settle();
  assert.deepStrictEqual([sent.length, shop.now()], [4, { step: "unclear", problem: "Still no answer. Try again in a minute, or message us." }]);
  void shop.checkAgain();
  await settle();
  assert.deepStrictEqual([shop.now(), shop.paid.length], [{ step: "idle", problem: "" }, 1]);
  assert.strictEqual(new Set(sent.map((each) => JSON.stringify({ ...each.body, again: 0 }))).size, 1, "every time it was the same order");
  void shop.checkAgain();
  await settle();
  assert.strictEqual(sent.length, 5, "there is nothing left to look into");

  // ---- The page's own reasons, and a checkout that is closed ----
  shop = checkout("never");
  shop.say("Add your email so we can send your receipt.");
  assert.deepStrictEqual(shop.now(), { step: "idle", problem: "Add your email so we can send your receipt." });
  void shop.press();
  await settle();
  shop.say("Add the address we should ship to.");
  assert.deepStrictEqual(shop.now(), { step: "charging", problem: "" }, "a payment that is under way isn't talked over");

  // Closed while a wallet's window is open: what it hands over afterwards isn't charged
  let hand = (_: any) => {};
  shop = checkout(PAID);
  void shop.press({ method: { tokenize: () => new Promise((resolve) => (hand = resolve)) }, wallet: "Google Pay" });
  shop.giveUp();
  assert.strictEqual(shop.now().step, "idle");
  hand({ status: "OK", token: "late" });
  await settle();
  assert.deepStrictEqual([sent.length, shop.now()], [0, { step: "idle", problem: "" }]);
  // Once it is sent, it is seen through
  shop = checkout("lost", PAID);
  void shop.press();
  await settle();
  shop.giveUp();
  assert.strictEqual(shop.now().step, "checking");
  await later(2);
  assert.strictEqual(shop.paid.length, 1);

  // ---- Square's own page, where they pay when the card form can't load. The shop is asked what became of it ----
  const g = globalThis as any;
  const tab = new Map<string, string>();
  g.sessionStorage = { getItem: (key: string) => tab.get(key) ?? null, setItem: (key: string, value: string) => void tab.set(key, value), removeItem: (key: string) => void tab.delete(key) };
  g.window = { location: { href: "" } };
  const PAGE = { url: "https://square.example/u/1", bagId: "navy", sessionId: "hold_1" };
  const visit = (...answered: Answer[]) => {
    sent = [];
    answers = answered;
    goToSquare(PAGE);
  };
  sent = [];
  assert.deepStrictEqual([isBackFromSquare(), await settleVisit(true), sent.length], [false, false, 0], "nobody has been there");

  for (const [answer, hasPaid] of [
    [{ released: true }, false],
    [{ released: false }, false],
    [{ released: false, paid: true }, true]
  ] as Array<[any, boolean]>) {
    for (const sentBack of [true, false]) {
      visit({ status: 200, body: { success: true, ...answer } });
      assert.deepStrictEqual([g.window.location.href, isBackFromSquare()], [PAGE.url, true]);
      assert.strictEqual(await settleVisit(sentBack), hasPaid, JSON.stringify(answer));
      assert.deepStrictEqual(sent, [{ at: "/api/ready-made/release-hold", body: { bagId: "navy", sessionId: "hold_1", paid: sentBack } }]);
      assert.deepStrictEqual([isBackFromSquare(), await settleVisit(sentBack), sent.length], [false, false, 1], "it is asked once");
    }
  }
  // No answer comes: after a while the customer sees the shop again
  visit("never", { status: 200, body: { success: true, released: false, paid: true } });
  let said: boolean | undefined;
  void settleVisit(true).then((hasPaid) => (said = hasPaid));
  await later(19);
  assert.strictEqual(said, undefined);
  await later(2);
  assert.deepStrictEqual([said, isBackFromSquare()], [false, true]);
  assert.strictEqual(await settleVisit(true), true);
  // The shop can't say, or its answer gets lost: it is asked again the next time
  for (const answer of ["lost", { status: 500, body: { error: "We couldn’t look up your payment yet." } }, { status: 502 }] as Answer[]) {
    visit(answer, { status: 200, body: { success: true, released: false, paid: true } });
    assert.deepStrictEqual([await settleVisit(true), isBackFromSquare()], [false, true], JSON.stringify(answer));
    assert.deepStrictEqual([await settleVisit(true), isBackFromSquare(), sent.length], [true, false, 2], JSON.stringify(answer));
  }
  // Asked twice at the same time, it is one question, and both hear the answer
  visit({ status: 200, body: { success: true, released: false, paid: true } });
  assert.deepStrictEqual([await Promise.all([settleVisit(false), settleVisit(false)]), sent.length], [[true, true], 1]);
  // A browser that keeps nothing, or something that can't be read
  const { setItem } = g.sessionStorage;
  g.sessionStorage.setItem = () => { throw new Error("QuotaExceededError"); };
  g.window.location.href = "";
  goToSquare(PAGE);
  assert.deepStrictEqual([g.window.location.href, isBackFromSquare()], [PAGE.url, false]);
  g.sessionStorage.setItem = setItem;
  for (const unreadable of ["{", "null", "7", "{}"]) {
    [...tab.keys()].forEach((key) => tab.set(key, unreadable));
    visit();
    [...tab.keys()].forEach((key) => tab.set(key, unreadable));
    assert.deepStrictEqual([isBackFromSquare(), await settleVisit(true), sent.length], [false, false, 0], unreadable);
  }
  // The list that is read afterwards is the shop's own, and not a copy from a few seconds ago
  const lists: string[] = [];
  g.fetch = async (at: string) => (lists.push(at), Response.json({ success: true, data: {} }));
  await fetchPublicCatalog();
  await fetchPublicCatalog({ fresh: true });
  assert.deepStrictEqual(lists.map((at) => at.replace(/\d+$/, "<now>")), ["/api/public/catalog", "/api/public/catalog?_t=<now>"]);

  // ---- Square's card form: after a failure it can be loaded again ----
  const tags: any[] = [];
  g.window = {};
  g.document = {
    createElement: () => ({ remove() { tags.splice(tags.indexOf(this), 1); } }),
    head: { appendChild: (tag: any) => void tags.push(tag) }
  };
  let settings: any = "lost";
  let asked = 0;
  globalThis.fetch = (async () => {
    asked++;
    if (settings === "lost") throw new TypeError("Failed to fetch");
    return Response.json(settings);
  }) as any;
  const open = () => initializeSquarePayments().then(() => "ready", () => "failed");

  assert.strictEqual(await open(), "failed");
  settings = { success: false, applicationId: "", locationId: "" };
  assert.strictEqual(await open(), "failed");
  settings = { applicationId: "app", locationId: "loc", environment: "production" };
  let first = open();
  await settle();
  assert.deepStrictEqual([asked, tags.length, tags[0].src], [3, 1, "https://web.squarecdn.com/v1/square.js"], "settings that were no use are asked for again");
  tags[0].onerror();
  assert.deepStrictEqual([await first, tags.length], ["failed", 0], "the script that didn't load is taken out");

  // A connection that hangs counts as a failure as well
  first = open();
  await settle();
  assert.strictEqual(tags.length, 1);
  await later(31);
  assert.deepStrictEqual([await first, tags.length], ["failed", 0]);

  first = open();
  const second = open(); // the page is opened twice at once
  await settle();
  assert.strictEqual(tags.length, 1, "it is loaded once");
  g.window.Square = { payments: (...given: string[]) => ({ given }) };
  tags[0].onload();
  assert.deepStrictEqual([await first, await second], ["ready", "ready"]);
  assert.deepStrictEqual((await initializeSquarePayments()).payments, { given: ["app", "loc"] });
  assert.deepStrictEqual([asked, tags.length], [3, 1], "what is there isn't asked for again");

  console.log("Card payment checks passed");
}

await run(); // a check that waits for something that never comes fails, where run().then(…) would end without a word

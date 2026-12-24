/**
 * How a change in the admin is saved: it is sent to the studio's server, and the page says "saved" only when the
 * server took it.
 *
 * Run: npm run test:studio-save
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { NOT_SAVED, createChangeQueue, readAnswer, readReply, sendSave, whyNotSaved, whyNotSent } from "../src/lib/studioSave";
import { joinWaitlist } from "../src/lib/waitlist";

/** A save the test finishes by hand, to play out taps that land while an earlier save is still on its way. */
function handSave() {
  let finish!: (saved: boolean) => void;
  let fail!: (err: Error) => void;
  let started = false;
  const done = new Promise<boolean>((resolve, reject) => { finish = resolve; fail = reject; });
  return { run: () => { started = true; return done; }, finish, fail, started: () => started };
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * A change shown on screen before it is saved (a stock count, a switch): when the last save for an item is
 * done, the page is told whether the screen may stay, or what to put back: the item as it was last saved.
 */
async function changeQueueChecks() {
  // One change, saved: the screen stays.
  let change = createChangeQueue<number>();
  assert.deepEqual(await change("bag", { before: 1, after: 2 }, async () => true), { done: true, saved: true });

  // One change, not saved: put back what was there.
  assert.deepEqual(await change("bag", { before: 1, after: 2 }, async () => false), { done: true, saved: false, putBack: 1 });

  // A save that breaks counts as not saved.
  assert.deepEqual(
    await change("bag", { before: 1, after: 2 }, async () => { throw new Error("offline"); }),
    { done: true, saved: false, putBack: 1 },
  );

  // Two quick taps, neither saved: only the last one reports, and it puts back the count from before
  // both taps, not the first tap's unsaved count.
  change = createChangeQueue<number>();
  let a = handSave(); let b = handSave();
  let first = change("bag", { before: 1, after: 2 }, a.run);
  let second = change("bag", { before: 2, after: 3 }, b.run);
  a.finish(false); b.finish(false);
  assert.deepEqual(await first, { done: false }, "an earlier tap stays quiet while a later one is still saving");
  assert.deepEqual(await second, { done: true, saved: false, putBack: 1 }, "put back the last saved count");

  // First tap saved, second not: put back the first tap's count, which is what the records hold.
  change = createChangeQueue<number>();
  a = handSave(); b = handSave();
  first = change("bag", { before: 1, after: 2 }, a.run);
  second = change("bag", { before: 2, after: 3 }, b.run);
  a.finish(true); b.finish(false);
  assert.deepEqual(await first, { done: false });
  assert.deepEqual(await second, { done: true, saved: false, putBack: 2 });

  // First tap not saved, second saved: the screen already shows what the records hold.
  change = createChangeQueue<number>();
  a = handSave(); b = handSave();
  first = change("bag", { before: 1, after: 2 }, a.run);
  second = change("bag", { before: 2, after: 3 }, b.run);
  a.finish(false); b.finish(true);
  assert.deepEqual(await first, { done: false });
  assert.deepEqual(await second, { done: true, saved: true });

  // Saves for one item go out one after another, so they reach the records in the order they were made.
  change = createChangeQueue<number>();
  a = handSave(); b = handSave();
  first = change("bag", { before: 1, after: 2 }, a.run);
  second = change("bag", { before: 2, after: 3 }, b.run);
  await tick();
  assert.equal(a.started(), true, "the first save starts at once");
  assert.equal(b.started(), false, "the second waits for the first");
  a.finish(true); await tick(); await tick();
  assert.equal(b.started(), true, "and starts when the first is done");
  b.finish(true);
  assert.deepEqual(await second, { done: true, saved: true });

  // A first save that breaks does not hold up the next one.
  change = createChangeQueue<number>();
  a = handSave(); b = handSave();
  first = change("bag", { before: 1, after: 2 }, a.run);
  second = change("bag", { before: 2, after: 3 }, b.run);
  a.fail(new Error("offline")); await tick(); await tick();
  assert.equal(b.started(), true);
  b.finish(true);
  assert.deepEqual(await first, { done: false });
  assert.deepEqual(await second, { done: true, saved: true });

  // Different items do not wait for each other, and each keeps its own "last saved".
  change = createChangeQueue<number>();
  a = handSave(); b = handSave();
  first = change("bag one", { before: 1, after: 2 }, a.run);
  second = change("bag two", { before: 7, after: 8 }, b.run);
  await tick();
  assert.equal(b.started(), true, "another item's save starts at once");
  b.finish(false); a.finish(false);
  assert.deepEqual(await first, { done: true, saved: false, putBack: 1 });
  assert.deepEqual(await second, { done: true, saved: false, putBack: 7 });

  // Once an item's changes are done, the next change starts afresh from what the screen shows.
  change = createChangeQueue<number>();
  assert.deepEqual(await change("bag", { before: 1, after: 2 }, async () => true), { done: true, saved: true });
  assert.deepEqual(await change("bag", { before: 2, after: 5 }, async () => false), { done: true, saved: false, putBack: 2 });

  // Only a clear yes counts as saved.
  for (const unclear of [undefined, null, "ok", 1, {}]) {
    assert.deepEqual(
      await change("bag", { before: 1, after: 2 }, (async () => unclear) as unknown as () => Promise<boolean>),
      { done: true, saved: false, putBack: 1 },
      `an unclear answer (${JSON.stringify(unclear)}) was taken as saved`,
    );
  }
}

/** What the server answers, or how the connection fails, one after another; the last one goes on. */
async function sendSaveChecks() {
  const asked: Array<{ at: string; method?: string; type?: string; body?: string; limited: boolean }> = [];
  const send = async (answers: Array<Response | Error>, ...save: Parameters<typeof sendSave>) => {
    asked.length = 0;
    globalThis.fetch = async (at, request) => {
      asked.push({ at: String(at), method: request?.method, type: new Headers(request?.headers).get("content-type") ?? undefined, body: request?.body as string | undefined, limited: request?.signal instanceof AbortSignal });
      const answer = answers[Math.min(asked.length, answers.length) - 1];
      if (answer instanceof Error) throw answer;
      return answer.clone();
    };
    return sendSave(...save);
  };
  const says = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
  const offline = new TypeError("Failed to fetch");

  // Taken: sent once, as it is, and the reply is handed on.
  assert.deepEqual(await send([says(200, { success: true, order: { id: "o1" } })], "PUT", "/api/orders/o1", { status: "Shipped" }), { ok: true, status: 200, body: { success: true, order: { id: "o1" } } });
  assert.deepEqual(asked, [{ at: "/api/orders/o1", method: "PUT", type: "application/json", body: '{"status":"Shipped"}', limited: true }], "a save is sent once, and doesn't wait for ever");

  // Refused: the server has spoken. It isn't asked again, and nothing goes round it.
  for (const status of [400, 401, 409, 500]) {
    const refused = await send([says(status, { error: "No." }), says(200, { success: true })], "PUT", "/api/orders/o1", {});
    assert.deepEqual([refused.ok, refused.status, asked.length], [false, status, 1], `a save refused with ${status} isn't sent again`);
  }

  // No answer: a phone that just changed networks gets a second chance. Each save names its record, so twice is the same as once.
  assert.deepEqual(await send([offline, says(200, { success: true })], "POST", "/api/orders", { id: "o9" }), { ok: true, status: 200, body: { success: true } });
  assert.deepEqual(asked.map((each) => each.body), ['{"id":"o9"}', '{"id":"o9"}'], "the very same save is sent again");
  assert.deepEqual(await send([offline], "DELETE", "/api/materials/m1"), { ok: false, status: 0, body: null }, "without a connection it is not saved, and nothing is thrown");
  assert.deepEqual([asked.length, asked[0].body], [2, undefined], "two tries are enough, and a delete sends nothing along");

  // An older browser without a time limit still saves.
  const limit = AbortSignal.timeout;
  (AbortSignal as any).timeout = undefined;
  assert.equal((await send([says(200, { success: true })], "PUT", "/api/orders/o1", {})).ok, true);
  AbortSignal.timeout = limit;
}

/** Each thing in the admin is saved in one way: through the studio's server, whose answer the page gets back. */
async function oneWayChecks() {
  const kept = { getItem: () => null, setItem() {}, removeItem() {} };
  let rereads = 0;
  Object.assign(globalThis, {
    localStorage: kept,
    sessionStorage: kept,
    window: { addEventListener() {}, removeEventListener() {}, dispatchEvent: () => { rereads += 1; return true; } }
  });
  const studio = await import("../src/lib/firebase");

  const saves: Array<[() => Promise<any>, string, unknown?]> = [
    [() => studio.addFirestoreOrder({ id: "o1", customerName: "Ana" }), "POST /api/orders", { id: "o1", customerName: "Ana" }],
    [() => studio.updateFirestoreOrder("o/1", { status: "Shipped" }), "PUT /api/orders/o%2F1", { status: "Shipped" }],
    [() => studio.deleteFirestoreOrder("o/1", true), "DELETE /api/orders/o%2F1?restoreInventory=true"],
    [() => studio.deleteFirestoreOrder("o1", false), "DELETE /api/orders/o1?restoreInventory=false"],
    [() => studio.addFirestoreMaterial({ id: "m1", name: "Navy" }), "POST /api/db/sync", { collection: "materials", id: "m1", data: { id: "m1", name: "Navy" } }],
    [() => studio.updateFirestoreMaterial("m/1", { stock: 2 }), "PUT /api/materials/m%2F1", { stock: 2 }],
    [() => studio.deleteFirestoreMaterial("m/1"), "DELETE /api/materials/m%2F1"],
    [() => studio.donateFirestoreBag({ id: "d1", itemId: "m1", quantity: 1 }), "POST /api/donate-ready-made", { id: "d1", itemId: "m1", quantity: 1 }],
    [() => studio.undoFirestoreDonation("m/1"), "POST /api/ready-made/m%2F1/undo-donation"],
    [() => studio.addFirestoreBookkeepingRecord({ id: "b1", amount: 12 }), "POST /api/bookkeeping", { id: "b1", amount: 12 }],
    [() => studio.updateFirestoreBookkeepingRecord("b/1", { amount: 14 }), "PUT /api/bookkeeping/b%2F1", { amount: 14 }],
    [() => studio.deleteFirestoreBookkeepingRecord("b/1"), "DELETE /api/bookkeeping/b%2F1"],
    [() => studio.clearAllFirestoreExpenses(), "POST /api/expenses/clear-all"],
    [() => studio.addFirestoreRecipe({ id: "r1", name: "Chelsea" }), "POST /api/db/sync", { collection: "recipes", id: "r1", data: { id: "r1", name: "Chelsea" } }],
    [() => studio.updateFirestoreRecipe("r/1", { name: "Chelsea" }), "PUT /api/recipes/r%2F1", { name: "Chelsea" }],
    [() => studio.deleteFirestoreRecipe("r/1"), "DELETE /api/recipes/r%2F1"],
    [() => studio.addFirestoreMarket({ id: "k1", name: "Bishop Arts" }), "POST /api/markets", { id: "k1", name: "Bishop Arts" }],
    [() => studio.updateFirestoreMarket("k/1", { notes: "" }), "PUT /api/markets/k%2F1", { notes: "" }],
    [() => studio.deleteFirestoreMarket("k/1"), "DELETE /api/markets/k%2F1"]
  ];
  const offline = new TypeError("Failed to fetch");
  const GONE = { error: "This isn't in the studio any more." };
  for (const [save, address, body] of saves) {
    let asked: Array<[string, unknown]> = [];
    let answer: () => Response = () => new Response(JSON.stringify({ success: true, extra: 1 }), { status: 200 });
    globalThis.fetch = async (at, request) => {
      asked.push([`${request?.method} ${at}`, request?.body ? JSON.parse(String(request.body)) : undefined]);
      return answer();
    };
    rereads = 0;
    assert.deepEqual(await save(), { ok: true, status: 200, body: { success: true, extra: 1 } }, `${address}: the page gets the server's answer`);
    assert.deepEqual([asked, rereads], [[[address, body]], 1], `${address}: sent once, as it is, and the lists on the page read themselves again`);

    asked = [];
    answer = () => new Response(JSON.stringify(GONE), { status: 409 });
    assert.deepEqual([await save(), asked.length], [{ ok: false, status: 409, body: GONE }, 1], `${address}: a refusal is final, and comes with the server's reason`);

    asked = [];
    answer = () => { throw offline; };
    assert.deepEqual([(await save()).ok, asked], [false, [[address, body], [address, body]]], `${address}: without a connection it is not saved, and the second try is the same save`);
  }
}

/** No page writes to the shop's records by itself: that hangs without a connection, and nobody checks it. */
function nobodyElseChecks() {
  const files = (readdirSync("src", { recursive: true }) as string[]).filter((file) => /\.tsx?$/.test(file));
  assert.ok(files.length > 100, "the pages' files are found");
  const writers = files.filter((file) => /\b(updateDoc|setDoc|addDoc|deleteDoc|writeBatch|runTransaction)\b/.test(readFileSync(`src/${file}`, "utf8")));
  assert.deepEqual(writers, [], "every save goes through the studio's server");
  assert.deepEqual(readFileSync("index.html", "utf8").match(/\/api\/[\w./-]+/g), ["/api/config/version.js"], "the bare page saves nothing: a list that a device kept from an earlier day never goes back to the shop");
}

async function main() {
  await sendSaveChecks();
  await oneWayChecks();
  nobodyElseChecks();
  await changeQueueChecks();

  // Reading the server's reply to a save. Only a clear yes counts: the request arrived, the server
  // answered with a success status, and its reply is readable and does not say "success: false".
  const reply = (ok: boolean, body: unknown) => Promise.resolve({ ok, json: async () => { if (body instanceof Error) throw body; return body; } });
  assert.equal(typeof readAnswer, "function", "readAnswer reads the server's reply to a save");
  assert.deepEqual(await readAnswer(reply(true, { success: true, data: { id: "a" } })), { ok: true, body: { success: true, data: { id: "a" } } }, "a yes is a yes, and the reply is handed on");
  assert.deepEqual(await readAnswer(reply(true, { data: { id: "a" } })), { ok: true, body: { data: { id: "a" } } }, "a reply that does not mention success, on a success status, is a yes");
  assert.equal((await readAnswer(reply(true, { success: false, error: "nope" }))).ok, false, "a reply that says success: false is a no, whatever the status");
  assert.deepEqual(await readAnswer(reply(false, { error: "Could not load the default credentials" })), { ok: false, body: { error: "Could not load the default credentials" } }, "a failure status is a no; the reply is handed on for the log");
  assert.deepEqual(await readAnswer(reply(true, new Error("Unexpected token <"))), { ok: false, body: null }, "a reply that cannot be read is not a yes");
  assert.deepEqual(await readAnswer(reply(true, null)), { ok: false, body: null }, "an empty reply is not a yes");
  assert.deepEqual(await readAnswer(Promise.reject(new Error("Failed to fetch"))), { ok: false, body: null }, "a request that never arrived is a no, and nothing is thrown");

  // The same reading, with the reply's status number, for screens that pass on the shop's own sentence
  // about a mistake in what was typed.
  const numbered = (status: number, body: unknown) => Promise.resolve({ ok: status >= 200 && status < 300, status, json: async () => body });
  assert.equal(typeof readReply, "function", "readReply reads the server's reply and its status number");
  assert.deepEqual(await readReply(numbered(200, { success: true, data: { code: "SPRING15" } })), { ok: true, status: 200, body: { success: true, data: { code: "SPRING15" } } }, "a yes keeps its status number");
  assert.deepEqual(await readReply(numbered(409, { success: false, error: "That code already exists. Pick another." })), { ok: false, status: 409, body: { success: false, error: "That code already exists. Pick another." } }, "a refusal keeps its status number and its reply");
  assert.deepEqual(await readReply(Promise.reject(new Error("Failed to fetch"))), { ok: false, status: 0, body: null }, "a request that never arrived has no status number, and nothing is thrown");
  assert.deepEqual(await readReply(reply(true, { success: true })), { ok: true, status: 0, body: { success: true } }, "a reply without a status number still reads");

  // What the owner is told when a save was refused. A mistake in what was typed comes back with the
  // shop's own plain sentence (status 400 or 409) and is passed on. Anything else is the server's own
  // fault, described in words that were not written for the owner, so the screen's sentence is used.
  const OTHERWISE = "The code wasn't saved. Check your connection and try again.";
  assert.equal(typeof whyNotSaved, "function", "whyNotSaved picks the sentence to show after a refused save");
  assert.equal(whyNotSaved({ status: 409, body: { success: false, error: "That code already exists. Pick another." } }, OTHERWISE), "That code already exists. Pick another.", "a code that is already taken is said in the shop's own words");
  assert.equal(whyNotSaved({ status: 400, body: { error: "Enter how much it takes off." } }, OTHERWISE), "Enter how much it takes off.", "a mistake in the form is said in the shop's own words");
  assert.equal(whyNotSaved({ status: 500, body: { success: false, error: "FirebaseError: 14 UNAVAILABLE: deadline exceeded" } }, OTHERWISE), OTHERWISE, "the server's own fault is never shown as it is");
  assert.equal(whyNotSaved({ status: 401, body: { error: "Unauthorized" } }, OTHERWISE), OTHERWISE, "other refusals get the screen's sentence");
  assert.equal(whyNotSaved({ status: 0, body: null }, OTHERWISE), OTHERWISE, "a request that never arrived gets the screen's sentence");
  assert.equal(whyNotSaved({ status: 400, body: { error: "   " } }, OTHERWISE), OTHERWISE, "an empty sentence is not passed on");
  assert.equal(whyNotSaved({ status: 400, body: {} }, OTHERWISE), OTHERWISE, "a refusal without a sentence gets the screen's sentence");
  assert.equal(whyNotSaved({ status: 400, body: { error: { code: 7 } } }, OTHERWISE), OTHERWISE, "a reason that is not a sentence is not shown");
  for (const status of [404, 502]) {
    assert.equal(whyNotSaved({ status, body: { error: "Not found" } }, OTHERWISE), OTHERWISE, `a save refused with ${status} gets the screen's sentence`);
  }

  // What the owner is told when an email to a customer did not go out. On those addresses the shop has a
  // plain sentence for everything the owner can act on: something to put right first (400 or 409), an
  // order or code that is gone (404), and its own email account refusing (502).
  const NOT_SENT = "The email wasn't sent. Check your connection and try again.";
  assert.equal(typeof whyNotSent, "function", "whyNotSent picks the sentence to show after an email that did not go out");
  for (const [status, said] of [
    [400, "This code is paused. Turn it on before emailing it."],
    [404, "That code doesn't exist any more."],
    [409, "That code already exists. Pick another."],
    [502, "The email didn't send. Try again in a few minutes."],
  ] as const) {
    assert.equal(whyNotSent({ status, body: { success: false, error: said } }, NOT_SENT), said, `the shop's own reason (status ${status}) is passed on`);
  }
  assert.equal(whyNotSent({ status: 500, body: { error: "FirebaseError: 14 UNAVAILABLE: deadline exceeded" } }, NOT_SENT), NOT_SENT, "the server's own fault is never shown as it is");
  assert.equal(whyNotSent({ status: 0, body: null }, NOT_SENT), NOT_SENT, "a request that never arrived gets the screen's sentence");
  assert.equal(whyNotSent({ status: 502, body: null }, NOT_SENT), NOT_SENT, "a 502 from in front of the shop carries no sentence of the shop's");

  // A customer reads "you're on the list" only when the studio has their email, and otherwise why not.
  const sent: any[] = [];
  const join = async (answer: () => Promise<Response>) => {
    globalThis.fetch = async (at, request) => {
      sent.push([at, request?.method, JSON.parse(String(request?.body))]);
      return answer();
    };
    return joinWaitlist({ variationName: "Beige (Chelsea)", customerEmail: "ana@example.com", stepId: "colour", optionId: "beige" }).then(() => "on the list", (err) => err.message);
  };
  const says = (status: number, body: unknown) => () => Promise.resolve(new Response(JSON.stringify(body), { status }));
  const LATER = "Could not join waitlist. Please try again.";
  assert.equal(await join(says(200, { success: true, data: { id: "w1" } })), "on the list");
  assert.deepEqual(sent, [["/api/waitlists", "POST", { variationName: "Beige (Chelsea)", customerEmail: "ana@example.com", stepId: "colour", optionId: "beige" }]]);
  assert.equal(await join(says(400, { error: "Please check the email address." })), "Please check the email address.");
  assert.equal(await join(says(500, { error: "14 UNAVAILABLE" })), LATER, "not saved, so not on the list");
  assert.equal(await join(() => Promise.reject(new TypeError("Failed to fetch"))), LATER, "no connection, so not on the list");

  // The line shown when nothing was saved says what to do, without code words.
  assert.match(NOT_SAVED, /wasn't saved/);
  assert.match(NOT_SAVED, /try again/);
  assert.doesNotMatch(NOT_SAVED, /sync|server|firestore|error/i);

  console.log("studio save checks passed");
}

await main();

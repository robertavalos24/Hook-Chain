/**
 * A change in the admin is saved in more than one way (each keeps a different copy up to date).
 * The page may only say "saved" when at least one of them worked.
 *
 * Run: npm run test:studio-save
 */
import assert from "node:assert/strict";
import { NOT_SAVED, createChangeQueue, readAnswer, readReply, savedAnyWay, whyNotSaved, whyNotSent } from "../src/lib/studioSave";
import { joinWaitlist } from "../src/lib/waitlist";

const calls: string[] = [];
const way = (name: string, result: unknown) => async () => {
  calls.push(name);
  if (result instanceof Error) throw result;
  return result;
};
const run = async (...ways: Array<() => Promise<unknown>>) => {
  calls.length = 0;
  return savedAnyWay(...ways);
};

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

async function main() {
  // Saved when every way worked, and every way was tried.
  assert.equal(await run(way("a", true), way("b", true)), true);
  assert.deepEqual(calls, ["a", "b"], "each way keeps its own copy up to date, so all of them run");

  // Saved when only one worked, whichever one.
  assert.equal(await run(way("a", false), way("b", true)), true, "the second way saved it");
  assert.deepEqual(calls, ["a", "b"]);
  assert.equal(await run(way("a", true), way("b", false)), true, "the first way saved it");
  assert.deepEqual(calls, ["a", "b"], "the second way still runs after the first worked");

  // Not saved when none worked.
  assert.equal(await run(way("a", false), way("b", false)), false, "nothing reached the shop's records");
  assert.equal(await run(), false, "no way to save means not saved");

  // A way that breaks counts as one that did not work, and does not stop the next one.
  assert.equal(await run(way("a", new Error("offline")), way("b", true)), true);
  assert.deepEqual(calls, ["a", "b"]);
  assert.equal(await run(way("a", new Error("offline")), way("b", new Error("offline"))), false);

  // Only a clear yes counts. A reply that says nothing about the result is not a save.
  for (const unclear of [undefined, null, "ok", 1, {}, { ok: true }]) {
    assert.equal(await run(way("a", unclear)), false, `an unclear answer (${JSON.stringify(unclear)}) was taken as saved`);
  }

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

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

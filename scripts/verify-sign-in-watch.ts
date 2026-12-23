/**
 * Checks when an open admin page asks the shop whether the owner is still signed in, and what it
 * makes of the answer. A sign-in lasts half a day. After that the shop refuses every change, so the
 * page has to say so instead of leaving "check your connection" as the only advice.
 * Run: npm run test:sign-in-watch
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { signInCheckDue, signInRanOut } from "../src/lib/signInWatch";

const MINUTE = 60 * 1000;
const asked = Date.parse("2026-12-22T15:00:00Z");

// A page that is left open asks now and then, not all the time.
assert.equal(signInCheckDue(asked, asked + 1 * MINUTE, false), false, "asked a minute ago: not yet");
assert.equal(signInCheckDue(asked, asked + 9 * MINUTE, false), false, "asked nine minutes ago: not yet");
assert.equal(signInCheckDue(asked, asked + 10 * MINUTE, false), true, "ten minutes on, it asks again");
assert.equal(signInCheckDue(asked, asked + 14 * 60 * MINUTE, false), true, "a computer that slept all night asks as soon as it wakes");

// Coming back to the page asks straight away, but switching back and forth does not ask every time.
assert.equal(signInCheckDue(asked, asked + 20 * 1000, true), false, "back after a few seconds: not yet");
assert.equal(signInCheckDue(asked, asked + 1 * MINUTE, true), true, "back after a minute: it asks");

// Only a clear "you are not signed in" says the sign-in ran out, and only a clear yes takes that back.
assert.equal(signInRanOut(401, false), true, "the shop said the sign-in is over");
assert.equal(signInRanOut(200, true), false, "signed in again (or the shop was mistaken): the notice goes");
assert.equal(signInRanOut(200, false), false, "still signed in");
for (const status of [0, 429, 500, 502, 503]) {
  assert.equal(signInRanOut(status, false), false, `no clear answer (${status}) is not taken for a sign-in that ran out`);
  assert.equal(signInRanOut(status, true), true, `no clear answer (${status}) does not take the notice away`);
}

// The notice names how long a sign-in lasts. That has to be what the shop really does.
const shopHours = readFileSync("server.ts", "utf8").match(/const expiresAt = now \+ (\d+) \* 60 \* 60 \* 1000;[\s\S]{0,80}adminSessions\.set/)?.[1];
const saidHours = readFileSync("src/components/SignInRanOutNotice.tsx", "utf8").match(/locks itself after (\d+) hours/)?.[1];
assert.ok(shopHours, "server.ts no longer sets a sign-in's length where this looks for it");
assert.equal(saidHours, shopHours, "the notice names a different number of hours than a sign-in lasts");

console.log("sign-in watch checks passed");

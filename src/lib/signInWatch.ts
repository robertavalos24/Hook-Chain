/**
 * Whether the owner is still signed in to the admin.
 *
 * A sign-in lasts half a day. After that the shop refuses every change until the PIN is entered
 * again, and a page that was left open has no way of knowing. So an open page asks now and then.
 * These are the rules for when it asks and what it makes of the answer.
 */

/** A page left open asks this often. */
const ASK_EVERY_MS = 10 * 60 * 1000;
/** Coming back to the page asks straight away, unless it asked this recently. */
const ASK_ON_RETURN_MS = 60 * 1000;

export function signInCheckDue(lastAsked: number, now: number, justCameBack: boolean): boolean {
  return now - lastAsked >= (justCameBack ? ASK_ON_RETURN_MS : ASK_EVERY_MS);
}

/**
 * Whether to say that the sign-in has run out, given the shop's answer and what the page says now.
 * Only a clear "not signed in" (401) says so, and only a clear yes takes it back. No connection, or
 * trouble at the shop, changes nothing.
 */
export function signInRanOut(status: number, saysSoNow: boolean): boolean {
  if (status === 401) return true;
  if (status >= 200 && status < 300) return false;
  return saysSoNow;
}

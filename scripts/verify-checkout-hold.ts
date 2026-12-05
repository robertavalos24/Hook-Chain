/**
 * Checkout holds are a separate field from stock and status.
 * A hold must expire on its own and must not look like a sale.
 */
import {
  CHECKOUT_HOLD_MS,
  checkoutHoldExpiryIso,
  isCheckoutHoldActive,
  isCheckoutHoldExpired,
  readCheckoutHold
} from "../src/lib/checkoutHold.ts";

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

const now = Date.parse("2026-12-05T18:00:00.000Z");
const bag = {
  id: "piece-1",
  name: "Sam Clutch — Ink",
  stock: 1,
  Current_Stock: 1,
  status: "Available",
  checkoutHold: {
    active: true,
    sessionId: "hold_test",
    expiresAt: new Date(now + CHECKOUT_HOLD_MS).toISOString(),
    createdAt: new Date(now).toISOString(),
    source: "card_checkout"
  }
};

assert(readCheckoutHold(bag)?.sessionId === "hold_test", "active hold should be readable");
assert(isCheckoutHoldActive(bag, now), "a fresh hold should block a second checkout");
assert(!isCheckoutHoldExpired(bag, now), "a fresh hold should not be treated as expired");
assert(bag.stock === 1 && bag.status === "Available", "reading a hold must leave stock and status untouched");

const expired = {
  ...bag,
  checkoutHold: {
    ...bag.checkoutHold,
    expiresAt: new Date(now - 1000).toISOString()
  }
};
assert(!isCheckoutHoldActive(expired, now), "an expired hold should open the piece again");
assert(isCheckoutHoldExpired(expired, now), "an expired hold should be releasable");
assert(expired.stock === 1, "expiry must not zero inventory");

assert(readCheckoutHold({ stock: 1 }) === null, "a bag without a hold stays available to reserve");
assert(!isCheckoutHoldActive({ checkoutHold: { active: false, sessionId: "x", expiresAt: bag.checkoutHold.expiresAt } }, now), "an inactive hold should not block checkout");

const expiry = Date.parse(checkoutHoldExpiryIso(now));
assert(expiry - now === CHECKOUT_HOLD_MS, "hold expiry should match the payment window");

console.log("checkout hold checks passed");

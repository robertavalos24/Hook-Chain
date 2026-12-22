/**
 * Checks discount code rules. Run: npm run test:discounts
 */
import assert from "assert";
import { cleanDiscountInput, evaluateDiscount, normalizeDiscountCode, discountLabel, type DiscountCode } from "../src/lib/discounts";

assert.strictEqual(normalizeDiscountCode(" thank you-10 "), "THANKYOU-10");
assert.ok("error" in cleanDiscountInput({ code: "ab", type: "percent", value: 10 }), "too short is refused");
assert.ok("error" in cleanDiscountInput({ code: "BIG", type: "percent", value: 120 }), "over 100% is refused");
assert.ok("error" in cleanDiscountInput({ code: "ZERO", type: "amount", value: 0 }), "nothing off is refused");

const pct = cleanDiscountInput({ code: "thanks15", type: "percent", value: 15, appliesTo: "all" }) as DiscountCode;
const flat = cleanDiscountInput({ code: "TEN", type: "amount", value: 10, appliesTo: "ready", minSubtotal: 50 }) as DiscountCode;
assert.strictEqual(pct.code, "THANKS15");
assert.strictEqual(discountLabel(pct), "15% off");
assert.strictEqual(discountLabel(flat), "$10 off");

const today = "2026-12-20";
assert.deepStrictEqual(evaluateDiscount(pct, { kind: "custom", subtotal: 110, today }).amountOff, 16.5);
assert.strictEqual(evaluateDiscount(flat, { kind: "ready", subtotal: 80, today }).amountOff, 10);
assert.strictEqual(evaluateDiscount(flat, { kind: "custom", subtotal: 80, today }).ok, false, "ready-made only");
assert.strictEqual(evaluateDiscount(flat, { kind: "ready", subtotal: 40, today }).ok, false, "minimum not met");
assert.strictEqual(evaluateDiscount({ ...flat, value: 500 }, { kind: "ready", subtotal: 80, today }).amountOff, 80, "never below $0");
assert.strictEqual(evaluateDiscount({ ...pct, active: false }, { kind: "ready", subtotal: 80, today }).ok, false, "inactive");
assert.strictEqual(evaluateDiscount({ ...pct, expiresOn: "2026-12-19" }, { kind: "ready", subtotal: 80, today }).ok, false, "expired");
assert.strictEqual(evaluateDiscount({ ...pct, expiresOn: "2026-12-20" }, { kind: "ready", subtotal: 80, today }).ok, true, "works on its last day");
assert.strictEqual(evaluateDiscount({ ...pct, maxUses: 3, uses: 3 }, { kind: "ready", subtotal: 80, today }).ok, false, "used up");
assert.strictEqual(evaluateDiscount(null, { kind: "ready", subtotal: 80, today }).ok, false, "unknown code");

// A code made for one customer: only their email, once unless a number is set.
const theirs = cleanDiscountInput({ code: "FORSAM", type: "percent", value: 10, customerEmail: " Sam@Example.com " }) as DiscountCode;
assert.strictEqual(theirs.customerEmail, "sam@example.com");
assert.strictEqual(theirs.maxUses, 1, "works once by default");
assert.strictEqual((cleanDiscountInput({ ...theirs, maxUses: "3" }) as DiscountCode).maxUses, 3, "the studio can allow more");
assert.strictEqual(pct.maxUses, 0, "codes for everyone still have no limit by default");
for (const bad of ["sam", "sam@example", "sam@example.com, alex@example.com", "x,sam@example.com", "Sam <sam@example.com>"]) {
  assert.ok("error" in cleanDiscountInput({ ...theirs, customerEmail: bad }), `refused: ${bad}`);
}
const at = (customerEmail?: string) => ({ kind: "ready" as const, subtotal: 80, today, customerEmail });
assert.strictEqual(evaluateDiscount(theirs, at("SAM@example.com ")).amountOff, 8, "capitals and spaces don't matter");
const stranger = evaluateDiscount(theirs, at("alex@example.com"));
assert.strictEqual(stranger.ok, false, "someone else can't use it");
assert.strictEqual(stranger.amountOff, 0);
assert.ok(!String(stranger.reason).includes("sam"), "doesn't reveal whose code it is");
const noEmail = evaluateDiscount(theirs, at());
assert.ok(!noEmail.ok && noEmail.needsEmail, "asks for the email first");
assert.strictEqual(evaluateDiscount({ ...theirs, uses: 1 }, at("sam@example.com")).ok, false, "used once already");
assert.strictEqual(evaluateDiscount(pct, at()).ok, true, "codes for everyone need no email");

console.log("discount checks passed");

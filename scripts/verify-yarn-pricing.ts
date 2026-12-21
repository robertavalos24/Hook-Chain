/** The colour list, the builder and the checkout total share one yarn price rule. */
import assert from 'node:assert/strict';
import { isExtraCostYarn, yarnSurchargeFor } from '../src/lib/yarnPricing';

// Beige is always included, even with an extra cost saved on the material (the bug: shown free, charged $20).
assert.equal(yarnSurchargeFor({ name: 'Beige', retailSurcharge: 20 }), 0);
assert.equal(yarnSurchargeFor({ name: 'Beige', surcharge: 20, isPremium: true }), 0);
assert.equal(isExtraCostYarn({ name: 'Beige', surcharge: 20, isPremium: true }), false);

// Every saved field counts the same way, wherever the price is worked out.
assert.equal(yarnSurchargeFor({ name: 'Black', surcharge: 20 }), 20);
assert.equal(yarnSurchargeFor({ name: 'Black', retailSurcharge: 20 }), 20);
assert.equal(yarnSurchargeFor({ name: 'Sequin Red', premiumSurcharge: 40 }), 40);
assert.equal(isExtraCostYarn({ name: 'Black', surcharge: 20 }), true);

// Included colours and bad values cost nothing.
assert.equal(yarnSurchargeFor({ name: 'Turmeric', surcharge: 0 }), 0);
assert.equal(yarnSurchargeFor({ name: 'Red', surcharge: 'abc' }), 0);
assert.equal(yarnSurchargeFor({ name: 'Red', surcharge: -5 }), 0);
assert.equal(yarnSurchargeFor(null), 0);
assert.equal(isExtraCostYarn({ name: 'Turmeric' }), false);

console.log('yarn pricing: ok');

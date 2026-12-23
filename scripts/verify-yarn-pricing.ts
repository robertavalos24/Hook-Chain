/** The colour list, the builder and the checkout total share one yarn price rule. */
import assert from 'node:assert/strict';
import { isExtraCostYarn, savedSurcharge, surchargeFields, yarnSurchargeFor } from '../src/lib/yarnPricing';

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

// The admin's forms show the extra charge the way the shop reads it (the box showed $0 for a yarn the shop charged $20 for).
assert.equal(savedSurcharge({ surcharge: 20 }), 20);
assert.equal(savedSurcharge({ surcharge: 20, retailSurcharge: 15 }), 20, 'the field the shop reads first wins');
assert.equal(savedSurcharge({ retailSurcharge: 15 }), 15);
assert.equal(savedSurcharge({ premiumSurcharge: 40 }), 40);
assert.equal(savedSurcharge({ name: 'Beige', surcharge: 20 }), 20, 'what is saved, before the rule that Beige is always included');
assert.equal(savedSurcharge({ surcharge: 12.345 }), 12.35, 'to the cent, as the shop charges it');
assert.equal(savedSurcharge({}), 0);
assert.equal(savedSurcharge(null), 0);
assert.equal(savedSurcharge({ surcharge: 'abc' }), 0);
assert.equal(savedSurcharge({ surcharge: -5 }), 0);

// The forms save the charge in every field it has been kept in, so the shop reads the new number.
assert.deepEqual(surchargeFields(25), { surcharge: 25, retailSurcharge: 25, premiumSurcharge: 25 });
assert.deepEqual(surchargeFields('12.345'), { surcharge: 12.35, retailSurcharge: 12.35, premiumSurcharge: 12.35 });
for (const nothing of ['', undefined, null, 'abc', -3, 0]) {
  assert.deepEqual(surchargeFields(nothing), { surcharge: 0, retailSurcharge: 0, premiumSurcharge: 0 });
}
for (const old of [{ surcharge: 20 }, { retailSurcharge: 20 }, { premiumSurcharge: 20 }, { surcharge: 20, retailSurcharge: 15 }]) {
  assert.equal(yarnSurchargeFor({ name: 'Gray', ...old, ...surchargeFields(25) }), 25, 'a changed charge is the charge customers pay');
  assert.equal(yarnSurchargeFor({ name: 'Gray', ...old, ...surchargeFields(0) }), 0, 'a charge taken off is off');
}

console.log('yarn pricing: ok');

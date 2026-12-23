/**
 * What a bag costs to make in a given yarn, and what is left of its price.
 *
 * The supplies screen used to work this out with a fixed $140 price for a Chelsea, while the shop
 * sells the Chelsea for $80, so the profit it showed was too high. These checks hold the rule that
 * replaced it: the price comes from the shop's own bag styles, and no profit is shown without one.
 *
 * Run with: npm run test:yarn-bag-cost
 */
import assert from "node:assert/strict";
import { stylePrice, yarnBagCosts } from "../src/lib/yarnBagCost";
import { shortDollars } from "../src/lib/money";

const styles = [
  { name: "Sam Clutch", retailPrice: 80 },
  { name: "The Chelsea", retailPrice: "80" },
  { name: "Chelsea Mini", retailPrice: 60 },
  { name: "Chelsea Double", retailPrice: 180 },
];
const near = (actual: number | null, expected: number, what: string) =>
  assert.ok(actual !== null && Math.abs(actual - expected) < 0.005, `${what}: ${actual} is not ${expected}`);

// A style's price is the shop's own, found by its name.
assert.equal(stylePrice(styles, "Sam Clutch"), 80);
assert.equal(stylePrice(styles, "Chelsea"), 80, '"The Chelsea" is the Chelsea, and a price saved as text counts');
assert.equal(stylePrice(styles, "chelsea mini"), 60, "capitals do not matter");
assert.equal(stylePrice(styles, "Ella B"), null, "a style the shop's list does not have has no price");
assert.equal(stylePrice([{ name: "Chelsea", retailPrice: 0 }], "Chelsea"), null, "a price of $0 is not a price");
assert.equal(stylePrice([{ name: "Chelsea" }], "Chelsea"), null);
assert.equal(stylePrice([], "Chelsea"), null);
assert.equal(stylePrice(undefined, "Chelsea"), null);
assert.equal(stylePrice([null, { name: "Chelsea Mini", retailPrice: 60 }], "Chelsea"), null, "a Chelsea Mini is not a Chelsea");

// A $7.50 yarn with nothing added to the price.
const [sam, chelsea] = yarnBagCosts(7.5, 0, styles);
assert.equal(sam.shape, "Sam Clutch");
assert.equal(sam.skeins, 1.8);
near(sam.yarn, 13.5, "a Sam Clutch's yarn");
near(sam.hardware, 5.41, "a Sam Clutch's hardware");
near(sam.cost, 18.91, "a Sam Clutch's cost to make");
assert.equal(sam.price, 80);
near(sam.profit, 61.09, "a Sam Clutch's profit");
near(sam.margin, 76.3625, "a Sam Clutch's profit margin");

assert.equal(chelsea.shape, "Chelsea");
assert.equal(chelsea.skeins, 2.8);
near(chelsea.yarn, 21, "a Chelsea's yarn");
near(chelsea.cost, 29.5, "a Chelsea's cost to make");
assert.equal(chelsea.price, 80, "a Chelsea is priced from the shop's list, not at $140");
near(chelsea.profit, 50.5, "a Chelsea's profit");
near(chelsea.margin, 63.125, "a Chelsea's profit margin");

// What the yarn adds to the price is added to the bag's price.
const [samExtra, chelseaExtra] = yarnBagCosts(9, 20, styles);
assert.equal(samExtra.price, 100);
assert.equal(chelseaExtra.price, 100);
near(samExtra.cost, 1.8 * 9 + 5.41, "the cost follows the yarn's cost");
near(chelseaExtra.profit, 100 - (2.8 * 9 + 8.5), "the profit follows the price");

// No price in the shop's list: the cost is still shown, a profit is not made up.
const [, noPrice] = yarnBagCosts(7.5, 0, [{ name: "Sam Clutch", retailPrice: 80 }]);
near(noPrice.cost, 29.5, "the cost needs no price");
assert.equal(noPrice.price, null);
assert.equal(noPrice.profit, null);
assert.equal(noPrice.margin, null);
for (const bag of yarnBagCosts(7.5, 0, [])) {
  assert.equal(bag.price, null, "nothing is assumed when the list is empty");
  assert.equal(bag.margin, null);
}

// Boxes that are empty or hold text count as $0.
const [blank] = yarnBagCosts("", undefined, styles);
near(blank.yarn, 0, "no yarn cost typed yet");
near(blank.cost, 5.41, "only the hardware");
assert.equal(blank.price, 80);
const [typed] = yarnBagCosts("7.50", "20", styles);
near(typed.yarn, 13.5, "a cost typed as text counts");
assert.equal(typed.price, 100);
const [nonsense] = yarnBagCosts("abc", -5, styles);
near(nonsense.yarn, 0, "nonsense counts as $0");
assert.equal(nonsense.price, 80, "a negative extra charge is not taken off the price");

// A price is shown the way the shop writes it: no cents unless it has some.
assert.equal(shortDollars(80), "$80");
assert.equal(shortDollars(100), "$100");
assert.equal(shortDollars(85.5), "$85.50");
assert.equal(shortDollars(61.09), "$61.09");
assert.equal(shortDollars(-3), "-$3", "a loss keeps its minus sign in front");
assert.equal(shortDollars(-3.5), "-$3.50");

console.log("yarn bag cost checks passed");

/**
 * The Prices page: one save changes the base prices, the yarn and the options, and then the shop's list, the checkout
 * and "Quote a price" all say the same. Nothing else about a style, a yarn or a step changes.
 * Goes through the built server with a database and a Square of its own. Run after `npm run build`:
 * npm run test:price-list
 */
import assert from "node:assert";
import { calculatePriceBuilderBreakdown, normalizePriceBuilderConfig } from "../src/lib/priceBuilder";
import { priceProblem, typedPrice } from "../src/lib/priceList";
import { startStudioServer } from "./studioServer";

const { ask, askAsCustomer, tell, saved, stop } = await startStudioServer(Number(process.env.PRICE_LIST_PORT || 3986), { SQUARE_ACCESS_TOKEN: "made-up", SQUARE_LOCATION_ID: "made-up" });

const LIVE = { category: "Bags", imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1/bag.jpg", isProductionReady: true, isDraft: false, isHidden: false, status: "Live" };
const size = (name: string, retailPrice?: number, isDefault = false) => ({ id: `var_${name}`, name, ...(retailPrice !== undefined && { retailPrice }), isDefault, skeins: 2 });
const SAM = "rec-sam-clutch-master";
const CHELSEA = "r1787629928760";
const SHOP: Record<string, any> = {
  // Customers know these two by other prices than the ones typed here: 80 each, 180 for the Double and 60 for the Mini
  [`recipes/${SAM}`]: { ...LIVE, name: "Sam Clutch", retailPrice: 95, yarnVariants: [size("Pouch (No Handle)", 85), size("Top Handles", 90), size("Standard", 95, true)] },
  [`recipes/${CHELSEA}`]: { ...LIVE, name: "The Chelsea", retailPrice: 140, description: "Roomy.", yarnVariants: [size("Chelsea", 140, true), size("Chelsea Double", 200), size("The Chelsea Mini", 75)] },
  "recipes/gold": { ...LIVE, name: "Gold Tote", retailPrice: 120, yarnVariants: [size("Small", 100, true), size("Large")] },
  "recipes/older": { ...LIVE, name: "Double Pouch", retailPrice: 65, yarnVariants: [], variants: [size("Regular", 66)] },
  "recipes/inside": { ...LIVE, id: "r5", name: "Bucket Bag", retailPrice: 70 },
  "recipes/draft": { ...LIVE, name: "Evening Clutch", isProductionReady: false, isDraft: true, status: "Draft" },
  "recipes/strap": { ...LIVE, name: "Braided Handle", retailPrice: 15 },
  "materials/beige": { name: "Beige", category: "Yarn", surcharge: 20 },
  "materials/sequin": { name: "Sequin Red", category: "Yarn", retailSurcharge: 40, stock: 3 },
  "materials/frame": { name: "Purse frame", category: "Hardware", surcharge: 30 },
  "commissionSteps/handle": { title: "Handle", order: 1, options: [{ id: "cord", name: "I Cord", surcharge: 0 }, { id: "braid", name: "Braided Handle", surcharge: 10, imageUrl: "https://x.test/b.jpg" }] },
  "commissionSteps/accents": { title: "Accents", order: 0, selectionType: "multi", targetBags: ["Chelsea"], options: [{ id: "fringe", name: "Fringe", surcharge: 20, isActive: false }, { name: "Sequins", surcharge: "40" }] },
  "settings/general": { depositPercent: 50, laborRate: 0 },
  "settings/priceBuilder": {
    bagStyles: [{ id: "style_chelsea", name: "Chelsea", basePrice: 95, estimatedHours: 5 }, { id: "mine", name: "Pet Bed", basePrice: 45, estimatedHours: 2 }],
    addOns: [{ id: "addon_braid", name: "braided handle", price: 15, type: "flat", estimatedHours: 1 }, { id: "addon_fringe", name: "fringe", price: 10, type: "percent" }, { id: "addon_premium_yarn", name: "premium yarn", price: 12, type: "flat" }, { id: "lining", name: "lining", price: 25, type: "flat" }],
    rushFee: 30, hourlyRate: 0, includeLaborInPrice: false
  }
};

const list = async () => (await ask("GET", "/api/price-list")).body.data;
const save = async (...changes: any[]) => {
  const { status, body } = await ask("PUT", "/api/price-list", { changes });
  return status === 200 ? "saved" : [status, body.error];
};
/** The styles as rows: name, price, and the sizes with theirs. */
const styles = async () => Object.fromEntries((await list()).styles.map((style: any) => [style.name, [style.price, Object.fromEntries(style.sizes.map((each: any) => [each.name, each.price]))]]));
const inShop = async () =>
  Object.fromEntries((await askAsCustomer("GET", "/api/public/catalog")).body.data.silhouettes.map((style: any) => [style.name, [style.retailPrice, Object.fromEntries(style.yarnVariants.map((each: any) => [each.name, each.retailPrice]))]]));
let cards = 0;
/** What the customer is charged for a bag. */
const charged = async (chosen: any) => {
  const { status, body } = await askAsCustomer("POST", "/api/commission/checkout", { sourceId: `card${++cards}`, commissionOrder: { customerName: "Ana Ruiz", customerEmail: "ana@example.com", payFull: true, ...chosen } });
  assert.strictEqual(status, 200, JSON.stringify(body));
  return (await tell({ squareTook: true })).pop().amount_money.amount / 100;
};
const quoteConfig = async () => (await ask("GET", "/api/config/price-builder")).body.data;
const quoted = async (chosen: any) => calculatePriceBuilderBreakdown({ config: normalizePriceBuilderConfig(await quoteConfig()), ...chosen }).finalTotal;

const STALE = (name: string) => [409, `The price of ${name} was changed on another device. Nothing was saved. Load the page again.`];
const GONE = [409, "One of these prices is for something that isn't in the studio any more. Nothing was saved. Load the page again."];
const UNFIT = [400, "One of these prices can't be used. Check them and save again."];

async function run() {
  await tell({ seed: SHOP });
  assert.strictEqual((await askAsCustomer("GET", "/api/price-list")).status, 401, "only the studio sees it");
  assert.strictEqual((await askAsCustomer("PUT", "/api/price-list", { changes: [{ kind: "yarn", id: "sequin", was: 40, now: 1 }] })).status, 401);
  assert.strictEqual((await askAsCustomer("POST", "/api/price-list/use-in-quotes", {})).status, 401);

  // ---- The page opens with what customers pay ----
  const before = await inShop();
  assert.deepStrictEqual(await styles(), {
    "Bucket Bag": [70, {}],
    Chelsea: [80, { Chelsea: 80, "Chelsea Double": 180, "Chelsea Mini": 60 }],
    "Double Pouch": [65, { Regular: 66 }],
    "Gold Tote": [120, { Small: 100, Large: null }],
    "Sam Clutch": [80, { "Pouch (No Handle)": 80, "Top Handles": 90, Standard: 80 }],
    "Evening Clutch": [null, {}]
  }, "a size without a price of its own says so; no handles");
  const first = await list();
  assert.deepStrictEqual(first.yarns.map((each: any) => [each.name, each.price, each.isIncluded]), [["Beige", 0, true], ["Sequin Red", 40, false]]);
  assert.deepStrictEqual(first.steps.map((step: any) => [step.title, step.bags, step.options.map((each: any) => [each.part, each.price])]), [["Accents", ["Chelsea"], [["fringe", 20], ["Sequins", 40]]], ["Handle", [], [["cord", 0], ["braid", 10]]]]);

  // ---- One save for every kind of price ----
  assert.strictEqual(await save(
    { kind: "size", id: CHELSEA, part: "The Chelsea Mini", was: 60, now: 65 },
    { kind: "style", id: "gold", was: 120, now: 130.5 },
    { kind: "yarn", id: "sequin", was: 40, now: 35 },
    { kind: "option", id: "handle", part: "braid", was: 10, now: 15 },
    { kind: "option", id: "accents", part: "Sequins", was: 40, now: 45 }
  ), "saved");
  const after = await inShop();
  assert.deepStrictEqual(after.Chelsea, [80, { Chelsea: 80, "Chelsea Double": 180, "Chelsea Mini": 65 }], "only the price that was changed: the old typed ones don't come up");
  assert.deepStrictEqual(after["Gold Tote"], [130.5, { Small: 100, Large: 130.5 }], "a size without a price of its own follows its style");
  assert.deepStrictEqual({ ...after, Chelsea: 0, "Gold Tote": 0 }, { ...before, Chelsea: 0, "Gold Tote": 0 }, "the other bags cost what they did");
  assert.strictEqual(await charged({ styleId: CHELSEA, baseModel: "Chelsea", variation: "Chelsea Mini", yarnId: "sequin", selectedBreakdown: [{ stepId: "handle", optionId: "braid", name: "Braided Handle" }, { stepId: "accents", optionId: "Sequins", name: "Sequins" }] }), 65 + 35 + 15 + 45, "base price plus extras, on the card");

  // ---- Nothing else changes ----
  const { updatedAt: _a, ...chelsea } = await saved(`recipes/${CHELSEA}`);
  assert.deepStrictEqual(chelsea, { ...SHOP[`recipes/${CHELSEA}`], retailPrice: 80, ownPrices: true, variants: [], yarnVariants: [size("Chelsea", 80, true), size("Chelsea Double", 180), size("The Chelsea Mini", 65)] });
  const { updatedAt: _b, ...handle } = await saved("commissionSteps/handle");
  assert.deepStrictEqual(handle, { ...SHOP["commissionSteps/handle"], options: [SHOP["commissionSteps/handle"].options[0], { ...SHOP["commissionSteps/handle"].options[1], surcharge: 15 }] });
  assert.strictEqual((await saved("materials/sequin")).stock, 3);
  assert.deepStrictEqual(await saved(`recipes/${SAM}`), SHOP[`recipes/${SAM}`], "a style nobody touched isn't saved at all");

  // ---- A size can follow its style again, an older style and a draft can get prices ----
  assert.strictEqual(await save({ kind: "size", id: "gold", part: "Small", was: 100, now: null }, { kind: "size", id: "older", part: "Regular", was: 66, now: 68 }, { kind: "style", id: "r5", was: 70, now: 72 }, { kind: "style", id: "draft", was: null, now: 90 }), "saved");
  assert.deepStrictEqual((await inShop())["Gold Tote"], [130.5, { Small: 130.5, Large: 130.5 }]);
  assert.deepStrictEqual((await inShop())["Double Pouch"], [65, { Regular: 68 }]);
  assert.strictEqual((await saved("recipes/inside")).retailPrice, 72, "a record that carries its id inside it");
  assert.deepStrictEqual([(await styles())["Evening Clutch"], (await inShop())["Evening Clutch"]], [[90, {}], undefined], "a price doesn't put a draft in the shop");

  // ---- All or nothing ----
  const now = await tell({ everything: true });
  const good = { kind: "yarn", id: "sequin", was: 35, now: 50 };
  assert.deepStrictEqual(await save(good, { kind: "size", id: CHELSEA, part: "Chelsea Double", was: 200, now: 210 }), STALE("Chelsea Double"));
  for (const gone of [{ kind: "style", id: "gone", was: 1, now: 2 }, { kind: "size", id: "gold", part: "Tiny", was: 1, now: 2 }, { kind: "option", id: "handle", part: "gone", was: 1, now: 2 }, { kind: "yarn", id: "a/b", was: 1, now: 2 }]) {
    assert.deepStrictEqual(await save(good, gone), GONE, JSON.stringify(gone));
  }
  for (const wrong of [
    { ...good, now: -1 }, { ...good, now: null }, { ...good, now: "50" }, { ...good, now: 10_001 }, { ...good, kind: "bag" }, { ...good, kind: "toString" }, { ...good, id: "" }, null,
    { kind: "style", id: "gold", was: 130.5, now: 0 }, { kind: "style", id: "gold", was: 130.5, now: null }, { kind: "size", id: "gold", was: 1, now: 2 }
  ]) assert.deepStrictEqual(await save(good, wrong), UNFIT, JSON.stringify(wrong));
  assert.deepStrictEqual(await save(), UNFIT);
  await tell({ failNextSaves: 1 });
  assert.deepStrictEqual(await save(good, { kind: "style", id: "gold", was: 130.5, now: 140 }), [500, "The prices weren't saved. Try again."]);
  assert.deepStrictEqual(await tell({ everything: true }), now, "nothing was saved");
  assert.deepStrictEqual([await save(good), await save(good)], ["saved", "saved"], "sent twice, because no answer came back, is the same as once");

  // ---- Quotes keep their own prices until the studio says so ----
  const chosen = { styleIdOrName: "Chelsea Mini", yarnColorName: "Sequin Red", selectedAddOnIds: ["addon_braid", "addon_premium_yarn", "lining"] };
  assert.strictEqual(await quoted(chosen), 60 + 15 + 12 + 25);
  assert.deepStrictEqual((await list()).quotes, {
    followsShop: false,
    differences: [
      { name: "Chelsea", was: 95, isPercent: false, now: 80 },
      { name: "Chelsea Mini", was: 60, isPercent: false, now: 65 },
      { name: "Double Pouch", was: 65, isPercent: false, now: 68 },
      { name: "fringe", was: 10, isPercent: true, now: 20 }
    ]
  }, "the page shows what would change");
  const old = (await ask("POST", "/api/quotes", { id: "q1", customerName: "Bea", styleName: "Chelsea" })).body.quote;
  assert.strictEqual(old.breakdown.finalTotal, 95);

  assert.strictEqual((await ask("POST", "/api/price-list/use-in-quotes", {})).status, 200);
  assert.deepStrictEqual((await list()).quotes, { followsShop: true, differences: [] });
  assert.strictEqual((await ask("GET", "/api/quotes")).body.quotes[0].breakdown.finalTotal, 95, "a saved quote keeps its price");
  assert.strictEqual(await quoted(chosen), 65 + 50 + 15 + 25, "the shop's prices, the yarn once, and what is only for quotes");
  assert.strictEqual(await quoted({ ...chosen, yarnColorName: "Beige" }), 65 + 15 + 12 + 25, "a colour that is included leaves the premium add-on as it was");
  assert.strictEqual(await quoted({ styleIdOrName: "Pet Bed", includeRushFee: true }), 45 + 30);
  assert.strictEqual((await ask("POST", "/api/quotes", { id: "q2", customerName: "Bea", styleName: "Chelsea" })).body.quote.breakdown.finalTotal, 80, "a new one has the shop's");

  // Every live bag costs in a quote what it costs in the shop
  const config = await quoteConfig();
  const shop = await inShop();
  for (const [name, price] of [["Chelsea Double", 180], ["Sam Clutch", 80], ["Sam Clutch, Top Handles", 90], ["Gold Tote, Small", 130.5], ["Bucket Bag", 72]] as const) {
    assert.strictEqual(config.bagStyles.find((style: any) => style.name === name)?.basePrice, price, name);
  }
  assert.strictEqual(shop["Sam Clutch"][1]["Top Handles"], 90);
  const names = config.bagStyles.map((style: any) => style.name.toLowerCase().replace(/^the /, ""));
  assert.deepStrictEqual(names, [...new Set(names)], "each bag once");
  assert.strictEqual(config.bagStyles.find((style: any) => style.name === "Chelsea").estimatedHours, 5, "with the hours that were typed for quotes");

  // Saving the quote settings keeps it that way, and never brings an old price back
  assert.strictEqual((await ask("POST", "/api/config/price-builder", { ...config, followsShop: undefined, rushFee: 40 })).status, 200);
  assert.strictEqual((await saved("settings/priceBuilder")).yarns, undefined, "the shop's yarn prices aren't kept twice");
  assert.strictEqual(await save({ kind: "option", id: "handle", part: "braid", was: 15, now: 18 }, { kind: "style", id: "r5", was: 72, now: 75 }), "saved");
  assert.strictEqual(await quoted({ styleIdOrName: "Bucket Bag", selectedAddOnIds: ["addon_braid"], includeRushFee: true }), 75 + 18 + 40, "a new price is in quotes at once");
  await ask("DELETE", "/api/recipes/r5");
  assert.ok(!(await quoteConfig()).bagStyles.some((style: any) => style.name === "Bucket Bag"), "a bag that left the shop leaves the quotes");

  // ---- What is typed ----
  assert.deepStrictEqual(["80", " 12.50 ", "", "0", "abc", "-1", "10001"].map((typed) => priceProblem("style", typed) === ""), [true, true, false, false, false, false, false]);
  assert.deepStrictEqual(["", "0", "4.005", "1e9", "Infinity"].map((typed) => priceProblem("option", typed) === ""), [true, true, true, false, false]);
  assert.deepStrictEqual([typedPrice("size", " "), typedPrice("yarn", ""), typedPrice("style", " 12.5 ")], [null, 0, 12.5]);
}

await run().finally(stop);
console.log("Price list checks passed");

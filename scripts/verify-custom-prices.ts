/**
 * A custom bag costs what the shop lists for it, and the shop lists what the studio typed.
 * Orders every style, size, colour and option of a made-up shop and compares the listed price with the charge.
 * Goes through the built server with a database and a Square of its own. Run after `npm run build`:
 * npm run test:custom-prices
 */
import assert from "node:assert";
import { startStudioServer } from "./studioServer";

const { ask, askAsCustomer, tell, saved, paths, stop } = await startStudioServer(Number(process.env.CUSTOM_PRICES_PORT || 3984), {
  SQUARE_ACCESS_TOKEN: "made-up",
  SQUARE_LOCATION_ID: "made-up"
});

const LIVE = { category: "Bags", imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1/bag.jpg", isProductionReady: true, isDraft: false, isHidden: false, status: "Live" };
const size = (name: string, retailPrice?: number, isDefault = false) => ({ id: `var_${name}`, name, retailPrice, isDefault });
const SAM = "rec-sam-clutch-master";
const CHELSEA = "r1787629928760";
const SHOP: Record<string, any> = {
  // These two were for sale before the prices typed in the studio counted. Here, what is typed differs from what customers know.
  [`recipes/${SAM}`]: { ...LIVE, name: "Sam Clutch", retailPrice: 95, yarnVariants: [size("Pouch (No Handle)", 85, true), size("Top Handles", 90), size("Standard", 95, true)] },
  [`recipes/${CHELSEA}`]: { ...LIVE, name: "The Chelsea", retailPrice: 140, yarnVariants: [size("Chelsea Double", 200, true), size("The Chelsea Mini", 75), size("Chelsea", 140, true)] },
  "recipes/gold": { ...LIVE, name: "Gold Tote", retailPrice: 120.1, yarnVariants: [size("Small", 100), size("Large"), { ...size("Secret", 5), isHidden: true }] },
  "recipes/mini": { ...LIVE, name: "Chelsea Mini", retailPrice: "75" },
  "recipes/older": { ...LIVE, name: "Double Pouch", retailPrice: 65, imageUrl: "", variationPhotos: { Regular: LIVE.imageUrl }, yarnVariants: [], variants: [null, size("Regular", 66)] },
  "recipes/draft": { ...LIVE, name: "Evening Clutch", retailPrice: 70, isProductionReady: false, isDraft: true, status: "Draft" },
  "recipes/unpriced": { ...LIVE, name: "Bucket Bag" },
  "recipes/unnamed": { ...LIVE, retailPrice: 50 },
  "recipes/strap": { ...LIVE, name: "Braided Handle", retailPrice: 15 },
  "materials/beige": { name: "Beige", category: "Yarn", surcharge: 20 },
  "materials/green_a": { name: "Dark Green", category: "Yarn", surcharge: 0 },
  "materials/green_b": { name: "Dark Green", category: "Yarn", surcharge: 20 },
  "materials/sequin": { name: "Sequin Red", category: "Yarn", retailSurcharge: 40 },
  "materials/frame": { name: "Purse frame", category: "Hardware", surcharge: 30 },
  "materials/bag": { name: "Chelsea - Leopard", category: "Yarn", retailPrice: 80 },
  "commissionSteps/handle": { title: "Handle", order: 0, options: [{ id: "cord", name: "I Cord", surcharge: 4 }, { id: "braid", name: "Braided", surcharge: 10.05 }] },
  "commissionSteps/accents": { title: "Accents", order: 1, selectionType: "multi", options: [{ id: "fringe", name: "Fringe", surcharge: 20 }, { name: "Sequins", surcharge: "40" }, { id: "none", name: "Minimal" }] },
  "commissionSteps/more": { title: "Accents", order: 2, targetBags: ["Chelsea"], options: [{ id: "tassel", name: "Tassel", surcharge: 8 }] },
  "settings/general": { depositPercent: 50 }
};

/** What the shop lists, as a customer's page gets it. */
const listed = async () => (await askAsCustomer("GET", "/api/public/catalog")).body.data;
/** Each style's price and the prices of its sizes. */
const listedPrices = async () =>
  Object.fromEntries((await listed()).silhouettes.map((style: any) => [style.name, [style.retailPrice, Object.fromEntries(style.yarnVariants.map((each: any) => [each.name, each.retailPrice]))]]));

type Choice = Record<string, unknown>;
let cards = 0;
/** `amount` is what the button said. */
const pay = (chosen: Choice, amount?: number) =>
  askAsCustomer("POST", "/api/commission/checkout", { sourceId: `card${++cards}`, amount, commissionOrder: { customerName: "Ana Ruiz", customerEmail: "ana@example.com", ...chosen } });
const charges = async (): Promise<number[]> => (await tell({ squareTook: true })).map((payment: any) => payment.amount_money.amount / 100);

/** What a bag costs: beside the choices, on the card and in the order. One number when all three are the same. */
async function costs(chosen: Choice) {
  const shown = await askAsCustomer("POST", "/api/commission/calculate", { payFull: true, ...chosen });
  const paid = await pay({ payFull: true, ...chosen }, shown.body.data?.depositRequired);
  assert.strictEqual(paid.status, 200, `${JSON.stringify(chosen)}: ${JSON.stringify(paid.body)}`);
  const three = [shown.body.data?.finalOrderTotal, (await charges()).pop(), (await saved(`orders/${paid.body.orderId}`)).total];
  return new Set(three).size === 1 ? three[0] : three;
}

/** What the customer reads when a bag can't be ordered. Nothing may be charged or kept. */
async function refusal(chosen: Choice, amount?: number) {
  const before = [await charges(), await paths("orders")];
  const { status, body } = await pay(chosen, amount);
  assert.deepStrictEqual([await charges(), await paths("orders")], before, `${JSON.stringify(chosen)}: charged or ordered all the same`);
  return [status, body.error];
}
const isGone = (what: string) => [409, `${what} isn’t available any more. Refresh the page and choose again. Nothing was charged.`];

async function run() {
  await tell({ seed: SHOP });

  // ---- Every size costs what is listed for it ----
  assert.deepStrictEqual(
    await listedPrices(),
    {
      // As customers know them, until the studio saves them
      "Sam Clutch": [80, { "Pouch (No Handle)": 80, "Top Handles": 90, Standard: 80 }],
      Chelsea: [80, { "Chelsea Double": 180, "Chelsea Mini": 60, Chelsea: 80 }],
      // As typed, whatever words are in the name. A size without a price of its own costs what the style costs
      "Gold Tote": [120.1, { Small: 100, Large: 120.1 }],
      "Chelsea Mini": [75, {}],
      "Double Pouch": [65, { Regular: 66 }]
    },
    "the shop lists what is for sale, at the shop's prices: no drafts, no handles, and nothing without a price"
  );
  const { silhouettes, palette } = await listed();
  for (const style of silhouettes) {
    for (const each of style.yarnVariants.length ? style.yarnVariants : [null]) {
      const chosen = { baseModel: style.name, variation: each?.name };
      const [price, what] = [(each || style).retailPrice, `${style.name}, ${each?.name}`];
      assert.deepStrictEqual(await costs({ ...chosen, styleId: style.id }), price, what);
      // A page that was opened before the update sends the names only
      assert.deepStrictEqual(await costs({ ...chosen, model: `${style.name} (${each?.name})` }), price, `${what}, by its names`);
    }
  }
  const start = Object.fromEntries(silhouettes.map((style: any) => [style.name, style.yarnVariants.filter((each: any) => each.isDefault).map((each: any) => each.name)]));
  assert.deepStrictEqual(
    [start["Sam Clutch"], start.Chelsea, start["Gold Tote"]],
    [["Standard"], ["Chelsea"], ["Small"]],
    "customers start with the one size the studio chose for that, or with the first"
  );
  assert.ok(silhouettes.every((style: any) => !style.yarnVariants.length || style.yarnVariants[0].isDefault), "and see it first");
  assert.ok(silhouettes.every((style: any) => style.imageUrl === LIVE.imageUrl), "a style without a photo of its own shows a size's");

  // ---- So does every colour, also when two have the same name ----
  assert.deepStrictEqual(
    palette.map((each: any) => [each.id, each.surcharge, each.isPremium]),
    [["beige", 0, false], ["green_a", 0, false], ["green_b", 20, true], ["sequin", 40, true]],
    "the colours and what each adds: no hardware, and no bag that is filed under yarn"
  );
  const tote = { styleId: "gold", baseModel: "Gold Tote", variation: "Small" };
  for (const colour of palette) assert.deepStrictEqual(await costs({ ...tote, yarnId: colour.id, selectedColor: colour.name }), 100 + colour.surcharge, colour.id);

  // ---- And every option ----
  const steps = (await askAsCustomer("GET", "/api/commission-steps")).body.data;
  const choose = (step: any, option: any) => ({ stepId: step.id, optionId: option.id || option.name, title: step.title, name: option.name, price: Number(option.surcharge) || 0 });
  const all = steps.flatMap((step: any) => step.options.map((option: any) => choose(step, option)));
  for (const each of all) {
    assert.deepStrictEqual(await costs({ ...tote, selectedBreakdown: [each] }), 100 + each.price, each.name);
    assert.deepStrictEqual(await costs({ ...tote, selectedBreakdown: [{ title: each.title, name: each.name, price: each.price }] }), 100 + each.price, `${each.name}, by its name`);
  }
  assert.deepStrictEqual(all.map((each: any) => each.price), [4, 10.05, 20, 40, 0, 8]);
  const full = { ...tote, variation: "Large", yarnId: "green_b", selectedBreakdown: all };
  assert.deepStrictEqual(await costs(full), 222.15, "a bag with everything on it");
  assert.strictEqual((await askAsCustomer("POST", "/api/commission/calculate", full)).body.data.fullPieceTotal, 222.15, "to the cent, before a discount too");
  assert.deepStrictEqual(await costs({ ...tote, customizations: all }), 182.05, "the choices under their other name");
  assert.deepStrictEqual(await costs({ ...full, payFull: false }), [222.15, 111.08, 222.15], "of which half is paid now");

  // ---- Prices that the page sends don't count ----
  const [cord, braid] = all;
  const cheap = { basePrice: 1, totalPrice: 1, total: 1, yarnSurcharge: -50, customizations: { addonsSurcharge: -50, yarnSurcharge: -50 } };
  assert.deepStrictEqual(await costs({ ...tote, ...cheap, yarnId: "green_b", selectedBreakdown: [{ ...cord, price: -75 }, { ...braid, price: 0, surcharge: 0 }] }), 134.05);
  assert.deepStrictEqual(await costs({ ...tote, ...cheap }), 100, "nor for a bag without a colour or an option");

  // ---- Nobody pays another amount than the button said, such as when a price changed while the page was open ----
  const changed = (now: string, was: string) => [409, `The price has changed: ${now} is due today, not ${was}. Refresh the page and choose again. Nothing was charged.`];
  assert.deepStrictEqual(await refusal({ ...tote, payFull: true }, 80), changed("$100.00", "$80.00"));
  assert.deepStrictEqual(await refusal({ ...tote, variation: "Large" }, 60), changed("$60.05", "$60.00"), "nor another deposit");
  assert.deepStrictEqual(await refusal({ ...tote, payFull: true }, 120.1), changed("$100.00", "$120.10"), "not even less");
  assert.strictEqual((await pay({ ...tote, payFull: true }, 60.1 + 39.9 + 1e-9)).status, 200, "how a computer adds up makes no difference");

  // ---- Something that is gone is not sold ----
  assert.deepStrictEqual(await refusal({ ...tote, styleId: "gone" }), isGone("That style"));
  for (const name of ["Evening Clutch", "Bucket Bag", "Braided Handle", "Something Else", "", undefined]) {
    assert.deepStrictEqual(await refusal({ baseModel: name }), isGone("That style"), name);
  }
  assert.deepStrictEqual(await refusal({ styleId: "draft", baseModel: "Evening Clutch" }), isGone("That style"), "nor a draft");
  for (const variation of ["Top Handles", "Medium", "Secret"]) assert.deepStrictEqual(await refusal({ ...tote, variation }), isGone("That size"), variation);
  for (const yarnId of ["gone", "frame", "bag"]) assert.deepStrictEqual(await refusal({ ...tote, yarnId, selectedColor: "Beige" }), isGone("That colour"), yarnId);
  for (const wrong of [{ ...cord, optionId: "gone" }, { ...cord, stepId: "gone" }, { title: "Accents", name: "I Cord", price: 4 }]) {
    assert.deepStrictEqual(await refusal({ ...tote, selectedBreakdown: [braid, wrong] }), isGone("“I Cord”"), JSON.stringify(wrong));
  }
  assert.deepStrictEqual(await refusal({ ...tote, selectedBreakdown: [{ title: "Discount", name: "Friend", price: -75 }] }), isGone("“Friend”"));

  // ---- What the studio changes is in the shop at once ----
  const change = async (id: string, changes: Choice) => assert.strictEqual((await ask("PUT", `/api/recipes/${id}`, changes)).status, 200);
  await change(SAM, { name: "Sam Clutch Classic", description: "Foundational." });
  const after = await listedPrices();
  assert.deepStrictEqual(after["Sam Clutch Classic"], [80, { "Pouch (No Handle)": 80, "Top Handles": 90, Standard: 80 }], "another name changes no price");
  assert.ok(!after["Sam Clutch"]);
  await change(CHELSEA, { ownPrices: true, retailPrice: 85, yarnVariants: [size("Chelsea", 85, true), size("Chelsea Mini", 70), size("Chelsea Maxi", 210)] });
  assert.deepStrictEqual((await listedPrices()).Chelsea, [85, { Chelsea: 85, "Chelsea Mini": 70, "Chelsea Maxi": 210 }], "the prices typed in the editor");
  const mine = { styleId: CHELSEA, baseModel: "Chelsea" };
  assert.deepStrictEqual([await costs({ ...mine, variation: "Chelsea Mini" }), await costs({ ...mine, variation: "Chelsea Maxi" }), await costs(mine)], [70, 210, 85]);
  assert.deepStrictEqual(await refusal({ ...mine, variation: "Chelsea Double" }), isGone("That size"), "a size that was taken off");
  assert.strictEqual((await ask("DELETE", "/api/recipes/gold")).status, 200);
  assert.ok(!(await listedPrices())["Gold Tote"], "a deleted style is off the list at once");
  assert.deepStrictEqual(await refusal(tote), isGone("That style"));

  // ---- A shop that has no colours of its own yet lists a few, and sells them at that price ----
  await tell({ put: { "materials/beige": null, "materials/green_a": null, "materials/green_b": null, "materials/sequin": null } });
  await tell({ later: 60 });
  const usual = (await listed()).palette;
  const leopard = usual.find((each: any) => each.name === "Leopard");
  assert.ok(usual.length > 20 && leopard.surcharge === 10, JSON.stringify(leopard));
  assert.deepStrictEqual(await costs({ ...mine, yarnId: leopard.id }), 95);

  // ---- The rule itself ----
  const { asInShop, called } = await import("../src/lib/customStyles");
  const before = structuredClone(SHOP[`recipes/${SAM}`]);
  const style = asInShop({ id: SAM, ...SHOP[`recipes/${SAM}`] });
  assert.deepStrictEqual(asInShop(style), style, "asking twice changes nothing");
  assert.deepStrictEqual(SHOP[`recipes/${SAM}`], before, "nor does asking change what is saved");
  assert.deepStrictEqual([style.id, style.name, style.imageUrl], [SAM, "Sam Clutch", LIVE.imageUrl], "a style keeps everything else");
  assert.deepStrictEqual(asInShop({ ...style, ownPrices: true, retailPrice: 82 }).retailPrice, 82, "once the studio has saved it, its own price counts");
  const older = asInShop({ id: "older", ...SHOP["recipes/older"] });
  assert.deepStrictEqual([older.yarnVariants.length, older.variants], [1, []], "sizes kept under the older name move, so one that is removed stays away");
  assert.deepStrictEqual(asInShop({ id: "x", name: "Tote", retailPrice: 60, yarnVariants: "none" }).yarnVariants, []);
  assert.strictEqual(called("the CHELSEA", [{ name: "Sam Clutch" }, { name: "Chelsea" }])?.name, "Chelsea", "capitals and a \"The\" make no other name");
  for (const retailPrice of [undefined, null, "", "soon", 0, -5]) {
    assert.deepStrictEqual([asInShop({ id: "x", name: "Tote", retailPrice }).retailPrice, asInShop({ id: "x", name: "Tote", retailPrice }).yarnVariants], [0, []], `${retailPrice} is no price`);
  }
}

await run().finally(stop);
console.log("Custom bag price checks passed");

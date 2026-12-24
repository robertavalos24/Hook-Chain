/**
 * The page for custom order styles and its window: which styles it lists, what its boxes open with, what is saved from
 * them, and what customers then get. Every box does something, no figure is made up, and only what changed is saved.
 *
 * Run: npm run test:style-editor
 */
import assert from "node:assert";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { isWhole } from "../server/catalog";
import { customStyles } from "../server/customBags";
import type { SizeDraft, StyleDraft } from "../src/lib/styleForm";

// What a browser would keep and send
const kept: Record<string, string> = {};
const asked: Array<{ method: string; at: string; body: any }> = [];
let answer = () => new Response(JSON.stringify({ success: true }), { status: 200 });
const storage = {
  getItem: (key: string) => kept[key] ?? null,
  setItem: (key: string, value: string) => { kept[key] = value; },
  removeItem: (key: string) => { delete kept[key]; }
};
Object.assign(globalThis, {
  localStorage: storage,
  sessionStorage: storage,
  window: { addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true },
  fetch: async (at: string, request: RequestInit = {}) => {
    asked.push({ method: request.method || "GET", at, body: request.body ? JSON.parse(String(request.body)) : null });
    return answer();
  }
});

const { default: StylesPage } = await import("../src/components/StylesPage");
const { default: StyleForm } = await import("../src/components/StyleForm");
const { blankSize, shownFields, styleChanges, styleDraft, styleProblem } = await import("../src/lib/styleForm");
const { costInWords, makingCosts, partLine, partsToPick, usualSkeinCost } = await import("../src/lib/styleCost");
const { isInShop, ownMeasurements } = await import("../src/lib/customStyles");
const { morePhotos, photoCaption } = await import("../src/lib/stylePhotos");
const { deleteFirestoreRecipe, updateFirestoreRecipe } = await import("../src/lib/firebase");

const nothing = () => {};
const words = (html: string) =>
  html.replace(/<[^>]*>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const photo = (name: string) => `https://res.cloudinary.com/shop/image/upload/v1/${name}.jpg`;
const [MAIN, SIDE, INSIDE, HANDLES, NEW] = ["main", "side", "inside", "handles", "new"].map(photo);
const WIDE = '9.5" L x 5" W';
const live = { isProductionReady: true, isDraft: false, isHidden: false, status: "Live" };
const hidden = { isProductionReady: false, isDraft: true, isHidden: false, status: "Draft" };

/** A style the way the editor before this one saved it: every size holds a copy of what its style had that day. */
const size = (name: string, more: any = {}) => ({
  id: `var_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`, name, yarnQuantity: 1.8, retailPrice: 80, description: "", dimensions: WIDE, isDefault: false, imageUrl: MAIN, ...more
});
const sam: any = {
  id: "sam", name: "Sam Clutch", category: "Bags", collection: "Signature Heirloom", retailPrice: 80, surcharge: 0, hookSize: "7.0mm", dimensions: WIDE, description: "Our clutch.",
  imageUrl: MAIN, coverImageOverride: "", defaultVariation: "Standard", tags: ["Wrist Straps"], galleryImages: [MAIN, SIDE, INSIDE],
  yarnVariants: [
    size("Standard", { isDefault: true, description: "A built-in handle." }),
    size("Pouch (No Handle)"),
    size("Top Handles", { retailPrice: 90, yarnQuantity: 2.5, dimensions: '9.5" L x 9" H', imageUrl: HANDLES })
  ],
  variationPhotos: { Standard: MAIN, "Pouch (No Handle)": "", "Top Handles": HANDLES },
  baselineSkeinsByVariation: { Standard: 1.8, "Pouch (No Handle)": 1.8, "Top Handles": 2.5 }, variationDimensions: { "Top Handles": '9.5" L x 9" H' },
  materials: [
    { materialId: "mat-yarn-tshirt-standard", quantity: 1.8, notes: "Baseline 1.8 skeins (Customer selects color and tier)" },
    { materialId: "ring", quantity: 2, notes: "D-ring", isIncluded: true }
  ],
  ownPrices: true, isMasterRecipe: true, ...live
};

const boxes = ({ sizes: _sizes, first: _first, parts: _parts, ...rest }: StyleDraft) => rest;
const sizeBoxes = (draft: StyleDraft) => draft.sizes.map(({ key: _key, saved: _saved, ...rest }) => rest);
const yarnAndParts = (style: any) => [styleDraft(style).skeins, styleDraft(style).parts.map(({ materialId, quantity }) => `${quantity} ${materialId}`)];
const SAME = { price: "", description: "", dimensions: "", skeins: "", photo: "", isShown: true, isRemoved: false };

/** What is saved when some boxes are changed. */
const edit = (style: any, how: Partial<StyleDraft> | ((draft: StyleDraft) => Partial<StyleDraft>)): any => {
  const opened = styleDraft(style);
  return styleChanges({ ...opened, ...(typeof how === "function" ? how(opened) : how) }, style);
};
const withSize = (nth: number, more: Partial<SizeDraft>) => (draft: StyleDraft) => ({ sizes: draft.sizes.map((each, i) => (i === nth ? { ...each, ...more } : each)) });
const after = (style: any, changes: any) => ({ ...style, ...changes });
/** The style as the shop offers it, or undefined when it doesn't. */
const shop = (style: any): any => customStyles([style])[0];
const shopSizes = (style: any): string[] => shop(style).yarnVariants.map((each: any) => `${each.name} $${each.retailPrice}`);

// ---------- What the boxes open with ----------
assert.deepStrictEqual(
  boxes(styleDraft(sam)),
  { name: "Sam Clutch", price: "80", description: "Our clutch.", dimensions: WIDE, hookSize: "7.0mm", skeins: "1.8", photo: MAIN, photos: [SIDE, INSIDE], isShown: true },
  "the window opens with what is saved for the style"
);
assert.deepStrictEqual(
  sizeBoxes(styleDraft(sam)),
  [
    { ...SAME, name: "Standard", price: "80", description: "A built-in handle." },
    { ...SAME, name: "Pouch (No Handle)", price: "80" },
    { ...SAME, name: "Top Handles", price: "90", skeins: "2.5", dimensions: '9.5" L x 9" H', photo: HANDLES }
  ],
  "a size shows its own price, and what it only has as a copy of its style reads as the same as the style"
);
const firstOf = (draft: StyleDraft) => draft.sizes.find((each) => each.key === draft.first)?.name;
assert.strictEqual(firstOf(styleDraft(sam)), "Standard", "it knows the size customers start with");
assert.strictEqual(firstOf(styleDraft({ ...sam, yarnVariants: sam.yarnVariants.map((each: any) => ({ ...each, isDefault: false })) })), "Standard", "or the first, when none is chosen");
assert.strictEqual(firstOf(styleDraft({ ...sam, yarnVariants: sam.yarnVariants.map((each: any) => ({ ...each, isHidden: each.isDefault })) })), "Pouch (No Handle)", "never one that customers can't pick");
assert.deepStrictEqual(
  boxes(styleDraft()),
  { name: "", price: "", description: "", dimensions: "", hookSize: "", skeins: "", photo: "", photos: [], isShown: false },
  "a new style starts empty and hidden, with nothing made up"
);
assert.deepStrictEqual([styleDraft().sizes, styleDraft().parts], [[], []], "and without sizes or parts");

const fromPrices = { ...sam, yarnVariants: sam.yarnVariants.map(({ retailPrice, ...each }: any) => (each.name === "Top Handles" ? { ...each, retailPrice } : each)) };
assert.deepStrictEqual(styleDraft(fromPrices).sizes.map((each) => each.price), ["", "", "90"], "a size without a price of its own has an empty box, as on the Prices page");
const known = { ...sam, id: "rec-sam-clutch-master", ownPrices: undefined, variationPhotos: {}, retailPrice: 140, yarnVariants: [size("Standard", { retailPrice: 140 }), size("Pouch (No Handle)", { retailPrice: 75 })] };
assert.deepStrictEqual([styleDraft(known).price, ...styleDraft(known).sizes.map((each) => each.price)], ["80", "80", "80"], "a style whose typed prices don't count in the shop yet shows the ones customers pay");

const older: any = {
  id: "old", name: "Older bag", retailPrice: 60, photoUrl: SIDE, dimensions: WIDE,
  variants: [{ name: "Small", retailPrice: 50 }, { name: "Medium", imageUrl: NEW }],
  variationPhotos: { Small: { url: INSIDE }, Large: HANDLES, imageUrl: "x" }, variationDimensions: { Small: '4" L' }, baselineSkeinsByVariation: { Small: 1 },
  materials: [{ materialId: "blush", quantity: 3, notes: "Baseline 3 skeins" }, { materialId: "zip" }, { notes: "Nothing picked" }], ...live
};
assert.deepStrictEqual(
  [styleDraft(older).photo, sizeBoxes(styleDraft(older))],
  [SIDE, [{ ...SAME, name: "Small", price: "50", photo: INSIDE, dimensions: '4" L', skeins: "1" }, { ...SAME, name: "Medium", photo: NEW }, { ...SAME, name: "Large", photo: HANDLES, isShown: false }]],
  "an older style shows its photo and its sizes, wherever they were kept, also one that only has a photo so far, which customers can't pick yet"
);
assert.deepStrictEqual(yarnAndParts(older), ["3", ["1 zip"]], "and its yarn and parts, without a line that names none");
assert.deepStrictEqual(yarnAndParts({ ...older, materials: [{ materialId: "mat-yarn-tshirt-standard", quantity: 2 }] }), ["2", []], "yarn is no part, also when only its number says so");
assert.strictEqual(styleDraft({ ...sam, imageUrl: "/icon-512.png" }).photo, "", "the shop's own icon isn't a photo of the bag");
assert.deepStrictEqual(styleDraft({ ...sam, galleryPhotos: [HANDLES], galleryImages: [SIDE] }).photos, [HANDLES], "the photos customers can already look at come before the ones that never reached them");
assert.deepStrictEqual(styleDraft({ ...sam, galleryImages: undefined, galleryPhotos: undefined }).photos, [], "a style without more photos has none");

// ---------- What is saved ----------
const shown = { ...sam, galleryPhotos: [SIDE, INSIDE] };
assert.deepStrictEqual(edit(shown, {}), {}, "nothing is saved when nothing changed");
assert.deepStrictEqual(edit(shown, { name: " Sam Clutch II " }), { name: "Sam Clutch II" }, "another name saves the name alone");
assert.deepStrictEqual(edit(shown, { description: "Soft.", hookSize: "8.0mm" }), { description: "Soft.", hookSize: "8.0mm" }, "and so on for each box");
assert.deepStrictEqual(edit({ id: "handle", name: "Braided Handle", ...live }, { description: "Soft." }), { description: "Soft." }, "a handle, which has no switch, stays shown or hidden as it was");
assert.deepStrictEqual(edit(shown, { isShown: false }), shownFields(false), "hiding it saves only that");
assert.deepStrictEqual([shownFields(true), shownFields(false)], [live, hidden], "shown and hidden are kept the way the shop reads them");

// Prices
const cheaper = after(shown, edit(shown, withSize(0, { price: "" })));
assert.deepStrictEqual(shopSizes(cheaper), ["Standard $80", "Pouch (No Handle) $80", "Top Handles $90"], "a size whose price is emptied costs what its style does");
const dearer = after(cheaper, edit(cheaper, { price: "95" }));
assert.deepStrictEqual([shop(dearer).retailPrice, shopSizes(dearer)], [95, ["Standard $95", "Pouch (No Handle) $80", "Top Handles $90"]], "it follows the style's next price, and a size with a price of its own keeps it");
assert.deepStrictEqual(shopSizes(after(known, edit(known, { price: "85" }))), ["Standard $80", "Pouch (No Handle) $80"], "the first save of a style from before keeps the prices customers know for its sizes");
assert.strictEqual(shop(after(known, edit(known, { price: "85" }))).retailPrice, 85, "and takes the new one");
assert.deepStrictEqual(shopSizes(after(shown, edit(shown, withSize(2, { price: "107.5" })))), ["Standard $80", "Pouch (No Handle) $80", "Top Handles $107.5"], "a price with cents stays one");

// What sizes share with their style
const pictured = after(shown, edit(shown, { photo: NEW }));
assert.deepStrictEqual(
  [shop(pictured).photo, shop(pictured).yarnVariants.map((each: any) => each.imageUrl || shop(pictured).photo), pictured.variationPhotos],
  [NEW, [NEW, NEW, HANDLES], { "Top Handles": HANDLES }],
  "another main photo is also the photo of the sizes that have none of their own"
);
assert.strictEqual(edit(shown, withSize(1, { photo: MAIN })).yarnVariants[1].imageUrl, undefined, "and picking the same one for a size keeps it the style's");
const measured = after(shown, edit(shown, { dimensions: '10" L' }));
assert.deepStrictEqual(shop(measured).yarnVariants.map((each: any) => ownMeasurements(measured, each)), ["", "", '9.5" L x 9" H'], "other measurements count for the sizes that have none of their own");

// Sizes
const kinds = (style: any) => style.yarnVariants.map((each: any) => each.name);
const badged = { ...shown, yarnVariants: shown.yarnVariants.map((each: any) => (each.name === "Standard" ? { ...each, badge: "Loved" } : each.name === "Top Handles" ? { ...each, ...hidden, isHidden: true } : each)) };
const reworded = edit(badged, withSize(1, { description: "To hold." }));
assert.deepStrictEqual([reworded.yarnVariants[0].badge, reworded.yarnVariants[2].isHidden, reworded.yarnVariants[1].description], ["Loved", true, "To hold."], "a change to one size leaves alone what the others have");
assert.deepStrictEqual(styleDraft(badged).sizes.map((each) => each.isShown), [true, true, false], "a size customers can't pick says so");
assert.deepStrictEqual(shopSizes(after(badged, edit(badged, withSize(2, { isShown: true })))), ["Standard $80", "Pouch (No Handle) $80", "Top Handles $90"], "it can be offered again");
assert.deepStrictEqual(shopSizes(after(shown, edit(shown, withSize(1, { isShown: false })))), ["Standard $80", "Top Handles $90"], "and another one kept back");

const renamed = after(shown, edit(shown, withSize(2, { name: " With handle " })));
assert.deepStrictEqual([kinds(renamed), renamed.variationPhotos], [["Standard", "Pouch (No Handle)", "With handle"], { "With handle": HANDLES }], "a size with a new name keeps its place and its photo");
assert.deepStrictEqual(sizeBoxes(styleDraft(renamed))[2], { ...sizeBoxes(styleDraft(sam))[2], name: "With handle" }, "and everything else it has");
assert.strictEqual(renamed.yarnVariants[2].id, "var_with_handle", "it is numbered after its name");

const starts = (style: any) => style.yarnVariants.filter((each: any) => each.isDefault).map((each: any) => each.name);
assert.deepStrictEqual(starts(edit(shown, (draft) => ({ first: draft.sizes[2].key }))), ["Top Handles"], "customers start with the size chosen for that, and with no other");
assert.deepStrictEqual(shopSizes(after(shown, edit(shown, (draft) => ({ first: draft.sizes[2].key }))))[0], "Top Handles $90", "it comes first in the shop");
const without = after(shown, edit(shown, withSize(0, { isRemoved: true })));
assert.deepStrictEqual([kinds(without), starts(without), without.variationPhotos], [["Pouch (No Handle)", "Top Handles"], ["Pouch (No Handle)"], { "Top Handles": HANDLES }], "a size that is removed leaves nothing behind, and customers start with the next one");
assert.deepStrictEqual(starts(edit(shown, withSize(0, { isShown: false }))), ["Pouch (No Handle)"], "nobody starts with a size that is kept back");
const added = after(shown, edit(shown, (draft) => ({ sizes: [...draft.sizes, { ...blankSize("n1"), name: "Mini", price: "60" }] })));
assert.deepStrictEqual(shopSizes(added).pop(), "Mini $60", "a new size is offered with its price");
const single = after(older, edit(older, (draft) => ({ sizes: draft.sizes.map((each) => ({ ...each, isRemoved: true })) })));
assert.deepStrictEqual([styleDraft(single).sizes, shop(single).yarnVariants], [[], []], "a style can do without sizes again, and none come back from where older styles kept them");

// Photos
assert.deepStrictEqual(edit(sam, { name: "Sam" }).galleryPhotos, [SIDE, INSIDE], "photos that were added before but never reached customers do so with the next save");
assert.deepStrictEqual(edit(shown, { photos: [INSIDE] }), { galleryPhotos: [INSIDE] }, "a photo that is taken off is gone, and nothing else changes");
assert.deepStrictEqual(edit(shown, { photos: [SIDE, "", ` ${NEW} `, SIDE, MAIN] }).galleryPhotos, [SIDE, NEW], "no photo is there twice, and the main one isn't among the others");
const covered = { ...shown, photoUrl: SIDE, coverImageOverride: INSIDE };
const bare = after(covered, edit(covered, { photo: "" }));
assert.deepStrictEqual([styleDraft(bare).photo, shop(bare).photo], ["", HANDLES], "a main photo that is taken off doesn't come back from an older place: the shop shows a size's photo");

// Yarn and parts
const knotted = after(shown, edit(shown, (draft) => ({ skeins: "2", parts: [...draft.parts, { materialId: "clasp", quantity: "1", notes: "Clasp" }] })));
assert.deepStrictEqual(
  [yarnAndParts(knotted), styleDraft(knotted).sizes.map((each) => each.skeins)],
  [["2", ["2 ring", "1 clasp"]], ["", "", "2.5"]],
  "yarn and parts are kept, and a size that takes as much as its style follows it"
);
assert.deepStrictEqual(edit(shown, { hookSize: "8.0mm" }).materials, undefined, "they aren't written again when they stay the same");
assert.deepStrictEqual(edit(shown, { skeins: "", parts: [] }).materials, [], "they can be emptied");
const sent = (changes: any) => JSON.parse(JSON.stringify(changes.materials ?? null));
assert.deepStrictEqual(sent(edit(older, { skeins: "1" })), [{ materialId: "blush", quantity: 1, notes: "1 skein of yarn" }, { materialId: "zip", quantity: 1 }], "the yarn a style was given stays that yarn, and amounts are kept as numbers");
assert.deepStrictEqual(sent(edit(older, { parts: [] })), [{ materialId: "blush", quantity: 3, notes: "3 skeins of yarn" }], "a part that is taken off is gone, and the yarn isn't");

// Opening it again shows what was saved
const onStyle: Array<Partial<StyleDraft>> = [
  { name: "Sam" }, { price: "120.5" }, { dimensions: "" }, { dimensions: '8" L' }, { hookSize: "" }, { description: "" }, { skeins: "3" }, { skeins: "" }, { photo: NEW }, { photo: "" }, { photos: [] }, { isShown: false }, { parts: [] }
];
const onSize: Array<[number, Partial<SizeDraft>]> = [
  [0, { price: "" }], [0, { price: "85" }], [1, { skeins: "4" }], [2, { skeins: "" }], [2, { dimensions: "" }], [1, { dimensions: '3" L' }], [2, { photo: "" }], [1, { photo: NEW }], [1, { name: "Pouch", description: "To hold." }], [1, { isShown: false }]
];
for (const [what, how] of [...onStyle.map((more) => [more, () => more] as const), ...onSize.map(([nth, more]) => [{ size: nth, ...more }, withSize(nth, more)] as const)]) {
  const opened = styleDraft(sam);
  const typed: StyleDraft = { ...opened, ...how(opened) };
  const now = after(sam, styleChanges(typed, sam));
  assert.deepStrictEqual([boxes(styleDraft(now)), sizeBoxes(styleDraft(now)), firstOf(styleDraft(now))], [boxes(typed), sizeBoxes(typed), firstOf(typed)], `opening it again shows what was saved: ${JSON.stringify(what)}`);
  assert.deepStrictEqual(styleChanges(styleDraft(now), now), {}, `and saving that again changes nothing: ${JSON.stringify(what)}`);
}

// A new style
const typedNew: StyleDraft = { ...styleDraft(), name: "Moon Bag", price: "95", photo: NEW, skeins: "3", isShown: true, sizes: [{ ...blankSize("n1"), name: "Big", price: "120" }, { ...blankSize("n2"), name: "Small" }], first: "n2" };
const moon: any = { id: "moon", ...styleChanges(typedNew) };
assert.ok(isWhole(moon), "a new style is a whole record, so the shop takes it");
assert.deepStrictEqual([shop(moon).name, shop(moon).photo, shopSizes(moon)], ["Moon Bag", NEW, ["Small $95", "Big $120"]], "customers can order it as it was typed");
assert.deepStrictEqual([sent(moon), shop(moon).collection], [[{ materialId: "mat-yarn-tshirt-standard", quantity: 3, notes: "3 skeins of yarn" }], "Artisan Studio"], "with its yarn, and words for its photo");
assert.strictEqual(shop({ id: "moon", ...styleChanges({ ...typedNew, isShown: false }) }), undefined, "but not while it is hidden");
assert.deepStrictEqual([isWhole({ id: "moon", ...styleChanges({ ...styleDraft(), name: "Moon Bag" }) }), shop({ id: "moon", ...styleChanges({ ...styleDraft(), name: "Moon Bag" }) })], [true, undefined], "a name is enough to begin with");

// ---------- What stops a save ----------
const why = (style: any, how: Partial<StyleDraft> | ((draft: StyleDraft) => Partial<StyleDraft>)) => {
  const opened = styleDraft(style);
  return styleProblem({ ...opened, ...(typeof how === "function" ? how(opened) : how) });
};
assert.strictEqual(why(sam, {}), "", "a style that is fine can be saved");
assert.strictEqual(why(sam, { name: " " }), "Give the style a name first.");
assert.strictEqual(why(sam, { price: "" }), "Add a price before you show Sam Clutch in the shop.");
assert.strictEqual(why({ ...sam, ...hidden }, { price: "", photo: "" }), "", "a hidden style can wait for its price and photo");
assert.strictEqual(why(sam, { price: "0" }), "Sam Clutch needs a price above $0.");
assert.strictEqual(why(sam, { price: "20000" }), "Sam Clutch is more than $10,000. Check the price.");
assert.strictEqual(why(sam, withSize(1, { price: "-5" })), "Pouch (No Handle) needs a price in dollars, such as 80 or 12.50.");
assert.strictEqual(why(sam, withSize(1, { name: "" })), "Give each size a name, or remove it.");
assert.strictEqual(why(sam, withSize(1, { name: " standard" })), "Two sizes are called standard. Give one of them another name.");
for (const how of [{ skeins: "two" }, withSize(1, { skeins: "a few" })]) assert.strictEqual(why(sam, how), "Write the skeins of yarn as a number, such as 2 or 1.5.");
assert.strictEqual(why(sam, { parts: [{ materialId: "ring", quantity: "" }] }), "Write how many of each part go in as a number, or remove the part.");
assert.strictEqual(why(sam, withSize(1, { name: "", isRemoved: true })), "", "a size that goes needs no name");
const AI = photo("cover_sam_clutch_black_wide");
for (const imageUrl of ["", AI]) assert.strictEqual(why({ ...sam, imageUrl, yarnVariants: [], variationPhotos: {} }, {}), "Add a photo before you show Sam Clutch in the shop.", `the shop needs a real photo (${imageUrl})`);
assert.strictEqual(why({ ...sam, imageUrl: "" }, {}), "", "a size's photo will do");
assert.strictEqual(why(sam, { photo: "main.jpg" }), "A photo link starts with https://. Check the main photo's link.");
assert.strictEqual(why(sam, withSize(2, { photo: "http//x" })), "A photo link starts with https://. Check the link of Top Handles.");
assert.strictEqual(why({ ...sam, name: "Braided Handle", retailPrice: 0, imageUrl: "" }, {}), "", "a handle isn't offered as a bag, so it needs neither price nor photo");

// ---------- What one costs to make ----------
const yarn = (id: string, name: string, more: any) => ({ id, name, category: "Yarn", unit: "skein", ...more });
const supplies = [
  yarn("y3", "Sequin Red", { unitCost: 12, cost: 12 }), yarn("y1", "Black", { unitCost: 7 }), yarn("y2", "Gray", { unitCost: 7 }), yarn("y4", "Beige", {}), { id: "y5", name: "Velvet", category: "Specials", yarnType: "T-shirt yarn" },
  { id: "ring", name: "D-ring", category: "Hardware", unitCost: 0.5 }, { id: "clasp", name: "Clasp", category: "Hardware", cost: "2.25" }, { id: "box", name: "Gift box", category: "Packaging" }
];
assert.strictEqual(usualSkeinCost(supplies), 7, "a skein costs what most of the studio's yarn colours do");
assert.strictEqual(usualSkeinCost([yarn("y4", "Beige", {})]), null, "nothing is made up when no colour has a cost");
assert.deepStrictEqual(partsToPick(supplies).map((each) => each.name), ["Clasp", "D-ring", "Gift box"], "the parts to pick from are the studio's supplies without its yarn, by name");
const costs = (style: any, how: Partial<StyleDraft> = {}, from = supplies) => makingCosts({ ...styleDraft(style), ...how }, from).map(({ name, cost }) => `${name || "one"} ${cost}`);
assert.deepStrictEqual(costs(sam), ["Standard 13.6", "Pouch (No Handle) 13.6", "Top Handles 18.5"], "yarn at the usual cost and the parts at theirs, for each size by itself");
assert.deepStrictEqual(costs({ ...sam, yarnVariants: [], variationPhotos: {} }), ["one 13.6"], "or for the bag, when it has no sizes");
assert.deepStrictEqual(costs(sam, { parts: [] }), ["Standard 12.6", "Pouch (No Handle) 12.6", "Top Handles 17.5"], "a bag without parts has no cost for parts");
assert.deepStrictEqual(costs({ id: "x", name: "Clutch" }), ["one null"], "a style that says nothing of yarn and parts has no cost, and none is guessed");
assert.deepStrictEqual(costs(sam, {}, supplies.slice(3)), ["Standard null", "Pouch (No Handle) null", "Top Handles null"], "nor when the yarn's cost isn't known");
assert.deepStrictEqual(costs(sam, { parts: [{ materialId: "box", quantity: "1" }] }), ["Standard null", "Pouch (No Handle) null", "Top Handles null"], "nor when a part's isn't");
const inWords = (how: Partial<StyleDraft> = {}, from = supplies) => costInWords({ ...styleDraft(sam), ...how }, from);
assert.strictEqual(inWords(), "About $13.60 for Standard, $13.60 for Pouch (No Handle), $18.50 for Top Handles to make one, with yarn at $7.00 a skein.", "the window says it for each size when they differ");
assert.strictEqual(inWords({ sizes: styleDraft(sam).sizes.slice(0, 2) }), "About $13.60 to make one, with yarn at $7.00 a skein.", "and once when they don't");
assert.strictEqual(inWords({}, supplies.slice(3)), "Add what your yarn costs under “Yarn colours & supplies” to see what one costs to make.", "or what is missing: the yarn's cost,");
assert.strictEqual(inWords({ parts: [{ materialId: "box", quantity: "1" }] }), "Add what Gift box costs under “Yarn colours & supplies” to see what one costs to make.", "a part's cost,");
assert.strictEqual(inWords({ skeins: "", sizes: [] }), "Fill in the skeins to see what one costs to make.", "or the skeins");
assert.deepStrictEqual(partLine({ materialId: "ring", quantity: "2" }, supplies), { name: "D-ring", cost: 1 }, "a part says its name and what it costs");
assert.deepStrictEqual(partLine({ materialId: "clasp", quantity: "1" }, supplies), { name: "Clasp", cost: 2.25 }, "also one whose cost is kept under the older name");
assert.deepStrictEqual(partLine({ materialId: "box", quantity: "1" }, supplies), { name: "Gift box", cost: null }, "or that its cost isn't known");
assert.deepStrictEqual(partLine({ materialId: "gone", quantity: "1", notes: "Old clasp" }, supplies), { name: "Old clasp", cost: null }, "a part that left the supplies keeps its name");
assert.deepStrictEqual([partLine({ materialId: "mat-hw-purse-frame-kiss", quantity: "1", notes: "mat-hw-purse-frame-kiss" }, supplies), partLine({ materialId: "mat-hw-purse-frame-bridge", quantity: "2" }, supplies)],
  [{ name: "Purse frame (kiss-lock)", cost: 12 }, { name: "Purse frame (arch)", cost: 29 }], "the two frames that could be picked before cost what they were offered at");
assert.deepStrictEqual(costs(sam, { parts: [{ materialId: "ring", quantity: "2", isIncluded: false }] }), ["Standard 12.6", "Pouch (No Handle) 12.6", "Top Handles 17.5"], "a part that is charged as an extra isn't part of the cost");

// ---------- The list ----------
function listed(recipes: any[], more: any = {}) {
  const html = renderToStaticMarkup(createElement(StylesPage as any, { recipes, supplies: [], onChange: async () => true, onSave: async () => "", showToast: nothing, ...more }));
  const rows = html.split('data-testid="recipe-row-').slice(1).map((row) => ({
    id: row.slice(0, row.indexOf('"')),
    words: words(row.replace(/^[^>]*>/, "")),
    isOn: /role="switch"[^>]*aria-checked="true"|aria-checked="true"[^>]*role="switch"/.test(row),
    hasSwitch: row.includes('role="switch"')
  }));
  return { html, rows, ids: rows.map((row) => row.id), words: words(html), row: (id: string) => rows.find((row) => row.id === id)! };
}
const styles = [
  { id: "evening", name: "Evening Clutch", retailPrice: 80, imageUrl: MAIN, ...hidden },
  sam,
  { id: "chelsea", name: "Chelsea", retailPrice: 80, imageUrl: MAIN, ...live },
  { id: "again", name: "Chelsea", retailPrice: 80, ...hidden },
  { id: "gold", name: "Gold Fold Bag", retailPrice: 107.5, ...live },
  { id: "tests", name: "Greatest $5 Pouch", retailPrice: 80, ...hidden },
  { id: "bare" },
  { id: "handle", name: "Braided Handle", retailPrice: 0, ...live }
];
const list = listed([...styles, { id: "r1787629183219", name: "Chelsea - Test", retailPrice: 5 }], { supplies });
assert.deepStrictEqual(list.ids, ["sam", "chelsea", "gold", "evening", "again", "tests", "bare", "handle"], "each saved style is in the list once, whatever it is called, those in the shop first; only the duplicates from long ago stay away");
assert.deepStrictEqual(list.rows.filter((row) => row.isOn).map((row) => row.id), ["sam", "chelsea", "gold"], "each switch says whether customers can order that very style");
assert.match(list.words, /In the shop \(3\).*Not in the shop \(5\)/, "the two groups say how many there are");
assert.match(list.row("bare").words, /^Untitled style/, "a style without a name can be seen too");
assert.ok(list.row("bare").words.includes("No price yet") && !list.row("bare").isOn, "one without a price says so, and customers can't order it");
assert.ok(!list.row("handle").hasSwitch && list.row("handle").words.includes("Handles aren't offered as a bag"), "a handle can't be switched on as a bag, and says why");
assert.doesNotMatch(list.row("handle").words, /\$|price/i, "nor has it a price");
assert.deepStrictEqual(["chelsea", "evening"].map((id) => list.row(id).words.includes("See it in the shop")), [true, false], "a style that customers can order has a link to it");
assert.deepStrictEqual([isInShop(sam), isInShop({ ...sam, retailPrice: 0 }), isInShop({ ...sam, ...hidden }), isInShop(styles[7])], [true, false, false, false], "a style is in the shop when it is shown there and can be ordered");
assert.match(list.row("sam").words, /Standard Customers start with this one \$80\.00 \$13\.60 to make, \$66\.40 left Pouch \(No Handle\) \$80\.00 \$13\.60 to make, \$66\.40 left Top Handles \$90\.00 \$18\.50 to make, \$71\.50 left/, "each size says its price, what it costs to make and what is left");
assert.match(list.row("gold").words, /\$107\.50/, "a style without sizes says its own price");
for (const id of ["gold", "evening"]) assert.doesNotMatch(list.row(id).words, /Customers start with|Hidden from/, `and nothing about a size ("${id}")`);
assert.match(listed([fromPrices]).row("sam").words, /Standard Customers start with this one \$80\.00 Pouch \(No Handle\) \$80\.00 Top Handles \$90\.00/, "a size without a price of its own says the style's");
assert.doesNotMatch(listed([{ ...sam, retailPrice: 0, yarnVariants: [], variationPhotos: {} }], { supplies }).row("sam").words, /to make|left/, "as long as there is no price, nothing is said of what is left of it");
for (const imageUrl of ["", AI]) assert.deepStrictEqual([...listed([{ ...sam, imageUrl, yarnVariants: sam.yarnVariants.slice(2), variationPhotos: {} }]).html.matchAll(/<img src="[^"]*\/([^/"]+)"/g)].map(([, file]) => file), ["handles.jpg"], `the photo is a size's when there is no real one of the style (${imageUrl})`);
assert.doesNotMatch(listed([sam]).words, /Not in the shop/, "a group without styles isn't there");
for (const id of ["evening", "chelsea", "gold", "bare"]) assert.doesNotMatch(list.row(id).words, /to make|left|%/, `no cost is made up for a style without yarn and parts ("${id}")`);
assert.doesNotMatch(list.words, /surcharge|yield|units|margin|master|tag|recipe|variation|reset/i, "nothing is left of the figures and boxes that did nothing");
assert.ok(listed([badged], { supplies }).row("sam").words.includes("Top Handles Hidden from customers"), "a size customers can't pick says so");
kept.hc_deleted_recipes = JSON.stringify(["chelsea-from-before", "Chelsea", "sam clutch"]);
assert.deepStrictEqual(listed(styles).ids.length, styles.length, "a style deleted before doesn't hide another one of that name");
const none = listed([]);
assert.deepStrictEqual(none.ids, [], "without a list the page doesn't make styles up");
assert.ok(none.words.includes("No styles here yet. If you expected some, refresh the page."), "it says that there are none");
const waiting = listed([], { isLoading: true }).words;
assert.ok(waiting.includes("Your styles show here as soon as they are loaded.") && !waiting.includes("No styles here yet"), "or, before the shop's list is here, that they aren't loaded");

// ---------- The window ----------
const windowFor = (style?: any, more: any = {}) => renderToStaticMarkup(createElement(StyleForm as any, { style, supplies, onSave: async () => "", onClose: nothing, ...more }));
const labels = (html: string) => [...html.matchAll(/<label[^>]*>(.*?)<\/label>/g)].map(([, label]) => words(label));
const samWindow = windowFor(sam);
const newWindow = windowFor();
assert.match(words(samWindow), /^Edit Sam Clutch/, "the window says which style it is");
assert.match(words(newWindow), /^New style/, "or that it is a new one");
assert.deepStrictEqual(labels(newWindow).filter((label) => !/photo|link/i.test(label)), ["Show in the shop Only you can see it.", "Name", "Price ($)", "Description", "Measurements", "Skeins of yarn", "Hook size"], "it only asks for what the shop or the studio uses");
assert.doesNotMatch(newWindow, /<input[^>]* value="[^"]+"|<textarea[^>]*>[^<]/, "nothing is filled in for a new style");
assert.ok(!newWindow.includes("go by this name"), "and nothing is said about renaming it");
assert.deepStrictEqual(
  ["price", "dimensions", "skeins"].map((box) => windowFor(fromPrices).match(new RegExp(`<input[^>]*id="size-s0-${box}"[^>]*>`))![0].match(/placeholder="([^"]*)"/)?.[1].replace(/&quot;/g, '"')),
  ["80", WIDE, "1.8"],
  "an empty box of a size shows what the style has"
);
assert.deepStrictEqual([7, 8].map((length) => windowFor({ ...sam, galleryPhotos: Array.from({ length }, (_, nth) => photo(`more${nth}`)) }).includes('id="style-more-link"')), [true, false], "eight more photos are enough");
assert.ok(words(windowFor({ ...sam, materials: [{ materialId: "ring", quantity: 2, isIncluded: false }] })).includes("D-ring Customers pay for it by itself, so it isn’t counted here"), "a part that is charged as an extra says so");
assert.deepStrictEqual([...samWindow.matchAll(/<option[^>]*>([^<]*)/g)].map(([, option]) => option), ["Add a part", "Clasp", "Gift box"], "a part that goes in already isn't there to pick again");
assert.strictEqual([...windowFor(badged).matchAll(/type="radio"/g)].length, 2, "customers can only start with a size that they can pick");
assert.ok(words(samWindow).includes("A box you leave empty is the same as the style."), "and the window says so");
assert.ok(words(samWindow).includes("Shown as the starting price. Customers pay the price of the size they pick."), "it says what the style's price is for when every size has its own");
assert.ok(words(windowFor(fromPrices)).includes("Shown as the starting price. A size without a price of its own costs this too."), "and when some don't");
assert.ok(!words(windowFor({ ...sam, yarnVariants: [], variationPhotos: {} })).includes("starting price"), "but not for a style without sizes");
assert.ok(words(windowFor({ ...sam, imageUrl: photo("Clutch_handle_beige") })).includes("This photo was made with AI, so the shop shows a real one instead."), "a photo the shop leaves out says so");
assert.ok(words(windowFor({ ...sam, description: "" })).includes("Left empty, customers read: Sculpted by hand from premium T-shirt yarn in our Dallas atelier."), "an empty description says what customers read instead");
assert.strictEqual(shop({ ...sam, description: "" }).description, "Sculpted by hand from premium T-shirt yarn in our Dallas atelier.", "and that is what they read");
assert.doesNotMatch(words(samWindow), /surcharge|cover|tag|master|category|recipe|variation|base64|inventory/i, "nothing is left of the boxes that did nothing");
const ids = [...samWindow.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id);
assert.strictEqual(new Set(ids).size, ids.length, "every box has an id of its own");

// ---------- What customers see ----------
assert.deepStrictEqual(shop(shown).galleryPhotos, [SIDE, INSIDE], "the shop hands over a style's other photos");
assert.deepStrictEqual([morePhotos(MAIN, [SIDE, MAIN, INSIDE, SIDE, ""]), morePhotos(MAIN, undefined)], [[SIDE, INSIDE], []], "customers can look at each of them once, besides the main one");
assert.deepStrictEqual([ownMeasurements(sam, sam.yarnVariants[0]), ownMeasurements(sam, sam.yarnVariants[2]), ownMeasurements(sam, {})], ["", '9.5" L x 9" H', ""], "a size only says its measurements when they aren't the style's");
assert.strictEqual(ownMeasurements({ dimensions: '9.5"  L x 5" W ' }, { dimensions: ' 9.5" L x 5" W' }), "", "another space doesn't make them different");
assert.deepStrictEqual([-1, 0, 1].map((nth) => photoCaption(nth, [SIDE, INSIDE], "Mini")), ["Front (Mini)", "2 of 3", "3 of 3"], "a photo is counted, and isn't given a name that was made up");
assert.deepStrictEqual([photoCaption(-1, [SIDE]), photoCaption(0, [photo("IMG_2401")], "Mini")], ["Front", "2 of 2, Interior Base Plate & Stud Rivets"], "one that the shop knows says what it shows");

// ---------- Saving ----------
const saved = await updateFirestoreRecipe("chelsea", { isProductionReady: false });
assert.deepStrictEqual([asked.length, asked[0].method, asked[0].at, asked[0].body, saved.ok], [1, "PUT", "/api/recipes/chelsea", { isProductionReady: false }, true], "a change is sent once, for that one style, with nothing but the change");
asked.length = 0;
const deleted = await deleteFirestoreRecipe("mini/1");
assert.deepStrictEqual([asked.length, asked[0].method, asked[0].at, deleted.ok], [1, "DELETE", "/api/recipes/mini%2F1", true], "a delete is sent once, for that one style");
answer = () => new Response(JSON.stringify({ success: false, error: "This isn't in the studio any more." }), { status: 409 });
for (const refused of [await updateFirestoreRecipe("sam", {}), await deleteFirestoreRecipe("sam")]) {
  assert.deepStrictEqual([refused.ok, refused.status, refused.body?.error], [false, 409, "This isn't in the studio any more."], "a refused change comes back with the server's reason");
}
answer = () => { throw new TypeError("Failed to fetch"); };
assert.deepStrictEqual([(await updateFirestoreRecipe("sam", {})).ok, (await deleteFirestoreRecipe("sam")).ok], [false, false], "without a connection nothing counts as saved");

console.log("Custom order styles checks passed");

/**
 * Settings (admin). The page keeps what the shop has next to what is typed, and sends only the parts that were
 * changed. A part that couldn't be loaded has no boxes, so a stand-in never goes back over what the shop really has.
 *
 * Run: npm run test:settings-form
 */
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { normalizePriceBuilderConfig } from "../src/lib/priceBuilder";
import { isAiPhoto } from "../src/lib/realPhotos";
import {
  afterSave, bagsForSteps, changedParts, firstPhotoChoices, inWords, isShopStyle, loadSettings, readSettingsFile, saveSettings, settingsFile, unsaved,
  type SettingsPart, type ShopSettings
} from "../src/lib/settingsForm";
import { STARTER_ORDER_STEPS } from "../src/lib/starterOrderSteps";
import { StudioSettingsHub } from "../src/StudioSettingsHub";

// ---------- A pretend shop ----------

const PHOTO = "https://res.cloudinary.com/k8ue88kp/image/upload/v1789295753/IMG_2274_1.jpg";
const kept = (): Record<string, any> => ({
  general: { depositPercent: 40 },
  socials: { instagram: "https://www.instagram.com/hook_an_chain", handle: "@hook_an_chain", tiktok: "https://www.tiktok.com/@hookandchain2", etsy: "", pinterest: "", facebook: "", tiktokHandle: "@hookandchain2" },
  hero: { imageUrl: PHOTO, title: "Chelsea in leopard", badge: "Heirloom #01", fallbackImage: "/icon-512.png", updatedAt: "2026-12-01" },
  story: { makerPhotoUrl: "", testimonials: [{ id: "t1", name: "Ana", quote: "I carry it everywhere.", photoUrl: "" }] },
  "price-builder": { ...normalizePriceBuilderConfig({ hourlyRate: 22, addOns: [{ id: "a1", name: "Fringe", price: 10, type: "flat" }] }), updatedAt: "2026-12-01" }
});
const ALL = Object.keys(kept()) as SettingsPart[];

let shop = kept();
let sent: Array<[string, any]> = [];
/** Addresses that answer with trouble: a status, 0 for no answer, or 200 for one that doesn't say what was saved. */
let trouble: Record<string, number> = {};
let limits: unknown[] = [];
globalThis.fetch = (async (at: string, options: any = {}) => {
  const part = at.replace("/api/config/", "");
  if (options.method === "POST") sent.push([part, JSON.parse(options.body)]);
  else limits.push(options.signal);
  if (trouble[part] === 0) throw new Error("Failed to fetch");
  if (trouble[part] === 200) return Response.json({ success: true });
  if (trouble[part]) return new Response(JSON.stringify({ error: "Could not load the default credentials" }), { status: trouble[part] });
  if (options.method === "POST") shop[part] = { ...shop[part], ...JSON.parse(options.body), updatedAt: "2026-12-23" };
  return Response.json({ success: true, data: shop[part] });
}) as any;

const start = () => { shop = kept(); sent = []; trouble = {}; };
const copy = <T,>(value: T): T => structuredClone(value);
/** What is sent after these boxes were changed. */
async function save(typed: (form: ShopSettings) => void, parts = ALL) {
  start();
  const inShop = (await loadSettings(ALL)) as ShopSettings;
  const form = copy(inShop);
  typed(form);
  return { ...(await saveSettings(parts, inShop, form, "Settings saved.")), inShop, form };
}

// ---------- Loading ----------

start();
const loaded = (await loadSettings(ALL)) as ShopSettings;
assert.deepEqual(Object.keys(loaded), ALL);
assert.deepEqual(loaded.general, { depositPercent: 40 });
assert.deepEqual(loaded.hero, { imageUrl: PHOTO, title: "Chelsea in leopard", badge: "Heirloom #01", fallbackImage: "/icon-512.png" });
assert.equal(loaded["price-builder"].hourlyRate, 22);
assert.ok(limits.length === ALL.length && limits.every((limit) => limit instanceof AbortSignal), "an answer that never comes isn't waited for");
const { timeout } = AbortSignal;
(AbortSignal as any).timeout = undefined;
assert.deepEqual(Object.keys(await loadSettings(ALL)), ALL, "a browser that can't set that limit loads them as well");
AbortSignal.timeout = timeout;
for (const status of [500, 401, 200, 0]) {
  trouble = { hero: status, story: status };
  assert.deepEqual(Object.keys(await loadSettings(ALL)), ["general", "socials", "price-builder"], `a part that couldn't be read is left out (${status || "no answer"})`);
}

// ---------- What counts as changed ----------

start();
const inShop = (await loadSettings(ALL)) as ShopSettings;
const changed = (typed: (form: ShopSettings) => void) => {
  const form = copy(inShop);
  typed(form);
  return changedParts(inShop, form);
};
assert.deepEqual(changed(() => {}), [], "nothing was changed");
assert.deepEqual(changed((f) => { f.general.depositPercent = "40"; }), [], "typing the same number is no change");
assert.deepEqual(changed((f) => { f.socials.etsy = " "; f.hero.title += " "; }), [], "nor is a space");
assert.deepEqual(changed((f) => { f["price-builder"].hourlyRate = null; }), [], "an emptied hourly rate stays as it was");
assert.deepEqual(changed((f) => { f.general.depositPercent = "35"; }), ["general"]);
assert.deepEqual(changed((f) => { f.socials.facebook = "hookandchain"; }), ["socials"]);
assert.deepEqual(changed((f) => { f.hero.badge = "New"; }), ["hero"]);
assert.deepEqual(changed((f) => { f.story.testimonials = []; }), ["story"]);
assert.deepEqual(changed((f) => { f["price-builder"].addOns[0].price = 12; }), ["price-builder"]);
assert.deepEqual(changedParts({ general: inShop.general }, { general: { depositPercent: "35" } }), ["general"], "parts that weren't loaded aren't looked at");
// "Close" names what would be lost
assert.deepEqual(unsaved(inShop, inShop), []);
assert.deepEqual(unsaved(inShop, { ...inShop, general: { depositPercent: "" }, story: { makerPhotoUrl: "", testimonials: [] } }), ["the deposit", "the About page"]);
assert.deepEqual([["a"], ["a", "b"], ["a", "b", "c"]].map(inWords), ["a", "a and b", "a, b and c"]);

// ---------- Saving ----------

const none = await save(() => {});
assert.deepEqual([sent, none.saved, none.message, none.isProblem], [[], {}, "Nothing to save: you haven't changed anything.", false]);

const deposit = await save((f) => { f.general.depositPercent = "35"; });
assert.deepEqual(sent, [["general", { depositPercent: 35 }]], "only what was changed is sent");
assert.deepEqual([deposit.saved, deposit.message, deposit.isProblem], [{ general: { depositPercent: 35 } }, "Settings saved.", false]);

await save((f) => { f.general.depositPercent = "35"; f.hero.title = " Chelsea "; }, ["hero"]);
assert.deepEqual(sent, [["hero", { imageUrl: PHOTO, title: "Chelsea", badge: "Heirloom #01", fallbackImage: "/icon-512.png" }]], "a tab's own button saves that tab");

const rate = await save((f) => { f["price-builder"].hourlyRate = null; f["price-builder"].rushFee = 20; });
assert.deepEqual([sent.length, sent[0][1].hourlyRate, sent[0][1].rushFee], [1, 22, 20], "with its box empty, the hourly rate saved before is kept");
assert.equal(rate.saved["price-builder"]?.hourlyRate, 22);

start();
trouble = { hero: 500 };
const half = await saveSettings(ALL, inShop, { ...inShop, general: { depositPercent: "35" }, hero: { ...inShop.hero, title: "New" } }, "Settings saved.");
assert.deepEqual([Object.keys(half.saved), half.isProblem], [["general"], true]);
assert.equal(half.message, "Couldn't save the first photo. Everything else was saved. Check your connection and try again.");
trouble = { hero: 0, story: 500 };
const both = await saveSettings(ALL, inShop, { ...inShop, story: { makerPhotoUrl: "", testimonials: [] }, hero: { ...inShop.hero, title: "New" } }, "Settings saved.");
assert.deepEqual([both.saved, both.message], [{}, "Couldn't save the first photo and the About page. Check your connection and try again."]);
trouble = { hero: 200 };
const unclear = await saveSettings(ALL, inShop, { ...inShop, hero: { ...inShop.hero, title: "New" } }, "Settings saved.");
assert.deepEqual([unclear.saved, unclear.message], [{}, "Couldn't save the first photo. Check your connection and try again."], "an answer that doesn't say what was saved is no \"saved\"");

// What the shop made of it shows in the boxes, unless somebody typed on meanwhile
const sentForm = { general: { depositPercent: "35.4" }, socials: inShop.socials };
const typedOn = { ...inShop.socials, facebook: "hookandchain" };
const savedParts = { general: { depositPercent: 35 }, socials: { ...inShop.socials, etsy: "https://www.etsy.com/shop/x" } };
assert.deepEqual(afterSave({ ...sentForm, socials: typedOn }, sentForm, savedParts), { general: { depositPercent: 35 }, socials: typedOn });

// Something that can't be saved as it is: the page says what, and sends nothing at all
const LINK = "That doesn't look like a photo link. It should start with https://.";
const problems: Array<[string, SettingsPart, (form: ShopSettings) => void]> = [
  ["The deposit needs to be a number from 1 to 100.", "general", (f) => { f.general.depositPercent = "150"; }],
  ["The deposit needs to be a number from 1 to 100.", "general", (f) => { f.general.depositPercent = ""; }],
  ["Add a photo link.", "hero", (f) => { f.hero.imageUrl = " "; }],
  [LINK, "hero", (f) => { f.hero.imageUrl = "chelsea"; }],
  [LINK, "story", (f) => { f.story.makerPhotoUrl = "my photo"; }],
  [LINK, "story", (f) => { f.story.testimonials[0].photoUrl = "ana.jpg"; }],
  ["Quote 2 has no words yet. Write what the customer said, or remove the quote.", "story", (f) => { f.story.testimonials.push({ id: "t2", name: "Bo", quote: " " }); }],
  ["One of your bag styles has no name. Give it a name, or remove it.", "price-builder", (f) => { f["price-builder"].bagStyles.push({ id: "s", name: "", basePrice: 50 }); }],
  ['Two of your bag styles are called "Mini Tote". Give one another name, or remove it.', "price-builder", (f) => {
    f["price-builder"].bagStyles.push({ id: "s1", name: "mini tote ", basePrice: 50 }, { id: "s2", name: "Mini Tote", basePrice: 60 });
  }],
  ["One of your add-ons has no name. Give it a name, or remove it.", "price-builder", (f) => { f["price-builder"].addOns[0].name = " "; }]
];
for (const [sentence, part, typed] of problems) {
  const stopped = await save((f) => { typed(f); f.socials.facebook = "hookandchain"; });
  assert.deepEqual([stopped.message, stopped.isProblem, stopped.stoppedAt, stopped.saved, sent], [sentence, true, part, {}, []], sentence);
}

// ---------- Prices ----------

const [backToDollars] = normalizePriceBuilderConfig({ addOns: [{ name: "Fringe", price: 10, type: "flat", pricingType: "percent" }] }).addOns;
assert.deepEqual([backToDollars.type, backToDollars.pricingType], ["flat", "flat"], "an add-on can go back from a percentage to dollars");
assert.equal(normalizePriceBuilderConfig({ addOns: [{ name: "Fringe", price: 10, pricingType: "percent" }] }).addOns[0].type, "percent", "an older add-on keeps its percentage");
const quoted = normalizePriceBuilderConfig({}, [{ name: "Bucket Bag", retailPrice: 0 }, { name: "Tote", retailPrice: 120 }]).bagStyles;
assert.deepEqual(["Bucket Bag", "Tote"].map((name) => quoted.find((style) => style.name === name)?.basePrice), [null, 120], "a style without a price has none in a quote either");
// These always come back on the list, with their usual price. The page offers no button that takes them off
assert.deepEqual(["Ella B", " chelsea mini", "Tote", "My own"].map((name) => isShopStyle(name, [{ name: "Tote" }])), [true, true, true, false]);

// ---------- The settings file ----------

assert.deepEqual(readSettingsFile(settingsFile(inShop)), inShop, "a file holds every part, and gives it back");
const older = readSettingsFile(JSON.stringify({ version: "1.0.0", storeName: "Hook & Chain", depositPercent: 30, laborRate: 24, materials: [{ id: "m" }] }), inShop);
assert.deepEqual(older, { general: { depositPercent: 30 }, "price-builder": { ...inShop["price-builder"], hourlyRate: 24 } }, "an older file fills in the deposit and the hourly rate, and nothing else");
for (const odd of ["", "{", "[]", "null", '"x"', '{"orders":[]}']) assert.equal(readSettingsFile(odd, inShop), null, `not a settings file: ${odd}`);

// ---------- Only real photos to pick from ----------

const recipes = [
  { id: "r1", name: "Sam Clutch", imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789077944/Clutch_nohandle_beige.jpg" },
  { id: "r2", name: "Tote", imageUrl: "https://example.com/tote.jpg" },
  { id: "r4", name: "Tote again", imageUrl: "https://example.com/tote.jpg" },
  { id: "r5", name: "No photo yet", imageUrl: "/logo.svg" },
  { id: "r3", name: "Unfinished", imageUrl: "https://example.com/draft.jpg", isDraft: true }
];
const choices = firstPhotoChoices(recipes);
assert.ok(choices.length >= 3);
assert.deepEqual(choices.filter((choice) => isAiPhoto(choice.imageUrl)), [], "no photo that the shop would swap for another one");
assert.equal(new Set(choices.map((choice) => choice.imageUrl)).size, choices.length, "each photo is listed once");
assert.deepEqual(choices.filter((choice) => choice.fromStyle).map((choice) => choice.name), ["Tote"], "of the styles, those that customers see and that have a photo of their own");

// ---------- The bags an order step can be for ----------

const usual = ["Chelsea Regular", "Chelsea Mini", "Chelsea Double", "Sam Clutch", "Ella B", "Custom Bag"];
const styles = [
  { id: "r1", name: "Sam Clutch" }, { id: "r2", name: "Chelsea" }, { id: "r4", name: "Gold Tote" }, { id: "r5", name: "Hidden Tote", isHidden: true },
  { id: "r6", name: "Top Handle" }, { id: 7, name: "Sample", retailPrice: 5 }, { id: "r8", name: "Evening Clutch" }
];
assert.deepEqual(bagsForSteps(styles).map((bag) => bag.id), [...usual, "r4", 7], "the usual bags, and every other style that isn't hidden. A clutch is asked the steps of the Sam Clutch");
assert.equal(new Set(STARTER_ORDER_STEPS.map((step) => step.id)).size, STARTER_ORDER_STEPS.length, "each example step has an id, so that adding them twice leaves one of each");

// ---------- The first picture ----------

const page = renderToStaticMarkup(createElement(StudioSettingsHub, { recipes: [], onClose: () => {} }));
assert.match(page, /Loading/, "until the settings are read the page says so");
assert.doesNotMatch(page, /<input|<textarea|<select/, "and has no boxes that could hold a stand-in");

console.log("settings form checks passed");

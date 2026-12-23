/**
 * Checks the editor for custom order styles: it lists each style the shop has saved, one button changes one
 * style, and a change is sent once.
 *
 * Run: npx tsx scripts/verify-style-editor.ts
 */
import assert from "node:assert";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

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

const { RecipeBuilderMatrix } = await import("../src/RecipeBuilderMatrix");
const { renameSize, sizeCalled, startingSize, withoutSize } = await import("../src/lib/bagSizes");
const { deleteFirestoreRecipe, updateFirestoreRecipe } = await import("../src/lib/firebase");

/** The editor's list: the id and the words of each row. */
function listed(recipes: any[]) {
  const html = renderToStaticMarkup(createElement(RecipeBuilderMatrix as any, { recipes, onSave: async () => true, showToast() {} }));
  const rows = html.split('data-testid="recipe-row-').slice(1).map((row) => ({
    id: row.slice(0, row.indexOf('"')),
    words: row.replace(/^[^>]*>/, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ")
  }));
  return { rows, ids: rows.map((row) => row.id), words: html.replace(/<[^>]*>/g, " ") };
}

// --- The list ---
const live = { retailPrice: 80, isProductionReady: true, isDraft: false, status: "Live" };
const hidden = { ...live, isProductionReady: false, isDraft: true, status: "Draft" };
const styles = [
  { id: "sam", name: "Sam Clutch", ...live },
  { id: "evening", name: "Evening Clutch", ...hidden },
  { id: "chelsea", name: "Chelsea", ...live },
  { id: "mini", name: "Chelsea Mini", ...live },
  { id: "again", name: "Chelsea", ...hidden },
  { id: "gold", name: "Gold Fold Bag", ...live },
  { id: "tests", name: "Greatest $5 Pouch", ...hidden },
  { id: "bare" }
];
assert.deepStrictEqual(listed(styles).ids, styles.map((each) => each.id), "each saved style is in the list once, whatever it is called");
assert.deepStrictEqual(listed([...styles, { id: "r1787629183219", name: "Chelsea - Test" }]).ids, styles.map((each) => each.id), "but for the duplicates from long ago");
assert.ok(listed(styles).rows.find((row) => row.id === "bare")!.words.includes("Untitled recipe"), "a style without a name can be seen too");
const shows = Object.fromEntries(listed(styles).rows.map((row) => [row.id, row.words.includes("In shop")]));
assert.deepStrictEqual([shows.chelsea, shows.mini, shows.again, shows.sam, shows.evening], [true, true, false, true, false], "each row says whether that very style is in the shop");

const priced = Object.fromEntries(listed([...styles, { id: "free", name: "Free Tote", ...hidden, retailPrice: 0 }]).rows.map((row) => [row.id, row.words]));
assert.ok(priced.sam.includes("$80.00"), "a row shows the style's price");
for (const id of ["bare", "free"]) {
  assert.ok(priced[id].includes("No price yet") && !priced[id].includes("%"), `a style without a price says so, and isn't given one ("${id}")`);
}

kept.hc_deleted_recipes = JSON.stringify(["chelsea-from-before", "Chelsea", "sam clutch"]);
assert.deepStrictEqual(listed(styles).ids, styles.map((each) => each.id), "a style deleted before doesn't hide another one of that name");

const none = listed([]);
assert.deepStrictEqual(none.ids, [], "without a list the editor doesn't make styles up");
assert.ok(none.words.includes("No recipes here yet. If you expected some, refresh the page."), "it says that there are none");
assert.doesNotMatch(listed(styles).words, /reset/i, "no button puts old styles and prices back");

// --- Saving ---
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

// --- A style's sizes ---
const prices = { "No handle": 80, Standard: 90, Mini: 60 };
assert.deepStrictEqual(Object.entries(renameSize(prices, "Standard", "With handle")), [["No handle", 80], ["With handle", 90], ["Mini", 60]], "a size with a new name keeps what it has, and its place");
assert.deepStrictEqual(Object.entries(withoutSize(prices, "Standard")), [["No handle", 80], ["Mini", 60]], "a size that is removed takes only its own along");
assert.deepStrictEqual(prices, { "No handle": 80, Standard: 90, Mini: 60 }, "the list on screen isn't changed underneath");
const sizes = Object.keys(prices);
assert.deepStrictEqual([sizeCalled(sizes, " standard "), sizeCalled(sizes, "Stand")], ["Standard", undefined], "a name counts as taken whatever its capitals, but not when it only starts the same");
assert.deepStrictEqual([startingSize(sizes, "Standard"), startingSize(sizes, "mini")], ["Standard", "Mini"], "customers start with the size chosen for that");
assert.deepStrictEqual([startingSize(sizes, ""), startingSize(sizes, "Gone")], ["No handle", "No handle"], "or with the first, when none is chosen or the chosen one is gone");

console.log("Custom order styles editor checks passed");

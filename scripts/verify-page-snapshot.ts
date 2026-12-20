/**
 * Checks the HTML sent before the app loads: each page's own heading and the
 * ready-to-ship product list for search engines. Run: npm run test:page-snapshot
 */
import assert from "assert";
import { applyStorefrontHtml, renderProductListJsonLd } from "../src/lib/storefrontSnapshot";
import { PAGE_META } from "../src/lib/pageMeta";

const template = `<html><head><title>x</title><link rel="canonical" href="https://hookandchain.co/" /></head><body><main id="root" role="main"></main></body></html>`;
const bags = [
  { name: "Sam Clutch - Black", slug: "sam-clutch-black", price: 110, stock: 1, isBuyable: true, imageUrl: "https://res.cloudinary.com/x/a.jpg" },
  { name: "Chelsea - Blue", slug: "chelsea-blue", price: 110, stock: 0, isBuyable: false },
  { name: "Ella B - Floral", slug: "ella-b-floral", price: 110, stock: 1, isBuyable: true, onHold: true },
  { name: "Bad </script><b>", slug: "bad", price: 90, stock: 1, isBuyable: true }
];

// Product list: only bags for sale now, valid JSON, script-safe.
const list = renderProductListJsonLd(bags);
assert.ok(!list.includes("</script>"), "a bag name cannot close the script tag");
const data = JSON.parse(list);
assert.strictEqual(data["@type"], "ItemList");
assert.deepStrictEqual(
  data.itemListElement.map((i: any) => i.item.name),
  ["Sam Clutch - Black", "Bad </script><b>"],
  "sold and on-hold bags are left out"
);
const first = data.itemListElement[0].item;
assert.strictEqual(first.offers.price, "110.00");
assert.strictEqual(first.offers.availability, "https://schema.org/InStock");
assert.strictEqual(first.url, "https://hookandchain.co/boutique/sam-clutch-black");
assert.strictEqual(renderProductListJsonLd([bags[1]]), "", "nothing for sale, no list");

// Each page gets its own heading and intro.
for (const key of ["about", "commission", "contact", "policies", "boutique", "archive", "markets", "leather"] as const) {
  const meta = PAGE_META[key];
  const html = applyStorefrontHtml(template, { bags, title: meta.title, description: meta.description, canonical: meta.canonical, page: meta });
  assert.ok(html.includes(`<h1>${meta.heading!.replace(/&/g, "&amp;")}</h1>`), `${key} has its own heading`);
  assert.ok(!html.includes("<h1>Hook &amp; Chain</h1>"), `${key} does not repeat the home heading`);
  assert.ok(!html.includes("hc-product-list"), `${key} has no product list unless asked`);
}

const home = applyStorefrontHtml(template, { bags, productList: true });
assert.ok(home.includes("<h1>Hook &amp; Chain</h1>"), "home keeps its heading");
assert.ok(home.includes('id="hc-product-list"'), "home has the product list");
assert.ok(!applyStorefrontHtml(template, { bags, productList: true, noIndex: true }).includes("hc-product-list"), "no list on a missing page");

console.log("page snapshot checks passed");

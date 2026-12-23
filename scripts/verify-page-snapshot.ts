/**
 * Checks the HTML sent before the app loads: each page's own heading and the
 * ready-to-ship product list for search engines. Run: npm run test:page-snapshot
 */
import assert from "assert";
import { applyStorefrontHtml, renderLeatherListJsonLd, renderProductListJsonLd } from "../src/lib/storefrontSnapshot";
import { bagSearchDescription, bagSearchTitle } from "../src/lib/bagSearchText";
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
assert.ok(first.description && first.offers.shippingDetails && first.offers.hasMerchantReturnPolicy, "each bag has the details Google asks for");
assert.strictEqual(renderProductListJsonLd([bags[1]]), "", "nothing for sale, no list");

// Each page gets its own heading and intro.
for (const key of ["about", "commission", "contact", "policies", "terms", "boutique", "archive", "markets", "leather"] as const) {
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

// Search titles say what the bag is, and stock notes read as sentences.
const sparkle = {
  name: "Sam Clutch - Red sparkle",
  description: "Base Item: Sam Clutch\nColor/Yarn: Red (P)\nAdditions: Top Handle, Gold hardware , Bottom Base"
};
assert.strictEqual(bagSearchTitle(sparkle, 110), "Sam Clutch - Red sparkle Crochet Bag — $110.00 | Hook & Chain • Dallas");
assert.strictEqual(bagSearchTitle({ name: "Handcrafted Crochet Bag" }, 0), "Handcrafted Crochet Bag | Hook & Chain • Dallas");
assert.strictEqual(
  bagSearchDescription(sparkle, "In stock."),
  "Sam Clutch crochet bag in Red, made by hand in Dallas, Texas. T-shirt yarn, top handle, gold hardware, bottom base. In stock. Free shipping or Dallas studio pickup."
);
assert.strictEqual(
  bagSearchDescription({ name: "Ella B - Floral", description: "Premium T-shirt yarn, gold hardware." }, "On hold."),
  "Ella B crochet bag in Floral, made by hand in Dallas, Texas. Premium T-shirt yarn, gold hardware. On hold. Free shipping or Dallas studio pickup."
);

// The leather page lists the leather bags, with prices that survive the HTML replace.
const leather = [
  { id: "a", name: "Belgrave 25", size: "25 cm", colour: "Orange", details: "Togo leather.", price: 1100, photos: ["https://res.cloudinary.com/x/b.jpg"], status: "available" as const },
  { id: "b", name: "Belgrave 31", size: "31 cm", colour: "Caramel", details: "", price: 350, photos: [], status: "on-hold" as const }
];
const leatherHtml = applyStorefrontHtml(template, { bags, page: PAGE_META.leather, leather });
assert.ok(leatherHtml.includes("Belgrave 25, 25 cm, Orange — $1,100 — Available. Togo leather."));
assert.ok(leatherHtml.includes("Belgrave 31, 31 cm, Caramel — $350 — On hold"));
assert.ok(leatherHtml.includes('id="hc-leather-list"'));
const leatherItems = JSON.parse(renderLeatherListJsonLd(leather)).itemListElement.map((i: any) => i.item);
assert.deepStrictEqual(leatherItems[0].image, leather[0].photos);
assert.strictEqual(leatherItems[1].offers.availability, "https://schema.org/OutOfStock", "a bag on hold is not offered as in stock");
assert.ok(!home.includes("hc-leather-list"), "only the leather page lists leather bags");

console.log("page snapshot checks passed");

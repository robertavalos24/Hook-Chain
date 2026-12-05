import fs from "fs";
import path from "path";
import { applyStorefrontHtml } from "../src/lib/storefrontSnapshot";

const indexPath = path.resolve(process.cwd(), "index.html");
const raw = fs.readFileSync(indexPath, "utf-8");

const fixtureHtml = applyStorefrontHtml(raw, {
  bags: [
    {
      name: "The Sam Clutch",
      slug: "sam-clutch-black",
      price: 110,
      stock: 1,
      isBuyable: true,
      description: "Black clutch crocheted in the Dallas studio.",
      dimensions: "9.5 x 5.5 in",
      material: "Recycled t-shirt yarn"
    },
    {
      name: "Chelsea - Leopard",
      slug: "chelsea-leopard",
      price: 80,
      stock: 0,
      isBuyable: false,
      description: "Leopard Chelsea, sold."
    }
  ],
  title: "Hook & Chain | One-of-a-Kind Crochet Bags • Dallas 75219",
  description:
    "Hook & Chain is a Dallas studio (75219) selling one-of-a-kind, ready-to-ship crochet bags. Free shipping or Dallas studio pickup. Custom commissions are available separately.",
  canonical: "https://hookandchain.co/"
});

const failures: string[] = [];
const expect = (condition: boolean, message: string) => {
  if (!condition) failures.push(message);
};

expect(fixtureHtml.includes("Sam Clutch"), "fixture should include Sam Clutch");
expect(!fixtureHtml.includes("The Sam Clutch"), "fixture should strip a leading The");
expect(fixtureHtml.includes('href="/boutique/sam-clutch-black"'), "fixture should link the product page");
expect(fixtureHtml.includes("$110.00"), "fixture should include the price");
expect(fixtureHtml.includes("Free shipping or Dallas studio pickup"), "fixture should include shipping policy");
expect(fixtureHtml.includes("All sales are final"), "fixture should include the refund policy");
expect(fixtureHtml.includes('href="/contact"'), "defect line should point at the contact page");
expect(!fixtureHtml.includes("hookanchain@gmail.com"), "prerendered policies should not publish the studio inbox");
expect(fixtureHtml.includes('href="/policies"'), "fixture should link policies");
expect(!/name="keywords"/i.test(fixtureHtml), "keywords tag should be removed");
expect(!/twitter:site/i.test(fixtureHtml), "twitter:site should be removed");
expect(!/twitter:creator/i.test(fixtureHtml), "twitter:creator should be removed");
expect(!fixtureHtml.includes(">Product Title<"), "empty hover title should not remain");
expect(fixtureHtml.includes("one-of-a-kind, ready-to-ship"), "homepage description should match the shop");

const catalogResponse = await fetch("https://hookandchain.co/api/public/catalog");
if (!catalogResponse.ok) {
  failures.push(`public catalog request failed: ${catalogResponse.status}`);
} else {
  const catalog = await catalogResponse.json();
  const bags = Array.isArray(catalog?.data?.allReadyMadeBags) ? catalog.data.allReadyMadeBags : [];
  const liveHtml = applyStorefrontHtml(raw, {
    bags: bags.map((bag: any) => ({
      name: String(bag.name || ""),
      slug: String(bag.slug || ""),
      price: Number(bag.price || 0),
      stock: Number(bag.stock || 0),
      isBuyable: Boolean(bag.isBuyable),
      onHold: Boolean(bag.onHold),
      description: String(bag.description || ""),
      dimensions: String(bag.dimensions || ""),
      material: String(bag.material || bag.color || "")
    })),
    title: "Hook & Chain | One-of-a-Kind Crochet Bags • Dallas 75219",
    description:
      "Hook & Chain is a Dallas studio (75219) selling one-of-a-kind, ready-to-ship crochet bags. Free shipping or Dallas studio pickup. Custom commissions are available separately.",
    canonical: "https://hookandchain.co/"
  });
  const outDir = "/tmp/hc-prerender";
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "index.html"), liveHtml);
  const held = bags.find((bag: any) => bag?.onHold && bag?.slug);
  if (held) {
    expect(liveHtml.includes("— On hold"), "a checkout hold should read On hold in the storefront snapshot");
  }
  const sample = bags.find((bag: any) => bag?.isBuyable && bag?.slug);
  if (sample) {
    const productHtml = applyStorefrontHtml(raw, {
      bags: bags.map((bag: any) => ({
        name: String(bag.name || ""),
        slug: String(bag.slug || ""),
        price: Number(bag.price || 0),
        stock: Number(bag.stock || 0),
        isBuyable: Boolean(bag.isBuyable),
        description: String(bag.description || "")
      })),
      focus: {
        name: String(sample.name),
        slug: String(sample.slug),
        price: Number(sample.price || 0),
        stock: Number(sample.stock || 0),
        isBuyable: true,
        description: String(sample.description || "")
      },
      title: `${sample.name} — $${Number(sample.price).toFixed(2)} | Hook & Chain • Dallas 75219`,
      description: `${sample.name} ($${Number(sample.price).toFixed(2)}) — one-of-a-kind crochet bag by Hook & Chain in Dallas, TX 75219. In stock. Free shipping or Dallas studio pickup.`,
      canonical: `https://hookandchain.co/boutique/${sample.slug}`
    });
    fs.mkdirSync(path.join(outDir, "boutique"), { recursive: true });
    fs.writeFileSync(path.join(outDir, "boutique", `${sample.slug}.html`), productHtml);
    expect(productHtml.includes(String(sample.name).replace(/^The\s+/i, "")), "product html should include the live bag name");
    expect(productHtml.includes(`$${Number(sample.price).toFixed(2)}`), "product html should include the live price");
    expect(productHtml.includes(`<title>${sample.name}`), "product html should have a unique title");
  } else {
    failures.push("live catalog had no buyable bag to render");
  }
  expect(liveHtml.includes("Sam Clutch - Black"), "live catalog render should include Sam Clutch - Black");
  expect(liveHtml.includes('href="/boutique/chelsea-leopard"'), "live catalog render should link Chelsea - Leopard");
  console.log(`Rendered ${bags.length} live bags to ${outDir}/index.html`);
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("Storefront HTML checks passed.");

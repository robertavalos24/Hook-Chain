/**
 * Checks the printable shipping (address) label helpers. Run: npm run test:shipping-label
 */
import assert from "assert";
import {
  buildShippingLabelData,
  renderShippingLabelDocument,
  splitAddressLines
} from "../src/lib/shippingLabel";

assert.deepStrictEqual(splitAddressLines("123 Main St, Apt 4, Dallas, TX 75219"), ["123 Main St", "Apt 4", "Dallas, TX 75219"]);
assert.deepStrictEqual(splitAddressLines("123 Main St, Dallas, TX, 75219"), ["123 Main St", "Dallas, TX 75219"]);
assert.deepStrictEqual(splitAddressLines("123 Main St\nDallas, TX 75219"), ["123 Main St", "Dallas, TX 75219"]);
assert.deepStrictEqual(splitAddressLines("123 Main St, Dallas, TX 75219, USA"), ["123 Main St", "Dallas, TX 75219", "USA"]);
assert.deepStrictEqual(splitAddressLines("  "), []);

const order = {
  orderId: "HC-1042",
  customerName: "Sam Rivera",
  shippingAddress: "500 Elm St, Austin, TX 78701",
  deliveryMethod: "shipping",
  recipeName: "Sam Clutch",
  yarnColorName: "Emerald Green"
};
const label = buildShippingLabelData(order, { returnAddress: "Hook & Chain Studio\nDallas, TX 75219" });
assert.strictEqual(label.orderId, "HC-1042");
assert.strictEqual(label.toName, "Sam Rivera");
assert.deepStrictEqual(label.toLines, ["500 Elm St", "Austin, TX 78701"]);
assert.strictEqual(label.itemSummary, "Sam Clutch · Emerald Green");
assert.deepStrictEqual(label.warnings, []);

assert.ok(buildShippingLabelData({ ...order, shippingAddress: "" }).warnings.some((w) => w.includes("no shipping address")));
assert.ok(buildShippingLabelData({ ...order, shippingAddress: "500 Elm St, Austin" }).warnings.some((w) => w.includes("ZIP")));
assert.ok(
  buildShippingLabelData({ ...order, deliveryMethod: "pickup", shippingAddress: "Dallas Studio Pickup (75219)" }).warnings.some((w) => w.includes("pickup"))
);

// Customer text is escaped, never treated as markup.
const html = renderShippingLabelDocument([buildShippingLabelData({ ...order, customerName: "<script>x</script>" })], "4x6");
assert.ok(!html.includes("<script>x"), "name is escaped");
assert.ok(html.includes("&lt;script&gt;"));
assert.ok(html.includes("size: 4in 6in"));
assert.ok(renderShippingLabelDocument([label], "letter").includes("size: letter"));

console.log("shipping label checks passed");

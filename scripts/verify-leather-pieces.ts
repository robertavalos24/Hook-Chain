/**
 * Checks leather piece validation and ordering. Run: npm run test:leather
 */
import assert from "assert";
import { existsSync } from "fs";
import { cleanLeatherPieceInput, parseLeatherPrice, sortLeatherPieces, formatLeatherPrice, whiteBackgroundUrl, hasWhiteBackground, retouchedPhoto, publicLeatherFields, leatherEarnings, leatherMaking, FIRST_LEATHER_BAGS, LEATHER_QUICK_STATUSES, LEATHER_STATUS_LABEL } from "../src/lib/leatherPieces";

assert.equal(parseLeatherPrice("$1,250"), 1250);
assert.equal(parseLeatherPrice("450.00"), 450);
assert.equal(parseLeatherPrice(395), 395);
assert.ok(Number.isNaN(parseLeatherPrice("abc")));
assert.ok(Number.isNaN(parseLeatherPrice("")));
assert.equal(formatLeatherPrice(1250), "$1,250");

const ok = cleanLeatherPieceInput({
  name: "  Caramel  top handle ",
  size: "31 cm",
  colour: "Caramel",
  price: "$650",
  status: "available",
  photos: "https://res.cloudinary.com/k8ue88kp/image/upload/Leather/a.jpg\nhttp://insecure.example/x.jpg\njavascript:alert(1)\nhttps://res.cloudinary.com/k8ue88kp/image/upload/Leather/a.jpg"
});
assert.ok(ok.ok);
if (ok.ok) {
  assert.equal(ok.piece.name, "Caramel top handle");
  assert.equal(ok.piece.price, 650);
  assert.deepEqual(ok.piece.photos, ["https://res.cloudinary.com/k8ue88kp/image/upload/Leather/a.jpg"]);
  assert.equal(ok.piece.visible, true);
}
assert.ok(!cleanLeatherPieceInput({ name: "", price: 100 }).ok);
assert.ok(!cleanLeatherPieceInput({ name: "Bag", price: "" }).ok);
assert.ok(!cleanLeatherPieceInput({ name: "Bag", price: 0 }).ok);
assert.ok(!cleanLeatherPieceInput({ name: "Bag", price: 999999 }).ok);
const bad = cleanLeatherPieceInput({ name: "Bag", price: 10, status: "weird", visible: false });
assert.ok(bad.ok && bad.piece.status === "available" && bad.piece.visible === false);

const held = cleanLeatherPieceInput({ name: "Bag", price: 10, status: "on-hold" });
assert.ok(held.ok && held.piece.status === "on-hold", "a bag on hold stays on hold when saved");
const soldBag = cleanLeatherPieceInput({ name: "Bag", price: 10, status: "sold-out" });
assert.ok(soldBag.ok && soldBag.piece.status === "sold-out" && soldBag.piece.visible === true, "a sold bag keeps showing on the page");
assert.deepEqual(LEATHER_QUICK_STATUSES.map((s) => LEATHER_STATUS_LABEL[s]), ["Available", "On hold", "Sold"]);

const sorted = sortLeatherPieces([
  { id: "a", status: "sold-out" as const, sortOrder: 0, createdAt: "2026-01-03" },
  { id: "b", status: "available" as const, sortOrder: 2, createdAt: "2026-01-01" },
  { id: "c", status: "made-to-order" as const, sortOrder: 1, createdAt: "2026-01-02" },
  { id: "d", status: "on-hold" as const, sortOrder: 3, createdAt: "2026-01-04" }
]);
assert.deepEqual(sorted.map((p) => p.id), ["c", "b", "d", "a"]);

const raw = "https://res.cloudinary.com/k8ue88kp/image/upload/v123/hook-chain/leather/abc.jpg";
const white = whiteBackgroundUrl(raw);
assert.ok(white.startsWith("https://res.cloudinary.com/k8ue88kp/image/upload/e_background_removal/"));
assert.ok(white.endsWith("/v123/hook-chain/leather/abc.jpg"));
assert.ok(hasWhiteBackground(white) && !hasWhiteBackground(raw));
assert.equal(whiteBackgroundUrl(white), white);
assert.equal(whiteBackgroundUrl("https://example.com/a.jpg"), "https://example.com/a.jpg");

// The Belgrave 31's two retouched photos are swapped in; every other photo is left alone.
const belgrave31 = FIRST_LEATHER_BAGS.find((b) => b.id === "belgrave-31-caramel")!.photos;
assert.deepEqual(belgrave31.map(retouchedPhoto), ["/leather-photos/belgrave-31-cream-front.jpg", "/leather-photos/belgrave-31-cream-charm.jpg", belgrave31[2]]);
assert.equal(retouchedPhoto("https://example.com/a.jpg"), "https://example.com/a.jpg");
for (const photo of belgrave31.slice(0, 2).map(retouchedPhoto)) assert.ok(existsSync(`public${photo}`), `${photo} is missing`);

// Cost and hours: typed in the studio, never sent to shoppers.
const made = (extra: object) => {
  const read = cleanLeatherPieceInput({ name: "Bag", price: 1100, ...extra });
  return read.ok ? [read.piece.cost, read.piece.hours] : "refused";
};
assert.deepEqual(made({ cost: "$1,085.55", hours: "12.5" }), [1085.55, 12.5]);
assert.deepEqual(made({ cost: "", hours: null }), [null, null], "an emptied box clears the number");
assert.deepEqual(made({}), [undefined, undefined], "a save that doesn't send them leaves them alone");
assert.deepEqual(made({ cost: 0, hours: 0 }), [0, 0]);
for (const wrong of [{ cost: "lots" }, { cost: -5 }, { cost: 20001 }, { hours: "2 days" }, { hours: 1001 }]) assert.equal(made(wrong), "refused");
const shown = publicLeatherFields({ ...FIRST_LEATHER_BAGS[0], cost: 120, hours: 14, soldOrderId: "leather_1" });
assert.deepEqual(Object.keys(shown), ["id", "name", "size", "colour", "details", "price", "photos", "status"]);
const preordered = publicLeatherFields({ ...FIRST_LEATHER_BAGS[0], cost: 120, hours: 14, soldOrderId: "leather_1", preorder: true, preorderReady: "2099-03-15" });
assert.deepEqual(Object.keys(preordered), [...Object.keys(shown), "preorder", "preorderReady"], "preorders add only the switch and the ready date");

assert.deepEqual(leatherEarnings(1100, 120, 14), { kept: 980, perHour: 70 });
assert.deepEqual(leatherEarnings(1100, 120, null), { kept: 980, perHour: null });
assert.deepEqual(leatherEarnings(1100, null, 14), { kept: null, perHour: null });

const costed = [{ id: "a", cost: 120, hours: 14 }, { id: "b", cost: 80.5, hours: null }, { id: "c" }];
const line = (id: string) => ({ id, name: id, price: 100, quantity: 1, material: "leather" });
assert.deepEqual(leatherMaking({ material: "leather", bagId: "a" }, costed), { cost: 120, hours: 14, missing: 0 });
assert.deepEqual(leatherMaking({ items: [line("a"), { id: "y", name: "Ella B", price: 85 }] }, costed), { cost: 120, hours: 14, missing: 0 }, "crochet bags don't count");
assert.deepEqual(leatherMaking({ items: [{ item: line("a"), quantity: 1 }, line("b")] }, costed), { cost: 200.5, hours: null, missing: 0 });
assert.deepEqual(leatherMaking({ items: [line("c")] }, costed), { cost: 0, hours: null, missing: 1 });
assert.deepEqual(leatherMaking({ bagId: "a" }, costed), { cost: 0, hours: null, missing: 0 }, "a crochet order has no leather cost");

console.log("leather piece checks passed");

// The first bags must pass the same checks as a bag saved from admin.
for (const bag of FIRST_LEATHER_BAGS) {
  const cleaned = cleanLeatherPieceInput(bag);
  if (!cleaned.ok) throw new Error(`First bag ${bag.id} is not valid`);
  if (!/^[a-z0-9-]{6,40}$/.test(bag.id)) throw new Error(`First bag id ${bag.id} has the wrong shape`);
  if (!bag.photos.every((u) => u.startsWith("https://res.cloudinary.com/k8ue88kp/"))) throw new Error(`First bag ${bag.id} has a photo outside the studio's Cloudinary`);
}
console.log("first leather bags checks passed");

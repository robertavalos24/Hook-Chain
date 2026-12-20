/**
 * Checks leather piece validation and ordering. Run: npm run test:leather
 */
import assert from "assert";
import { cleanLeatherPieceInput, parseLeatherPrice, sortLeatherPieces, formatLeatherPrice, whiteBackgroundUrl, hasWhiteBackground, FIRST_LEATHER_BAGS } from "../src/lib/leatherPieces";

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

const sorted = sortLeatherPieces([
  { id: "a", status: "sold-out" as const, sortOrder: 0, createdAt: "2026-01-03" },
  { id: "b", status: "available" as const, sortOrder: 2, createdAt: "2026-01-01" },
  { id: "c", status: "made-to-order" as const, sortOrder: 1, createdAt: "2026-01-02" }
]);
assert.deepEqual(sorted.map((p) => p.id), ["c", "b", "a"]);

const raw = "https://res.cloudinary.com/k8ue88kp/image/upload/v123/hook-chain/leather/abc.jpg";
const white = whiteBackgroundUrl(raw);
assert.ok(white.startsWith("https://res.cloudinary.com/k8ue88kp/image/upload/e_background_removal/"));
assert.ok(white.endsWith("/v123/hook-chain/leather/abc.jpg"));
assert.ok(hasWhiteBackground(white) && !hasWhiteBackground(raw));
assert.equal(whiteBackgroundUrl(white), white);
assert.equal(whiteBackgroundUrl("https://example.com/a.jpg"), "https://example.com/a.jpg");

console.log("leather piece checks passed");

// The first bags must pass the same checks as a bag saved from admin.
for (const bag of FIRST_LEATHER_BAGS) {
  const cleaned = cleanLeatherPieceInput(bag);
  if (!cleaned.ok) throw new Error(`First bag ${bag.id} is not valid`);
  if (!/^[a-z0-9-]{6,40}$/.test(bag.id)) throw new Error(`First bag id ${bag.id} has the wrong shape`);
  if (!bag.photos.every((u) => u.startsWith("https://res.cloudinary.com/k8ue88kp/"))) throw new Error(`First bag ${bag.id} has a photo outside the studio's Cloudinary`);
}
console.log("first leather bags checks passed");

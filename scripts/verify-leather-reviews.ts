/**
 * Asks the buyers of sold leather bags for a review through the built server, with a pretend mailbox: bags sold
 * with an order, bags marked sold by hand, the review itself and where it shows. Nothing leaves this computer.
 * Run after `npm run build`:  npm run test:leather-reviews
 */
import assert from "assert";
import { readBuyerToAsk, reviewMaterial } from "../src/lib/leatherPieces";
import { buildReviewRequests } from "../src/lib/reviewRequests";
import { startStudioServer } from "./studioServer";

const { ask, askAsCustomer, tell, saved, paths, log, stop } = await startStudioServer(Number(process.env.LEATHER_REVIEWS_PORT || 3971), {
  SMTP_USER: "studio@example.com",
  SMTP_PASS: "made-up",
  OWNER_NOTIFY_EMAIL: "off"
});

const bag = (id: string, over: any = {}) => ({ id, name: "Belgrave 25", size: "25 cm", colour: "Orange", details: "", price: 1100, photos: ["https://res.cloudinary.com/k8ue88kp/image/upload/v1/bag.jpg"], status: "sold-out", visible: true, sortOrder: 1, ...over });
const order = (id: string, bagId: string, over: any = {}) => ({ id, orderId: id, material: "leather", bagId, bagName: "Belgrave 25 - Orange", customerName: "Ana Ruiz", customerEmail: "ana@example.com", status: "Shipped", amountPaid: 1100, total: 1100, createdAt: "2026-12-01T10:00:00.000Z", ...over });
const listed = async (id: string) => (await ask("GET", "/api/leather-pieces")).body.data.find((p: any) => p.id === id);
const askFor = (id: string, body?: any) => ask("POST", `/api/leather-pieces/${id}/review-request`, body);
const mails = () => tell({ mails: true });
const linkIn = (mail: any) => mail.text.match(/\/review\/(\S+)/)[1];
const leatherPage = async () => (await askAsCustomer("GET", "/api/public/reviews?material=leather")).body.reviews;

async function run() {
  // ---- The rules ----
  assert.deepStrictEqual(readBuyerToAsk({ name: " Ben  Cho ", email: "BEN@example.com" }), { name: "Ben Cho", email: "ben@example.com" });
  for (const wrong of [{ email: "ben@example.com" }, { name: "Ben" }, { name: "Ben", email: "ben@" }]) assert.ok("error" in readBuyerToAsk(wrong));
  const ids = new Set(["b1"]);
  assert.deepStrictEqual([{ bagId: "b1" }, { bagId: "navy" }, { bagId: "gone", material: "leather" }, { material: "mixed" }].map((r) => reviewMaterial(r, ids)), ["leather", "crochet", "leather", "mixed"]);
  assert.strictEqual(buildReviewRequests([order("o", "b1")], new Set())[0].bags[0].material, "leather");

  await tell({
    seed: {
      "leatherPieces/online": bag("online", { soldOrderId: "leather_1" }),
      "leatherPieces/walkup": bag("walkup", { soldOrderId: "sale_1" }),
      "leatherPieces/refunded": bag("refunded", { soldOrderId: "leather_2" }),
      "leatherPieces/by-hand": bag("by-hand", { name: "Belgrave 31", colour: "Caramel" }),
      "leatherPieces/for-sale": bag("for-sale", { status: "available" }),
      "orders/leather_1": order("leather_1", "online", { status: "Paid In Full" }),
      "orders/leather_2": order("leather_2", "refunded", { status: "Refunded" }),
      "orders/sale_1": { id: "sale_1", orderId: "sale_1", material: "leather", origin: "Studio_In_Person", items: [{ id: "walkup", name: "Belgrave 25", quantity: 1, price: 1100, material: "leather" }], totalAmount: 1100, status: "Paid & Complete", customerName: "Walk-up Customer", customerEmail: "", createdAt: "2026-12-02T10:00:00.000Z" },
      "reviews/r1": { id: "r1", bagId: "navy", bagName: "Chelsea", bagSlug: "chelsea", rating: 5, customerFirstName: "Mia", text: "Crochet through and through", approved: true, createdAt: "2026-12-01T10:00:00.000Z" }
    }
  });

  // ---- What the studio sees on each bag ----
  const online = (await listed("online")).review;
  assert.deepStrictEqual([online.customerName, online.customerEmail, online.hasOrder, online.arrived, online.state], ["Ana Ruiz", "ana@example.com", true, false, "not-asked"]);
  assert.deepStrictEqual([(await listed("by-hand")).review.hasOrder, (await listed("refunded")).review.hasOrder], [false, false], "a refunded order didn't sell the bag");
  assert.strictEqual((await listed("for-sale")).review, undefined);

  // ---- A bag with an order ----
  assert.strictEqual((await askAsCustomer("POST", "/api/leather-pieces/online/review-request")).status, 401, "only the studio can");
  assert.strictEqual((await askFor("for-sale", { name: "Ben", email: "ben@example.com" })).status, 409);
  const first = await askFor("online");
  assert.strictEqual(first.status, 200, JSON.stringify(first.body));
  assert.ok(first.body.order.reviewRequestDispatchedAt);
  assert.deepStrictEqual([(await mails()).at(-1).to, linkIn((await mails()).at(-1))], ["ana@example.com", "leather_1"]);
  assert.strictEqual((await listed("online")).review.state, "asked");

  // ---- A register sale without an email: it is typed in, and kept on the order ----
  assert.strictEqual((await askFor("walkup")).status, 400);
  assert.strictEqual((await askFor("walkup", { name: "Cy Fox", email: "cy@example.com" })).status, 200);
  assert.deepStrictEqual([(await saved("orders/sale_1")).customerEmail, (await saved("orders/sale_1")).customerName], ["cy@example.com", "Cy Fox"]);
  assert.ok((await mails()).at(-1).text.includes("Hi Cy,"));

  // ---- A bag marked sold by hand ----
  assert.strictEqual((await askFor("by-hand", { name: "Ben", email: "ben@" })).status, 400);
  assert.strictEqual((await mails()).length, 2, "nothing goes to an address that can't be right");
  const orders = await paths("orders");
  assert.strictEqual((await askFor("by-hand", { name: "Ben Cho", email: "wrong@example.com" })).status, 200);
  const firstLink = linkIn((await mails()).at(-1));
  assert.strictEqual((await askFor("by-hand", { name: "Ben Cho", email: "ben@example.com" })).status, 200);
  const mail = (await mails()).at(-1);
  assert.deepStrictEqual([mail.to, linkIn(mail)], ["ben@example.com", firstLink], "a corrected address gets the same link");
  assert.match(firstLink, /^handsale_[a-f0-9]{24}$/);
  assert.ok(mail.subject.includes("Belgrave 31") && mail.text.includes("Hi Ben,"), mail.text);
  assert.deepStrictEqual(await paths("orders"), orders, "it never becomes an order, so it isn't in the books");
  const asked = (await listed("by-hand")).review;
  assert.deepStrictEqual([asked.state, asked.customerEmail, asked.hasOrder, Boolean(asked.askedAt)], ["asked", "ben@example.com", false, true]);
  const shop = JSON.stringify((await askAsCustomer("GET", "/api/public/leather-pieces")).body);
  assert.ok(!/Ben|Ana|example\.com|handsale|review/i.test(shop), "shoppers never see who bought a bag");

  // Saving the bag for another reason keeps its buyer. Putting it up for sale lets go of them.
  const { review: _review, ...handBag } = await listed("by-hand");
  await ask("POST", "/api/leather-pieces", { ...handBag, price: 360, statusSeen: "sold-out" });
  assert.strictEqual((await saved("leatherPieces/by-hand")).handSaleId, firstLink);

  // ---- The review ----
  const looked = await askAsCustomer("GET", `/api/public/review-eligibility/${firstLink}`);
  assert.deepStrictEqual([looked.body.eligible, looked.body.bagName, looked.body.firstName, looked.body.leather], [true, "Belgrave 31 - Caramel", "Ben", true]);
  assert.strictEqual((await askAsCustomer("GET", `/api/public/review-eligibility/handsale_${"0".repeat(24)}`)).status, 404);
  const wrote = { orderId: firstLink, rating: 5, firstName: "Ben", text: "Beautiful stitching, I carry it daily." };
  assert.strictEqual((await askAsCustomer("POST", "/api/public/reviews", wrote)).status, 200);
  assert.strictEqual((await askAsCustomer("POST", "/api/public/reviews", wrote)).status, 409, "one review each");
  assert.strictEqual((await listed("by-hand")).review.state, "reviewed");
  assert.strictEqual((await askFor("by-hand", { name: "Ben Cho", email: "ben@example.com" })).status, 409, "nobody is asked after their review");

  // ---- Where it shows ----
  assert.deepStrictEqual(await leatherPage(), [], "not before the studio approves it");
  const inStudio = (await ask("GET", "/api/reviews")).body.reviews.find((r: any) => r.customerFirstName === "Ben");
  assert.deepStrictEqual([inStudio.approved, inStudio.material, inStudio.text], [false, "leather", wrote.text]);
  assert.strictEqual((await ask("PUT", `/api/reviews/${inStudio.id}`, { approved: true })).status, 200);
  const shown = await leatherPage();
  assert.deepStrictEqual(shown.map((r: any) => [r.customerFirstName, r.bagName]), [["Ben", "Belgrave 31 - Caramel"]], "leather reviews only");
  assert.ok(!JSON.stringify(shown).includes("handsale"), "the link stays private");

  await ask("POST", "/api/leather-pieces", { ...handBag, status: "available" });
  assert.strictEqual((await saved("leatherPieces/by-hand")).handSaleId, undefined, "the next buyer starts fresh");
  assert.strictEqual((await leatherPage()).length, 1, "the review stays");
}

try {
  await run();
  console.log("Asking leather buyers for a review: ok");
} catch (error) {
  console.error(error, "\n", log());
  process.exitCode = 1;
} finally {
  stop();
}

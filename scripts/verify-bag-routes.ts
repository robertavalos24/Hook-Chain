/**
 * Starts the built server (dist/server.cjs) with a database in memory, then sells, holds, gives away and
 * returns bags the way the studio and the shop do, and looks at what is saved on each bag.
 * It can't reach the live database, Square or any mailbox. Run after `npm run build`:  npm run test:bag-routes
 */
import assert from "assert";
import { fork } from "child_process";
import fs from "fs";
import { createRequire } from "module";
import os from "os";
import path from "path";

const PORT = Number(process.env.BAG_ROUTES_PORT || 3989);
const BASE = `http://127.0.0.1:${PORT}`;
const PIN = "24681357";
const root = process.cwd();
// An empty folder of its own: no settings for the live database in it, and the server's own copy goes here.
const room = fs.mkdtempSync(path.join(os.tmpdir(), "bag-routes-"));

const server = fork(path.join(root, "dist/server.cjs"), [], {
  cwd: room,
  execArgv: ["--require", createRequire(import.meta.url).resolve("tsx/cjs"), "--require", path.join(root, "scripts/memoryServer.cjs")],
  env: { PATH: process.env.PATH, NODE_ENV: "production", PORT: String(PORT), ADMIN_PIN: PIN, GOOGLE_CLOUD_PROJECT: "checks", METADATA_SERVER_DETECTION: "none" },
  silent: true
});
let log = "";
server.stdout?.on("data", (chunk) => { log += chunk; });
server.stderr?.on("data", (chunk) => { log += chunk; });

let asked = 0;
const tell = (message: any) =>
  new Promise<any>((resolve) => {
    const id = ++asked;
    const hear = (reply: any) => {
      if (reply?.id !== id) return;
      server.off("message", hear);
      resolve(reply.answer);
    };
    server.on("message", hear);
    server.send({ id, ...message });
  });
const saved = (at: string) => tell({ saved: at });
const paths = async (collection: string) => (await tell({ paths: true })).filter((at: string) => at.startsWith(`${collection}/`));

let token = "";
async function ask(method: string, at: string, body?: any) {
  const reply = await fetch(`${BASE}${at}`, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: reply.status, body: await reply.json().catch(() => ({})) as any };
}

const PHOTO = "https://res.cloudinary.com/k8ue88kp/image/upload/v1/bag.jpg";
const bag = (id: string, name: string, count: number, over: any = {}) => ({
  [`materials/${id}`]: { id, name, category: "Ready-Made", retailType: "ready-made", retailPrice: 140, imageUrl: PHOTO, status: "Available", stock: count, Current_Stock: count, ...over }
});
const NAVY = (count = 1, over: any = {}) => bag("navy", "Chelsea in Navy", count, over);
const RUST = (count = 3, over: any = {}) => bag("rust", "Sam Clutch in Rust", count, over);
const counts = async (id: string) => {
  const b = await saved(`materials/${id}`);
  return [b.stock, b.Current_Stock, b.status];
};
const later = () => new Date(Date.now() + 60_000).toISOString();

async function onSale(): Promise<string[]> {
  const { body } = await ask("GET", "/api/public/catalog");
  return body.data.readyMadeBags.map((b: any) => b.id).sort();
}

async function run() {
  for (let tries = 0; ; tries++) {
    if (await fetch(`${BASE}/api/health`).then((r) => r.ok, () => false)) break;
    if (tries > 120) throw new Error("the server did not start");
    await new Promise((done) => setTimeout(done, 250));
  }
  token = (await ask("POST", "/api/admin/login", { pin: PIN })).body.token;
  assert.ok(token, "signed in to the test server");

  // ---- The register ----
  const sale = (lines: any[], over: any = {}) => ask("POST", "/api/pos/checkout", { cart: lines, amount: 230, tenderType: "CASH", origin: "Studio_In_Person", marketId: "studio-in-person", ...over });
  const line = (id: string, name: string, quantity = 1) => ({ item: { id, name, price: 45, retailPrice: 45 }, quantity });
  await tell({ seed: { ...NAVY(), ...RUST() } });
  assert.deepStrictEqual(await onSale(), ["navy", "rust"]);
  const sold = await sale([line("navy", "Chelsea in Navy"), line("rust", "Sam Clutch in Rust", 2)]);
  assert.deepStrictEqual([sold.status, sold.body.decrementedItems], [200, [
    { id: "navy", name: "Chelsea in Navy", quantity: 1, newStock: 0 },
    { id: "rust", name: "Sam Clutch in Rust", quantity: 2, newStock: 1 }
  ]]);
  assert.deepStrictEqual(await counts("navy"), [0, 0, "Sold"], "register: the last one is sold out under both names of its count");
  assert.deepStrictEqual(await counts("rust"), [1, 1, "Available"], "register: two of three, one still on sale");
  assert.deepStrictEqual(await onSale(), ["rust"], "the shop stops selling the sold one at once");
  // Neither can be held or sold again.
  assert.notStrictEqual((await ask("POST", "/api/ready-made/reserve", { bagId: "navy", bagName: "Chelsea in Navy", customerName: "Ana", customerEmail: "ana@example.com", customerPhone: "2145550100" })).status, 200);
  assert.deepStrictEqual(await paths("orders"), [`orders/${sold.body.orderId}`]);

  // Deleting that sale with the tick brings both back, and the shop sells them again straight away.
  const undoSale = await ask("DELETE", `/api/orders/${sold.body.orderId}?restoreInventory=true`, { restoreInventory: true });
  assert.deepStrictEqual([undoSale.status, undoSale.body.returned.map((r: any) => [r.id, r.name, r.quantity, r.count])], [200, [["navy", "Chelsea in Navy", 1, 1], ["rust", "Sam Clutch in Rust", 2, 3]]]);
  assert.deepStrictEqual([await counts("navy"), await counts("rust"), await paths("orders")], [[1, 1, "Available"], [3, 3, "Available"], []]);
  assert.deepStrictEqual(await onSale(), ["navy", "rust"], "the shop shows them again at once");

  // Paid in the Square app at a market: there is no card number to keep, and the sale is saved all the same.
  await tell({ seed: { ...RUST(2), "markets/m1": { id: "m1", name: "Oak Cliff market", bagsSold: 3, grossRevenue: 200 } } });
  const tapped = await sale([line("rust", "Sam Clutch in Rust")], { amount: 45, tenderType: "SQUARE_POS", origin: undefined, marketId: "m1", marketName: "Oak Cliff market", customerName: "Walk-up Patron", customerEmail: "" });
  assert.deepStrictEqual([tapped.status, tapped.body.error], [200, undefined]);
  const written = await saved(`orders/${tapped.body.orderId}`);
  assert.deepStrictEqual([written.status, written.tenderType, written.totalAmount, written.marketName, "paymentId" in written], ["Paid & Complete", "SQUARE_POS", 45, "Oak Cliff market", false]);
  const market = await saved("markets/m1");
  assert.deepStrictEqual([await counts("rust"), market.bagsSold, market.grossRevenue], [[1, 1, "Available"], 4, 245]);

  // A typed card is not charged for a bag that is gone. (Square isn't set up here: getting as far as it would say so.)
  await tell({ seed: NAVY(0, { status: "Sold" }) });
  const card = await sale([line("navy", "Chelsea in Navy")], { sourceId: "card-token", tenderType: "SQUARE_CARD" });
  assert.deepStrictEqual([card.status, card.body.error], [409, "Chelsea in Navy is sold out. Refresh the bags. Nothing was charged."]);
  assert.deepStrictEqual(await paths("orders"), []);

  // ---- A hold for pickup ----
  const hold = (bagId = "rust", bagName = "Sam Clutch in Rust") => ask("POST", "/api/ready-made/reserve", { bagId, bagName, customerName: "Ana Holder", customerEmail: "ana@example.com", customerPhone: "2145550100" });
  await tell({ seed: { ...RUST(2), ...NAVY(1, { checkoutHold: { active: true, sessionId: "s1", expiresAt: later() } }) } });
  const held = await hold();
  assert.strictEqual(held.status, 200, JSON.stringify(held.body));
  assert.deepStrictEqual(await counts("rust"), [1, 1, "Available"], "hold: one of two, the other one stays on sale");
  assert.strictEqual((await hold()).status, 200);
  assert.deepStrictEqual(await counts("rust"), [0, 0, "Reserved"], "hold: the last one");
  assert.deepStrictEqual(await onSale(), ["navy"], "and the shop stops offering it at once");
  assert.ok(!/Ana Holder|2145550100|ana@example/.test(JSON.stringify((await ask("GET", "/api/public/catalog")).body)), "the shop never says who holds a bag");
  const none = await hold();
  assert.ok(none.status >= 400 && /just sold out/.test(none.body.error), JSON.stringify(none.body));
  const paying = await hold("navy", "Chelsea in Navy");
  assert.ok(paying.status >= 400, "hold: not while somebody is paying for it");
  assert.deepStrictEqual([await counts("navy"), (await paths("orders")).length], [[1, 1, "Available"], 2], "a refused hold leaves no order and takes nothing");
  const freed = await ask("DELETE", `/api/orders/${held.body.reservationId}?restoreInventory=true`);
  assert.deepStrictEqual([freed.body.returned.map((r: any) => r.count), await counts("rust")], [[1], [1, 1, "Available"]], "a deleted hold puts its one bag back");

  // Without the tick nothing comes back.
  await tell({ seed: { ...NAVY(0, { status: "Sold" }), "orders/boutique_1": { id: "boutique_1", bagId: "navy", status: "Paid In Full" } } });
  const kept = await ask("DELETE", "/api/orders/boutique_1?restoreInventory=false", { restoreInventory: false });
  assert.deepStrictEqual([kept.status, kept.body.returned, await counts("navy"), await paths("orders")], [200, [], [0, 0, "Sold"], []]);
  // Every entry in the books that belongs to it goes too, and the page is told which.
  await tell({ seed: { "orders/boutique_1": { id: "boutique_1", bagId: "navy", bookkeepingId: "linked" }, "donations/linked": { amount: 1 }, "bookkeeping/cogs_boutique_1": { amount: 9 }, "Expenses/yarn": { amount: 4, description: "Yarn, Order #boutique_1" }, "bookkeeping/other": { amount: 3, notes: "Yarn, Order #boutique_12" } } });
  const cleared = await ask("DELETE", "/api/orders/boutique_1?restoreInventory=false");
  assert.deepStrictEqual([cleared.status, cleared.body.deletedBookkeepingIds.sort(), await tell({ paths: true })], [200, ["cogs_boutique_1", "linked", "yarn"], ["bookkeeping/other"]]);
  // If the records can't be reached, it says so and everything stays.
  await tell({ seed: { ...NAVY(0, { status: "Sold" }), "orders/boutique_1": { id: "boutique_1", bagId: "navy", status: "Paid In Full" } }, failNextSaves: 1 });
  const failed = await ask("DELETE", "/api/orders/boutique_1?restoreInventory=true");
  assert.deepStrictEqual([failed.status, await counts("navy"), await paths("orders")], [500, [0, 0, "Sold"], ["orders/boutique_1"]]);

  // ---- A donation, and undoing it ----
  const give = (quantity: number, id = "rust", name = "Sam Clutch in Rust") => ask("POST", "/api/donate-ready-made", { itemId: id, itemName: name, eventName: "Dallas Hope Center", quantity, retailValue: 45 });
  await tell({ seed: RUST(3) });
  const gave = await give(1);
  assert.deepStrictEqual([gave.status, gave.body.success, gave.body.bag.stock], [200, true, 2]);
  assert.deepStrictEqual(await counts("rust"), [2, 2, "Available"], "one of three given away: two left");
  assert.deepStrictEqual(await onSale(), ["rust"], "and the shop still sells them");
  assert.strictEqual((await saved((await paths("bookkeeping"))[0])).takenFromStock, 1);
  await give(2);
  assert.deepStrictEqual([await counts("rust"), await onSale(), (await saved("materials/rust")).donatedTo], [[0, 0, "Donated"], [], "Dallas Hope Center"], "the last ones: the bag is marked as donated");
  const undone = await ask("POST", "/api/ready-made/rust/undo-donation");
  assert.deepStrictEqual([undone.status, undone.body.returned, undone.body.bag.stock, undone.body.removedDonationEntryIds.length], [200, 3, 3, 2]);
  assert.deepStrictEqual([await counts("rust"), await paths("bookkeeping"), (await saved("materials/rust")).donatedTo, await onSale()], [[3, 3, "Available"], [], undefined, ["rust"]]);
  // A donation put down by mistake: deleting its order with the tick takes it off the bag and out of the books.
  await give(3);
  const [mistake] = await paths("orders").then((all) => Promise.all(all.map(saved))).then((all) => all.filter((o: any) => o.items[0].quantity === 3));
  const never = await ask("DELETE", `/api/orders/${mistake.id}?restoreInventory=true`);
  assert.deepStrictEqual([never.status, never.body.returned.map((r: any) => [r.id, r.quantity, r.count])], [200, [["rust", 3, 3]]]);
  assert.deepStrictEqual([await counts("rust"), await paths("bookkeeping"), (await saved("materials/rust")).isDonated, await onSale()], [[3, 3, "Available"], [], false, ["rust"]]);
  // A bag that has no record yet gets one, given away.
  assert.strictEqual((await give(1, "new", "Ella B in Sage")).body.bag.status, "Donated");
  assert.strictEqual((await saved("materials/new")).stock, 0);
  // Given away with none on the list: undone, there are still none.
  await tell({ seed: NAVY(0, { status: "Phased Out" }) });
  await give(1, "navy", "Chelsea in Navy");
  assert.strictEqual((await saved((await paths("bookkeeping"))[0])).takenFromStock, 0);
  const still = await ask("POST", "/api/ready-made/navy/undo-donation");
  assert.deepStrictEqual([still.body.returned, still.body.bag.stock, await onSale()], [0, 0, []]);
  assert.strictEqual((await ask("POST", "/api/ready-made/nope/undo-donation")).status, 404);
}

run()
  .then(
    () => console.log("Bag routes: all checks passed."),
    (error) => {
      console.error(error);
      console.error("--- the end of the server's own log ---\n" + log.slice(-1500));
      process.exitCode = 1;
    }
  )
  .finally(() => {
    server.kill();
    fs.rmSync(room, { recursive: true, force: true });
  });

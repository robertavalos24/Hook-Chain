/**
 * Holds leather bags for a deposit through the built server, with a pretend Square and a pretend mailbox:
 * the link, the paid deposit, the rest of the price, holds that end, and payments that arrive late.
 * Nothing leaves this computer. Run after `npm run build`:  npm run test:leather-holds
 */
import assert from "assert";
import { createHmac } from "crypto";
import { isHeldOwing, readHoldRequest } from "../src/lib/heldBags";
import { bagsTaken } from "../src/lib/orderBags";
import { orderMenuEntries, orderRowNextStep } from "../src/lib/orderRows";
import { buildDueOrders } from "../src/lib/studioTodo";
import { orderChannel } from "../src/lib/studioReports";
import { startStudioServer } from "./studioServer";

const KEY = "made-up-key";
const STUDIO = "studio@example.com";
const ANA = "ana@example.com";
const { base, ask, tell, saved, paths, log, stop } = await startStudioServer(Number(process.env.LEATHER_HOLDS_PORT || 3983), {
  SQUARE_ACCESS_TOKEN: "made-up",
  SQUARE_LOCATION_ID: "made-up",
  SQUARE_WEBHOOK_SIGNATURE_KEY: KEY,
  SMTP_USER: STUDIO,
  SMTP_PASS: "made-up",
  OWNER_NOTIFY_EMAIL: STUDIO
});

const BAG = "belgrave-25";
const bag = { id: BAG, name: "Belgrave 25", size: "25 cm", colour: "Orange", details: "", price: 1100, photos: ["https://res.cloudinary.com/k8ue88kp/image/upload/v1/bag.jpg"], status: "available", visible: true, sortOrder: 1 };
const seed = (over: any = {}) => tell({ seed: { [`leatherPieces/${BAG}`]: { ...bag, ...over } } });
const piece = () => saved(`leatherPieces/${BAG}`);
const hold = (body: any = { name: "Ana Ruiz", email: ANA }) => ask("POST", `/api/leather-pieces/${BAG}/hold`, body);
const mark = (status: string) => ask("POST", "/api/leather-pieces", { ...bag, status });
const listed = async () => (await ask("GET", "/api/leather-pieces")).body.data.find((p: any) => p.id === BAG);
const lastAsked = async () => (await tell({ squareAsked: true })).at(-1);
const cancelled = () => tell({ linksCancelled: true });
const mailTo = async (to: string) => {
  await new Promise((done) => setTimeout(done, 60));
  return (await tell({ mails: true })).filter((mail: any) => mail.to === to);
};

let paymentNumber = 0;
const paymentFor = (call: any, over: any = {}) => ({
  id: `holdpay${++paymentNumber}`,
  order_id: call.made,
  status: "COMPLETED",
  source_type: "CARD",
  amount_money: call.body.order.line_items[0].base_price_money,
  note: call.body.payment_note,
  ...over
});
/** Sends the server a notice about a payment the way Square does: signed. */
async function squareTells(payment: any, type = "payment.updated") {
  const at = `${base}/api/square/webhook`;
  const body = JSON.stringify({ type, data: { object: { payment } } });
  const signature = createHmac("sha256", KEY).update(at).update(body).digest("base64");
  const reply = await fetch(at, { method: "POST", headers: { "Content-Type": "application/json", "x-square-hmacsha256-signature": signature }, body });
  assert.strictEqual(reply.status, 200, await reply.text());
}

async function run() {
  // ---- What the studio types ----
  assert.deepStrictEqual(readHoldRequest({ name: " Ana  Ruiz ", email: "ANA@example.com" }), { ok: true, name: "Ana Ruiz", email: ANA });
  assert.strictEqual(readHoldRequest({ email: ANA }).ok, false);
  assert.strictEqual(readHoldRequest({ name: "Ana", email: "ana@" }).ok, false);
  assert.strictEqual(readHoldRequest({ name: "Ana" }).ok, true, "an email is optional");

  // ---- The link ----
  await seed();
  const made = await hold();
  assert.deepStrictEqual([made.status, made.body.emailed], [200, true], JSON.stringify(made.body));
  const call = await lastAsked();
  assert.strictEqual(call.body.order.line_items[0].base_price_money.amount, 55000, "half of $1,100");
  assert.ok(/can't be refunded/.test(call.body.order.line_items[0].note));
  const holdId = (await piece()).holdId;
  assert.strictEqual((await piece()).status, "on-hold");
  assert.deepStrictEqual(await paths("orders"), [], "nothing is sold yet");
  const [mail] = await mailTo(ANA);
  for (const said of ["Hi Ana,", "Belgrave 25 - Orange", "Deposit to pay now: $550.00", "Left to pay after that: $550.00", "can't be refunded", made.body.url]) {
    assert.ok(mail.text.includes(said), `${said}\n${mail.text}`);
  }
  assert.ok(mail.html.includes(made.body.url));
  const shown = await listed();
  assert.deepStrictEqual([shown.deposit.status, shown.deposit.url, shown.deposit.customerName], ["sent", made.body.url, "Ana Ruiz"]);
  assert.ok(shown.deposit.emailedAt);
  // Shoppers see that it's on hold, and nothing about whom for.
  const shopText = JSON.stringify((await ask("GET", "/api/public/leather-pieces")).body);
  assert.ok(shopText.includes('"on-hold"') && !/Ana|ana@|square\.example|holdId|deposit/.test(shopText), shopText);
  assert.strictEqual((await fetch(`${base}/api/leather-pieces/${BAG}/hold`, { method: "POST" })).status, 401, "only the studio can");

  assert.strictEqual((await hold({ name: "Ben" })).status, 409, "one customer at a time");
  assert.strictEqual((await ask("POST", `/api/leather-pieces/${BAG}/hold/email`)).status, 200);
  assert.strictEqual((await mailTo(ANA)).length, 2, "emailed again");
  // Saving another change keeps the hold.
  assert.strictEqual((await ask("POST", "/api/leather-pieces", { ...bag, status: "on-hold", statusSeen: "on-hold", details: "New lining" })).status, 200);
  assert.deepStrictEqual([(await piece()).holdId, (await piece()).details, await cancelled()], [holdId, "New lining", []]);

  // ---- The deposit is paid ----
  const deposit = paymentFor(call);
  await squareTells({ ...deposit, status: "APPROVED" }, "payment.created");
  assert.deepStrictEqual(await paths("orders"), [], "not until it has gone through");
  await squareTells(deposit);
  await squareTells(deposit);
  assert.deepStrictEqual(await paths("orders"), [`orders/${holdId}`], "Square's repeat makes no second order");
  const order = await saved(`orders/${holdId}`);
  assert.deepStrictEqual([order.amountPaid, order.balanceDue, order.total, order.payments.length, order.status, order.notes], [550, 550, 1100, 1, "Deposit Paid", undefined]);
  assert.deepStrictEqual([order.customerName, order.customerEmail], ["Ana Ruiz", ANA]);
  assert.strictEqual((await piece()).status, "on-hold", "it stays on hold until the rest is paid");
  assert.strictEqual((await listed()).deposit.status, "paid");
  const receipts = (await mailTo(ANA)).slice(2);
  assert.strictEqual(receipts.length, 1, "one email about the deposit");
  assert.ok(receipts[0].text.includes("Paid today: $550.00\nLeft to pay: $550.00") && receipts[0].text.includes("can't be refunded"), receipts[0].text);
  const told = await mailTo(STUDIO);
  assert.ok(told.length === 1 && told[0].text.includes("Deposit for a held bag") && told[0].text.includes("$550.00 of $1100.00"), JSON.stringify(told));
  assert.strictEqual((await ask("GET", `/api/public/orders/${holdId}`)).body.isHeld, true);

  // What the studio's screens make of it.
  assert.ok(isHeldOwing(order));
  assert.strictEqual(orderRowNextStep(order), null, "it can't be shipped before the rest is paid");
  assert.ok(orderMenuEntries(order).some((entry) => entry.action === "balance-link"));
  assert.deepStrictEqual([buildDueOrders([order]).length, bagsTaken(order).length, orderChannel(order)], [0, 0, "Ready-made online"]);

  // ---- The rest is paid with the balance link ----
  const link = await ask("POST", `/api/orders/${holdId}/balance-link`, {});
  assert.deepStrictEqual([link.status, link.body.linkAmount], [200, 550]);
  const rest = paymentFor(await lastAsked());
  await squareTells(rest);
  await squareTells(rest);
  const done = await saved(`orders/${holdId}`);
  assert.deepStrictEqual([done.amountPaid, done.balanceDue, done.payments.length, done.status], [1100, 0, 2, "Paid In Full"]);
  assert.deepStrictEqual([(await piece()).status, (await piece()).soldOrderId], ["sold-out", holdId]);
  assert.strictEqual(orderRowNextStep(done)?.kind, "ship");

  // ---- Or in cash ----
  await seed();
  await hold();
  await squareTells(paymentFor(await lastAsked()));
  const cashId = (await piece()).holdId;
  await ask("POST", `/api/orders/${cashId}/payments`, { amount: 200, method: "cash" });
  assert.strictEqual((await piece()).status, "on-hold", "part of the rest isn't enough");
  await ask("POST", `/api/orders/${cashId}/payments`, { amount: 350, method: "cash" });
  assert.strictEqual((await piece()).status, "sold-out");
  // The studio puts it back on sale; a later change to that order leaves the bag alone.
  await mark("available");
  assert.strictEqual((await ask("PUT", `/api/orders/${cashId}`, { status: "Picked Up" })).status, 200);
  assert.strictEqual((await piece()).status, "available");

  // ---- The hold ends before anyone paid ----
  await seed();
  await hold();
  const late = paymentFor(await lastAsked());
  const lateId = (await piece()).holdId;
  await tell({ squareRefuses: true });
  const stuck = await mark("available");
  assert.deepStrictEqual([stuck.status, (await piece()).status], [409, "on-hold"], "never back on sale while the link still works");
  assert.strictEqual((await ask("DELETE", `/api/leather-pieces/${BAG}`)).status, 409);
  await tell({ squareRefuses: false });
  assert.strictEqual((await mark("available")).status, 200);
  assert.deepStrictEqual([(await cancelled()).length, (await piece()).status, (await piece()).holdId], [1, "available", undefined]);
  // A payment that was already on its way is still saved, and marked for the studio to look at.
  await squareTells(late);
  assert.ok((await saved(`orders/${lateId}`)).notes.startsWith("Check this one"));
  assert.strictEqual((await piece()).status, "available");

  // ---- A paid hold the studio ends keeps its order, and the bag can be held again ----
  await seed();
  await hold();
  await squareTells(paymentFor(await lastAsked()));
  await mark("available");
  assert.deepStrictEqual([await cancelled(), (await paths("orders")).length], [[], 1]);
  assert.strictEqual((await hold({ name: "Ben" })).body.emailed, false, "no email address, so the link is copied");
  assert.strictEqual((await listed()).deposit.customerName, "Ben");
  assert.strictEqual((await ask("POST", `/api/leather-pieces/${BAG}/hold/email`)).status, 400);
  assert.strictEqual((await ask("DELETE", `/api/leather-pieces/${BAG}`)).status, 200);
  assert.strictEqual((await cancelled()).length, 1, "removing the bag cancels its link");

  // ---- Holds that can't start ----
  await seed();
  await tell({ squareRefuses: true });
  assert.strictEqual((await hold()).status, 502);
  assert.deepStrictEqual([(await piece()).status, (await piece()).holdId, (await mailTo(ANA)).length], ["available", undefined, 0]);
  await seed({ status: "sold-out" });
  assert.strictEqual((await hold()).status, 409);
  await seed({ checkoutHold: { active: true, sessionId: "s", createdAt: "", expiresAt: new Date(Date.now() + 60000).toISOString() } });
  assert.strictEqual((await hold()).status, 409, "someone is buying it online");
  // Holding without a deposit works as before, and a deposit can be asked for later.
  await seed();
  await mark("on-hold");
  assert.deepStrictEqual([(await piece()).status, (await listed()).deposit], ["on-hold", undefined]);
  assert.strictEqual((await hold()).status, 200);
}

try {
  await run();
  console.log("Leather holds: all checks passed.");
} catch (error) {
  console.error(error, log());
  process.exitCode = 1;
} finally {
  stop();
}

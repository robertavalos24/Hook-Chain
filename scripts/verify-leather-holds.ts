/**
 * Holds leather bags for a deposit through the built server, with a pretend Square and a pretend mailbox:
 * the link, the paid deposit, the rest of the price, holds that end, and payments that arrive late.
 * Nothing leaves this computer. Run after `npm run build`:  npm run test:leather-holds
 */
import assert from "assert";
import { isHeldOwing, readHoldRequest } from "../src/lib/heldBags";
import { bagsTaken } from "../src/lib/orderBags";
import { orderMenuEntries, orderRowNextStep } from "../src/lib/orderRows";
import { buildDueOrders } from "../src/lib/studioTodo";
import { orderChannel } from "../src/lib/studioReports";
import { startStudioServer } from "./studioServer";

const KEY = "made-up-key";
const STUDIO = "studio@example.com";
const ANA = "ana@example.com";
const { base, ask, askAsCustomer, tell, saved, paths, notice, log, stop } = await startStudioServer(Number(process.env.LEATHER_HOLDS_PORT || 3983), {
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
const squareTells = async (payment: any, type?: string) => assert.strictEqual(await notice(payment, type), 200);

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
  // Square repeats a notice for a day, also to a server that has started afresh. The studio put the bag back on sale meanwhile.
  const repeated = `${rest.id}b`;
  const kept = { ...done, payments: done.payments.map((p: any) => (p.squarePaymentId === rest.id ? { ...p, squarePaymentId: repeated } : p)) };
  await tell({ seed: { [`leatherPieces/${BAG}`]: { ...bag, soldOrderId: holdId }, [`orders/${holdId}`]: kept } });
  await squareTells({ ...rest, id: repeated });
  assert.deepStrictEqual([(await saved(`orders/${holdId}`)).payments.length, (await piece()).status], [2, "available"], "a repeated notice sells the bag again");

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

  // ---- The phone widget follows a hold from the start, and has the bag once ----
  await seed();
  assert.strictEqual((await ask("POST", "/api/widget-feed")).status, 200);
  /** The held bags in the widget's list, once it says this. The list follows a change within a second or so. */
  const onWidget = async (expected: string[][]) => {
    let shown: string[][] = [];
    for (let tries = 0; tries < 60; tries++, await new Promise((done) => setTimeout(done, 100))) {
      shown = (await ask("GET", "/api/widget-feed")).body.summary.onHold.map((card: any) => [card.bagName, card.customerFirstName, card.holdNote]);
      if (JSON.stringify(shown) === JSON.stringify(expected)) return;
    }
    assert.deepStrictEqual(shown, expected);
  };
  await mark("on-hold");
  await onWidget([["Belgrave 25 - Orange", "", "No deposit asked for"]]);
  await mark("available");
  await onWidget([]);
  await hold();
  await onWidget([["Belgrave 25 - Orange", "Ana", "Deposit not paid"]]);
  await squareTells(paymentFor(await lastAsked()));
  await onWidget([["Belgrave 25 - Orange", "Ana", "Waiting on the rest of the price"]]);

  // ---- An order that the studio deletes stays deleted, however often Square writes ----
  await seed();
  await hold();
  const deleted = paymentFor(await lastAsked());
  await squareTells(deleted);
  assert.strictEqual((await ask("DELETE", `/api/orders/${(await piece()).holdId}`)).status, 200);
  await squareTells(deleted);
  assert.deepStrictEqual(await paths("orders"), []);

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

  // A pay link that isn't paid yet leaves its bag for sale, whatever else changes on that order.
  await seed();
  const owed = { customerName: "Ana Ruiz", bagName: bag.name, items: [{ item: { id: BAG, name: bag.name, material: "leather", price: 1100 }, quantity: 1 }], total: 1100, status: "Pending_Payment", payments: [] };
  assert.strictEqual((await ask("POST", "/api/orders", { id: "remote_inv_1", ...owed })).status, 200);
  assert.strictEqual((await ask("PUT", "/api/orders/remote_inv_1", { notes: "gift wrap" })).status, 200);
  assert.strictEqual((await piece()).status, "available");

  // ---- While something can't be looked up or saved, the studio is told so, and can go on afterwards ----
  const works = { refuseSaves: false, refuseReads: false };
  const workingLinks = async () => (await tell({ squareAsked: true })).length - new Set(await cancelled()).size;
  /** Takes the step as usual, then again and again: with each of its looks failing and each of its saves refused. */
  const whateverFails = async (start: () => Promise<any>, step: () => Promise<any>, check: (when: string, done: boolean, trouble: any) => Promise<any>) => {
    const take = async (trouble: any) => {
      await start();
      await tell({ ...works, ...trouble });
      const { status } = await step();
      const counts = [await tell({ looks: true }), await tell({ taken: true })];
      await tell(works);
      return { done: status === 200, counts };
    };
    const usual = await take({});
    assert.ok(usual.done);
    await check("as usual", true, {});
    const [looks, saves] = usual.counts;
    const troubles: any[] = [{ refuseReads: true }, { refuseSaves: true }];
    for (let n = 1; n <= looks; n++) troubles.push({ refuseReads: n });
    for (let n = 1; n <= saves; n++) troubles.push({ refuseSaves: n }, { refuseSaves: true, afterTaking: n });
    for (const trouble of troubles) await check(JSON.stringify(trouble), (await take(trouble)).done, trouble);
  };

  await whateverFails(seed, hold, async (when, done, trouble) => {
    assert.strictEqual(await workingLinks(), done ? 1 : 0, `putting a bag on hold, ${when}: a link still works that the studio doesn't have`);
    assert.strictEqual((await mailTo(ANA)).length, done ? 1 : 0, `putting a bag on hold, ${when}: emailed`);
    if (done) assert.strictEqual((await listed()).deposit.status, "sent", when);
    // One refused save is put right by itself. Once nothing is taken any more, the bag can stay on hold, and the studio sees that.
    else if (!trouble.afterTaking) assert.strictEqual((await piece()).status, "available", `putting a bag on hold, ${when}: refused, and it is on hold`);
    assert.strictEqual((await mark("available")).status, 200, `${when}: it can be ended`);
    assert.strictEqual((await hold()).status, 200, `${when}: and the bag held again`);
  });

  const ENDINGS: Array<[string, () => Promise<any>]> = [["putting it back on sale", () => mark("available")], ["removing it", () => ask("DELETE", `/api/leather-pieces/${BAG}`)]];
  for (const [what, end] of ENDINGS) {
    const onHold = () => seed().then(() => hold());
    await whateverFails(onHold, end, async (when, done) => {
      if (!done) assert.strictEqual((await piece()).status, "on-hold", `${what}, ${when}: refused, and it is no longer on hold`);
      if (!done) assert.strictEqual((await end()).status, 200, `${what}, ${when}: it can't be done afterwards`);
      const bagNow = await piece();
      assert.deepStrictEqual([await workingLinks(), bagNow?.holdId, bagNow?.status ?? "gone"], [0, undefined, what === "removing it" ? "gone" : "available"], `${what}, ${when}`);
    });
  }

  // The list never leaves out who a bag is on hold for.
  await seed();
  await hold();
  await tell(works);
  const whole = await ask("GET", "/api/leather-pieces");
  const looks: number = await tell({ looks: true });
  assert.ok(looks > 1 && whole.body.data[0].deposit);
  for (let n = 1; n <= looks; n++) {
    await tell({ refuseReads: n });
    assert.strictEqual((await ask("GET", "/api/leather-pieces")).status, 500, `the list, when look ${n} of ${looks} fails`);
  }
  // While the records are out of reach, shoppers go on seeing that it's on hold. The studio can't email a link it can't look up.
  await tell({ refuseReads: true });
  assert.strictEqual((await askAsCustomer("GET", "/api/public/leather-pieces")).body.data[0].status, "on-hold");
  assert.strictEqual((await ask("POST", `/api/leather-pieces/${BAG}/hold/email`)).status, 500);
  await tell(works);
  assert.strictEqual((await mailTo(ANA)).length, 1);
  // An email that went out isn't called unsent when only its time can't be noted.
  await tell({ refuseSaves: true });
  assert.strictEqual((await ask("POST", `/api/leather-pieces/${BAG}/hold/email`)).status, 200);
  await tell(works);
  assert.strictEqual((await mailTo(ANA)).length, 2);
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

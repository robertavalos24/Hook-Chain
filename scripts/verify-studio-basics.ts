/**
 * Checks small rules the whole studio shares: how an amount is written, how many of a bag are ready
 * to sell, which pop-up the Escape key closes, what the page says when a save also emails the
 * customer, where the studio's short addresses lead, and that a tap always counts.
 *
 * Run: npx tsx scripts/verify-studio-basics.ts
 */
import assert from "assert";
import { readdirSync, readFileSync } from "fs";
import { dollars, shortDollars } from "../src/lib/money";
import { bagState, bagStateLabel, countMessage, isSoldOut, readyCount, saleFields } from "../src/lib/readyMadeStock";
import { isItemPublished, normalizePublishFields } from "../src/lib/publishedFilter";
import { isBagAvailable, isBagDonated } from "../src/lib/shopBag";
import { createEscapeStack, isTypedField } from "../src/lib/closeOnEscape";
import { statusEmailNotice, statusEmailRecord, unsentStatusEmail, withEmailNotice } from "../src/lib/orderStatusEmail";
import { adminPageFor, htmlStatusForPath } from "../src/lib/publicRoutes";

// ---- Amounts: a comma from a thousand up, always two decimals ----
assert.strictEqual(dollars(80), "$80.00");
assert.strictEqual(dollars(1234.5), "$1,234.50");
assert.strictEqual(dollars(1234567.891), "$1,234,567.89");
assert.strictEqual(dollars(999.999), "$1,000.00", "rounded before the comma is placed");
assert.strictEqual(dollars("1500"), "$1,500.00", "older entries keep amounts as text");
assert.strictEqual(dollars(0), "$0.00");
assert.strictEqual(dollars(-123.4), "-$123.40", "a loss: the minus goes before the dollar sign");
assert.strictEqual(dollars(-1500), "-$1,500.00");
assert.strictEqual(dollars(-0.001), "$0.00", "never minus nothing");
for (const nothing of [undefined, null, "", "abc", NaN, Infinity]) {
  assert.strictEqual(dollars(nothing), "$0.00", `${String(nothing)} is no amount`);
}
// The short form leaves out ".00", for narrow cards and lists.
assert.strictEqual(shortDollars(1100), "$1,100");
assert.strictEqual(shortDollars(107.5), "$107.50");
assert.strictEqual(shortDollars(1234.5), "$1,234.50");
assert.strictEqual(shortDollars(99.999), "$100", "rounded to cents first");
assert.strictEqual(shortDollars(-20), "-$20");
assert.strictEqual(shortDollars(undefined), "$0");
// (That the studio's screens use these two is checked in verify-admin-wording.ts.)

// ---- Ready to sell: a bag marked sold out has none, whatever count was left on it ----
assert.strictEqual(readyCount({ stock: 2, Current_Stock: 2 }), 2);
assert.strictEqual(readyCount({ stock: 1, Current_Stock: 1, phasedOut: true }), 0, "sold out with an old count of 1");
assert.strictEqual(readyCount({ stock: 0 }), 0);
assert.strictEqual(readyCount({ Current_Stock: 3 }), 3, "older bags only have the second field");
assert.strictEqual(readyCount({ stock: 0, Current_Stock: 2 }), 0, "the first field is the one the studio saves");
assert.strictEqual(readyCount({ stock: "2" }), 2);
assert.strictEqual(readyCount({ stock: -1 }), 0);
assert.strictEqual(readyCount({ stock: "abc" }), 0);
assert.strictEqual(readyCount({}), 0);
assert.strictEqual(readyCount(null), 0);

// ---- The studio and the shop agree on which bags are sold out, however they were marked ----
// The card's button, the "Edit bag" box and a sale each leave their own mark on a bag.
const STATUSES = [undefined, "", "Available", "active", "Phased Out", "phased-out", "Archived", "Sold", "Sold Out"];
const MARKS = [{}, { phasedOut: false }, { phasedOut: true }, { isPhasedOut: false }, { isPhasedOut: true }];
const BAGS = STATUSES.flatMap((status) => MARKS.flatMap((mark) => [0, 1, 3].map((stock) => ({ id: "b1", name: "Sam Clutch in Rust", price: 95, stock, Current_Stock: stock, status, ...mark }))));
for (const bag of BAGS) {
  assert.strictEqual(isSoldOut(bag), !isBagAvailable(bag as any), `the studio and the shop disagree about ${JSON.stringify(bag)}`);
}
assert.strictEqual(isSoldOut(null), true);

// ---- Saving a count or the "sold out" mark: what the shop then does ----
for (const before of BAGS) {
  for (const hidden of [false, true]) {
    for (const count of [0, 1, 4]) {
      const was = hidden ? { ...before, status: "Draft", isDraft: true, isProductionReady: false } : before;
      // The server tidies the show/hide fields of whatever the studio sends, then adds it to the bag it has.
      const after: any = { ...was, ...normalizePublishFields(saleFields({ count, hidden })) };
      const what = `${count} ready, ${hidden ? "hidden" : "shown"}, was ${JSON.stringify(before)}`;
      assert.strictEqual(isItemPublished(after), !hidden, `a count never shows or hides a bag: ${what}`);
      assert.strictEqual(isBagAvailable(after), !hidden && count > 0, `for sale exactly when it is shown and some are ready: ${what}`);
      assert.strictEqual(isSoldOut(after), count === 0, `the studio says the same: ${what}`);
      assert.strictEqual(readyCount(after), count, what);
    }
  }
}
assert.deepStrictEqual(saleFields({ count: 2, hidden: false }), { stock: 2, Current_Stock: 2, phasedOut: false, isPhasedOut: false, status: "Available" });
assert.deepStrictEqual(saleFields({ count: 0, hidden: false }), { stock: 0, Current_Stock: 0, phasedOut: true, isPhasedOut: true, status: "Phased Out" });
assert.strictEqual(saleFields({ count: -1, hidden: false }).stock, 0);
assert.strictEqual(saleFields({ count: 2.9, hidden: false }).stock, 2);
assert.strictEqual(saleFields({ count: NaN, hidden: false }).stock, 0);
// A donated bag stays donated, whatever count is saved on it.
for (const count of [0, 2]) {
  const kept: any = { id: "b1", price: 95, isDonated: true, status: "Donated", ...normalizePublishFields(saleFields({ count, hidden: false, donated: true })) };
  assert.strictEqual(kept.status, "Donated");
  assert.strictEqual(isBagDonated(kept), true);
  assert.strictEqual(kept.stock, count);
}

// ---- Each bag is in one group: what its badge says, and where the list's own filters put it ----
for (const bag of BAGS) {
  assert.strictEqual(bagState(bag, false) === "for-sale", isBagAvailable(bag as any), `"For sale" means the shop sells it: ${JSON.stringify(bag)}`);
  assert.strictEqual(bagState({ ...bag, status: "Draft", isDraft: true, isProductionReady: false }, false), "hidden", "hidden comes before sold out: the shop shows neither");
  assert.strictEqual(bagState(bag, true), "donated");
}
assert.strictEqual(bagState({ stock: 0, status: "Phased Out", phasedOut: true }, false), "sold-out");
assert.strictEqual(bagState({ stock: 1, status: "Draft", isDraft: true }, true), "donated", "donated comes before hidden");

// ---- And what the page says about it ----
const rust = "Sam Clutch in Rust";
// Its card and the studio's search say the same thing, and neither shows the word that is saved.
assert.deepStrictEqual(
  [
    { stock: 2, status: "Available" },
    { stock: 1, status: "Phased Out" },
    { stock: 0, status: "Available" },
    { stock: 1, status: "Draft" },
    { stock: 0, status: "Donated" }
  ].map((bag) => bagStateLabel(bag, bagState(bag, bag.status === "Donated"))),
  ["For sale, 2 ready", "Sold out", "Sold out", "Hidden from shop", "Donated"]
);
assert.strictEqual(countMessage(rust, { before: 1, count: 2, hidden: false }), "\"Sam Clutch in Rust\" now has 2 ready to sell.");
assert.strictEqual(countMessage(rust, { before: 1, count: 0, hidden: false }), "\"Sam Clutch in Rust\" now shows as sold out.");
assert.strictEqual(countMessage(rust, { before: 0, count: 1, hidden: false }), "\"Sam Clutch in Rust\" is back on sale with 1 ready to sell.");
assert.strictEqual(countMessage(rust, { before: 1, count: 2, hidden: true }), "\"Sam Clutch in Rust\" now has 2 ready to sell. It's still hidden from the shop.");
assert.strictEqual(countMessage(rust, { before: 0, count: 1, hidden: true }), "\"Sam Clutch in Rust\" now has 1 ready to sell. It's still hidden from the shop.");
assert.strictEqual(countMessage(rust, { before: 1, count: 0, hidden: true }), "\"Sam Clutch in Rust\" now has none ready to sell. It's still hidden from the shop.");

// The rest of a bag that was given away is kept off sale until the donation is undone, so it never says "back on sale".
assert.strictEqual(countMessage(rust, { before: 0, count: 1, hidden: false, donated: true }), "\"Sam Clutch in Rust\" now has 1 ready to sell. It's marked as donated, so the shop doesn't show it.");
assert.strictEqual(countMessage(rust, { before: 1, count: 0, hidden: true, donated: true }), "\"Sam Clutch in Rust\" now has none ready to sell. It's marked as donated, so the shop doesn't show it.");

// ---- Escape closes the pop-up on top, one at a time ----
{
  const closed: string[] = [];
  const stack = createEscapeStack();
  assert.strictEqual(stack.press(), false, "nothing is open: the key is left alone");
  assert.strictEqual(stack.any(), false);
  const leaveDetails = stack.open(() => closed.push("details"));
  const leavePayment = stack.open(() => closed.push("payment"));
  assert.strictEqual(stack.press(), true);
  assert.deepStrictEqual(closed, ["payment"], "only the one on top closes");
  leavePayment();
  assert.strictEqual(stack.any(), true);
  stack.press();
  assert.deepStrictEqual(closed, ["payment", "details"], "then the one under it");
  leaveDetails();
  assert.strictEqual(stack.any(), false);
  assert.strictEqual(stack.press(), false);
  assert.deepStrictEqual(closed, ["payment", "details"]);
}
{
  // A pop-up can go away while another is open above it (its page was left).
  const closed: string[] = [];
  const stack = createEscapeStack();
  const leaveUnder = stack.open(() => closed.push("under"));
  stack.open(() => closed.push("top"));
  leaveUnder();
  leaveUnder();
  stack.press();
  assert.deepStrictEqual(closed, ["top"]);
}

// While something is being typed the first press only leaves the field, so a slip never loses it. A tick or a choice is not typing.
for (const type of ["text", "number", "email", "url", "tel", "date", "search", "password", ""]) {
  assert.strictEqual(isTypedField({ tagName: "INPUT", type }), true, `a ${type || "plain"} field`);
}
for (const type of ["checkbox", "radio", "file", "button", "submit", "range", "color"]) {
  assert.strictEqual(isTypedField({ tagName: "INPUT", type }), false, `a ${type}`);
}
assert.strictEqual(isTypedField({ tagName: "TEXTAREA" }), true);
assert.strictEqual(isTypedField({ tagName: "SELECT" }), true, "Escape there puts its own list away");
assert.strictEqual(isTypedField({ tagName: "DIV", isContentEditable: true }), true);
for (const other of [null, undefined, { tagName: "BUTTON" }, { tagName: "BODY" }, { tagName: "A" }]) assert.strictEqual(isTypedField(other), false);

// ---- A save that also emails the customer says so ----
const ana = { id: "ord_1", customerName: "Ana Ruiz", customerEmail: "ana@example.com", deliveryMethod: "pickup", status: "Pickup" };
assert.strictEqual(statusEmailNotice("pickup", ana), "Ana is being emailed that it's ready.");
assert.strictEqual(statusEmailNotice("shipped", ana), "Ana is being emailed the tracking number.");
for (const nobody of [null, undefined, "", "review", true, {}]) {
  assert.strictEqual(statusEmailNotice(nobody, ana), "", "nobody was emailed, so nothing is said");
}
for (const customerName of ["", undefined, "Guest", "Walk-up Patron", "walk-up customer", "Customer", "Client", "Patron"]) {
  assert.strictEqual(statusEmailNotice("pickup", { ...ana, customerName }), "The customer is being emailed that it's ready.", `no real name: "${customerName}"`);
}

// It follows whatever the page says about the save, and adds nothing when nobody was emailed.
assert.strictEqual(withEmailNotice('Order is now "Ready for pickup".', "pickup", ana), 'Order is now "Ready for pickup". Ana is being emailed that it\'s ready.');
assert.strictEqual(withEmailNotice("Saved. Order marked as shipped.", "shipped", ana), "Saved. Order marked as shipped. Ana is being emailed the tracking number.");
for (const nobody of [null, undefined, "", "review", 12]) assert.strictEqual(withEmailNotice("Saved.", nobody, ana), "Saved.");

// ---- And the order keeps a record of it, sent or not ----
const at = "2026-12-23T18:00:00.000Z";
assert.deepStrictEqual(statusEmailRecord("pickup", "ana@example.com", true, at), {
  entry: { kind: "pickup", at },
  summary: "Emailed ana@example.com: Ready for pickup"
});
assert.deepStrictEqual(statusEmailRecord("shipped", "ana@example.com", true, at), {
  entry: { kind: "shipped", at },
  summary: "Emailed ana@example.com: It’s on its way"
});
assert.deepStrictEqual(statusEmailRecord("pickup", "ana@example.com", false, at), {
  entry: { kind: "pickup", at, failed: true },
  summary: "The \"Ready for pickup\" email to ana@example.com didn't send"
});

// An order whose email didn't go out says so, until one has been sent or the order has moved on.
const failed = { kind: "pickup", at, failed: true };
assert.strictEqual(unsentStatusEmail({ ...ana, emailsSent: [failed] }), "pickup");
assert.strictEqual(unsentStatusEmail({ ...ana, emailsSent: [failed, { kind: "pickup", at: "2026-12-23T19:00:00.000Z" }] }), null, "sent by hand since");
assert.strictEqual(unsentStatusEmail({ ...ana, emailsSent: [{ kind: "pickup", at }, failed] }), "pickup", "the last try is the one that counts");
assert.strictEqual(unsentStatusEmail({ ...ana, emailsSent: [failed, { kind: "thanks", at }] }), "pickup", "another kind of email doesn't settle it");
assert.strictEqual(unsentStatusEmail({ ...ana, status: "Picked Up", emailsSent: [failed] }), null, "already collected");
assert.strictEqual(unsentStatusEmail({ ...ana, customerEmail: "", emailsSent: [failed] }), null, "nobody to email");
assert.strictEqual(unsentStatusEmail({ ...ana, emailsSent: [] }), null, "nothing is known to have failed");
assert.strictEqual(unsentStatusEmail(ana), null, "orders from before this was kept");
assert.strictEqual(unsentStatusEmail({ ...ana, emailsSent: "yes" }), null);
assert.strictEqual(unsentStatusEmail(null), null);
const posted = { ...ana, deliveryMethod: "shipping", status: "Shipped", trackingNumber: "9400" };
assert.strictEqual(unsentStatusEmail({ ...posted, emailsSent: [{ kind: "shipped", at, failed: true }] }), "shipped");
assert.strictEqual(unsentStatusEmail({ ...posted, emailsSent: [failed] }), null, "it was changed from pickup to shipping since");

// ---- A pop-up that is taller than a small phone can be scrolled, so its last button is in reach ----
{
  let popUps = 0;
  const stuck: string[] = [];
  for (const file of (readdirSync("src", { recursive: true }) as string[]).filter((name) => name.endsWith(".tsx"))) {
    const page = readFileSync(`src/${file}`, "utf8");
    for (const around of page.matchAll(/className="(fixed inset-0 [^"]*items-(?:center|end)[^"]*)"/g)) {
      const box = page.slice(around.index! + around[0].length).match(/className="([^"]*max-w-[^"]*)"/)![1];
      const line = page.slice(0, around.index).split("\n").length;
      if (!/overflow-y-auto|max-h-(?:\[|full)/.test(`${around[1]} ${box}`)) stuck.push(`src/${file}:${line}`);
      popUps++;
    }
  }
  assert.ok(popUps > 20, "the pop-ups are found");
  assert.deepStrictEqual(stuck, [], "pop-ups that can't be scrolled");
}
// A long form keeps its buttons in view at the bottom. What the browser brings into view (a box left empty, or the next
// one with Tab) has to stop above them, or the note "fill out this field" points at the buttons.
assert.ok(
  readFileSync("src/index.css", "utf8").split("\n").some((rule) => rule.includes(".overflow-y-auto:has(form .sticky)") && rule.includes("scroll-padding-bottom")),
  "a box the browser jumps to stops above the pop-up's buttons"
);

// ---- A window is made anew each time it opens ----
// One that stays on the page between two openings shows the last bag or order for a moment, and what is typed in that
// moment is saved with the last one's values.
{
  let windows = 0;
  for (const file of ["src/pages/StudioWorkspace.tsx", "src/ProductionKanbanBoard.tsx"]) {
    const page = readFileSync(file, "utf8");
    for (const { index, 0: tag, 1: name } of page.matchAll(/<(\w+(?:Modal|Sheet))\b[\s\S]*?\/>/g)) {
      if (name === "ReadyMadeBuilderModal") continue; // it keeps a bag that isn't finished
      assert.ok(/&& \(?\s*$/.test(page.slice(0, index)), `${name} in ${file} is only there while it is open`);
      assert.ok(/\b(order|bag|material)=/.test(tag) === /\bkey=/.test(tag), `${name} in ${file} is another window for another bag or order`);
      windows++;
    }
  }
  assert.ok(windows > 15, "the windows are found");
}

// ---- The studio's short addresses lead to the studio page they name ----
const SHORT: Array<[string, string]> = [
  ["/pos", "/admin/pos"],
  ["/register", "/admin/pos"],
  ["/orders", "/admin/orders"],
  ["/quotes", "/admin/quotes"],
  ["/markets", "/admin/markets"],
  ["/reviews", "/admin/reviews"],
  ["/bookkeeping", "/admin/bookkeeping"],
  ["/materials", "/admin/materials"],
  ["/recipes", "/admin/recipes"],
  ["/ready-made", "/admin/ready-made"],
  ["/settings", "/admin/settings"],
];
for (const [short, page] of SHORT) {
  assert.strictEqual(adminPageFor(short), page);
  assert.strictEqual(adminPageFor(`${short}/`), page, "a slash at the end makes no difference");
  assert.strictEqual(htmlStatusForPath(page), 200, `${page} is a page`);
}
for (const path of ["/", "", "/boutique", "/find-us", "/leather", "/admin", "/admin/pos", "/registers", "/register/extra", "/orders/HC-1001", "/review/HC-1001", "/constructor"]) {
  assert.strictEqual(adminPageFor(path), null, `${path || "(nothing)"} is not one of them`);
}
assert.strictEqual(htmlStatusForPath("/orders/HC-1001"), 200, "a customer's order page is still a page");
assert.strictEqual(htmlStatusForPath("/refund"), 404);

// ---- Taps: nothing switches them off for the whole page, such as while it scrolls ----
const rules = [...`${readFileSync("index.html", "utf8")}${readFileSync("src/index.css", "utf8")}`.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
const tapsOff = rules.filter(([, , says]) => /pointer-events:\s*none/.test(says)).flatMap(([, names]) => names.split(",").map((name) => name.trim()));
assert.ok(tapsOff.length > 0, "the rules are found");
assert.deepStrictEqual(tapsOff.filter((name) => /(^|\s)(html|body|\*)\S*$/.test(name)), [], "a tap counts while the page is still moving");

console.log("Studio basics: all checks passed.");

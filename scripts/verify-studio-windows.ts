/**
 * The studio's windows. Each closes with Escape and with an X that a finger can hit, none loses what was typed to a click
 * beside it, and every button has a name for somebody who can't see its icon. Each fits the part of the screen that the
 * phone's own bars leave, with its buttons at its lower edge. A window about an order calls it by the number on the order's row and by the
 * customer's name, never by its long number in the records. Money is named the same way in all of them, and none picks
 * something that nobody picked.
 *
 * Run: npm run test:studio-windows
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { ReadyMadeDonationModal } from "../src/ReadyMadeDonationModal";
import CloseButton from "../src/components/CloseButton";
import { CustomPriceBuilder, QuotesManagerPanel } from "../src/components/CustomPriceBuilder";
import { EditOrderModal, OrderPaymentSummary, RecordPaymentModal, SendBalanceLinkModal } from "../src/components/OrderPaymentActions";
import { ShippingLabelModal } from "../src/components/ShippingLabelModal";
import { paymentStatusLabel } from "../src/lib/orderPaymentStatus";
import { orderMenuEntries } from "../src/lib/orderRows";
import { confirmationEmailState } from "../src/lib/orderStatusEmail";
import { screensFrom } from "./adminScreens";

(globalThis as any).React = React; // some of the parts leave it to the build
const words = (html: string) =>
  html.replace(/<style>.*?<\/style>/gs, " ").replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const draw = (part: any, props: object) => renderToStaticMarkup(React.createElement(part, { onClose() {}, ...props }));

// ---------- Every window closes with Escape, not with a slip beside it, and every button has a name ----------

/** The search closes at once, also while something is typed, and the register has a list of its own of what is on top. */
const OWN_WAY = ["src/components/StudioSearch.tsx", "src/MarketsRegisterManager.tsx", "src/components/UnsavedSalesSheet.tsx"];

function windowProblems(file: string, source: string): string[] {
  const page = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const problems: string[] = [];
  const at = (node: ts.Node) => `${file}:${page.getLineAndCharacterOfPosition(node.getStart()).line + 1}`;
  const says = (tag: ts.JsxOpeningLikeElement, name: string) =>
    tag.attributes.properties.find((each) => ts.isJsxAttribute(each) && each.name.getText() === name)?.getText() || "";
  const isWindow = (tag: ts.JsxOpeningLikeElement) => /fixed inset-0/.test(says(tag, "className")) && /items-(center|end|start)/.test(says(tag, "className"));
  /** Whether something is inside a window, not counting another window that is drawn in it. */
  const holds = (node: ts.Node, wanted: (tag: ts.JsxOpeningLikeElement) => boolean): boolean =>
    Boolean(ts.forEachChild(node, (child): true | undefined => {
      if (ts.isJsxSelfClosingElement(child) && wanted(child)) return true;
      if (ts.isJsxElement(child) && isWindow(child.openingElement)) return undefined;
      if (ts.isJsxElement(child) && wanted(child.openingElement)) return true;
      return holds(child, wanted) || undefined;
    }));
  const isEscape = (tag: ts.JsxOpeningLikeElement) => tag.tagName.getText() === "CloseOnEscape";
  /** The classes of each part of a window, not counting another window that is drawn in it. */
  const classes = (window: ts.Node) => {
    const all: string[] = [];
    holds(window, (tag) => { all.push(says(tag, "className").replace(/^className=[{"`]*|["`}]*$/g, "")); return false; });
    return all;
  };
  /** A box somebody types or picks in. One that only shows a link to copy, or a choice of what to print, loses nothing. */
  const isBox = (tag: ts.JsxOpeningLikeElement) =>
    ["input", "textarea", "select"].includes(tag.tagName.getText()) && !says(tag, "readOnly") && !/radio/.test(says(tag, "type"));
  /** Something that can be read out: a word, or a value that the page fills in. An icon or a sign such as "×" is not. */
  const isRead = (node: ts.Node): boolean => {
    if (ts.isJsxText(node) || ts.isStringLiteralLike(node)) return /[a-z0-9]/i.test(node.text.replace(/&\w+;/g, ""));
    if (ts.isJsxSelfClosingElement(node)) return ts.isIdentifier(node.tagName) && /^[A-Z]/.test(node.tagName.text) && /\b(label|text|children|bag)=/.test(node.attributes.getText());
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) return node.children.some(isRead);
    if (ts.isJsxExpression(node)) return Boolean(node.expression && isRead(node.expression));
    if (ts.isParenthesizedExpression(node)) return isRead(node.expression);
    if (ts.isConditionalExpression(node)) return isRead(node.whenTrue) && isRead(node.whenFalse);
    if (ts.isBinaryExpression(node)) return node.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken && (isRead(node.left) || isRead(node.right));
    return ts.isExpression(node);
  };
  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node)) {
      const tag = node.openingElement;
      if (isWindow(tag) && !OWN_WAY.includes(file)) {
        if (!holds(node, isEscape)) problems.push(`${at(node)} doesn't close with Escape`);
        if (says(tag, "onClick") && holds(node, isBox)) problems.push(`${at(node)} loses what was typed when somebody clicks beside it`);
        const box = classes(node).find((each) => /\bmax-w-/.test(each)) || "";
        if (/\bmax-h-\[\d+[sdl]?vh\]/.test(box)) problems.push(`${at(node)} counts its height from the whole screen, bars of the phone included`);
        const pads = [...box.matchAll(/(?<=^|\s)(?:\w+:)?p-(\d+)/g)].map(([, pad]) => pad);
        const reaches = (bar: string) => (pads.length ? pads.length === 1 && bar.includes(`-bottom-${pads[0]} -mb-${pads[0]}`) : /\bbottom-0\b/.test(bar));
        if (classes(node).some((each) => /\bsticky\b/.test(each) && /bottom-/.test(each) && !reaches(each))) problems.push(`${at(node)} shows its form below its buttons`);
        if (holds(node, (each) => each.tagName.getText() === "button" && /"Close/.test(says(each, "aria-label")) && !/min-w-\[44px\] min-h-\[44px\]|w-11 h-11.*shrink-0/.test(says(each, "className")))) problems.push(`${at(node)} has an X that a finger misses`);
      }
      const isButton = ["button", "a"].includes(tag.tagName.getText());
      if (isButton && !says(tag, "aria-label") && !says(tag, "title") && !/\{\.\.\./.test(tag.attributes.getText()) && !node.children.some(isRead)) problems.push(`${at(node)} is a button without a name`);
    }
    ts.forEachChild(node, visit);
  };
  visit(page);
  return problems;
}

const LAYER = `className="fixed inset-0 z-50 flex items-center"`;
assert.deepEqual(
  windowProblems("sample.tsx", `const sample = <>
    <div ${LAYER}><CloseOnEscape close={shut} /><button aria-label="Close" className="min-w-[44px] min-h-[44px]"><X size={18} /></button></div>
    <div ${LAYER}><p>Saved</p></div>
    <div ${LAYER}>{asks && <div ${LAYER}><CloseOnEscape close={no} /></div>}</div>
    <div className="fixed inset-0 bg-white">The register</div>
    <div ${LAYER} onClick={shut}><CloseOnEscape close={shut} /><form><textarea value={text} /></form></div>
    <div ${LAYER} onClick={shut}><CloseOnEscape close={shut} /><input readOnly value={link} /><input type="radio" /></div>
    <div ${LAYER} onClick={shut}><CloseOnEscape close={shut} />{asks && <div ${LAYER}><CloseOnEscape close={no} /><select /></div>}</div>
    <button onClick={() => close(1)}><X size={18} /></button>
    <button><X size={18} /> Close</button>
    <button>&times;</button>
    <button title="Fewer">-</button>
    <button>{busy ? <Spinner /> : <X />}</button>
    <button>{busy ? "Saving…" : "Save"}</button>
    <button>{name}</button>
    <a href="/shop"><span>{open && <X />}</span></a>
    <button><BagLine bag={bag} /></button>
    <div ${LAYER}><CloseOnEscape close={shut} /><div className="max-w-md max-h-[92vh] p-6">Long</div></div>
    <div ${LAYER}><CloseOnEscape close={shut} /><div className="max-w-md max-h-full p-6"><div className="max-h-[60vh]">A list</div></div></div>
    <div ${LAYER}><CloseOnEscape close={shut} /><div className="max-w-md max-h-full p-6"><form><div className="sticky bottom-0 bg-white">Save</div></form></div></div>
    <div ${LAYER}><CloseOnEscape close={shut} /><div className="max-w-md max-h-full p-6"><form><div className="sticky -bottom-6 -mb-6 bg-white">Save</div></form></div></div>
    <div ${LAYER}><CloseOnEscape close={shut} /><div className="max-w-md max-h-full p-6 sm:p-7"><form><div className="sticky -bottom-6 -mb-6 bg-white">Save</div></form></div></div>
    <div ${LAYER}><CloseOnEscape close={shut} /><button aria-label="Close" className="p-1"><X size={18} /></button></div>
    <div ${LAYER}><CloseOnEscape close={shut} /><button aria-label="Close" className="w-11 h-11 rounded-full shrink-0"><X size={18} /></button></div>
  </>;`),
  [
    "sample.tsx:3 doesn't close with Escape", "sample.tsx:4 doesn't close with Escape", "sample.tsx:6 loses what was typed when somebody clicks beside it",
    "sample.tsx:9 is a button without a name", "sample.tsx:11 is a button without a name", "sample.tsx:13 is a button without a name", "sample.tsx:16 is a button without a name",
    "sample.tsx:18 counts its height from the whole screen, bars of the phone included", "sample.tsx:20 shows its form below its buttons", "sample.tsx:22 shows its form below its buttons", "sample.tsx:23 has an X that a finger misses"
  ]
);

const SCREENS = screensFrom("src/pages/StudioWorkspace.tsx");
assert.ok(SCREENS.length > 40, "the studio's screens are found");
assert.deepEqual(SCREENS.flatMap((file) => windowProblems(file, readFileSync(file, "utf8"))), []);
assert.match(draw(CloseButton, { onClick() {} }), /^<button type="button" title="Close" aria-label="Close" class="[^"]*min-w-\[44px\] min-h-\[44px\]/);
// The price builder is a page of its own and stands in the "New order" window, where its buttons go down to the window's edge.
const builder = (mode: string) => draw(CustomPriceBuilder, { mode, recipes: [], materials: [] }).match(/class="(sticky [^"]*bottom-[^"]*)"/)?.[1] || "";
const newOrder = readFileSync("src/pages/StudioWorkspace.tsx", "utf8").split('mode="manual-order"')[0].match(/.*className="([^"]*max-h-full[^"]*)"/s)![1];
assert.match(builder("manual-order"), new RegExp(`(^| )-bottom-${newOrder.match(/(?:^| )p-(\d+)/)![1]}( |$)`), "its buttons lie at the lower edge of the window");
assert.match(builder("standalone"), /(^| )bottom-0( |$)/);
// A long text next to a sign takes its room from the text, not from the sign.
assert.ok(
  readFileSync("src/index.css", "utf8").split("\n").some((rule) => /^html\[data-site="studio"\] svg\.lucide \{.*flex-shrink: 0;.*max-width: none;/.test(rule)),
  "a sign keeps its size next to a long text"
);

// ---------- A window about an order says which one, and is called what the order's menu calls it ----------

const LONG = "comm_1788123456789_ab12c";
const order = {
  id: LONG, orderId: LONG, customerName: "Ana Ruiz", customerEmail: "ana@example.com", bagName: "Sam Clutch", yarnColorName: "Navy", total: 120, status: "Crocheting",
  deliveryMethod: "shipping", shippingAddress: "1 Elm Street, Dallas, TX 75219", createdAt: "2026-12-01T16:00:00.000Z",
  payments: [{ id: "p1", amount: 60, date: "2026-12-01T16:00:00.000Z", method: "Zelle", type: "deposit" }]
};
const NAME = "Order #29 for Ana Ruiz";
const menu = orderMenuEntries(order).map((entry) => entry.label);
for (const [what, window] of Object.entries({ RecordPaymentModal, SendBalanceLinkModal, EditOrderModal, ShippingLabelModal })) {
  const [aboveThePaper] = draw(window, { order, name: NAME }).split('data-testid="label-preview"');
  assert.ok(words(aboveThePaper).includes(NAME), `${what} says which order it is about`);
  assert.ok(!aboveThePaper.includes(LONG), `${what} shows the order's long number`);
  assert.ok(menu.some((label) => words(aboveThePaper).startsWith(`${label} `)), `${what} opens as "${words(aboveThePaper).slice(0, 40)}…". The menu has: ${menu.join(", ")}`);
}
for (const page of ["src/pages/StudioWorkspace.tsx", "src/ProductionKanbanBoard.tsx"]) {
  const named = [...readFileSync(page, "utf8").matchAll(/<(\w+Modal)\b[^<]*?\border=\{(\w+)\}\s+name=\{nameOf\(\2\)\}/g)].map(([, window]) => window);
  assert.deepEqual(named.sort(), ["EditOrderModal", "RecordPaymentModal", "SendBalanceLinkModal", "ShippingLabelModal"], `${page} gives each window the name of its order`);
}
const nothing = () => {};
const opens = { onOpenEditOrder: nothing, onOpenRecordPayment: nothing, onOpenBalanceLink: nothing, onOpenPrintInvoice: nothing, onOpenShippingLabel: nothing };
const buttons = [...draw(OrderPaymentSummary, { order, hideTrackingControls: true, ...opens }).matchAll(/<button.*?<\/button>/gs)].map(([button]) => words(button)).slice(-5);
assert.deepEqual(buttons.filter((label) => !menu.includes(label)), [], `the buttons in "Order details" (${buttons.join(", ")}) say what the menu says (${menu.join(", ")})`);

// ---------- Money is named the same way in every window ----------

assert.deepEqual(["paid_in_full", "deposit_paid", "unpaid"].map(paymentStatusLabel), ["Paid in full", "Deposit paid", "Unpaid"]);
const edited = words(draw(EditOrderModal, { order, name: NAME }));
assert.ok(edited.includes("New payment status Deposit paid") && !/deposit_paid|paid_in_full/.test(edited), edited.match(/New payment status.{0,30}/)?.[0]);

// ---------- A confirmation email that didn't go out never says "Sent" ----------

const FIRST = "2026-12-01T16:00:00.000Z"; // set when the email is tried, also when it fails
const emailed = (over: object, now = Date.parse(FIRST) + 60_000) => confirmationEmailState({ ...order, confirmationEmailSentAt: FIRST, ...over }, now);
const AGAIN = "To send it again, use “Email customer” in the order’s menu.";
assert.ok(menu.includes("Email customer"));
assert.equal(confirmationEmailState(order), null, "nothing to say about an order that never had one");
assert.deepEqual(emailed({ confirmationEmailStatus: "sent" }), { isSent: true, words: "Sent Dec 1, 2026, 10:00 AM" });
assert.deepEqual(emailed({}), { isSent: true, words: "Sent Dec 1, 2026, 10:00 AM" }, "older orders only have the time");
assert.deepEqual(emailed({ confirmationEmailStatus: "failed" }), { isSent: false, words: `Not sent. It failed Dec 1, 2026, 10:00 AM. ${AGAIN}` });
assert.deepEqual(emailed({ confirmationEmailStatus: "failed", confirmationEmailLastAttemptAt: "2026-12-02T16:00:00.000Z" }), { isSent: false, words: `Not sent. It failed Dec 2, 2026, 10:00 AM. ${AGAIN}` }, "the last try is the one that counts");
assert.deepEqual(confirmationEmailState({ ...order, confirmationEmailStatus: "failed" }), { isSent: false, words: `Not sent. It failed. ${AGAIN}` }, "no time on it");
assert.deepEqual(confirmationEmailState({ ...order, confirmationEmailStatus: "sent" }), { isSent: true, words: "Sent" });
assert.deepEqual(emailed({ confirmationEmailStatus: "sending" }), { isSent: false, words: "Sending" });
assert.deepEqual(emailed({ confirmationEmailStatus: "sending" }, Date.parse(FIRST) + 10 * 60_000), { isSent: false, words: `It may not have gone out. ${AGAIN}` }, "it was cut off");
for (const confirmationEmailStatus of ["sent", "failed", "sending"]) {
  const tried = { ...order, confirmationEmailSentAt: FIRST, confirmationEmailStatus };
  for (const [what, part] of Object.entries({ EditOrderModal, OrderPaymentSummary })) {
    const text = words(draw(part, { order: tried, name: NAME }));
    assert.ok(text.includes(`Confirmation email: ${confirmationEmailState(tried)!.words}`), `${what}: ${text.match(/Confirmation email.{0,140}/)?.[0]}`);
  }
}

// ---------- "Donate a bag" ----------

const donate = draw(ReadyMadeDonationModal, { bag: { id: "navy", name: "Chelsea - Navy", stock: 2, retailPrice: 90 }, onDonate: async () => "" });
assert.equal(donate.match(/aria-pressed="false"/g)?.length, 6, "each group can be picked");
assert.ok(!donate.includes('aria-pressed="true"'), "nobody is picked until the owner does");

// ---------- Saved quotes ----------

const quote = (id: string, over: object = {}) => ({
  id: `hc_quote_${id}`, status: "accepted", customerName: "Ana Ruiz", customerEmail: "ana@example.com", styleName: "Sam Clutch", yarnDisplayLabel: "Navy", selectedAddOnIds: [], notes: "",
  breakdown: { basePrice: 80, addOns: [], finalTotal: 80, depositDue: 40, balanceAfterDeposit: 40 }, createdAt: "2026-12-01T16:00:00.000Z", ...over
});
const later = { ...order, id: "hc_order_2", orderId: "hc_order_2", customerName: "Bea Lane", createdAt: "2026-12-05T16:00:00.000Z" };
const listed = (quotes: object[], orders: object[] = [order, later]) => {
  const page = draw(QuotesManagerPanel, { quotes, orders });
  return Object.fromEntries(page.split('data-testid="quote-row-').slice(1).map((row) => [row.slice(0, row.indexOf('"')), words(`<${row}`)]));
};
const rows = listed([quote("0000a1"), quote("0000b2", { convertedOrderId: "hc_order_2" }), quote("0000c3", { convertedOrderId: "gone" }), quote("0000d4", { status: "sent" })]);
assert.ok(rows.hc_quote_0000a1.includes("Turn into an order") && !rows.hc_quote_0000a1.includes("Order #"), rows.hc_quote_0000a1);
assert.ok(rows.hc_quote_0000b2.includes("Order #1") && !rows.hc_quote_0000b2.includes("Turn into an order"), `a quote that is an order now can't become a second one: ${rows.hc_quote_0000b2}`);
assert.ok(rows.hc_quote_0000c3.includes("Turn into an order") && !rows.hc_quote_0000c3.includes("Order #"), `a quote whose order was deleted can become one again: ${rows.hc_quote_0000c3}`);
assert.ok(rows.hc_quote_0000d4.includes("Mark as accepted"), rows.hc_quote_0000d4);

console.log("studio window checks passed");

/**
 * The admin speaks plain language. This reads the admin's screens and fails when the words the
 * owner sees (labels, buttons, messages, hints) use the site's inner workings or decoration:
 * database and code terms, accounting shorthand, trade words, emoji in messages, arrows on
 * buttons, middle-dot strings and trailing dots. It also holds the shop's own wording rules, and
 * checks that a message saying something did not happen is sent in the colour of a problem, and that
 * what a program says about its own failure ("Failed to fetch") stays off the page.
 *
 * Words that stay on purpose are listed in KEPT, each with its reason. An entry that no longer
 * matches anything fails the run, so the list cannot outlive the words it excuses.
 *
 * Run: npm run test:admin-wording
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

/**
 * Every screen the admin page draws: the page itself and each screen it pulls in, however deep.
 * The imports are followed, so a new screen is read here without anyone adding it to a list.
 */
export function screensFrom(start: string): string[] {
  const reached = new Set<string>();
  const follow = (file: string) => {
    if (reached.has(file)) return;
    reached.add(file);
    for (const { fileName } of ts.preProcessFile(readFileSync(file, "utf8")).importedFiles) {
      if (!fileName.startsWith(".")) continue;
      const base = path.posix.join(path.posix.dirname(file), fileName);
      const real = [base, `${base}.tsx`, `${base}.ts`].find((f) => existsSync(f) && statSync(f).isFile());
      if (real && /\.tsx?$/.test(real)) follow(real);
    }
  };
  follow(start);
  return [...reached].filter((f) => f.endsWith(".tsx")).sort();
}

/** Files that hold words those screens show, and a screen that is not in use at the moment. */
const WORDS_ELSEWHERE = [
  "src/AdminRecipePicker.tsx",
  "src/lib/orderRows.ts",
  "src/lib/studioTodo.ts",
  "src/lib/productionBoard.ts",
  "src/lib/registerSale.ts",
  "src/lib/studioReports.ts",
  "src/lib/studioSave.ts",
  "src/lib/reviewReminders.ts",
  "src/lib/reviewRequests.ts",
  "src/lib/signInWatch.ts",
];

/** Everything read here. */
export const ADMIN_FILES = [...new Set([...screensFrom("src/pages/StudioWorkspace.tsx"), ...WORDS_ELSEWHERE])];

type Rule = { name: string; test: RegExp; why: string };

/** Words and marks the owner should never have to read. */
export const RULES: Rule[] = [
  { name: "database or code term", test: /\b(firestore|firebase|atomic(ally)?|payload|schema|endpoint|backend|json|uuid|webhook|localstorage|cache[ds]?|api)\b/i, why: "say what happened to the bag, order or setting" },
  { name: "sync talk", test: /\b(sync|synced|syncing|fallback)\b/i, why: "say it was saved, or that it will save when the connection is back" },
  { name: "accounting shorthand", test: /\b(COGS|FMV|SKU|POS|CPA)\b/, why: "spell it out: cost to make, value, register" },
  { name: "inner name", test: /\b(matrix|ledger|purge[ds]?|purging|tenders?|silhouettes?|heirlooms?|bespoke|atelier|patrons?|collectors?|lookbook|workbench|hub)\b/i, why: "use the shop's everyday word" },
  { name: "emoji or tick in words", test: /[\u2705\u274C\u26A0\u2728\u2713\u2714]|(?![\u00A9\u00AE\u2122])\p{Extended_Pictographic}/u, why: "the message style already shows success or a problem" },
  { name: "arrow", test: /[\u2190-\u2193]|->|<-/, why: "a button says what it does without an arrow" },
  { name: "three dots", test: /\.\.\./, why: 'write "…" after something still happening ("Saving…"), and leave the dots off everything else' },
  { name: "trade word", test: /\b(clients?|commission(s|ed)?|fulfil+ments?|catalog(ue)?s?|inventory|surcharges?|uncataloged|tokeni[sz]ation|base64|slugs?|urls?|pipeline|queues?|artisans?|proportions?|simulator|economics|financials|notions?|cog)\b/i, why: "say customer, custom order, shipping or pickup, your bags, stock, extra charge, link" },
  { name: "middle dot", test: /\s[\u00B7\u2022]\s|[\u00B7\u2022]\s*$|^\s*[\u00B7\u2022]/, why: "use a comma, or put the second fact on its own line" },
  { name: "shop wording", test: /no longer made|phased[ -]out|one[- ]of[- ]a[- ]kind|\bkelly\b/i, why: 'the shop says "Sold out" and "Belgrave", and never "one-of-a-kind"' },
];

const SIGN_IN = "the sign-in screen stays exactly as it is, so nothing about getting into the admin can break";
const SHOP_FRONT = "words shoppers read on the shop's own pages; the owner chooses those";
const ON_RECORD = "a name kept in the shop's records, which older orders and reports already carry";
const PRINTED = "part of the printed invoice a customer is handed";
const SAVED_TEXT = "saved with the record or used as an email's subject, not shown as an amount on a screen";
const SQUARE_PAGE = "the name of a page on Square's own website, so the owner can find it there";
const PUT_IN_WORDS = "saleErrorInWords puts this into plain words before the register shows it";
const PHOTO_WORDS = "the photo reader's and the shop's own plain sentences about a photo they can't take";
const NEXT_PASS = "reworded in the next pass: the Custom order styles editor and Bookkeeping's entry forms";

/** A phrase that stays on purpose. `times` is how many places in the file carry it (one, unless said). */
export type Kept = { file: string; text: string; why: string; times?: number };

/** Words that stay as they are on purpose: the file, the exact words as the reader sees them, and why. */
export const KEPT: Kept[] = [
  // src/pages/StudioWorkspace.tsx
  { file: "src/pages/StudioWorkspace.tsx", text: "Artisan Goods", why: ON_RECORD },
  { file: "src/pages/StudioWorkspace.tsx", text: 'notes: `Charitable Bag Donation:\\nPiece: ${payload.itemName} (x${payload.quantity})\\nBeneficiary: ${payload.eventName}\\nFair Market Value: $${(Number(payload.retailValue) || 0).toFixed(2)}`', why: SAVED_TEXT },
  { file: "src/components/BookkeepingLedger.tsx", text: '? `Donation: ${itemsDesc} to ${eventName}, value $${rawPrice.toFixed(2)}`', why: SAVED_TEXT },
  { file: "src/components/CustomPriceBuilder.tsx", text: 'subject: `Custom order quote (${quote.styleName || \'Custom bag\'}, $${Number(', why: SAVED_TEXT },
  { file: "src/components/OrderPaymentActions.tsx", text: 'subject: `Square Balance Payment Link ($${displayedLinkAmount.toFixed(2)})`,', why: SAVED_TEXT },
  { file: "src/pages/StudioWorkspace.tsx", text: "Dallas Studio Portal • 75219", why: SIGN_IN },
  { file: "src/pages/StudioWorkspace.tsx", text: "Enter your studio PIN to access the materials inventory matrix, live order queues, and bespoke recipe costing.", why: SIGN_IN },
  { file: "src/pages/StudioWorkspace.tsx", text: "Verifying PIN...", why: SIGN_IN },
  { file: "src/pages/StudioWorkspace.tsx", text: "Unlock Studio →", why: SIGN_IN },
  { file: "src/pages/StudioWorkspace.tsx", text: "← Public Storefront", why: SIGN_IN },
  // src/StudioSettingsHub.tsx
  { file: "src/StudioSettingsHub.tsx", text: "Bespoke Silhouette", why: SHOP_FRONT },
  { file: "src/StudioSettingsHub.tsx", text: "Signature Heirloom", why: SHOP_FRONT },
  { file: "src/StudioSettingsHub.tsx", text: "Heirloom #01", why: SHOP_FRONT, times: 2 },
  { file: "src/StudioSettingsHub.tsx", text: "Foundational Heirloom", why: SHOP_FRONT },
  { file: "src/StudioSettingsHub.tsx", text: "Patron Favorite", why: SHOP_FRONT },
  { file: "src/StudioSettingsHub.tsx", text: "Artisan Heirloom", why: SHOP_FRONT },
  { file: "src/StudioSettingsHub.tsx", text: "Catalog Feature", why: SHOP_FRONT },
  { file: "src/StudioSettingsHub.tsx", text: "{x} Handcrafted Silhouette", why: SHOP_FRONT },
  // src/RecipeBuilderMatrix.tsx
  { file: "src/RecipeBuilderMatrix.tsx", text: "Signature envelope silhouette. Available in Tight Stitch (rigid body) or Loose Stitch (flexible high-capacity carry). All yarn colors and specialty tiers are selected à la carte by customers.", why: SHOP_FRONT },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Handcrafted artisan crochet bag tailored with premium T-shirt yarn (polyester blend).", why: SHOP_FRONT },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Artisan handle and strap configuration tag.", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Reset all handle & strap tags back to the standard artisan catalog?", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Notions", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Enter bag description...", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Surcharge: +", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Commission Add-on Surcharge ($)", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Retail Surcharge ($)", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Displayed under bag title & pricing in Commission Builder", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Curated multi-angle photography shown in the VIP consultation modal and commission showcase (e.g. Profile, Detail, Drape, Interior)", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "⚙️ Manage Tag Catalog", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Choose from workshop inventory or custom Notion", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "-- Select Material / Notion / Frame --", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Primary Showcase Photo (Catalog Card & Default View)", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Use direct image URLs (e.g. Cloudinary)", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Or Path/URL:", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "{x} or https://...", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "No angle archive photos yet. Paste direct image URLs below to showcase multi-angle studio craftsmanship.", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Paste direct Cloudinary image URL...", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Base64 image data is strictly prohibited. Please provide a direct http://, https://, or Cloudinary URL.", why: NEXT_PASS, times: 2 },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Paste Cloudinary URL ( {x} ) or image path...", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Enter authentic description for {x} (displayed in Commission Builder)...", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Photo URL (optional)", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Artisan Tag Description", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Add Tag to Catalog", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Catalog Tags (", why: NEXT_PASS },
  { file: "src/RecipeBuilderMatrix.tsx", text: "Search tags...", why: NEXT_PASS },
  // src/MarketsRegisterManager.tsx
  { file: "src/MarketsRegisterManager.tsx", text: "Dallas Atelier Market", why: ON_RECORD },
  { file: "src/MarketsRegisterManager.tsx", text: "Walk-up Patron", why: ON_RECORD, times: 2 },
  { file: "src/MarketsRegisterManager.tsx", text: "Patron", why: ON_RECORD, times: 2 },
  { file: "src/MarketsRegisterManager.tsx", text: "Dallas Atelier Studio Direct (In-Person)", why: ON_RECORD },
  { file: "src/MarketsRegisterManager.tsx", text: "Dallas Atelier Studio (In-Person)", why: ON_RECORD },
  { file: "src/MarketsRegisterManager.tsx", text: "After a sale, Square sends you back to this web address. It has to match the one saved in your Square developer account, on the page called “Point of Sale API”.", why: SQUARE_PAGE },
  { file: "src/MarketsRegisterManager.tsx", text: "It has to match the address saved in your Square developer account, on the page called “Point of Sale API”.", why: SQUARE_PAGE },
  // src/components/OrderPaymentActions.tsx
  { file: "src/components/OrderPaymentActions.tsx", text: "Patron", why: ON_RECORD },
  // src/components/BookkeepingLedger.tsx
  { file: "src/components/BookkeepingLedger.tsx", text: "Artisan Goods", why: ON_RECORD, times: 2 },
  { file: "src/components/BookkeepingLedger.tsx", text: "Client / Customer Name (for Sales / Commissions)", why: NEXT_PASS, times: 2 },
  { file: "src/components/BookkeepingLedger.tsx", text: "Charity donation receipt, tax exemption deduction notes...", why: NEXT_PASS },
  { file: "src/components/BookkeepingLedger.tsx", text: "Charity donation receipt, gala auction notes, tax exemption deduction...", why: NEXT_PASS },
  { file: "src/components/BookkeepingLedger.tsx", text: "Slow-fashion artisan details, tax write-off justification, batch notes...", why: NEXT_PASS },
  { file: "src/components/BookkeepingLedger.tsx", text: "Artisan Piece", why: ON_RECORD },
  // Caught errors whose text is fit to show
  { file: "src/MarketsRegisterManager.tsx", text: 'setPaid({ status: "failed", total: sale.cartTotal, reason: String(err?.message || ""), sale });', why: PUT_IN_WORDS },
  { file: "src/MarketsRegisterManager.tsx", text: 'setPaymentError({ message: err.message || "The pay link could not be made.", tender: "square_link" });', why: PUT_IN_WORDS },
  { file: "src/MarketsRegisterManager.tsx", text: 'setPaymentError({ message: err.message || "", tender: "card" });', why: PUT_IN_WORDS },
  { file: "src/components/LeatherPiecesManager.tsx", text: "setError(err.message);", why: PHOTO_WORDS },
  { file: "src/components/QuickAddBagSheet.tsx", text: "setError(err.message);", why: PHOTO_WORDS },
  // src/components/PrintableOrderInvoiceModal.tsx
  { file: "src/components/PrintableOrderInvoiceModal.tsx", text: "Free shipping or Dallas studio pickup · Ships in 3–5 business days", why: PRINTED },
  { file: "src/components/PrintableOrderInvoiceModal.tsx", text: "· {x}", why: PRINTED, times: 2 },
  { file: "src/components/PrintableOrderInvoiceModal.tsx", text: "· Adjusted from $ {x} estimate {x}", why: PRINTED },
  { file: "src/components/PrintableOrderInvoiceModal.tsx", text: "Fulfillment: {x}", why: PRINTED },
  { file: "src/components/PrintableOrderInvoiceModal.tsx", text: "Slow-Fashion Handcrafted Studio · Dallas, TX 75219", why: PRINTED },
  { file: "src/components/PrintableOrderInvoiceModal.tsx", text: "Fulfillment & Delivery", why: PRINTED },
  { file: "src/components/PrintableOrderInvoiceModal.tsx", text: "Commissioned Items & Add-Ons", why: PRINTED },
  // src/lib/registerSale.ts
  { file: "src/lib/registerSale.ts", text: "Dallas Atelier Studio (In-Person)", why: ON_RECORD },
  { file: "src/lib/registerSale.ts", text: "Walk-up Patron", why: ON_RECORD },
];

/** JSX attributes whose text is never shown. */
const SILENT_ATTRIBUTES = new Set([
  "className", "class", "id", "key", "type", "name", "htmlFor", "href", "src", "srcSet", "to", "role", "d", "viewBox", "fill", "stroke",
  "strokeWidth", "strokeLinecap", "strokeLinejoin", "xmlns", "target", "rel", "method", "inputMode", "autoComplete", "style", "variant",
  "size", "mode", "value", "defaultValue", "accept", "pattern", "loading", "decoding", "fetchPriority", "sizes", "width", "height",
  "tabIndex", "dir", "lang", "enterKeyHint", "autoCapitalize", "preload", "crossOrigin", "referrerPolicy", "form", "step", "min", "max",
]);

/**
 * Names of fields whose values are kept in the shop's records. What is written there is data that
 * other code reads back (an order's stored status, a bag's stored category), not wording, so it is
 * not rewritten here. The words the owner sees for it come from a label, which is checked.
 */
const DATA_FIELDS = new Set([
  "status", "category", "type", "kind", "id", "source", "method", "orderType", "tenderType", "paymentStatus", "deliveryMethod",
  "retailType", "productType", "collection", "action", "key", "value", "field", "tab", "mode", "variant", "tone", "icon", "hex",
  "format", "sortBy", "href", "url", "path", "route", "event", "testId", "receiptStatus", "saleChannel", "channel", "carrier",
]);

/** Calls whose text goes to the browser console, the network or a lookup, never to the page. */
const SILENT_CALLS = /^(console\.\w+|fetch|\w+\.(includes|startsWith|endsWith|indexOf|split|join|replace|replaceAll|match|test|getItem|setItem|removeItem|querySelector|querySelectorAll|getElementById|addEventListener|removeEventListener|setAttribute|getAttribute|createElement|collection|doc|get|has|set|delete|append|toLocaleString|toLocaleDateString|toLocaleTimeString|padStart|padEnd|localeCompare|open|dispatchEvent|postMessage)|new (URL|RegExp|CustomEvent|Event|Intl\.\w+|Date)|encodeURIComponent|decodeURIComponent|String|Number|parseFloat|parseInt|require|import|syncServerEntity|apiFetch|adminFetch|authFetch|studioFetch|logEvent|track\w*)$/;

export type Seen = { file: string; line: number; text: string };

/** Marks written as codes (&bull;), as the browser shows them. */
const CODED: Record<string, string> = {
  bull: "\u2022", middot: "\u00B7", rarr: "\u2192", larr: "\u2190", uarr: "\u2191", darr: "\u2193", mdash: "\u2014", ndash: "\u2013",
  hellip: "\u2026", amp: "&", nbsp: " ", ldquo: "\u201C", rdquo: "\u201D", lsquo: "\u2018", rsquo: "\u2019", apos: "'", quot: '"',
  times: "\u00D7", check: "\u2713", lt: "<", gt: ">", copy: "\u00A9",
};
export const asShown = (text: string): string =>
  text.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (whole, dec, hex, name) =>
    dec ? String.fromCodePoint(Number(dec)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : CODED[name] ?? whole);

/** Stands for a value dropped into a sentence, such as a name or a number. Shown as {x} in the report. */
const GAP = "\u0001";

function calleeName(node: ts.CallExpression | ts.NewExpression): string {
  const text = node.expression.getText();
  const short = text.length > 60 ? text.slice(text.length - 60) : text;
  const parts = short.split(".");
  const tail = parts.length > 1 ? `${parts[parts.length - 2].replace(/[^\w]/g, "") || "x"}.${parts[parts.length - 1]}` : parts[0];
  return ts.isNewExpression(node) ? `new ${text}` : /^(console|localStorage|sessionStorage|document|window)\./.test(text) ? text.replace(/^window\./, "") : tail;
}

function isSilent(node: ts.Node): boolean {
  for (let n: ts.Node | undefined = node.parent, child: ts.Node = node; n; child = n, n = n.parent) {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isLiteralTypeNode(n) || ts.isTypeNode(n)) return true;
    if (ts.isJsxAttribute(n)) {
      const name = n.name.getText();
      return SILENT_ATTRIBUTES.has(name) || name.startsWith("data-") || /^on[A-Z]/.test(name);
    }
    if (ts.isCaseClause(n) && n.expression === child) return true;
    if ((ts.isPropertyAssignment(n) || ts.isPropertySignature(n) || ts.isEnumMember(n)) && n.name === child) return true;
    if (ts.isPropertyAssignment(n) && n.initializer === child && DATA_FIELDS.has(n.name.getText().replace(/['"]/g, ""))) return true;
    if (ts.isConditionalExpression(n) || ts.isParenthesizedExpression(n) || (ts.isBinaryExpression(n) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(n.operatorToken.kind))) continue;
    if (ts.isElementAccessExpression(n) && n.argumentExpression === child) return true;
    if (ts.isBinaryExpression(n) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken].includes(n.operatorToken.kind)) return true;
    if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
      const name = calleeName(n);
      if (SILENT_CALLS.test(name) || SILENT_CALLS.test(name.split(".").pop() ? `x.${name.split(".").pop()}` : name)) return true;
      // The words inside any other call (a message, a label helper) are shown; keep looking outwards only through wrappers.
      return false;
    }
    if (ts.isJsxExpression(n) || ts.isJsxElement(n) || ts.isJsxFragment(n) || ts.isReturnStatement(n) || ts.isArrowFunction(n) || ts.isFunctionLike(n)) return false;
  }
  return false;
}

/** Everything a file can put in front of the owner: text between tags, and quoted words outside plumbing. */
export function visibleText(file: string, source: string): Seen[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const seen: Seen[] = [];
  const add = (node: ts.Node, raw: string) => {
    const text = raw.replace(/\s+/g, " ").trim().split(GAP).join(" {x} ").replace(/\s+/g, " ").trim();
    if (text.length < 2) return;
    // Paths, web addresses, file names, colours, style names and code-like tokens are never words on the
    // page. One built from pieces (a link with an order number in it) is read with each piece closed up.
    const closedUp = raw.split(GAP).join("x").trim();
    if (/^(\/|https?:|mailto:|tel:|#[0-9a-f]{3,8}$|[a-z0-9]+([-_:./[\]%#?=&]+[a-z0-9]*)+$)/i.test(closedUp) && !/\s/.test(closedUp)) return;
    if (/^[a-z][a-zA-Z0-9]*$/.test(text) || /^[A-Z0-9_]+$/.test(text) && !RULES[2].test.test(text)) return;
    // The instructions that draw the invoice's PDF are not words either.
    if (/\bendobj\b|^%PDF/.test(text)) return;
    if (/^([\w!:[\]/.%#()-]+\s)+[\w!:[\]/.%#()-]+$/.test(text) && /(^|\s)(flex|grid|block|hidden|inline|absolute|relative|fixed|sticky|w-|h-|p[xytblr]?-|m[xytblr]?-|text-|bg-|border|rounded|font-|gap-|items-|justify-|shadow|transition|opacity-|z-|min-|max-|overflow|cursor-|leading-|tracking-|space-|divide-|ring-|outline|truncate|shrink|grow|select-|sr-only|hc-)/.test(text)) return;
    seen.push({ file, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, text });
  };
  const walk = (node: ts.Node) => {
    if (ts.isJsxText(node)) add(node, asShown(node.text));
    else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      // A quoted word on a tag (title="A &bull; B") can carry coded marks too.
      if (!isSilent(node)) add(node, ts.isJsxAttribute(node.parent) ? asShown(node.text) : node.text);
    }
    else if (ts.isTemplateExpression(node)) {
      if (!isSilent(node)) add(node, [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(GAP));
    }
    ts.forEachChild(node, walk);
  };
  walk(sf);
  return seen;
}

/** A page written as markup (the printed market card) has tags and styles around its words. */
const wordsOnly = (text: string) => text.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]*>/g, " ");

export type Problem = { file: string; line: number; rule: string; hit: string; text: string };

export function wordingProblems(file: string, source: string): Problem[] {
  const out: Problem[] = [];
  for (const seen of visibleText(file, source)) {
    const words = wordsOnly(seen.text);
    for (const rule of RULES) {
      const hit = words.match(rule.test);
      if (hit) out.push({ file: seen.file, line: seen.line, rule: rule.name, hit: hit[0].trim(), text: seen.text });
    }
  }
  return out;
}

/** The invoice a customer is handed keeps the amounts it has always shown. */
const CUSTOMER_PAPER = ["src/components/PrintableOrderInvoiceModal.tsx"];

/** An amount put together by hand ("$", then a number cut to its decimals) has no comma from a thousand up. */
export function amountProblems(file: string, source: string): Problem[] {
  if (CUSTOMER_PAPER.includes(file)) return [];
  return [...source.matchAll(/\$\s*\$?\{[^{}]*\.toFixed\(\s*[02]\s*\)/g)].map((found) => {
    const start = source.lastIndexOf("\n", found.index) + 1;
    const end = source.indexOf("\n", found.index);
    return {
      file,
      line: source.slice(0, start).split("\n").length,
      rule: "an amount written by hand",
      hit: found[0].replace(/\s+/g, " "),
      text: source.slice(start, end < 0 ? undefined : end).trim(),
    };
  });
}

/** Words that say something did not happen. */
const DID_NOT = /\b(wasn['\u2019]t|weren['\u2019]t|couldn['\u2019]t|could not|can['\u2019]t|cannot|didn['\u2019]t|did not|not saved|not sent|failed|went wrong)\b/i;
/** A message kept under a name that says so, such as NOT_SAVED. */
const DID_NOT_NAME = /(^|_)NOT_[A-Z]/;

/** A second word that still means good news, or nothing special. */
const PLAIN_TONE = /^(['"`](success|ok)['"`]|false|undefined)$/;

/**
 * A message that says something did not happen has to be sent as a problem. The page's message
 * comes in two colours: `showToast(words, 'error')`. Settings has its own: `say(words, "problem")`.
 * The register's notice has one colour, so there a problem is one that stays until it is
 * dismissed: `say(words, true)`. Sent bare, a problem looks like good news, or is gone in seconds.
 */
export function toneProblems(file: string, source: string): Problem[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: Problem[] = [];
  const saidIn = (message: ts.Node): string[] => {
    const said: string[] = [];
    const read = (n: ts.Node) => {
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) said.push(n.text);
      else if (ts.isTemplateExpression(n)) said.push([n.head.text, ...n.templateSpans.map((s) => s.literal.text)].join(" {x} "));
      else if (ts.isIdentifier(n) && DID_NOT_NAME.test(n.text)) said.push(n.text);
      ts.forEachChild(n, read);
    };
    read(message);
    return said;
  };
  const visit = (node: ts.Node) => {
    const call = ts.isCallExpression(node) ? node.expression.getText(sf).match(/(?:^|\.)(showToast|say)$/) : null;
    if (call && ts.isCallExpression(node)) {
      const [message, tone] = node.arguments;
      const bad = message ? saidIn(message).find((words) => DID_NOT.test(words) || DID_NOT_NAME.test(words)) : undefined;
      if (bad && (!tone || PLAIN_TONE.test(tone.getText(sf)))) {
        out.push({ file, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, rule: "a problem shown as good news", hit: call[1], text: bad });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

/**
 * What a failed request or a broken step says about itself ("Failed to fetch", a line from the
 * database) belongs in the log. Reading a caught error's text anywhere else puts it on the page, or
 * on its way there. The places where that text is the shop's own sentence, or is put into plain
 * words before it shows, are in KEPT.
 */
export function ownErrorProblems(file: string, source: string): Problem[] {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: Problem[] = [];
  const caught: string[] = [];
  const caughtName = (node: ts.Node): string | undefined => {
    if (ts.isCatchClause(node)) return node.variableDeclaration && ts.isIdentifier(node.variableDeclaration.name) ? node.variableDeclaration.name.text : undefined;
    const isHandler = (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) && ts.isCallExpression(node.parent) && /\.catch$/.test(node.parent.expression.getText(sf));
    const first = isHandler ? (node as ts.ArrowFunction).parameters[0]?.name : undefined;
    return first && ts.isIdentifier(first) ? first.text : undefined;
  };
  const isCaught = (node: ts.Node | undefined) => Boolean(node && ts.isIdentifier(node) && caught.includes(node.text));
  const statementOf = (node: ts.Node): ts.Node => { let n = node; while (n.parent && !ts.isStatement(n)) n = n.parent; return n; };
  const isLogged = (node: ts.Node): boolean => {
    for (let n: ts.Node | undefined = node.parent; n && !ts.isStatement(n); n = n.parent) {
      if (ts.isCallExpression(n) && /^console\./.test(n.expression.getText(sf))) return true;
    }
    return false;
  };
  const visit = (node: ts.Node) => {
    const name = caughtName(node);
    if (name) caught.push(name);
    const reads = (ts.isPropertyAccessExpression(node) && node.name.text === "message" && isCaught(node.expression))
      || (ts.isCallExpression(node) && node.expression.getText(sf) === "String" && isCaught(node.arguments[0]));
    if (reads && !isLogged(node)) {
      out.push({ file, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1, rule: "a program's own error text", hit: node.getText(sf), text: statementOf(node).getText(sf).replace(/\s+/g, " ").trim() });
    }
    ts.forEachChild(node, visit);
    if (name) caught.pop();
  };
  visit(sf);
  return out;
}

/**
 * Sets the kept phrases aside; what is left is a problem. A kept entry has to match exactly as many
 * places as it says. None means the words changed or went, so the entry is stale. More means the
 * same words turned up somewhere new, and that new place is not excused.
 */
export function sortOut(flagged: Problem[], kept: Kept[]): { found: Problem[]; stale: Kept[]; miscounted: string[] } {
  const isSame = (k: Kept, p: Problem) => k.file === p.file && k.text === p.text;
  const found = flagged.filter((p) => !kept.some((k) => isSame(k, p)));
  const stale: Kept[] = [];
  const miscounted: string[] = [];
  for (const k of kept) {
    const places = new Set(flagged.filter((p) => isSame(k, p)).map((p) => p.line)).size;
    if (places === 0) stale.push(k);
    else if (places !== (k.times ?? 1)) miscounted.push(`${k.file}: "${k.text.slice(0, 80)}" is kept ${k.times ?? 1} time(s) and shows in ${places} places`);
  }
  return { found, stale, miscounted };
}

// --- The reader itself: it must see what the owner sees, and nothing that only the code reads.
{
  const sample = `
    import { thing } from './api/payload';
    type Mode = 'sync' | 'fallback';
    const KEYS = { firestore: 1 };
    export function Demo({ mode, showToast }: any) {
      if (mode === 'sync') console.log('Firestore sync started');
      fetch('/api/db/sync');
      const link = \`/api/qr-code?format=svg&url=\${mode}\`;
      const file = \`shop_settings_backup_\${mode}.json\`;
      const record = { status: mode ? 'Phased Out' : 'Available', label: mode ? 'Sold out' : 'For sale', link, file };
      showToast(\`Saved "\${mode}" to Firestore.\`);
      return (
        <div className="flex items-center font-mono api" data-testid="sync-row" title="Refresh Ledger">
          <button aria-label="Purge receipts">Test Link \u2192</button>
          <p>{mode ? 'Saving to Firestore...' : 'Save changes'}</p>
          <span>Ana Ruiz \u00B7 Chelsea</span>
          <input placeholder="patron@example.com" value="sync" />
        </div>
      );
    }`;
  const seen = visibleText("sample.tsx", sample).map((s) => s.text);
  for (const shown of ['Saved " {x} " to Firestore.', "Refresh Ledger", "Purge receipts", "Test Link \u2192", "Saving to Firestore...", "Save changes", "Ana Ruiz \u00B7 Chelsea", "patron@example.com"]) {
    assert.ok(seen.includes(shown), `the reader missed words the owner sees: ${shown}\n  it saw: ${JSON.stringify(seen)}`);
  }
  assert.ok(seen.includes("Sold out") && seen.includes("For sale"), `the reader missed a label behind a choice: ${JSON.stringify(seen)}`);
  for (const hiddenWord of ["./api/payload", "sync", "fallback", "Firestore sync started", "/api/db/sync", "sync-row", "flex items-center font-mono api", "Phased Out", "Available", "/api/qr-code?format=svg&url= {x}", "shop_settings_backup_ {x} .json"]) {
    assert.ok(!seen.includes(hiddenWord), `the reader took code for words on the page: ${hiddenWord}`);
  }
  const problems = wordingProblems("sample.tsx", sample).map((p) => p.hit.toLowerCase());
  for (const expected of ["Firestore", "Ledger", "Purge", "\u2192", "\u00B7", "patron"]) {
    assert.ok(problems.includes(expected.toLowerCase()), `the rules missed "${expected}" in the sample: ${JSON.stringify(problems)}`);
  }
  assert.equal(wordingProblems("ok.tsx", `export const A = () => <p title="Refresh the list">Saved. It will show on the shop in a moment.</p>;`).length, 0, "plain words were flagged");

  // Every rule catches its own kind of word.
  const eachRule: Array<[string, string]> = [
    ["database or code term", "Stock updated atomically"],
    ["sync talk", "Synced to the cloud"],
    ["accounting shorthand", "Total COGS this month"],
    ["inner name", "Open the ledger"],
    ["emoji or tick in words", "Saved \u2705"],
    ["arrow", "Next \u2192"],
    ["three dots", "Search bags..."],
    ["trade word", "Max Commission Slots"],
    ["middle dot", "Ana \u00B7 Chelsea"],
    ["shop wording", "No longer made"],
  ];
  assert.deepEqual(eachRule.map(([name]) => name).sort(), RULES.map((r) => r.name).sort(), "every rule has a sample here");
  for (const [name, words] of eachRule) {
    const hits = wordingProblems("rule.tsx", `export const R = () => <p>${words}</p>;`).map((p) => p.rule);
    assert.ok(hits.includes(name), `the "${name}" rule missed: ${words} (it saw: ${hits.join(", ") || "nothing"})`);
  }

  // Marks written as codes count as the marks they show; so do an arrow pointing back, any emoji,
  // trailing dots and the trade's own words.
  const marks = wordingProblems("marks.tsx", `
    export const B = ({ n }: any) => (
      <div>
        <span>Ana &bull; Chelsea</span>
        <button title="Next &rarr;">&larr; Back to your bags</button>
        <button>\u270F\uFE0F Type the bag</button>
        <p>Saving to the list...</p>
        <label>Client Full Name</label>
        <p>{n} skeins &middot; in stock</p>
      </div>
    );`).map((p) => `${p.rule}: ${p.hit}`);
  for (const expected of ["middle dot: \u2022", "arrow: \u2192", "arrow: \u2190", "emoji or tick in words: \u270F", "three dots: ...", "trade word: Client", "middle dot: \u00B7"]) {
    assert.ok(marks.includes(expected), `the rules missed [${expected}] in the sample: ${JSON.stringify(marks)}`);
  }
  assert.equal(
    wordingProblems("fine.tsx", `export const C = () => <div><p>Saving\u2026</p><p>&ldquo;Lovely bag&rdquo; &amp; more</p><p>Loading reviews&hellip;</p><p>&copy; Hook &amp; Chain</p></div>;`).length, 0,
    "an ellipsis after something still happening, quote marks and an ampersand were flagged",
  );
  // A printed page written as markup: its words are read, its tags and styles are not.
  const card = (words: string) => `export const print = (w: any) => w.document.write(\`<style>.url { color: red }</style><p class="url queue">${words}</p>\`);`;
  assert.equal(wordingProblems("card.ts", card("hookandchain.co")).length, 0, "tag and style names in a printed page were read as words");
  assert.deepEqual(wordingProblems("card.ts", card("From our catalog")).map((p) => p.hit), ["catalog"], "the words of a printed page were not read");

  // A message that says something did not happen has to be sent as a problem.
  const tone = toneProblems("tone.tsx", `
    const NOT_SAVED = "That change wasn't saved.";
    export function Demo({ showToast, props, say, ok }: any) {
      showToast("The market wasn't saved. Check your connection and try again.");
      showToast(NOT_SAVED);
      props.showToast(\`"\${ok}" couldn't be deleted.\`, 'success');
      showToast(ok ? 'Saved.' : "The bag wasn't saved.");
      showToast("The market wasn't saved.", 'error');
      showToast(NOT_SAVED, 'error');
      showToast(ok ? 'Saved.' : NOT_SAVED, ok ? 'success' : 'error');
      showToast('Saved. It shows in the shop.');
      say("The bags could not be refreshed.");
      say("The step wasn't saved.", "ok");
      say("The pay link could not be made.", true);
      say("The step wasn't saved.", "problem");
      say("Bags refreshed.");
    }`).map((p) => p.line);
  assert.deepEqual(tone, [4, 5, 6, 7, 12, 13], "the colour rule flagged the wrong messages");

  // A program's own error text is for the log. Read anywhere else, it is on its way to the page.
  const ownErrors = ownErrorProblems("errors.tsx", `
    export function Demo({ showToast, setError, save, list }: any) {
      const a = async () => { try { await save(); } catch (err: any) {
        console.error('Not saved:', err?.message || err);
        showToast(err.message);
      } };
      const b = async () => { try { await save(); } catch (e: any) {
        setError(e?.message || "The bag wasn't saved.");
        setError(String(e));
      } };
      save().catch((err: any) => showToast(err?.message || 'x', 'error'));
      save().catch((err: any) => console.warn(err.message));
      const c = async () => { try { await save(); } catch (err) { setError("The bag wasn't saved."); } };
      list.map((err: any) => err.message);
      return null;
    }`);
  assert.deepEqual(ownErrors.map((p) => p.line), [5, 8, 9, 11], "the rule about a program's own error text flagged the wrong places");
  assert.equal(ownErrors[0].text, "showToast(err.message);", "a place is reported by its own line of code");

  // An amount goes through dollars() or shortDollars(), so none goes without its comma.
  const byHand = amountProblems("amounts.tsx", `
    <b>\${total.toFixed(2)}</b>
    <b>{dollars(total)}</b>
    say(\`Paid $\${Number(paid).toFixed(2)}.\`);
    so you can make a new one for $
    {balance.toFixed(2)}.
    <b>{hours.toFixed(1)} hours</b>
    csv.push(amount.toFixed(2));
    <b>from $\${price.toFixed(0)}</b>`);
  assert.deepEqual(byHand.map((p) => p.line), [2, 4, 5, 9], "the rule about amounts written by hand flagged the wrong places");
  assert.deepEqual(amountProblems(CUSTOMER_PAPER[0], "<b>${total.toFixed(2)}</b>"), [], "the customer's own invoice is left as it is");

  // The admin's screens are found by following the page's imports, however deep, and shop pages are not among them.
  const screens = screensFrom("src/pages/StudioWorkspace.tsx");
  for (const screen of ["src/pages/StudioWorkspace.tsx", "src/MarketsRegisterManager.tsx", "src/components/ReviewReminderList.tsx", "src/components/ReviewRequestList.tsx", "src/components/YarnColoursCard.tsx"]) {
    assert.ok(screens.includes(screen), `following the admin's imports missed ${screen} (found ${screens.length})`);
  }
  assert.deepEqual(screens.filter((f) => /pages\/(Home|Boutique|Leather|CommissionBuilder|About|Contact)\.tsx|components\/shop\//.test(f)), [], "a page shoppers see was taken for an admin screen");

  // Kept phrases are excused in their own file only, as often as the list says, and never once they are gone.
  const at = (file: string, line: number, text: string): Problem => ({ file, line, rule: "inner name", hit: "Patron", text });
  const sampleFlags = [at("a.tsx", 3, "Walk-up Patron"), at("a.tsx", 3, "Walk-up Patron"), at("b.tsx", 9, "Walk-up Patron"), at("a.tsx", 20, "Patron"), at("a.tsx", 31, "Patron")];
  const sorted = sortOut(sampleFlags, [
    { file: "a.tsx", text: "Walk-up Patron", why: ON_RECORD },
    { file: "a.tsx", text: "Patron", why: ON_RECORD },
    { file: "a.tsx", text: "Words that went", why: ON_RECORD },
  ]);
  assert.deepEqual(sorted.found.map((p) => `${p.file}:${p.line}`), ["b.tsx:9"], "a kept phrase is excused in its own file, and only there");
  assert.deepEqual(sorted.stale.map((k) => k.text), ["Words that went"], "a kept entry that excuses nothing has to be noticed");
  assert.deepEqual(sorted.miscounted, ['a.tsx: "Patron" is kept 1 time(s) and shows in 2 places'], "the same words in a new place have to be noticed");
  assert.deepEqual(sortOut(sampleFlags, [{ file: "a.tsx", text: "Patron", why: ON_RECORD, times: 2 }]).miscounted, [], "a phrase kept twice and shown twice is fine");
}

// --- The admin's own screens.
const missing = ADMIN_FILES.filter((f) => !existsSync(f));
assert.deepEqual(missing, [], `admin files in the list no longer exist (renamed or removed?): ${missing.join(", ")}`);

const flagged = ADMIN_FILES.flatMap((file) => {
  const source = readFileSync(file, "utf8");
  return [...wordingProblems(file, source), ...toneProblems(file, source), ...ownErrorProblems(file, source), ...amountProblems(file, source)];
});
/** What to do about the two rules that are not about single words. */
const OTHER_RULES: Record<string, string> = {
  "a problem shown as good news": "send it as a problem: showToast(words, 'error'), or in the register say(words, true)",
  "a program's own error text": "log it, and tell the owner in plain words what did not happen; see readReply, whyNotSaved and whyNotSent in src/lib/studioSave.ts",
  "an amount written by hand": "use dollars() or shortDollars() from src/lib/money.ts, so every amount has its comma",
};
// The shop's own sentences reach these screens too. One that sends the owner to a setting has to name one that is there.
const shopSays = readFileSync("server.ts", "utf8");
assert.ok(!/email login in Settings/.test(shopSays), "server.ts sends the owner to an email login in Settings, and Settings has none");
// WORDING_LIST=1 prints everything the rules flag, kept or not (for looking after the KEPT list).
if (process.env.WORDING_LIST) console.log(JSON.stringify(flagged));
const { found, stale, miscounted } = sortOut(flagged, KEPT);
assert.deepEqual(
  stale.map((k) => `${k.file}: ${k.text.slice(0, 80)}`), [],
  "these KEPT entries no longer excuse anything (the words changed or went); delete them from the list",
);
assert.deepEqual(miscounted, [], "a kept phrase shows in more or fewer places than the list says: reword the new place, or correct the entry's count");
assert.ok(KEPT.every((k) => k.why.length > 20), "every KEPT entry says why");
const twice = KEPT.filter((k, i) => KEPT.findIndex((o) => o.file === k.file && o.text === k.text) !== i);
assert.deepEqual(twice.map((k) => `${k.file}: ${k.text.slice(0, 80)}`), [], "a KEPT entry is listed twice");
const problems = found.map((p) => `${p.file}:${p.line}  [${p.rule}: "${p.hit}"]  ${p.text.slice(0, 150)}`);
if (problems.length) {
  console.error(problems.join("\n"));
  const byRule = new Map<string, number>();
  for (const p of found) byRule.set(p.rule, (byRule.get(p.rule) || 0) + 1);
  console.error(`\n${problems.length} places in the admin use words the owner should not have to read, show a problem as good news, or pass on a program's own error text:`);
  for (const [rule, count] of byRule) console.error(`  ${count}  ${rule} (${RULES.find((r) => r.name === rule)?.why || OTHER_RULES[rule]})`);
  process.exit(1);
}
console.log(`admin wording checks passed (${KEPT.length} phrases kept on purpose, each with its reason)`);

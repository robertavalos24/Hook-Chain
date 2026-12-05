/**
 * Checks the studio PIN session never hands out a Firebase token on its own,
 * and that the rules keep private collections behind the admin claim.
 *
 * Run: npx tsx scripts/verify-admin-firestore-session.ts
 */
import fs from "fs";
import path from "path";
import assert from "assert";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { normalizeStudioReview, normalizeStudioReviewList } from "../src/lib/studioReviews";
import { AdminErrorBoundary } from "../src/components/AdminErrorBoundary";
import { describeCustomTokenError } from "../server/studioAdminAuth";
import {
  assignUniquePublicSlugs,
  normalizePublicImageUrl,
  stripBagNameArticle
} from "../src/lib/publicMedia";
import { htmlStatusForPath } from "../src/lib/publicRoutes";
import { readyMadePieceStock, isPhasedOutReadyMadePiece } from "../src/lib/readyMadeStock";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

function read(rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

function assertRules() {
  const rules = read("firestore.rules");
  assert.match(rules, /request\.auth\.token\.admin == true/, "admin claim check");

  const privateCollections = [
    "recipes",
    "materials",
    "bags",
    "ready_made_items",
    "readyMadeItems",
    "markets",
    "orders",
    "quotes",
    "customers",
    "waitlists",
    "bookkeeping",
    "donations",
    "expenses",
    "admin_sessions",
    "backups"
  ];

  for (const name of privateCollections) {
    const block = rules.split(`match /${name}/{docId}`)[1]?.split("match /")[0] || "";
    assert.ok(block.length > 0, `missing explicit match for ${name}`);
    assert.match(block, /isAdminUser\(\)/, `${name} must require the admin claim`);
    assert.doesNotMatch(block, /if true/, `${name} must not be public`);
  }

  for (const name of ["products", "gallery", "lookbook", "inspiration", "commissionSteps", "commissionVariations"]) {
    const block = rules.split(`match /${name}/{docId}`)[1]?.split("match /")[0] || "";
    assert.match(block, /allow get, list: if true/, `${name} stays public to read`);
    assert.match(block, /isAdminUser\(\)/, `${name} writes stay on the admin claim`);
  }

  assert.match(rules, /resource\.data\.approved == true/, "approved reviews stay public");
  const publicSettings = rules.split("function isPublicSettingsDoc")[1]?.split("function ")[0] || "";
  assert.match(publicSettings, /'pricing'/, "customer commission prices stay public");
  assert.match(publicSettings, /'hero'/, "storefront photos stay public");
  assert.doesNotMatch(publicSettings, /'general'/, "labor settings stay off the public list");
  assert.doesNotMatch(publicSettings, /'priceBuilder'/, "make-time settings stay off the public list");
  assert.match(rules, /allow read, write: if isAdminUser\(\)/, "wildcard stays admin-only");
  assert.doesNotMatch(
    rules,
    /match \/\{document=\*\*\}[\s\S]*if true/,
    "the catch-all must not allow anonymous clients"
  );

  const firebaseJson = JSON.parse(read("firebase.json"));
  const databases = (firebaseJson.firestore || []).map((entry: { database?: string }) => entry.database);
  assert.ok(
    databases.includes("ai-studio-hookandchain-6365ff2c-ba3b-4dcb-9bea-7a2afcd350e4"),
    "firebase.json must deploy rules to the named shop database"
  );
}

function assertReviewsDoNotCrash() {
  const messy = [
    null,
    { id: "rev-object-photo", customerFirstName: "Elena", bagName: "Sam Clutch", text: "Lovely structure.", rating: 5, approved: true, photoUrl: { url: "nope" } },
    { id: "rev-object-text", customerFirstName: { first: "No" }, text: { body: "nope" }, rating: "high", bagName: 12, createdAt: { seconds: 1_700_000_000, nanoseconds: 0 } },
    { noId: true, text: "dropped" }
  ];
  const cleaned = normalizeStudioReviewList(messy);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].photoUrl, "");
  assert.equal(cleaned[0].bagSlug, "sam-clutch");
  assert.equal(cleaned[1].customerFirstName, "");
  assert.equal(cleaned[1].text, "");
  assert.equal(cleaned[1].rating, 5);
  assert.ok(cleaned[1].createdAt.startsWith("2023-"));

  const single = normalizeStudioReview({ id: "rev-hidden", approved: false, text: "Quiet note", customerFirstName: "Jules" });
  assert.ok(single);
  assert.equal(single?.approved, false);

  const workspace = read("src/pages/StudioWorkspace.tsx");
  assert.doesNotMatch(workspace, /readyMadePieces/, "reviews desk must not read the undefined readyMadePieces binding");
  assert.match(workspace, /readyMadeBags=\{readyMadeBags\}/);
  assert.match(workspace, /AdminErrorBoundary/);
  assert.match(workspace, /signInWithCustomToken\(auth, data\.customToken\)/);
  assert.match(workspace, /signOut\(auth\)/);

  const boundaryState = AdminErrorBoundary.getDerivedStateFromError(new Error("denied"));
  assert.ok(boundaryState.error instanceof Error);

  const markup = renderToStaticMarkup(
    React.createElement(AdminErrorBoundary, {
      label: "reviews",
      children: React.createElement("p", null, "Reviews are open")
    })
  );
  assert.match(markup, /Reviews are open/);
}

function assertPublicStorefrontHelpers() {
  assert.equal(
    normalizePublicImageUrl("https://wsrv.nl/?url=i.imgur.com/UdNgHgt.jpg&default=1"),
    "https://i.imgur.com/UdNgHgt.jpg"
  );
  assert.equal(
    normalizePublicImageUrl("http://i.imgur.com/qKJgTIO.jpg"),
    "https://i.imgur.com/qKJgTIO.jpg"
  );
  assert.equal(normalizePublicImageUrl("/logo.svg"), "");
  assert.equal(stripBagNameArticle("Base Item: The Sam Clutch"), "Base Item: Sam Clutch");
  assert.equal(stripBagNameArticle("Base Item: The Chelsea"), "Base Item: Chelsea");

  const slugged = assignUniquePublicSlugs([
    { id: "sold", slug: "sam-clutch-black", name: "Sam Clutch - Black", price: 100, stock: 0, isBuyable: false, phasedOut: true },
    { id: "live", slug: "sam-clutch-black", name: "Sam Clutch - Black", price: 110, stock: 1, isBuyable: true, phasedOut: false }
  ]);
  const live = slugged.find((bag) => bag.id === "live");
  const sold = slugged.find((bag) => bag.id === "sold");
  assert.equal(live?.slug, "sam-clutch-black");
  assert.equal(sold?.slug, "sam-clutch-black-archive");
  assert.notEqual(live?.slug, sold?.slug);
}

function assertFollowUpFixes() {
  assert.equal(htmlStatusForPath("/admin"), 200);
  assert.equal(htmlStatusForPath("/admin/pos"), 200);
  assert.equal(htmlStatusForPath("/admin/reviews"), 200);
  assert.equal(htmlStatusForPath("/refund"), 404);
  assert.equal(htmlStatusForPath("/boutique/missing-bag"), 404);
  assert.equal(htmlStatusForPath("/"), 200);
  assert.equal(
    readyMadePieceStock({ stock: 10, Current_Stock: 0 }),
    10,
    "a zero Current_Stock must not hide a positive stock count"
  );
  assert.equal(isPhasedOutReadyMadePiece({ stock: 10, Current_Stock: 0, category: "Ready-Made" }), false);
  assert.equal(isPhasedOutReadyMadePiece({ stock: 0, Current_Stock: 0, status: "Phased Out" }), true);
}

function assertTokenFailureHint() {
  const hint = describeCustomTokenError(new Error("Permission 'iam.serviceAccounts.signBlob' denied"));
  assert.match(hint, /roles\/iam\.serviceAccountTokenCreator/);
  const plain = describeCustomTokenError(new Error("auth is off"));
  assert.equal(plain, "auth is off");
}

async function assertLoginDoesNotLeakToken() {
  const port = 4199;
  const pin = "test-pin-not-real";
  const { spawn } = await import("child_process");
  const child = spawn(
    "npx",
    ["tsx", "server.ts"],
    {
      cwd: root,
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: String(port),
        ADMIN_PIN: pin,
        APPLET_ID: ""
      },
      stdio: ["ignore", "pipe", "pipe"]
    }
  );

  let logs = "";
  child.stdout?.on("data", (chunk) => {
    logs += chunk.toString();
  });
  child.stderr?.on("data", (chunk) => {
    logs += chunk.toString();
  });

  const deadline = Date.now() + 45000;
  while (!logs.includes("Server running") && Date.now() < deadline) {
    if (child.exitCode !== null) break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert.ok(logs.includes("Server running"), `server did not start\n${logs.slice(-2000)}`);

  const base = `http://127.0.0.1:${port}`;
  try {
    const privatePaths = [
      "/api/materials",
      "/api/recipes",
      "/api/bags",
      "/api/config/general",
      "/api/config/price-builder"
    ];
    for (const privatePath of privatePaths) {
      const locked = await fetch(`${base}${privatePath}`);
      const lockedBody = await locked.json().catch(() => ({}));
      assert.equal(locked.status, 401, `${privatePath} must require the studio session`);
      assert.equal(lockedBody.customToken, undefined);
    }
    const catalog = await fetch(`${base}/api/public/catalog`, { signal: AbortSignal.timeout(4000) }).catch((err) => err);
    if (catalog instanceof Response) {
      assert.equal(catalog.status, 200, "public catalog stays open");
    }

    const anonymous = await fetch(`${base}/api/admin/verify-session`);
    const anonymousBody = await anonymous.json();
    assert.equal(anonymous.status, 401);
    assert.equal(anonymousBody.customToken, undefined);
    assert.equal(JSON.stringify(anonymousBody).includes("eyJ"), false);

    const wrong = await fetch(`${base}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: "nope" })
    });
    const wrongBody = await wrong.json();
    assert.equal(wrong.status, 401);
    assert.equal(wrongBody.customToken, undefined);
    assert.equal(wrongBody.token, undefined);

    const right = await fetch(`${base}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin })
    });
    const rightBody = await right.json();
    assert.equal(right.status, 200);
    assert.equal(rightBody.success, true);
    assert.equal(typeof rightBody.token, "string");
    assert.ok(rightBody.token.length >= 32);
    assert.ok(
      rightBody.customToken === null || typeof rightBody.customToken === "string",
      "customToken is either a signed token or null when signing is unavailable"
    );
    if (typeof rightBody.customToken === "string") {
      const payload = JSON.parse(Buffer.from(rightBody.customToken.split(".")[1], "base64url").toString("utf8"));
      assert.equal(payload.claims.admin, true);
      assert.equal(payload.uid, "hook-chain-studio-admin");
    }

    const restored = await fetch(`${base}/api/admin/verify-session`, {
      headers: { Authorization: `Bearer ${rightBody.token}` }
    });
    const restoredBody = await restored.json();
    assert.equal(restored.status, 200);
    assert.equal(restoredBody.valid, true);
    assert.ok(restoredBody.customToken === null || typeof restoredBody.customToken === "string");

    const loggedOut = await fetch(`${base}/api/admin/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${rightBody.token}` }
    });
    assert.equal(loggedOut.status, 200);

    const afterLogout = await fetch(`${base}/api/admin/verify-session`, {
      headers: { Authorization: `Bearer ${rightBody.token}` }
    });
    const afterBody = await afterLogout.json();
    assert.equal(afterLogout.status, 401);
    assert.equal(afterBody.customToken, undefined);
  } finally {
    child.kill("SIGTERM");
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (child.exitCode === null) child.kill("SIGKILL");
  }
}

async function main() {
  assertRules();
  assertReviewsDoNotCrash();
  assertPublicStorefrontHelpers();
  assertFollowUpFixes();
  assertTokenFailureHint();
  await assertLoginDoesNotLeakToken();
  console.log("Admin Firestore session checks passed.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

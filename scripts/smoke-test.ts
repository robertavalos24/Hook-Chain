/**
 * Starts the built server (dist/server.cjs) and checks the public storefront
 * responds the way customers and search engines expect. Needs no database or
 * payment credentials. Run after `npm run build`:  npm run test:smoke
 */
import { spawn } from "child_process";
import { PAGE_META } from "../src/lib/pageMeta";

const PORT = Number(process.env.SMOKE_PORT || 3999);
const BASE = `http://127.0.0.1:${PORT}`;

const failures: string[] = [];
function check(condition: unknown, message: string) {
  if (!condition) failures.push(message);
}

function decodeTitle(html: string): string {
  const match = html.match(/<title>([\s\S]*?)<\/title>/i);
  return (match?.[1] || "").replace(/&amp;/g, "&").trim();
}

async function waitForServer(timeoutMs = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/robots.txt`);
      if (res.ok) return;
    } catch (_) {
      // not listening yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server did not start on port ${PORT} within ${timeoutMs / 1000}s`);
}

async function run() {
  const server = spawn(process.execPath, ["dist/server.cjs"], {
    env: { ...process.env, NODE_ENV: "production", PORT: String(PORT) },
    stdio: ["ignore", "ignore", "pipe"]
  });
  let serverErrors = "";
  server.stderr?.on("data", (chunk) => {
    serverErrors += chunk.toString();
  });

  try {
    await waitForServer();

    const pages: Array<[string, { title: string }]> = [
      ["/", PAGE_META.home],
      ["/boutique", PAGE_META.boutique],
      ["/commission", PAGE_META.commission],
      ["/policies", PAGE_META.policies],
      ["/terms", PAGE_META.terms],
      ["/about", PAGE_META.about],
      ["/contact", PAGE_META.contact],
      ["/archive", PAGE_META.archive],
      ["/find-us", PAGE_META.markets],
      ["/leather", PAGE_META.leather]
    ];

    for (const [path, meta] of pages) {
      const res = await fetch(`${BASE}${path}`);
      const html = await res.text();
      check(res.status === 200, `${path} returned ${res.status}, expected 200`);
      check(decodeTitle(html) === meta.title, `${path} title is "${decodeTitle(html)}", expected "${meta.title}"`);
      check(/<link rel="canonical" href="https:\/\/hookandchain\.co/.test(html), `${path} is missing its canonical link`);
      check(!/noindex/.test(html.match(/<meta name="robots"[^>]*>/i)?.[0] || ""), `${path} is marked noindex`);
    }

    const missing = await fetch(`${BASE}/this-page-does-not-exist`);
    const missingHtml = await missing.text();
    check(missing.status === 404, `unknown page returned ${missing.status}, expected 404`);
    check(!/<link rel="canonical"/.test(missingHtml), "404 page still has a canonical link");
    check(/<meta name="robots" content="noindex/.test(missingHtml), "404 page is not marked noindex");

    const home = await fetch(`${BASE}/`);
    for (const header of ["x-content-type-options", "referrer-policy", "strict-transport-security", "x-frame-options"]) {
      check(home.headers.get(header), `home page is missing the ${header} header`);
    }

    const sitemap = await fetch(`${BASE}/sitemap.xml`);
    const sitemapXml = await sitemap.text();
    check(sitemap.status === 200 && sitemapXml.includes("<urlset"), "sitemap.xml is not a valid sitemap");
    const today = new Date().toISOString().split("T")[0];
    check(!sitemapXml.includes(`<lastmod>${today}</lastmod>`) || sitemapXml.split("<lastmod>").length < 4,
      "sitemap stamps every page with today's date");

    const www = await fetch(`${BASE}/boutique?from=ig`, { redirect: "manual", headers: { "x-forwarded-host": "www.hookandchain.co" } });
    check(www.status === 301 && www.headers.get("location") === "https://hookandchain.co/boutique?from=ig", "www pages do not redirect to the main address");
    const wwwApi = await fetch(`${BASE}/api/public/catalog`, { redirect: "manual", headers: { "x-forwarded-host": "www.hookandchain.co" } });
    check(wwwApi.status === 200, `API on www returned ${wwwApi.status}, expected 200`);

    const catalog = await fetch(`${BASE}/api/public/catalog`);
    check(catalog.status === 200, `/api/public/catalog returned ${catalog.status}`);

    const adminApi = await fetch(`${BASE}/api/orders`);
    check(adminApi.status === 401 || adminApi.status === 403, `/api/orders without login returned ${adminApi.status}, expected 401/403`);

    const noSuchBag = await fetch(`${BASE}/api/public/past-bag/this-bag-does-not-exist`);
    check(noSuchBag.status === 404, `unknown past bag returned ${noSuchBag.status}, expected 404`);
    const badSignup = await fetch(`${BASE}/api/public/crochet-signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "not-an-address" })
    });
    check(badSignup.status === 400, `crochet sign-up with a bad address returned ${badSignup.status}, expected 400`);
    const signupList = await fetch(`${BASE}/api/crochet-signups`);
    check(signupList.status === 401 || signupList.status === 403, `/api/crochet-signups without login returned ${signupList.status}, expected 401/403`);
  } finally {
    server.kill();
  }

  if (failures.length > 0) {
    console.error(`Smoke test failed (${failures.length}):`);
    failures.forEach((f) => console.error(`  - ${f}`));
    if (serverErrors) console.error("\nServer stderr (last 2,000 chars):\n" + serverErrors.slice(-2000));
    process.exit(1);
  }
  console.log("Smoke test passed: storefront pages, 404 handling, security headers, sitemap and admin API protection.");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});

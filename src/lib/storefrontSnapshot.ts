import { stripBagNameArticle } from "./publicMedia";

import { HOME_DESCRIPTION, HOME_TITLE } from "./pageMeta";
export { HOME_DESCRIPTION, HOME_TITLE };

export interface SnapshotBag {
  id?: string;
  name: string;
  slug: string;
  price: number;
  stock: number;
  isBuyable: boolean;
  onHold?: boolean;
  description?: string;
  dimensions?: string;
  material?: string;
  imageUrl?: string;
}

export function escapeHtml(value: string): string {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function stripLeadingThe(name: string): string {
  return stripBagNameArticle(String(name || "").replace(/^The\s+/i, "").trim());
}

export function availabilityLabel(bag: Pick<SnapshotBag, "isBuyable" | "stock"> & { onHold?: boolean }): string {
  if (bag.onHold) return "On hold";
  return bag.isBuyable && Number(bag.stock) >= 1 ? "In stock" : "Sold";
}

export function renderStorefrontSnapshot(bags: SnapshotBag[], focus?: SnapshotBag | null): string {
  const listed = bags.filter((bag) => bag && bag.slug && bag.name);
  const items = listed
    .map((bag) => {
      const name = stripLeadingThe(bag.name);
      const price = Number(bag.price || 0);
      const priceText = price > 0 ? `$${price.toFixed(2)}` : "Price on request";
      return `        <li><a href="/boutique/${encodeURIComponent(bag.slug)}">${escapeHtml(name)}</a> — ${escapeHtml(priceText)} — ${availabilityLabel(bag)}</li>`;
    })
    .join("\n");

  const focusName = focus ? stripLeadingThe(focus.name) : "";
  const focusPrice = focus ? Number(focus.price || 0) : 0;
  const focusDescription = focus ? stripBagNameArticle(focus.description || "") : "";
  const focusBlock = focus
    ? `    <article style="display:grid;grid-template-columns:minmax(0,1fr);gap:24px;align-items:start">
      <div style="aspect-ratio:4/5;width:100%;min-height:280px;background:#F5F2EC;border-radius:16px"></div>
      <div style="min-height:280px">
      <h1 style="min-height:2.5rem;line-height:1.15">${escapeHtml(focusName)}</h1>
      <p>${focusPrice > 0 ? escapeHtml(`$${focusPrice.toFixed(2)}`) : "Price on request"} · ${availabilityLabel(focus)}</p>
      ${focusDescription ? `<p style="min-height:4.5rem">${escapeHtml(focusDescription)}</p>` : ""}
      ${focus.dimensions ? `<p style="min-height:3rem">Dimensions: ${escapeHtml(focus.dimensions)}</p>` : `<p style="min-height:3rem">Dimensions: listed on the piece</p>`}
      ${focus.material ? `<p>Materials: ${escapeHtml(focus.material)}</p>` : ""}
      <p>Free shipping or Dallas studio pickup.</p>
      </div>
    </article>`
    : `    <h1>Hook &amp; Chain</h1>
    <p>${escapeHtml(HOME_DESCRIPTION)}</p>`;

  return `<div id="hc-storefront-snapshot">
${focusBlock}
    <section>
      <h2>Ready-to-ship bags</h2>
      <ul>
${items}
      </ul>
    </section>
    <section>
      <h2>Studio policies</h2>
      <p>Free shipping or Dallas studio pickup.</p>
      <p>Ready-made bags are one-of-a-kind and ready to ship. Custom commissions are made to order in about 5 to 7 business days.</p>
      <p>All sales are final. If a piece has a structural craftsmanship defect, <a href="/contact">contact the studio</a> within 48 hours of delivery with photos.</p>
      <p><a href="/policies">Refund, terms, shipping, and privacy</a> · <a href="/boutique">Shop ready-to-ship</a> · <a href="/commission">Custom commissions</a> · <a href="/about">Our story</a> · <a href="/contact">Contact</a></p>
    </section>
  </div>`;
}

function replaceMeta(html: string, attr: "name" | "property", key: string, content: string): string {
  const tag = `<meta ${attr}="${key}" content="${escapeHtml(content)}" />`;
  const pattern = new RegExp(`<meta\\s+${attr}="${key}"\\s+content="[^"]*"\\s*\\/?>`, "i");
  if (pattern.test(html)) return html.replace(pattern, tag);
  return html.replace(/<\/head>/i, `    ${tag}\n  </head>`);
}

export function applyStorefrontHtml(
  rawHtml: string,
  options: {
    bags: SnapshotBag[];
    focus?: SnapshotBag | null;
    title?: string;
    description?: string;
    canonical?: string;
    image?: string;
    /** Missing pages: drop the canonical link and ask search engines not to index. */
    noIndex?: boolean;
  }
): string {
  const title = options.title || HOME_TITLE;
  const description = options.description || HOME_DESCRIPTION;
  const canonical = options.canonical || "https://hookandchain.co/";
  let html = rawHtml
    .replace(/\s*<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>\s*/gi, "\n")
    .replace(/\s*<meta\s+name="twitter:site"\s+content="[^"]*"\s*\/?>\s*/gi, "\n")
    .replace(/\s*<meta\s+name="twitter:creator"\s+content="[^"]*"\s*\/?>\s*/gi, "\n");

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = replaceMeta(html, "name", "description", description);
  html = replaceMeta(html, "property", "og:title", title);
  html = replaceMeta(html, "property", "og:description", description);
  html = replaceMeta(html, "property", "og:url", canonical);
  html = replaceMeta(html, "name", "twitter:title", title);
  html = replaceMeta(html, "name", "twitter:description", description);
  if (options.noIndex) {
    html = html.replace(/\s*<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, "");
    html = html.replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      '<meta name="robots" content="noindex, follow" />'
    );
  } else {
    html = html.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${escapeHtml(canonical)}" />`
    );
  }
  if (options.image) {
    html = replaceMeta(html, "property", "og:image", options.image);
    html = replaceMeta(html, "name", "twitter:image", options.image);
  }

  const snapshot = renderStorefrontSnapshot(options.bags, options.focus || null);
  if (/<main id="root"[^>]*>[\s\S]*?<\/main>/i.test(html)) {
    html = html.replace(/<main id="root"[^>]*>[\s\S]*?<\/main>/i, `<main id="root" role="main">${snapshot}</main>`);
  }
  return html;
}

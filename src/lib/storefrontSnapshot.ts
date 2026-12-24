import { stripBagNameArticle } from "./publicMedia";

import { HOME_DESCRIPTION, HOME_TITLE } from "./pageMeta";
import { bagSearchSummary } from "./bagSearchText";
import { LEATHER_STATUS_LABEL, formatLeatherPrice, type LeatherPiece } from "./leatherPieces";
import { RETURN_POLICY, SHIPPING_DETAILS } from "./productSchema";
import { photoAtWidth } from "../utils/cloudinary";
export { HOME_DESCRIPTION, HOME_TITLE };

export type SnapshotLeatherPiece = Pick<LeatherPiece, "id" | "name" | "size" | "colour" | "details" | "price" | "photos" | "status">;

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

export interface SnapshotPage {
  heading?: string;
  intro?: string[];
}

export function renderStorefrontSnapshot(
  bags: SnapshotBag[],
  focus?: SnapshotBag | null,
  page?: SnapshotPage | null,
  leather: SnapshotLeatherPiece[] = []
): string {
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
  const focusDescription = focus ? bagSearchSummary(focus) : "";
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
    : page?.heading
      ? `    <h1>${escapeHtml(page.heading)}</h1>
${(page.intro || []).map((line) => `    <p>${escapeHtml(line)}</p>`).join("\n")}`
      : `    <h1>Hook &amp; Chain</h1>
    <p>${escapeHtml(HOME_DESCRIPTION)}</p>`;

  const leatherItems = leather
    .map((piece) => {
      const facts = [piece.size, piece.colour].filter(Boolean).join(", ");
      const line = `${piece.name}${facts ? `, ${facts}` : ""} — ${formatLeatherPrice(piece.price)} — ${LEATHER_STATUS_LABEL[piece.status]}`;
      return `        <li>${escapeHtml(line)}${piece.details ? `. ${escapeHtml(piece.details)}` : ""}</li>`;
    })
    .join("\n");
  const leatherBlock = leatherItems
    ? `
    <section>
      <h2>Leather bags</h2>
      <ul>
${leatherItems}
      </ul>
    </section>`
    : "";

  return `<div id="hc-storefront-snapshot">
${focusBlock}${leatherBlock}
    <section>
      <h2>Ready-to-ship crochet bags</h2>
      <ul>
${items}
      </ul>
    </section>
    <section>
      <h2>Studio policies</h2>
      <p>Free shipping or Dallas studio pickup.</p>
      <p>Ready-made bags are handmade and ready to ship. Custom commissions are made to order in about 5 to 7 business days.</p>
      <p>All sales are final. If a piece has a structural craftsmanship defect, <a href="/contact">contact the studio</a> within 48 hours of delivery with photos.</p>
      <p><a href="/policies">Refund, terms, shipping, and privacy</a> · <a href="/boutique">Shop ready-to-ship</a> · <a href="/commission">Custom commissions</a> · <a href="/about">Our story</a> · <a href="/contact">Contact</a></p>
    </section>
  </div>`;
}

const SITE = "https://hookandchain.co";

function absoluteImage(url?: string): string {
  const clean = String(url || "").trim();
  if (!clean || clean.startsWith("data:")) return "";
  if (/^https?:\/\//i.test(clean)) return photoAtWidth(clean, 1200);
  return clean.startsWith("/") ? `${SITE}${clean}` : "";
}

/**
 * schema.org ItemList of the bags that are for sale right now, so search
 * results can show name, price and stock. Sold and on-hold bags are left out.
 */
export function renderProductListJsonLd(bags: SnapshotBag[]): string {
  const forSale = bags.filter(
    (bag) => bag && bag.slug && bag.name && bag.isBuyable && !bag.onHold && Number(bag.stock) >= 1 && Number(bag.price) > 0
  );
  if (!forSale.length) return "";
  const data = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${SITE}/boutique#ready-to-ship`,
    name: "Ready-to-ship crochet bags",
    numberOfItems: forSale.length,
    itemListElement: forSale.map((bag, index) => {
      const url = `${SITE}/boutique/${encodeURIComponent(bag.slug)}`;
      const image = absoluteImage(bag.imageUrl);
      return {
        "@type": "ListItem",
        position: index + 1,
        url,
        item: {
          "@type": "Product",
          name: stripLeadingThe(bag.name),
          description: bagSearchSummary(bag),
          url,
          ...(image ? { image } : {}),
          brand: { "@type": "Brand", name: "Hook & Chain" },
          offers: {
            "@type": "Offer",
            url,
            price: Number(bag.price).toFixed(2),
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
            itemCondition: "https://schema.org/NewCondition",
            shippingDetails: SHIPPING_DETAILS,
            hasMerchantReturnPolicy: RETURN_POLICY
          }
        }
      };
    })
  };
  // "<" is escaped so text in a bag's name can never close the script tag.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const LEATHER_AVAILABILITY: Record<SnapshotLeatherPiece["status"], string> = {
  available: "https://schema.org/InStock",
  "on-hold": "https://schema.org/OutOfStock",
  "made-to-order": "https://schema.org/MadeToOrder",
  "sold-out": "https://schema.org/SoldOut"
};

/** schema.org ItemList of the leather bags on /leather, with photos, price and status. */
export function renderLeatherListJsonLd(pieces: SnapshotLeatherPiece[]): string {
  if (!pieces.length) return "";
  const page = `${SITE}/leather`;
  const data = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "@id": `${page}#leather-bags`,
    name: "Hook & Chain leather bags",
    numberOfItems: pieces.length,
    itemListElement: pieces.map((piece, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Product",
        "@id": `${page}#${encodeURIComponent(piece.id)}`,
        name: `${piece.name} leather bag`,
        description: piece.details || `${piece.name}, a leather bag made by hand in Dallas, Texas.`,
        ...(piece.photos.length ? { image: piece.photos.map((photo) => photoAtWidth(photo, 1200)) } : {}),
        ...(piece.colour ? { color: piece.colour } : {}),
        ...(piece.size ? { size: piece.size } : {}),
        material: "Leather",
        brand: { "@type": "Brand", name: "Hook & Chain" },
        offers: {
          "@type": "Offer",
          url: page,
          price: piece.price.toFixed(2),
          priceCurrency: "USD",
          availability: LEATHER_AVAILABILITY[piece.status],
          itemCondition: "https://schema.org/NewCondition"
        }
      }
    }))
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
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
    /** The page's own heading and intro for the pre-loaded HTML. */
    page?: SnapshotPage | null;
    /** Add the ready-to-ship product list for search engines (home and shop pages). */
    productList?: boolean;
    /** The leather bags to list, on the leather page only. */
    leather?: SnapshotLeatherPiece[];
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
    const image = photoAtWidth(options.image, 1200);
    html = replaceMeta(html, "property", "og:image", image);
    html = replaceMeta(html, "name", "twitter:image", image);
  }

  if (options.productList && !options.noIndex) {
    const productList = renderProductListJsonLd(options.bags);
    if (productList) {
      html = html.replace(
        /<\/head>/i,
        () => `    <script id="hc-product-list" type="application/ld+json">${productList}</script>\n  </head>`
      );
    }
  }

  const leatherList = options.noIndex ? "" : renderLeatherListJsonLd(options.leather || []);
  if (leatherList) {
    html = html.replace(
      /<\/head>/i,
      () => `    <script id="hc-leather-list" type="application/ld+json">${leatherList}</script>\n  </head>`
    );
  }

  const snapshot = renderStorefrontSnapshot(options.bags, options.focus || null, options.page || null, options.leather);
  if (/<main id="root"[^>]*>[\s\S]*?<\/main>/i.test(html)) {
    html = html.replace(/<main id="root"[^>]*>[\s\S]*?<\/main>/i, () => `<main id="root" role="main">${snapshot}</main>`);
  }
  return html;
}

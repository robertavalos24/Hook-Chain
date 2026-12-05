/**
 * Public storefront image and name helpers.
 * Firestore still holds the original strings. These run when a page or API response is built.
 */

export function normalizePublicImageUrl(input: unknown): string {
  let url = String(input ?? "").trim();
  if (!url) return "";
  if (/logo\.svg/i.test(url)) return "";

  const proxyHost = url.match(/^https?:\/\/(?:images\.weserv\.nl|wsrv\.nl)\/\?(.+)$/i);
  if (proxyHost) {
    try {
      const params = new URLSearchParams(proxyHost[1].replace(/&amp;/g, "&"));
      const inner = (params.get("url") || "").trim();
      if (inner) {
        url = /^https?:\/\//i.test(inner) ? inner : `https://${inner.replace(/^\/+/, "")}`;
      }
    } catch (_) {
      // Keep the original string if the proxy query cannot be read.
    }
  }

  url = url.replace(/^http:\/\/((?:i\.)?imgur\.com)\b/i, "https://$1");
  if (/^(?:i\.)?imgur\.com\//i.test(url)) {
    url = `https://${url}`;
  }
  return url;
}

export function normalizePublicImageList(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const images: string[] = [];
  values.forEach((value) => {
    const next = normalizePublicImageUrl(value);
    if (!next || seen.has(next)) return;
    seen.add(next);
    images.push(next);
  });
  return images;
}

/** Bag names are "Sam Clutch" and "Chelsea", never "The Sam Clutch" or "The Chelsea". */
export function stripBagNameArticle(text: unknown): string {
  return String(text ?? "").replace(/\bThe\s+(Sam Clutch|Chelsea)\b/g, "$1");
}

function publicBagRank(bag: any): number {
  const stock = Number(bag?.stock ?? bag?.Current_Stock ?? bag?.quantity ?? 0);
  const phased =
    bag?.phasedOut === true ||
    bag?.isPhasedOut === true ||
    String(bag?.status || "").toLowerCase().includes("phased");
  const buyable = Boolean(bag?.isBuyable) || (stock > 0 && !phased);
  return (buyable ? 100 : 0) + Math.max(0, stock) + (phased ? -10 : 0);
}

/**
 * Two pieces can share a generated slug. The in-stock piece keeps it.
 * A phased-out or sold duplicate gets a stable "-archive" slug.
 */
export function assignUniquePublicSlugs<T extends { slug?: string; id?: string }>(bags: T[]): T[] {
  const groups = new Map<string, T[]>();
  bags.forEach((bag) => {
    const slug = String(bag?.slug || "handcrafted-bag").trim().toLowerCase() || "handcrafted-bag";
    const list = groups.get(slug) || [];
    list.push(bag);
    groups.set(slug, list);
  });

  const slugByBag = new Map<T, string>();
  const used = new Set<string>();

  groups.forEach((list, slug) => {
    const ranked = [...list].sort((a, b) => publicBagRank(b) - publicBagRank(a));
    ranked.forEach((bag, index) => {
      let next = slug;
      if (index > 0 || used.has(next)) {
        const stock = Number((bag as any).stock ?? (bag as any).Current_Stock ?? 0);
        const phased =
          (bag as any).phasedOut === true ||
          String((bag as any).status || "").toLowerCase().includes("phased") ||
          stock <= 0 ||
          (bag as any).isBuyable === false;
        const idBit = String(bag.id || "")
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "")
          .slice(-4);
        let candidate = phased ? `${slug}-archive` : `${slug}-${index + 1}`;
        let n = 2;
        while (used.has(candidate)) {
          candidate = `${phased ? `${slug}-archive` : slug}-${idBit || "piece"}-${n++}`;
        }
        next = candidate;
      }
      used.add(next);
      slugByBag.set(bag, next);
    });
  });

  return bags.map((bag) => ({ ...bag, slug: slugByBag.get(bag) || bag.slug || "handcrafted-bag" }));
}

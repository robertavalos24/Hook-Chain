/**
 * Shared ready-made price and photo rules.
 * Admin Firestore is the source of truth. These helpers only read stored fields.
 * They do not invent a $100 or $110 tag when a record has no sale price.
 */

const LEGACY_FULL_PRICE_FLOOR = 50;
export const LEOPARD_STUDIO_PHOTO = "/chelsea_leopard_bag.jpg";

function positiveAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = parseFloat(value.replace(/[^0-9.]/g, ""));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return null;
}

function firstPositive(values: unknown[]): number | null {
  for (const value of values) {
    const amount = positiveAmount(value);
    if (amount !== null) return amount;
  }
  return null;
}

/**
 * Sale price for a ready-made piece.
 * Newer records store it on retailPrice / price.
 * Older records stored the full selling price on retailSurcharge (105, 110, 113, …).
 * Yarn-tier upcharges are smaller than a finished bag, so those stay off the tag.
 */
export function resolveReadyMadeRetailPrice(record: any): number {
  if (!record || typeof record !== "object") return 0;

  const listed = firstPositive([
    record.retailPrice,
    record.price,
    record.salePrice,
    record.retail_price,
    record.Retail_Price,
    record.sale_price,
  ]);
  if (listed !== null) return listed;

  const legacyFullPrice = firstPositive([record.retailSurcharge, record.RetailSurcharge]);
  if (legacyFullPrice !== null && legacyFullPrice >= LEGACY_FULL_PRICE_FLOOR) {
    return legacyFullPrice;
  }

  return 0;
}

export function normalizeReadyMadeSaleName(name: unknown): string {
  return String(name || "")
    .toLowerCase()
    .replace(/^the\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isLeopardReadyMade(record: any): boolean {
  const blob = `${record?.name || ""} ${record?.colorway || ""} ${record?.color || ""}`.toLowerCase();
  return blob.includes("leopard");
}

export function isKnownPlaceholderBagPhoto(url: unknown): boolean {
  const value = String(url || "").trim().toLowerCase();
  if (!value) return true;
  return (
    value.includes("img_2274") ||
    value.endsWith("/leopard.jpg") ||
    value.endsWith("/leopard.svg") ||
    value === "/leopard.jpg" ||
    value === "/leopard.svg" ||
    value.includes("logo.svg")
  );
}

function isDisplayablePhoto(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase().includes("logo.svg")) return false;
  return trimmed.startsWith("http") || trimmed.startsWith("/");
}

/**
 * Public photo for a ready-made piece.
 * A leopard listing whose stored photo is the known Chelsea/Sam placeholder
 * uses the studio leopard file. Any other stored URL is left alone.
 */
export function resolveReadyMadePhoto(record: any): string {
  if (!record || typeof record !== "object") return "";

  const candidates = [
    record.photoUrl,
    record.imageUrl,
    record.photo,
    record.image,
    ...(Array.isArray(record.photos) ? record.photos : []),
    ...(Array.isArray(record.galleryImages) ? record.galleryImages : []),
  ];
  const stored = candidates.find(isDisplayablePhoto) || "";

  if (isLeopardReadyMade(record) && isKnownPlaceholderBagPhoto(stored)) {
    return LEOPARD_STUDIO_PHOTO;
  }

  return stored;
}

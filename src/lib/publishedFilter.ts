/**
 * Unified published/draft check used across server endpoints and public storefront pages.
 *
 * Rule: An item (commission style/recipe or ready-made bag) is public ONLY if:
 * - isProductionReady !== false
 * - isHidden !== true
 * - isDraft !== true
 * - status is not "draft" (case-insensitive)
 */
export function isItemPublished(item: any): boolean {
  if (!item || typeof item !== "object") return false;
  if (item.isProductionReady === false) return false;
  if (item.isHidden === true) return false;
  if (item.isDraft === true) return false;
  const status = String(item.status || "").trim().toLowerCase();
  if (status === "draft") return false;
  return true;
}

/**
 * Normalizes published/draft fields when saving in admin so that toggling
 * Live/Draft or changing status always sets all fields checked by `isItemPublished`.
 */
export function normalizePublishFields(
  updates: Record<string, any>,
  existing?: Record<string, any>
): Record<string, any> {
  if (!updates || typeof updates !== "object") return updates;

  const hasExplicitPublishField =
    "isProductionReady" in updates ||
    "isDraft" in updates ||
    "isHidden" in updates ||
    "status" in updates;

  if (!hasExplicitPublishField) return updates;

  const normalized = { ...updates };
  const statusStr = String(normalized.status ?? existing?.status ?? "").trim().toLowerCase();

  let shouldBeDraft: boolean | null = null;

  if (existing && typeof existing === "object") {
    if ("isProductionReady" in normalized && normalized.isProductionReady !== existing.isProductionReady) {
      shouldBeDraft = normalized.isProductionReady === false;
    } else if ("isDraft" in normalized && normalized.isDraft !== existing.isDraft) {
      shouldBeDraft = normalized.isDraft === true;
    } else if (
      "status" in normalized &&
      String(normalized.status || "").trim().toLowerCase() !== String(existing.status || "").trim().toLowerCase()
    ) {
      shouldBeDraft = String(normalized.status || "").trim().toLowerCase() === "draft";
    } else if ("isHidden" in normalized && normalized.isHidden !== existing.isHidden) {
      shouldBeDraft = normalized.isHidden === true;
    }
  }

  if (shouldBeDraft === null) {
    if (
      normalized.isProductionReady === false ||
      normalized.isDraft === true ||
      normalized.isHidden === true ||
      String(normalized.status || "").trim().toLowerCase() === "draft"
    ) {
      shouldBeDraft = true;
    } else if (
      normalized.isProductionReady === true ||
      normalized.isDraft === false ||
      (typeof normalized.status === "string" &&
        normalized.status.trim() !== "" &&
        normalized.status.trim().toLowerCase() !== "draft")
    ) {
      shouldBeDraft = false;
    } else if (existing) {
      shouldBeDraft = !isItemPublished(existing);
    } else {
      shouldBeDraft = false;
    }
  }

  if (shouldBeDraft) {
    normalized.isProductionReady = false;
    normalized.isDraft = true;
    if (!("status" in normalized) || statusStr !== "draft") {
      normalized.status = "Draft";
    }
  } else {
    normalized.isProductionReady = true;
    normalized.isDraft = false;
    if (normalized.isHidden === true && "isProductionReady" in normalized && normalized.isProductionReady === true) {
      normalized.isHidden = false;
    } else if (!("isHidden" in normalized)) {
      normalized.isHidden = false;
    }
    if (statusStr === "draft") {
      normalized.status = "Live";
    }
  }

  return normalized;
}

/**
 * Filters public `pricing` and `startingPricing` objects so they only include
 * price keys for styles that are currently published.
 * Does NOT modify any price values themselves.
 */
export function filterPublishedPricing(
  adminPricing: Record<string, any>,
  publishedSilhouettes: any[]
): Record<string, any> {
  if (!adminPricing || typeof adminPricing !== "object") return {};
  const list = Array.isArray(publishedSilhouettes)
    ? publishedSilhouettes.filter(isItemPublished)
    : [];

  let hasSamClutch = false;
  let hasChelsea = false;
  let hasChelseaMini = false;
  let hasChelseaDouble = false;
  let hasEllaB = false;

  for (const item of list) {
    const id = String(item.id || "").toLowerCase();
    const name = String(item.name || item.bagName || item.title || "").toLowerCase();
    const combined = `${id} ${name}`;

    if (combined.includes("clutch") || combined.includes("sam")) {
      hasSamClutch = true;
    }
    if (combined.includes("ella")) {
      hasEllaB = true;
    }
    if (combined.includes("chelsea")) {
      const variants = Array.isArray(item.variants)
        ? item.variants.filter(isItemPublished)
        : Array.isArray(item.yarnVariants)
        ? item.yarnVariants.filter(isItemPublished)
        : [];

      if (combined.includes("mini")) {
        hasChelseaMini = true;
      } else if (combined.includes("double")) {
        hasChelseaDouble = true;
      } else {
        hasChelsea = true;
        if (variants.length > 0) {
          for (const v of variants) {
            const vStr = `${String(v.id || "")} ${String(v.name || v.label || "")}`.toLowerCase();
            if (vStr.includes("mini")) hasChelseaMini = true;
            if (vStr.includes("double")) hasChelseaDouble = true;
            if (vStr.includes("regular") || vStr.includes("standard") || vStr.includes("classic")) {
              hasChelsea = true;
            }
          }
          // If the main Chelsea recipe is published and doesn't split out separate recipes,
          // include its standard variants unless a variant is explicitly draft
          if (!variants.some((v: any) => `${v.id || ""} ${v.name || ""}`.toLowerCase().includes("mini"))) {
            hasChelseaMini = true;
          }
          if (!variants.some((v: any) => `${v.id || ""} ${v.name || ""}`.toLowerCase().includes("double"))) {
            hasChelseaDouble = true;
          }
        } else {
          // Single Chelsea recipe represents the Chelsea family when published
          hasChelseaMini = true;
          hasChelseaDouble = true;
        }
      }
    }
  }

  const filtered: Record<string, any> = {};
  if (hasSamClutch && adminPricing.samClutch !== undefined) {
    filtered.samClutch = adminPricing.samClutch;
  }
  if (hasChelsea && adminPricing.chelsea !== undefined) {
    filtered.chelsea = adminPricing.chelsea;
  }
  if (hasChelseaMini && adminPricing.chelseaMini !== undefined) {
    filtered.chelseaMini = adminPricing.chelseaMini;
  }
  if (hasChelseaDouble && adminPricing.chelseaDouble !== undefined) {
    filtered.chelseaDouble = adminPricing.chelseaDouble;
  }
  if (hasEllaB && adminPricing.ellaB !== undefined) {
    filtered.ellaB = adminPricing.ellaB;
  }

  return filtered;
}

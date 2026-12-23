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

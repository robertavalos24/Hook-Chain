const PUBLIC_PAGE_PATHS = new Set([
  "/",
  "/home",
  "/commission",
  "/boutique",
  "/archive",
  "/policies",
  "/about",
  "/our-story",
  "/story",
  "/contact",
  "/find-us",
  "/leather"
]);

export function normalizeRequestPath(path: string): string {
  if (!path) return "/";
  const withoutQuery = path.split("?")[0].split("#")[0];
  if (withoutQuery.length > 1 && withoutQuery.endsWith("/")) {
    return withoutQuery.replace(/\/+$/, "");
  }
  return withoutQuery || "/";
}

/** Private per-customer pages (order status, leave a review): real pages, but never indexed. */
export function isCustomerPrivatePath(path: string): boolean {
  return /^\/(orders?|review)\/[^/]+$/.test(normalizeRequestPath(path));
}

export function isAdminWorkspacePath(path: string): boolean {
  const normalized = normalizeRequestPath(path);
  return normalized === "/admin" || normalized.startsWith("/admin/");
}

/**
 * HTTP status for the HTML shell. Boutique product misses stay 404.
 * The studio desk and its subroutes are real pages and must be 200.
 */
export function htmlStatusForPath(path: string, matchedBag = false): number {
  const normalized = normalizeRequestPath(path);
  if (matchedBag) return 200;
  if (normalized.startsWith("/boutique/") && normalized.length > "/boutique/".length) return 404;
  if (isAdminWorkspacePath(normalized)) return 200;
  if (isCustomerPrivatePath(normalized)) return 200;
  if (PUBLIC_PAGE_PATHS.has(normalized)) return 200;
  return 404;
}

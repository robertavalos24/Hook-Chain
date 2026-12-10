/**
 * Fetches /api/public/catalog with a few quiet retries so a slow phone
 * connection or a cold server start does not leave a shopper on an empty page.
 *
 * Resolves with the parsed JSON body. Rejects only after every attempt fails,
 * so callers can show a real "could not load" state instead of guessing.
 */
export type CatalogLoadState = "loading" | "ready" | "empty" | "error";

const RETRY_DELAYS_MS = [800, 2000, 4000];

function wait(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export async function fetchPublicCatalog(): Promise<any> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      const res = await fetch("/api/public/catalog", { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`Catalog request failed with status ${res.status}`);
      const body = await res.json();
      if (!body || body.success === false) throw new Error(body?.error || "Catalog response was empty");
      return body;
    } catch (err) {
      lastError = err;
      if (attempt < RETRY_DELAYS_MS.length) await wait(RETRY_DELAYS_MS[attempt]);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Catalog could not be loaded");
}

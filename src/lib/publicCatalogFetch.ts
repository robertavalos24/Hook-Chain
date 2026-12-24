import { hasRealPhoto, withRealPhotos } from "./realPhotos";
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

// Pages share one recent copy so moving between them doesn't refetch (and flash a loading state).
const CACHE_MS = 60_000;
let cached: { at: number; body: any } | null = null;
let inflight: Promise<any> | null = null;

/** Recent catalog if one is held, else null (sync, for first render). */
export function peekPublicCatalog(): any | null {
  return cached && Date.now() - cached.at < CACHE_MS ? cached.body : null;
}

/** After a sale: the next page asks the shop again. */
export function forgetPublicCatalog() {
  cached = null;
}

/** Cached for a minute; pass { fresh: true } to force a new request (e.g. a retry button). */
export function fetchPublicCatalog(opts: { fresh?: boolean } = {}): Promise<any> {
  if (!opts.fresh) {
    const hit = peekPublicCatalog();
    if (hit) return Promise.resolve(hit);
    if (inflight) return inflight;
  }
  const req = requestPublicCatalog(opts.fresh).then((body) => {
    cached = { at: Date.now(), body };
    return body;
  });
  inflight = req;
  req.then(() => { if (inflight === req) inflight = null; }, () => { if (inflight === req) inflight = null; });
  return req;
}

async function requestPublicCatalog(isFresh = false): Promise<any> {
  let lastError: unknown = null;
  // The browser and the server keep the list for some seconds too
  const past = isFresh ? `?_t=${Date.now()}` : "";

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      const res = await fetch(`/api/public/catalog${past}`, { headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`Catalog request failed with status ${res.status}`);
      const body = await res.json();
      if (!body || body.success === false) throw new Error(body?.error || "Catalog response was empty");
      // Real photos only (the server does this too; this also covers an older cached copy)
      const clean = withRealPhotos(body);
      if (clean?.data) {
        if (Array.isArray(clean.data.readyMadeBags)) clean.data.readyMadeBags = clean.data.readyMadeBags.filter(hasRealPhoto);
        if (Array.isArray(clean.data.allReadyMadeBags)) clean.data.allReadyMadeBags = clean.data.allReadyMadeBags.filter(hasRealPhoto);
      }
      return clean;
    } catch (err) {
      lastError = err;
      if (attempt < RETRY_DELAYS_MS.length) await wait(RETRY_DELAYS_MS[attempt]);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Catalog could not be loaded");
}

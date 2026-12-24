import { readReply } from './studioSave';

/**
 * A customer's visit to Square's own page, where they pay when the card form can't load in the shop. Their bag is kept
 * for them meanwhile. Once they are back, the shop looks up whether they have paid, and otherwise lets go of the bag.
 */
interface Visit {
  bagId: string;
  sessionId: string;
}

const KEY = 'hc_checkout_hold';

/** The visit that started in this tab, until the shop has said what became of it. */
function lastVisit(): Visit | null {
  try {
    const { bagId, sessionId } = JSON.parse(sessionStorage.getItem(KEY) || '{}');
    return bagId && sessionId ? { bagId, sessionId } : null;
  } catch {
    return null;
  }
}

export function goToSquare({ url, bagId, sessionId }: Visit & { url: string }): void {
  window.location.href = url;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ bagId, sessionId }));
  } catch {
    // This browser keeps nothing. The shop finds out by itself once the bag's time is up
  }
}

export const isBackFromSquare = (): boolean => lastVisit() !== null;

let asking: Promise<boolean> | null = null;

/**
 * Asks the shop what became of the visit. Answers whether they have paid. `sentBack`: Square sent them back itself, as it
 * does after a payment. When no answer comes, it is asked again the next time.
 */
export function settleVisit(sentBack: boolean): Promise<boolean> {
  const visit = lastVisit();
  if (!visit) return Promise.resolve(false);
  asking ??= readReply(
    fetch('/api/ready-made/release-hold', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...visit, paid: sentBack }),
      signal: AbortSignal.timeout?.(20_000)
    })
  ).then(({ ok, body }) => {
    asking = null;
    if (ok) sessionStorage.removeItem(KEY);
    return ok && body.paid === true;
  });
  return asking;
}

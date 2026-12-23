/** Names an order is filed under when the customer gave none. */
const STAND_IN_NAME = /^(guest|walk-?(up|in)|customer|client|patron|(boutique|valued) patron|anonymous collector|square (online )?customer)\b/i;

/** The customer's first name, or "" when nobody gave one. */
export function customerFirstName(name: unknown): string {
  const given = String(name ?? "").trim();
  return STAND_IN_NAME.test(given) ? "" : given.split(/\s+/)[0];
}

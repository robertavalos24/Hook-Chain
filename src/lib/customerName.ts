import { soldInPerson } from "./salePlace";

/** What an order is filed under when the customer gave no name. "Guest Martinez" is somebody's name. */
const STAND_IN_NAME =
  /^(guest|customer|client|patron|(boutique|valued|atelier) patron|anonymous collector|square (online )?customer|leather customer|walk[- ]?(up|in)\b.*)?$/i;

const given = (name: unknown) => String(name ?? "").trim();

/** Nobody gave this name; that includes no name at all. */
export function isStandInName(name: unknown): boolean {
  return STAND_IN_NAME.test(given(name));
}

/** The customer's first name, or "" when nobody gave one. */
export function customerFirstName(name: unknown): string {
  return isStandInName(name) ? "" : given(name).split(/\s+/)[0];
}

/** The name the customer gave, or "". Older orders keep it under another field. */
export function customerRealName(order: any): string {
  return [order?.customerName, order?.buyerName, order?.name].map(given).find((name) => !isStandInName(name)) || "";
}

/** Who an order is for, as the studio reads it. Nobody asks a walk-up customer for a name. */
export function customerLabel(order: any): string {
  return customerRealName(order) || (soldInPerson(order) ? "Walk-up customer" : "No name");
}

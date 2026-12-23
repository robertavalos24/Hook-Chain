/** Where an order was sold, and whether the customer took the bag home. Pure rules. */
import { normalizeOrderPayments } from "./orderPayments";
import { CUSTOM_DEPOSIT, NO_MARKET_NAME } from "./registerSale";

export type SalePlace = "market" | "studio" | "online";

const lower = (value: unknown) => String(value ?? "").trim().toLowerCase();

/** The customer was there: a pay link opened on the register, or a payment in the Square app alone. It's a sale once it's paid. */
const paidInPerson = (order: any): boolean => order?.inPerson === true && normalizeOrderPayments(order).amountPaid > 0;

/**
 * Where an order was sold. The register stores a place name on a studio sale too
 * ("Dallas Atelier Studio (In-Person)"), so a place name alone does not make a market sale.
 */
export function salePlace(order: any): SalePlace {
  const origin = String(order?.origin || "");
  if (origin === "Remote_Invoice" && !paidInPerson(order)) return "online";
  const marketId = lower(order?.marketId);
  const marketName = lower(order?.marketName);
  if (origin === "Studio_In_Person" || marketId === "studio-in-person" || /studio.*in-?person/.test(marketName)) return "studio";
  if (origin === "Market_POS" || marketId || marketName) return "market";
  return "online";
}

/** The bag went home with the customer, so there is nothing to send and nothing to collect. */
export function soldInPerson(order: any): boolean {
  if (order?.orderType === CUSTOM_DEPOSIT) return false;
  return salePlace(order) !== "online" || paidInPerson(order);
}

/** The place as a customer reads it after "at"; "" when nobody gave the market a name. */
export function placeInWords(order: any): string {
  const place = salePlace(order);
  if (place === "studio") return "our Dallas studio";
  const name = String(order?.marketName || "").trim();
  return place === "market" && name !== NO_MARKET_NAME ? name : "";
}

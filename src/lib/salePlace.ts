/** Where an order was sold, and whether the customer took the bag home. Pure rules. */
import { isPickupOrder, normalizeOrderPayments } from "./orderPayments";
import { isDonatedBag, isOrderFinished } from "./orderStatus";
import { CUSTOM_DEPOSIT, NO_MARKET_NAME, isCustomPiece } from "./registerSale";
import { orderLines } from "./saleMaterial";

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

/** Sold with the customer there. A deposit isn't: that bag still has to be made. */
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

/** How a sale was made, for the studio: "Sold at Oak Cliff Market", "Pay link". "" for website and custom orders. */
export function howSold(order: any): string {
  if (!order || isDonatedBag(order)) return "";
  const deposit = order.orderType === CUSTOM_DEPOSIT;
  const place = salePlace(order);
  if (place !== "online") {
    return `${deposit ? "Deposit taken" : "Sold"} ${place === "studio" ? "in the studio" : `at ${placeInWords(order) || "a market"}`}`;
  }
  if (deposit) return "Custom order deposit";
  if (soldInPerson(order)) return "Sold in person";
  if (order.heldBag === true) return "Held bag";
  if (order.origin === "Remote_Invoice") return "Pay link";
  return order.origin === "Square" ? "Paid in Square" : "";
}

/** What the studio calls a bag nobody named. Money taken in Square alone says nothing about a custom order. */
export function unnamedBag(order: any): string {
  return howSold(order) ? "Bag not named" : "Custom bag";
}

/** Nobody has paid this pay link yet, so nothing has been sold. */
export function unpaidPayLink(order: any): boolean {
  return order?.origin === "Remote_Invoice" && normalizeOrderPayments(order).amountPaid <= 0;
}

/** Bags from the shop, paid with a pay link or in Square alone: they are made already. A deposit or a piece typed in may not be. */
export function readyMadePayLink(order: any): boolean {
  if (!["Remote_Invoice", "Square"].includes(order?.origin) || order.orderType === CUSTOM_DEPOSIT) return false;
  const lines = orderLines(order);
  return lines.length > 0 && !lines.some(isCustomPiece);
}

/** What was chosen: at checkout, in the studio, or by marking the order ready for pickup or shipped. "" when nobody has. */
export function deliveryChosen(order: any): "pickup" | "shipping" | "" {
  if (isPickupOrder(order)) return "pickup";
  const said = [order?.deliveryMethod, order?.fulfillmentMethod, order?.shippingMethod, order?.shippingAddress, order?.trackingNumber];
  if (said.some((value) => lower(value))) return "shipping";
  const status = lower(order?.status);
  if (status === "pickup" || status === "ready for pickup" || status === "picked up") return "pickup";
  return status === "shipped" ? "shipping" : "";
}

/** A sale over the counter that is done. A pay link opened there is done as soon as it's paid. */
export function doneAtTheCounter(order: any): boolean {
  if (isDonatedBag(order) || !soldInPerson(order)) return false;
  return isOrderFinished(order.status) || lower(order.status) === "pending_payment";
}

/** The customer left with the bag, so there is nothing to send and nothing to collect. */
export function tookItHome(order: any): boolean {
  // "Edit order" used to save "shipping" on every sale, so it only counts with somewhere to send the bag.
  return doneAtTheCounter(order) && !isPickupOrder(order) && !lower(order.shippingAddress) && !lower(order.trackingNumber);
}

/** How the bag gets to the customer. "" while nobody has chosen; an order from the website ships unless it says otherwise. */
export function orderDelivery(order: any): "in-person" | "pickup" | "shipping" | "" {
  if (tookItHome(order)) return "in-person";
  return deliveryChosen(order) || (howSold(order) ? "" : "shipping");
}

/**
 * Front-page reminder: customers to ask for a review once their bag has been
 * with them for a while. Nothing here sends email. The studio presses Send
 * for each customer.
 */
import { customerLabel } from "./customerName";
import { isDonatedBag, isOrderFinished } from "./orderStatus";
import { bagNameFrom } from "./saleMaterial";
import { tookItHome } from "./salePlace";

export const REVIEW_REMINDER_WAIT_DAYS = 10;

export interface ReviewReminder {
  order: any;
  id: string;
  customerName: string;
  email: string;
  bagName: string;
  /** When the bag was delivered, picked up or shipped. */
  finishedAt: Date;
  /** How the bag reached the customer, for the row's wording. */
  finishedHow: "picked up" | "delivered" | "shipped" | "bought";
  daysSince: number;
}

export const CLOSED = /cancel|refund|void|declin|abandon/;
const DAY_MS = 24 * 60 * 60 * 1000;

export function toDate(value: unknown): Date | null {
  if (!value) return null;
  const raw: any = value;
  const date = typeof raw?.toDate === "function" ? raw.toDate() : new Date(raw);
  return Number.isFinite(date.getTime()) ? date : null;
}

export function latest(dates: (Date | null)[]): Date | null {
  return dates.reduce<Date | null>((best, d) => (d && (!best || d > best) ? d : best), null);
}

/** Same rule as the server's review emails. */
export function orderEmail(order: any): string {
  const contact = String(order?.customerContact || "");
  const e = String(order?.customerEmail || (contact.includes("@") ? contact : "") || "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : "";
}

function statusChangeDates(order: any, test: (status: string) => boolean): Date | null {
  const log = Array.isArray(order?.activityLog) ? order.activityLog : [];
  return latest(
    log
      .filter((entry: any) => entry?.action === "status_change" && test(String(entry?.newValue || "")))
      .map((entry: any) => toDate(entry?.timestamp))
  );
}

/**
 * When the bag reached the customer: the pickup, delivery or "complete" date
 * if the order has one, otherwise the date it shipped. Old orders saved before
 * these dates were kept fall back to the order date. A bag sold over the
 * counter has been with the customer since the day of the sale.
 */
export function orderFinishedDate(order: any): { date: Date; how: ReviewReminder["finishedHow"] } | null {
  const placed = toDate(order?.createdAt || order?.date || order?.orderDate);
  if (placed && tookItHome(order)) return { date: placed, how: "bought" };
  const status = String(order?.status || "").toLowerCase().trim();
  const pickup = String(order?.deliveryMethod || "").toLowerCase() === "pickup" || status === "picked up";
  const done = latest([
    toDate(order?.pickedUpAt),
    toDate(order?.deliveredAt),
    toDate(order?.completedAt),
    statusChangeDates(order, isOrderFinished),
  ]);
  if (done) return { date: done, how: pickup ? "picked up" : "delivered" };
  const shipped = latest([toDate(order?.shippedAt), statusChangeDates(order, (s) => s.toLowerCase().trim() === "shipped")]);
  if (shipped) return { date: shipped, how: "shipped" };
  if (!placed) return null;
  return { date: placed, how: status === "shipped" ? "shipped" : pickup ? "picked up" : "delivered" };
}

export function orderKeys(order: any): string[] {
  return [order?.id, order?.orderId].filter(Boolean).map(String);
}

/**
 * Orders whose bag was delivered, picked up or shipped at least `waitDays`
 * ago, with an email address, that haven't been asked for a review, haven't
 * left one and haven't been skipped. Most recent first.
 */
export function buildReviewReminders(
  orders: any[],
  reviewedOrderIds: Set<string>,
  today: Date = new Date(),
  waitDays: number = REVIEW_REMINDER_WAIT_DAYS
): ReviewReminder[] {
  const list: ReviewReminder[] = [];
  const seen = new Set<string>();
  for (const order of orders || []) {
    const status = String(order?.status || "").toLowerCase().trim();
    if (CLOSED.test(status) || isDonatedBag(order)) continue;
    if (!isOrderFinished(status) && status !== "shipped") continue;
    if (order?.reviewRequestDispatched || order?.reviewRequestDispatchedAt || order?.reviewReminderSkippedAt) continue;
    const keys = orderKeys(order);
    if (!keys.length || keys.some((k) => reviewedOrderIds.has(k) || seen.has(k))) continue;
    const email = orderEmail(order);
    if (!email) continue;
    const finished = orderFinishedDate(order);
    if (!finished) continue;
    const daysSince = Math.floor((today.getTime() - finished.date.getTime()) / DAY_MS);
    if (daysSince < waitDays) continue;
    keys.forEach((k) => seen.add(k));
    list.push({
      order,
      id: String(order?.id || order?.orderId),
      customerName: customerLabel(order),
      email,
      bagName: bagNameFrom(order, ["bagName", "model", "baseModel", "recipeName"], "bag"),
      finishedAt: finished.date,
      finishedHow: finished.how,
      daysSince,
    });
  }
  return list.sort((a, b) => b.finishedAt.getTime() - a.finishedAt.getTime());
}

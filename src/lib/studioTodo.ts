/**
 * Works out what needs the studio's attention today from the order list.
 * Uses the order's own Due Date when one is set in the order editor.
 * Otherwise a due date is estimated from the order date and the published
 * turnaround: 7 business days for made-to-order commissions, 5 business days
 * to ship a ready-made bag.
 */
import { customerLabel } from "./customerName";
import { isHeldOwing } from "./heldBags";
import { normalizeOrderPayments } from "./orderPayments";
import { isDonatedBag } from "./orderStatus";
import { readyMadePayLink } from "./salePlace";

export const COMMISSION_TURNAROUND_BUSINESS_DAYS = 7;
export const READY_MADE_SHIP_BUSINESS_DAYS = 5;
export const DUE_SOON_BUSINESS_DAYS = 2;

// New online orders arrive as "Paid In Full" or "Deposit Paid" and still need making.
const OPEN_STATUSES = new Set([
  "placed", "pending", "new", "crocheting", "in progress", "delayed", "on hold",
  "paid in full", "paid", "deposit paid", "deposit_paid", "reserved"
]);

export type DueState = "overdue" | "due-today" | "due-soon" | "on-track";

export interface DueOrder {
  order: any;
  id: string;
  customerName: string;
  status: string;
  dueDate: Date;
  businessDaysLeft: number;
  dueState: DueState;
  isReadyMade: boolean;
  /** True when the date came from the order's Due Date field, not an estimate. */
  dueDateIsSet: boolean;
  /** The date the customer said they need it by, if any. */
  neededBy: Date | null;
}

export interface OwedOrder {
  order: any;
  id: string;
  customerName: string;
  balanceDue: number;
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

export function addBusinessDays(from: Date, days: number): Date {
  const d = startOfDay(from);
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    if (!isWeekend(d)) added++;
  }
  return d;
}

/** Business days from today until the due date; negative when overdue. */
export function businessDaysBetween(today: Date, due: Date): number {
  const start = startOfDay(today);
  const end = startOfDay(due);
  if (start.getTime() === end.getTime()) return 0;
  const step = end > start ? 1 : -1;
  const cursor = new Date(start);
  let count = 0;
  while (cursor.getTime() !== end.getTime()) {
    cursor.setDate(cursor.getDate() + step);
    if (!isWeekend(cursor)) count += step;
  }
  return count;
}

export function orderPlacedDate(order: any): Date | null {
  const raw = order?.createdAt || order?.date || order?.orderDate;
  if (!raw) return null;
  const value = typeof raw?.toDate === "function" ? raw.toDate() : new Date(raw);
  return Number.isFinite(value.getTime()) ? value : null;
}

function readCalendarDate(value: unknown): Date | null {
  const raw = String(value || "").trim();
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(date.getTime()) ? date : null;
}

/** Reads the order editor's Due Date ("YYYY-MM-DD") as a local calendar date. */
export function orderSetDueDate(order: any): Date | null {
  return readCalendarDate(order?.dueDate);
}

/** The "need it by" date the customer gave at checkout. */
export function orderNeededBy(order: any): Date | null {
  return readCalendarDate(order?.neededBy);
}

export function isReadyMadeOrder(order: any): boolean {
  const id = String(order?.orderId || order?.id || "");
  const type = String(order?.orderType || order?.type || "").toLowerCase();
  return id.startsWith("boutique_") || type.includes("ready") || Boolean(order?.isReadyMade || order?.bagId) || readyMadePayLink(order);
}

function orderId(order: any): string {
  return String(order?.orderId || order?.id || "");
}

export function isOpenOrder(order: any): boolean {
  return OPEN_STATUSES.has(String(order?.status || "placed").toLowerCase().trim());
}

export function buildDueOrders(orders: any[], today: Date = new Date()): DueOrder[] {
  const list: DueOrder[] = [];
  for (const order of orders || []) {
    // A held bag has no date to leave by until the rest is paid.
    if (!order || isDonatedBag(order) || !isOpenOrder(order) || isHeldOwing(order)) continue;
    const readyMade = isReadyMadeOrder(order);
    const setDue = orderSetDueDate(order);
    const placed = orderPlacedDate(order);
    if (!setDue && !placed && !orderNeededBy(order)) continue;
    const neededBy = orderNeededBy(order);
    const estimate = placed
      ? addBusinessDays(placed, readyMade ? READY_MADE_SHIP_BUSINESS_DAYS : COMMISSION_TURNAROUND_BUSINESS_DAYS)
      : null;
    // A customer's earlier "need it by" date moves the estimate up; a date you set yourself always wins.
    const dueDate =
      setDue || (neededBy && (!estimate || neededBy < estimate) ? neededBy : (estimate as Date));
    const left = businessDaysBetween(today, dueDate);
    const dueState: DueState =
      left < 0 ? "overdue" : left === 0 ? "due-today" : left <= DUE_SOON_BUSINESS_DAYS ? "due-soon" : "on-track";
    list.push({
      order,
      id: orderId(order),
      customerName: customerLabel(order),
      status: String(order.status || "Placed"),
      dueDate,
      businessDaysLeft: left,
      dueState,
      isReadyMade: readyMade,
      dueDateIsSet: Boolean(setDue),
      neededBy
    });
  }
  return list.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
}

export function buildOwedOrders(orders: any[]): OwedOrder[] {
  return (orders || [])
    .filter((o) => o && !isDonatedBag(o))
    .map((o) => ({ order: o, id: orderId(o), customerName: customerLabel(o), balanceDue: normalizeOrderPayments(o).balanceDue }))
    .filter((o) => o.balanceDue > 0.009)
    .sort((a, b) => b.balanceDue - a.balanceDue);
}

export function describeDue(item: Pick<DueOrder, "businessDaysLeft" | "dueState">): string {
  const n = Math.abs(item.businessDaysLeft);
  // Counted in business days; the panel footer says so, which keeps the badge short on phones.
  if (item.dueState === "overdue") return `${n} day${n === 1 ? "" : "s"} late`;
  if (item.dueState === "due-today") return "Due today";
  return `Due in ${n} day${n === 1 ? "" : "s"}`;
}

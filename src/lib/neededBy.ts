/**
 * "Need it by" dates that customers can add to an order.
 * Stored as a plain calendar date ("YYYY-MM-DD") so time zones never shift it.
 */
import { addBusinessDays, COMMISSION_TURNAROUND_BUSINESS_DAYS } from "./studioTodo";

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseNeededBy(raw: unknown): Date | null {
  const match = String(raw ?? "").trim().match(DATE_RE);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (!Number.isFinite(date.getTime())) return null;
  // Reject impossible dates such as 2026-02-31, which Date would roll over.
  if (date.getMonth() !== Number(match[2]) - 1) return null;
  return date;
}

/** Keeps a date between today and a year from now; anything else is dropped. */
export function cleanNeededBy(raw: unknown, today: Date = new Date()): string {
  const date = parseNeededBy(raw);
  if (!date) return "";
  const start = new Date(today);
  start.setHours(0, 0, 0, 0);
  const latest = new Date(start);
  latest.setFullYear(latest.getFullYear() + 1);
  if (date < start || date > latest) return "";
  return String(raw).trim();
}

export function toDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** The usual ready date for an order placed on `from`. */
export function usualReadyDate(from: Date = new Date(), businessDays = COMMISSION_TURNAROUND_BUSINESS_DAYS): Date {
  return addBusinessDays(from, businessDays);
}

/** True when the customer needs it before the usual making time is up. */
export function isNeededByTight(raw: unknown, from: Date = new Date(), businessDays = COMMISSION_TURNAROUND_BUSINESS_DAYS): boolean {
  const date = parseNeededBy(raw);
  if (!date) return false;
  return date < usualReadyDate(from, businessDays);
}

export function formatNeededBy(raw: unknown): string {
  const date = parseNeededBy(raw);
  if (!date) return "";
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

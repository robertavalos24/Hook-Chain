/**
 * Where an order is, in the customer's words, for the order status page.
 * Follows how orders move through the studio:
 * paid → crocheting → shipped or ready for pickup → delivered or picked up.
 */
import { addBusinessDays, COMMISSION_TURNAROUND_BUSINESS_DAYS, READY_MADE_SHIP_BUSINESS_DAYS } from "./studioTodo";

const READY_MADE_PICKUP_BUSINESS_DAYS = 2;

export interface OrderProgressInput {
  status: string;
  deliveryMethod: "shipping" | "pickup" | string;
  isMadeToOrder: boolean;
  /** A leather bag made after half was paid; its ready date is on the order. */
  isPreorder?: boolean;
  placedAt?: string;
  dueDate?: string;
  neededBy?: string;
  hasTracking?: boolean;
}

export interface OrderStep {
  label: string;
  state: "done" | "current" | "upcoming";
}

export interface OrderProgress {
  /** 0 received, 1 being made or packed, 2 on its way or ready, 3 delivered or picked up */
  stage: number;
  headline: string;
  detail: string;
  steps: OrderStep[];
  delayed: boolean;
  /** When we expect it to be finished (made to order) or sent (ready-made), if known. */
  expectedDate: Date | null;
}

function calendarDate(raw?: string): Date | null {
  const match = String(raw || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(d.getTime()) ? d : null;
}

export function orderStage(status: string): { stage: number; delayed: boolean } {
  const s = String(status || "").toLowerCase().trim();
  if (/picked up|delivered|complete/.test(s)) return { stage: 3, delayed: false };
  if (s === "shipped" || s === "pickup" || s === "ready for pickup") return { stage: 2, delayed: false };
  if (s === "delayed" || s === "on hold") return { stage: 1, delayed: true };
  if (s.includes("crochet") || s === "in progress") return { stage: 1, delayed: false };
  return { stage: 0, delayed: false };
}

export function formatOrderDate(date: Date): string {
  return date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

export function describeOrderProgress(input: OrderProgressInput, bagName = "your bag"): OrderProgress {
  const { stage, delayed } = orderStage(input.status);
  const pickup = String(input.deliveryMethod).toLowerCase() === "pickup";
  const made = input.isMadeToOrder;

  const labels = [
    "Order received",
    made ? "Being crocheted" : input.isPreorder ? "Being made" : "Getting it ready",
    pickup ? "Ready for pickup" : "On its way",
    pickup ? "Picked up" : "Delivered"
  ];
  const steps: OrderStep[] = labels.map((label, i) => ({
    label,
    state: i < stage || (stage === 3 && i === 3) ? "done" : i === stage ? "current" : "upcoming"
  }));

  const placed = input.placedAt ? new Date(input.placedAt) : null;
  const setDue = calendarDate(input.dueDate);
  // Ready-made pickups are ready in 1–2 business days; shipping goes out within 5.
  const days = made ? COMMISSION_TURNAROUND_BUSINESS_DAYS : pickup ? READY_MADE_PICKUP_BUSINESS_DAYS : READY_MADE_SHIP_BUSINESS_DAYS;
  const estimate = placed && Number.isFinite(placed.getTime()) ? addBusinessDays(placed, days) : null;
  // Don't show a usual estimate that's later than the date the customer asked for; the studio will message them.
  const neededBy = calendarDate(input.neededBy);
  const usable = estimate && neededBy && neededBy < estimate ? null : estimate;
  const expectedDate = stage <= 1 ? setDue || usable : null;

  let headline = "";
  let detail = "";
  if (stage === 0) {
    headline = made ? "We have your order" : input.isPreorder ? "Your preorder is in" : "Thank you, it’s yours";
    detail = input.isPreorder
      ? `We’ll make your ${bagName} by hand in our Dallas studio, and email you when it’s ready.`
      : made
      ? `We’ll start crocheting your ${bagName} soon.`
      : pickup
      ? `We’re setting your ${bagName} aside for pickup.`
      : `We’re getting your ${bagName} ready to ship.`;
  } else if (stage === 1) {
    headline = delayed ? "Running a little behind" : made ? "We’re crocheting your bag" : "We’re getting it ready";
    detail = delayed
      ? "Your bag is taking a little longer than planned. We’ll message you with a new date."
      : made
      ? `Your ${bagName} is on the hook in our Dallas studio.`
      : `Your ${bagName} is being packed.`;
  } else if (stage === 2) {
    headline = pickup ? "Ready for pickup" : "On its way";
    detail = pickup
      ? "Your bag is ready at our Dallas studio."
      : input.hasTracking
      ? "Your bag has shipped. Follow it with the tracking link below."
      : "Your bag has shipped.";
  } else {
    headline = pickup ? "Picked up" : "Delivered";
    detail = "We hope you love it.";
  }

  return { stage, headline, detail, steps, delayed, expectedDate };
}

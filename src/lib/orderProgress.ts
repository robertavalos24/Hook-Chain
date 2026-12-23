/**
 * Where an order is, in the customer's words, for the order status page.
 * Follows how orders move through the studio:
 * paid → crocheting → shipped or ready for pickup → delivered or picked up.
 */
import { addBusinessDays, COMMISSION_TURNAROUND_BUSINESS_DAYS, READY_MADE_SHIP_BUSINESS_DAYS } from "./studioTodo";

const READY_MADE_PICKUP_BUSINESS_DAYS = 2;

export interface OrderProgressInput {
  status: string;
  /** "in-person" for a bag the customer took home, "" while nobody has asked about pickup or shipping. */
  deliveryMethod: "shipping" | "pickup" | "in-person" | string;
  isMadeToOrder: boolean;
  /** More than one bag. */
  several?: boolean;
  /** A leather bag made after half was paid; its ready date is on the order. */
  isPreorder?: boolean;
  /** A bag on hold: its deposit is paid and the rest isn't. */
  isHeld?: boolean;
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

/** The line about delivery: how the bag gets to the customer, or where they bought it. */
export function deliveryInWords(delivery: string, boughtAt: string): [label: string, text: string] {
  if (delivery === "in-person") return ["Bought", boughtAt ? `At ${boughtAt}` : "In person"];
  if (delivery === "pickup") return ["Delivery", "Pickup at our Dallas studio (75219)"];
  return ["Delivery", delivery === "" ? "Pickup or shipping, not chosen yet" : "Free shipping"];
}

export function describeOrderProgress(input: OrderProgressInput, bagName = "your bag"): OrderProgress {
  const { stage, delayed } = orderStage(input.status);
  const delivery = String(input.deliveryMethod).toLowerCase();
  const pickup = delivery === "pickup";
  // A pay link doesn't ask about pickup or shipping, so neither is promised until it's settled.
  const undecided = delivery === "";
  const made = input.isMadeToOrder;
  const { bag, are, have, them, theyre } = input.several
    ? { bag: "bags", are: "are", have: "have", them: "them", theyre: "they’re" }
    : { bag: "bag", are: "is", have: "has", them: "it", theyre: "it’s" };
  const named = input.several ? bag : bagName;

  if (String(input.status).toLowerCase().trim() === "pending_payment") {
    const next = made ? `start crocheting your ${named}` : `get your ${named} ready`;
    return { stage: 0, headline: "Waiting for your payment", detail: `Once it’s paid, we’ll ${next}.`, steps: [], delayed: false, expectedDate: null };
  }
  if (input.isHeld) {
    return {
      stage: 0,
      headline: "It’s on hold for you",
      detail: `Your deposit is in. We’ll send you a link for the rest, and your ${named} is yours once it’s paid.`,
      steps: [],
      delayed: false,
      expectedDate: null
    };
  }
  // The customer left with it: there is nothing to follow.
  if (delivery === "in-person") {
    return { stage: 3, headline: `Thank you, ${theyre} yours`, detail: `We hope you love ${them}.`, steps: [], delayed: false, expectedDate: null };
  }

  const labels = [
    "Order received",
    made ? "Being crocheted" : input.isPreorder ? "Being made" : `Getting ${them} ready`,
    pickup ? "Ready for pickup" : undecided ? "Ready for you" : "On its way",
    pickup ? "Picked up" : undecided ? "Yours" : "Delivered"
  ];
  const steps: OrderStep[] = labels.map((label, i) => ({
    label,
    state: i < stage || (stage === 3 && i === 3) ? "done" : i === stage ? "current" : "upcoming"
  }));

  const placed = input.placedAt ? new Date(input.placedAt) : null;
  const setDue = calendarDate(input.dueDate);
  // Ready-made pickups are ready in 1–2 business days; shipping goes out within 5.
  const days = made ? COMMISSION_TURNAROUND_BUSINESS_DAYS : pickup ? READY_MADE_PICKUP_BUSINESS_DAYS : READY_MADE_SHIP_BUSINESS_DAYS;
  const promised = made || !undecided;
  const estimate = promised && placed && Number.isFinite(placed.getTime()) ? addBusinessDays(placed, days) : null;
  // Don't show a usual estimate that's later than the date the customer asked for; the studio will message them.
  const neededBy = calendarDate(input.neededBy);
  const usable = estimate && neededBy && neededBy < estimate ? null : estimate;
  const expectedDate = stage <= 1 ? setDue || usable : null;

  let headline = "";
  let detail = "";
  if (stage === 0) {
    headline = made ? "We have your order" : input.isPreorder ? "Your preorder is in" : `Thank you, ${theyre} yours`;
    detail = input.isPreorder
      ? `We’ll make your ${named} by hand in our Dallas studio, and email you when it’s ready.`
      : made
      ? `We’ll start crocheting your ${named} soon.`
      : pickup
      ? `We’re setting your ${named} aside for pickup.`
      : undecided
      ? `We’re getting your ${named} ready, and we’ll be in touch about pickup or shipping.`
      : `We’re getting your ${named} ready to ship.`;
  } else if (stage === 1) {
    headline = delayed ? "Running a little behind" : made ? `We’re crocheting your ${bag}` : `We’re getting ${them} ready`;
    detail = delayed
      ? `Your ${bag} ${are} taking a little longer than planned. We’ll message you with a new date.`
      : made
      ? `Your ${named} ${are} on the hook in our Dallas studio.`
      : `Your ${named} ${are} being packed.`;
  } else if (stage === 2) {
    headline = pickup ? "Ready for pickup" : "On its way";
    detail = pickup
      ? `Your ${bag} ${are} ready at our Dallas studio.`
      : `Your ${bag} ${have} shipped.${input.hasTracking ? ` Follow ${them} with the tracking link below.` : ""}`;
  } else {
    headline = pickup ? "Picked up" : undecided ? `${theyre.charAt(0).toUpperCase()}${theyre.slice(1)} yours` : "Delivered";
    detail = `We hope you love ${them}.`;
  }

  return { stage, headline, detail, steps, delayed, expectedDate };
}

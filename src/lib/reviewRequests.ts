/**
 * Review requests for the Reviews page: who has been asked for a review, who
 * hasn't, and when. One entry per buyer, with each of their bags underneath.
 */
import { customerLabel, customerRealName } from './customerName';
import { isOrderFinished } from './orderStatus';
import { CLOSED, latest, orderEmail, orderFinishedDate, orderKeys, toDate, type ReviewReminder } from './reviewReminders';
import { orderMaterial, type OrderMaterial } from './saleMaterial';
import { customerKey, isDonationOrder, orderBagName } from './studioReports';

export type ReviewRequestStatus = 'reviewed' | 'sent' | 'not-sent' | 'skipped' | 'no-email';

export interface ReviewRequestBag {
  order: any;
  id: string;
  bagName: string;
  material: OrderMaterial;
  email: string;
  status: ReviewRequestStatus;
  /** Null when a request was sent before dates were kept. */
  sentAt: Date | null;
  finishedAt: Date | null;
  finishedHow: ReviewReminder['finishedHow'];
}

export interface ReviewRequestBuyer {
  key: string;
  name: string;
  email: string;
  /** The furthest any of their bags has got, so one ask counts for the buyer. */
  status: ReviewRequestStatus;
  /** The latest request sent to this buyer, for any bag. */
  sentAt: Date | null;
  /** Most recent first. */
  bags: ReviewRequestBag[];
}

const BUYER_STATUS_ORDER: ReviewRequestStatus[] = ['reviewed', 'sent', 'not-sent', 'skipped', 'no-email'];
const LIST_ORDER: ReviewRequestStatus[] = ['not-sent', 'sent', 'reviewed', 'skipped', 'no-email'];

const sameName = (name: string) => name.toLowerCase().replace(/\s+/g, ' ').trim();
const time = (date: Date | null) => date?.getTime() ?? 0;

function reviewEmailsSent(order: any): any[] {
  return (Array.isArray(order?.emailsSent) ? order.emailsSent : []).filter((entry: any) => entry?.kind === 'review');
}

/** What an order says about asking for a review: asked, already left, and whether the bag has reached the customer. */
export function readReviewRequest(order: any, reviewedOrderIds: Set<string>) {
  const emails = reviewEmailsSent(order);
  const asked = Boolean(order.reviewRequestDispatched || order.reviewRequestDispatchedAt || emails.length);
  const status = String(order.status || '').toLowerCase().trim();
  return {
    asked,
    askedAt: asked ? latest([toDate(order.reviewRequestDispatchedAt), ...emails.map((entry) => toDate(entry.at))]) : null,
    reviewed: orderKeys(order).some((key) => reviewedOrderIds.has(key)),
    arrived: !CLOSED.test(status) && (isOrderFinished(status) || status === 'shipped'),
  };
}

function bagRequest(order: any, reviewedOrderIds: Set<string>): ReviewRequestBag | null {
  const keys = orderKeys(order);
  if (!keys.length || isDonationOrder(order)) return null;

  const { asked: sent, askedAt: sentAt, reviewed, arrived } = readReviewRequest(order, reviewedOrderIds);
  if (!sent && !reviewed && !arrived) return null;

  const email = orderEmail(order);
  let status: ReviewRequestStatus = 'not-sent';
  if (reviewed) status = 'reviewed';
  else if (sent) status = 'sent';
  else if (order.reviewReminderSkippedAt) status = 'skipped';
  else if (!email) status = 'no-email';

  const finished = orderFinishedDate(order);
  return {
    order,
    id: String(order.id || order.orderId),
    bagName: orderBagName(order, 'bag'),
    material: orderMaterial(order),
    email,
    status,
    sentAt,
    finishedAt: finished?.date ?? null,
    finishedHow: finished?.how ?? 'delivered',
  };
}

/**
 * Groups orders by email. An order saved without an email joins the buyer with
 * the same full name, but only when exactly one buyer has that name.
 */
export function buildReviewRequests(orders: any[], reviewedOrderIds: Set<string>): ReviewRequestBuyer[] {
  const seen = new Set<string>();
  const groups = new Map<string, ReviewRequestBag[]>();
  for (const order of orders || []) {
    const keys = orderKeys(order);
    if (keys.some((key) => seen.has(key))) continue;
    const bag = bagRequest(order, reviewedOrderIds);
    if (!bag) continue;
    keys.forEach((key) => seen.add(key));
    const buyerKey = bag.email.toLowerCase() || customerKey(order) || `order:${bag.id}`;
    groups.set(buyerKey, [...(groups.get(buyerKey) || []), bag]);
  }

  const emailBuyersByName = new Map<string, Set<string>>();
  groups.forEach((bags, key) => {
    if (!bags[0].email) return;
    bags.forEach((bag) => {
      const name = sameName(String(bag.order.customerName || ''));
      if (name) emailBuyersByName.set(name, (emailBuyersByName.get(name) || new Set()).add(key));
    });
  });
  Array.from(groups.keys()).filter((key) => key.startsWith('name:')).forEach((key) => {
    const name = sameName(key.slice('name:'.length));
    const matches = Array.from(emailBuyersByName.get(name) || []);
    if (!name.includes(' ') || matches.length !== 1) return;
    groups.set(matches[0], [...groups.get(matches[0])!, ...groups.get(key)!]);
    groups.delete(key);
  });

  const buyers = Array.from(groups, ([key, unsorted]): ReviewRequestBuyer => {
    const bags = [...unsorted].sort((a, b) => time(b.finishedAt) - time(a.finishedAt));
    const named = bags.find((bag) => customerRealName(bag.order)) || bags[0];
    return {
      key,
      name: customerLabel(named.order),
      email: bags.find((bag) => bag.email)?.email || '',
      status: BUYER_STATUS_ORDER.find((status) => bags.some((bag) => bag.status === status))!,
      sentAt: latest(bags.map((bag) => bag.sentAt)),
      bags,
    };
  });

  return buyers.sort(
    (a, b) =>
      LIST_ORDER.indexOf(a.status) - LIST_ORDER.indexOf(b.status) ||
      time(b.sentAt) - time(a.sentAt) ||
      time(b.bags[0].finishedAt) - time(a.bags[0].finishedAt)
  );
}

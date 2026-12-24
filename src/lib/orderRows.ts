/**
 * What an order's row says on the Orders page, what the studio calls an order, and what the Today page counts.
 * The steps and their names follow the Production board, so every screen agrees.
 */
import { customerRealName } from './customerName';
import { dayOf, placedTime } from './dallasDay';
import { displayOrderNumber } from './orderNumber';
import { isDonatedBag, isOrderFinished } from './orderStatus';
import { getCarrierTrackingUrl, isPickupOrder, normalizeOrderPayments, normalizeShippingCarrier } from './orderPayments';
import { BOARD_COLUMN_TITLES, boardColumnFor, boardNextStep, isAlreadyMade, isOnBoard, type BoardColumnId } from './productionBoard';
import { emailOnOrder } from './orderStatusEmail';
import { howSold, orderDelivery } from './salePlace';

export interface StatusChoice {
  value: string;
  label: string;
}

type Step = 'placed' | 'crocheting' | 'hold' | 'pickup' | 'shipped' | 'pickedUp' | 'done';

/** The seven steps of an order, in the order they happen, with the status each one saves. */
const STEPS: { step: Step; value: string; label: string }[] = [
  { step: 'placed', value: 'Placed', label: 'Placed' },
  { step: 'crocheting', value: 'Crocheting', label: 'Crocheting' },
  { step: 'hold', value: 'Delayed', label: 'On hold' },
  { step: 'pickup', value: 'Pickup', label: 'Ready for pickup' },
  { step: 'shipped', value: 'Shipped', label: 'Shipped' },
  { step: 'pickedUp', value: 'Picked Up', label: 'Picked up' },
  // "Paid & Complete" is how this shop records delivered or picked up.
  { step: 'done', value: 'Paid & Complete', label: 'Paid & Complete' }
];
const DONATED: StatusChoice = { value: 'Donated', label: 'Donated' };

const clean = (status: unknown) => String(status ?? '').trim();
const lower = (status: unknown) => clean(status).toLowerCase();

/** The step a status means, or null for a status of its own ("Paid In Full", "Reserved"). */
function stepOf(status: unknown): Step | null {
  const s = lower(status);
  if (!s || s === 'placed') return 'placed';
  if (s === 'crocheting' || s === 'in progress') return 'crocheting';
  if (s === 'delayed' || s === 'on hold') return 'hold';
  if (s === 'pickup' || s === 'ready for pickup') return 'pickup';
  if (s === 'shipped') return 'shipped';
  if (s === 'picked up') return 'pickedUp';
  return isOrderFinished(s) ? 'done' : null;
}

/** "pending_payment" is a code, not words. */
function inWords(status: string): string {
  if (!status.includes('_')) return status;
  const words = status.replace(/_+/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A status written out for the studio: "On hold", "Ready for pickup", or the order's own wording. */
export function orderStatusLabel(status: unknown): string {
  const own = clean(status);
  const usual = STEPS.find((s) => s.step === stepOf(own));
  if (usual && (!own || own.toLowerCase() === usual.value.toLowerCase())) return usual.label;
  return inWords(own);
}

/**
 * The status box on an order. It always holds the order's real status: a status that is not
 * one of the seven steps is listed first, and an older wording of a step takes that step's place.
 */
export function orderStatusBox(status: unknown, opts: { withDonated?: boolean } = {}): { value: string; choices: StatusChoice[] } {
  const own = clean(status);
  const isDonated = Boolean(opts.withDonated) && own.toLowerCase() === DONATED.value.toLowerCase();
  const step = isDonated ? null : stepOf(own);
  const choices: StatusChoice[] = [];
  let value = isDonated ? DONATED.value : '';

  for (const usual of STEPS) {
    const isUsualWording = !own || own.toLowerCase() === usual.value.toLowerCase();
    if (usual.step === step && !isUsualWording) {
      value = own;
      choices.push({ value: own, label: inWords(own) });
    } else {
      if (usual.step === step) value = usual.value;
      choices.push({ value: usual.value, label: usual.label });
    }
  }
  if (!value) {
    value = own;
    choices.unshift({ value: own, label: inWords(own) });
  }
  if (opts.withDonated) choices.push(DONATED);
  return { value, choices };
}

/** The filter above the Orders list: the usual steps, then any other status the shop's orders really have. */
export function orderStatusFilterChoices(orders: any[]): StatusChoice[] {
  const others: StatusChoice[] = [];
  const seen = new Set<string>();
  for (const order of orders || []) {
    const own = clean(order?.status);
    const key = own.toLowerCase();
    if (!own || stepOf(own) || key.includes('donat') || seen.has(key)) continue;
    seen.add(key);
    others.push({ value: own, label: inWords(own) });
  }
  return [
    { value: 'all', label: 'All statuses' },
    ...STEPS.filter((s) => s.step !== 'done').map((s) => ({ value: s.value, label: s.label })),
    // Done gathers every finished order, however it was closed.
    { value: 'Completed', label: 'Done' },
    ...others,
    DONATED,
    { value: 'Custom', label: 'Custom orders only' }
  ];
}

/** Whether an order's status belongs under a choice of that filter. Donations and custom orders are sorted by the page. */
export function statusMatchesFilter(status: unknown, filter: string): boolean {
  const wanted = lower(filter);
  const s = lower(status);
  if (!wanted || wanted === 'all') return true;
  if (wanted === 'completed') return isOrderFinished(s);
  if (wanted === 'delayed') return s.includes('delay') || s.includes('hold');
  const usual = STEPS.find((step) => step.value.toLowerCase() === wanted);
  return usual ? stepOf(s) === usual.step : s === wanted;
}

/** The row's one button: it either saves the next status or opens the tracking box. */
export type RowStep = { kind: 'status'; label: string; status: string } | { kind: 'ship'; label: string } | null;

const isBeingMadeToShip = (order: any) => (boardColumnFor(order) === 'in_production' || isAlreadyMade(order)) && orderDelivery(order) !== 'pickup';

export function orderRowNextStep(order: any): RowStep {
  if (!isOnBoard(order)) return null;
  const step = boardNextStep(order);
  if (!step) return null;
  // Shipping a bag means adding its tracking number: saving it marks the order shipped and emails the customer.
  if (isBeingMadeToShip(order)) return { kind: 'ship', label: 'Ship order' };
  return { kind: 'status', label: step.label, status: step.status };
}

const trackingNumberOf = (order: any) => String(order?.trackingNumber || '').trim();

/** Shipped, but the customer has no tracking link yet (the "shipped" email goes out with the number). */
export function needsTrackingNumber(order: any): boolean {
  return isOnBoard(order) && boardColumnFor(order) === 'ready_fulfillment' && orderDelivery(order) !== 'pickup' && !trackingNumberOf(order);
}

/** The line under the bag's name: how it was sold or how it leaves the studio, then anything special about it. */
export function orderRowDetailLine(order: any): string {
  const delivery = orderDelivery(order);
  const leaves = delivery === 'pickup' ? 'Studio pickup' : delivery === 'shipping' ? 'Shipping' : '';
  const how = howSold(order);
  const facts = how ? [how, leaves.toLowerCase()].filter(Boolean) : [leaves];
  if (order?.preorder === true) facts.unshift('Preorder');
  if (order?.isGift) facts.push('gift');
  const hardware = clean(order?.hardwareColor);
  if (hardware && hardware.toLowerCase() !== 'none') facts.push((/hardware/i.test(hardware) ? hardware : `${hardware} hardware`).toLowerCase());
  const handle = clean(order?.handleStyle);
  if (handle) facts.push((/handle/i.test(handle) ? handle : `${handle} handle`).toLowerCase());
  // The time estimate only matters until the bag is on its way.
  const estimate = clean(order?.estimatedShipTime || order?.estimatedTimeline);
  const column = boardColumnFor(order);
  if (estimate && (column === 'pending' || column === 'in_production')) facts.push(`${delivery === 'shipping' ? 'ships' : 'ready'} in ${estimate}`);
  return facts.join(', ');
}

/** The row's link to the carrier's tracking page. The long number stays in the tooltip. */
export function orderTrackingLink(order: any): { href: string; label: string; title: string } | null {
  const number = clean(order?.trackingNumber);
  if (!number || isPickupOrder(order)) return null;
  const carrier = normalizeShippingCarrier(order?.carrier);
  const known = carrier !== 'Other';
  return {
    href: getCarrierTrackingUrl(carrier, number),
    label: known ? `Track with ${carrier}` : 'Track parcel',
    title: known ? `${carrier} ${number}` : number
  };
}

/**
 * The status "Order details" saves. A tracking number on an order that is still being made marks
 * it shipped; saving the details of a delivered order must not open it again.
 */
export function statusAfterDetailsSave(chosen: string, opts: { pickup: boolean; trackingNumber: string }): string {
  if (opts.pickup || !clean(opts.trackingNumber)) return chosen;
  return isOrderFinished(chosen) ? chosen : 'Shipped';
}

export type OrderMenuAction =
  | 'tracking'
  | 'picked-up'
  | 'label'
  | 'copy-address'
  | 'email'
  | 'text'
  | 'edit'
  | 'details'
  | 'payment'
  | 'balance-link'
  | 'invoice'
  | 'bookkeeping'
  | 'delete';

export interface OrderMenuEntry {
  action: OrderMenuAction;
  label: string;
  /** The menu draws a line between groups. */
  group: 'handover' | 'customer' | 'order' | 'danger';
  /** Set for an entry that is a link (a text message) rather than a button. */
  href?: string;
}

export function orderCustomerEmail(order: any): string {
  const email = String(order?.customerEmail || order?.customerContact || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';
}

export function orderSmsLink(order: any): string {
  const digits = String(order?.customerPhone || '').replace(/[^\d+]/g, '');
  return digits.replace(/\D/g, '').length >= 10 ? `sms:${digits}` : '';
}

export function orderShippingAddress(order: any): string {
  return isPickupOrder(order) ? '' : String(order?.shippingAddress || '').trim();
}

/** Everything an order's "..." menu offers, most likely first, Delete last. */
export function orderMenuEntries(order: any, opts: { trackingOpen?: boolean } = {}): OrderMenuEntry[] {
  const entries: OrderMenuEntry[] = [];
  const add = (action: OrderMenuAction, label: string, group: OrderMenuEntry['group'], href?: string) =>
    entries.push(href ? { action, label, group, href } : { action, label, group });

  if (!isOnBoard(order)) {
    add('edit', 'Edit order', 'order');
    add('details', 'Order details', 'order');
    add('invoice', 'Print invoice', 'order');
    add('delete', 'Delete donation', 'danger');
    return entries;
  }

  const delivery = orderDelivery(order);
  const column = boardColumnFor(order);
  if (delivery === 'pickup') {
    // Once it is ready for pickup the row's own button says this.
    if (column === 'pending' || column === 'in_production') add('picked-up', 'Mark picked up', 'handover');
  } else if (delivery !== 'in-person') {
    // While the bag is being made the row's own button opens the tracking box. A delivered order is
    // closed: saving tracking on it again would mark it shipped.
    if (!opts.trackingOpen && !isBeingMadeToShip(order) && (column === 'pending' || column === 'ready_fulfillment')) {
      add('tracking', trackingNumberOf(order) ? 'Edit tracking' : 'Add tracking', 'handover');
    }
    add('label', 'Print address label', 'handover');
    if (orderShippingAddress(order)) add('copy-address', 'Copy address', 'handover');
  }

  if (orderCustomerEmail(order)) add('email', 'Email customer', 'customer');
  const sms = orderSmsLink(order);
  if (sms) add('text', 'Text customer', 'customer', sms);

  add('edit', 'Edit order', 'order');
  add('details', 'Order details', 'order');
  add('payment', 'Record payment', 'order');
  if (normalizeOrderPayments(order).balanceDue > 0.009) add('balance-link', 'Send balance link', 'order');
  add('invoice', 'Print invoice', 'order');
  const status = lower(order?.status);
  if ((status === 'completed' || status === 'paid & complete') && !order?.archivedToBookkeeping) add('bookkeeping', 'Move to bookkeeping', 'order');

  add('delete', 'Delete order', 'danger');
  return entries;
}

export interface PipelineStage {
  id: BoardColumnId;
  title: string;
  count: number;
}

/** Today's "orders in progress": the Production board's three open columns, counted. */
export function todayPipeline(orders: any[]): { stages: PipelineStage[]; onHold: number } {
  const open: BoardColumnId[] = ['pending', 'in_production', 'ready_fulfillment'];
  const counts = new Map<BoardColumnId, number>(open.map((id) => [id, 0] as const));
  let onHold = 0;
  for (const order of orders || []) {
    if (!isOnBoard(order)) continue;
    const column = boardColumnFor(order);
    if (!counts.has(column)) continue;
    counts.set(column, (counts.get(column) as number) + 1);
    if (stepOf(order?.status) === 'hold') onHold += 1;
  }
  return { stages: open.map((id) => ({ id, title: BOARD_COLUMN_TITLES[id], count: counts.get(id) as number })), onHold };
}

/** The newest first: by the day they are listed under, and within a day by the time. An order with no date goes last. */
export function newestFirst<T = any>(orders: T[]): T[] {
  return (orders || [])
    .map((order) => ({ order, day: dayOf(order), time: placedTime(order) }))
    .sort((a, b) => b.day.localeCompare(a.day) || b.time - a.time)
    .map((item) => item.order);
}

const idOf = (order: any): string => String(order?.id || order?.orderId || '');

/** Each order's number in the studio, by its id. The first one placed is #0. */
export function orderNumbers(orders: any[]): Map<string, number> {
  const inTurn = [...orders].sort((a, b) => placedTime(a) - placedTime(b));
  return new Map(inTurn.map((order, number) => [idOf(order), number]));
}

/**
 * What the studio calls an order in its windows and messages: "Order #29 for Ana Ruiz", with the number on its row.
 * One that was only just made isn't among `orders` yet, and has the number its row is about to show.
 */
export function orderName(order: any, orders: any[]): string {
  const isListed = orders.some((other) => idOf(other) === idOf(order));
  const number = orderNumbers(isListed ? orders : [...orders, order]).get(idOf(order));
  const name = customerRealName(order);
  return `Order #${number}${name ? ` for ${name}` : ''}`;
}

/** The other number an order has, for when a customer writes about it. Nothing when nobody was emailed: a donation, or no address on it. */
export const customersNumber = (order: any): string =>
  isDonatedBag(order) || !emailOnOrder(order) ? '' : `#${displayOrderNumber(order)} in the customer's emails`;

/** The newest orders, donated bags left out. */
export function latestOrders<T = any>(orders: T[], limit = 5): T[] {
  return newestFirst((orders || []).filter((order) => isOnBoard(order))).slice(0, limit);
}

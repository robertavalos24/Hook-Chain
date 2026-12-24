/**
 * What a Production board card says and what its buttons do.
 * Follows how an order moves through the studio:
 * new → crocheting → ready for pickup or shipped → picked up or delivered.
 */
import { isDonatedBag, isOrderFinished } from './orderStatus';
import { normalizeOrderPayments } from './orderPayments';
import { buildDueOrders, describeDue, isReadyMadeOrder } from './studioTodo';
import { orderFinishedDate } from './reviewReminders';
import { shortDollars } from './money';
import { bagColour, bagNameFrom, cleanBagName, orderMaterial } from './saleMaterial';
import { howSold, orderDelivery, tookItHome, unnamedBag, unpaidPayLink } from './salePlace';
import { customerLabel } from './customerName';
import { displayOrderNumber } from './orderNumber';
import { isHeldOwing } from './heldBags';

export type BoardColumnId = 'pending' | 'in_production' | 'ready_fulfillment' | 'completed';

export const BOARD_COLUMN_TITLES: Record<BoardColumnId, string> = {
  pending: 'New',
  in_production: 'Crocheting',
  ready_fulfillment: 'Ready or shipped',
  completed: 'Done'
};

/** A move the studio can make: the button's words and the status it saves. */
export interface BoardStep {
  label: string;
  status: string;
}

/** A short line under the customer's name. "owes" is money or lateness, "warn" needs a look soon. */
export interface BoardFlag {
  text: string;
  tone: 'owes' | 'warn' | 'note' | 'ok';
}

/** How many finished orders the Done column shows before "Show all". */
export const DONE_SHOWN = 5;

const statusOf = (order: any) => String(order?.status || '').toLowerCase().trim();
const isOnHold = (order: any) => /^(delayed|on hold)$/.test(statusOf(order));

export function boardColumnFor(order: any): BoardColumnId {
  const status = statusOf(order);
  // "Paid & Complete" means delivered or picked up. "Paid In Full" only means paid (still to make).
  if (isOrderFinished(status) || status.includes('complete')) return 'completed';
  if (status === 'pickup' || status === 'shipped' || status.includes('ready') || status.includes('transit') || status.includes('dispatch')) {
    return 'ready_fulfillment';
  }
  if (status === 'crocheting' || status === 'in progress' || status.includes('craft') || status.includes('hook')) {
    return 'in_production';
  }
  return 'pending';
}

/** Donated bags are kept with the orders for the books, but there is nothing to make or hand over. */
export function isOnBoard(order: any): boolean {
  return Boolean(order) && typeof order === 'object' && !isDonatedBag(order);
}

/**
 * "Chelsea - Beige". The Orders page can pass the names it has already worked out
 * (it knows older orders' recipe codes), so both screens call a bag the same thing.
 */
export function boardBagName(order: any, model?: string, colour?: string): string {
  const name = cleanBagName(model) || bagNameFrom(order, ['recipeName', 'model', 'bagName', 'bagTitle', 'baseModel'], unnamedBag(order));
  const shade = String(colour ?? bagColour(order)).trim();
  return shade && !name.toLowerCase().includes(shade.toLowerCase()) ? `${name} - ${shade}` : name;
}

const isForPickup = (order: any) => orderDelivery(order) === 'pickup';

/** "Ana Ruiz, pickup". A sale from the register or a pay link says how it was sold, and its delivery once that's chosen. */
export function boardWho(order: any): string {
  const delivery = orderDelivery(order);
  return [customerLabel(order), lowerFirst(howSold(order)), delivery === 'in-person' ? '' : delivery, order?.isGift ? 'gift' : ''].filter(Boolean).join(', ');
}

/** "Delivery" in the order's window. */
export function boardDelivery(order: any): string {
  const address = String(order?.shippingAddress || '').trim();
  switch (orderDelivery(order)) {
    case 'in-person':
      return 'The customer took it home';
    case 'pickup':
      return 'Pickup at the studio';
    case 'shipping':
      return address ? `Shipping to ${address}` : 'Shipping';
    default:
      return 'Not chosen yet';
  }
}

export function boardPrice(order: any): string {
  return shortDollars(normalizeOrderPayments(order).total);
}

const sameDay = (a: Date | null, b: Date | null) => Boolean(a && b && a.toDateString() === b.toDateString());
const shortDate = (date: Date) => date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function timingFlag(order: any, today: Date): BoardFlag | null {
  const [due] = buildDueOrders([order], today);
  const hold = isOnHold(order);
  let flag: BoardFlag | null = null;
  if (due) {
    const close = due.dueState === 'due-soon';
    if (due.dueState === 'overdue') flag = { text: describeDue(due), tone: 'owes' };
    else if (due.dueState === 'due-today') flag = { text: describeDue(due), tone: 'warn' };
    else if (due.dueDateIsSet) flag = close ? { text: describeDue(due), tone: 'warn' } : { text: `Due ${shortDate(due.dueDate)}`, tone: 'note' };
    else if (due.neededBy) flag = { text: `Needs it by ${shortDate(due.neededBy)}`, tone: close && sameDay(due.neededBy, due.dueDate) ? 'warn' : 'note' };
    else if (close) flag = { text: describeDue(due), tone: 'warn' };
  }
  if (!hold) return flag;
  // On hold explains itself, so it never shouts; lateness is still said.
  const rest = flag && flag.tone !== 'note' ? `, ${lowerFirst(flag.text)}` : '';
  return { text: `On hold${rest}`, tone: 'warn' };
}

/** At most two lines: what is owed, then the timing while it is being made, or a missing tracking number once it has shipped. */
export function boardFlags(order: any, today: Date = new Date()): BoardFlag[] {
  const flags: BoardFlag[] = [];
  const column = boardColumnFor(order);
  const pickup = isForPickup(order);
  const pay = normalizeOrderPayments(order);

  if (pay.overpaidAmount > 0.009) {
    flags.push({ text: `Overpaid by ${shortDollars(pay.overpaidAmount)}`, tone: 'owes' });
  } else if (pay.balanceDue > 0.009) {
    // Name the handover only when this card's next tap hands the bag over.
    const before = column === 'in_production' && !pickup ? ' before shipping' : column === 'ready_fulfillment' && pickup ? ' before pickup' : '';
    flags.push({ text: `Owes ${shortDollars(pay.balanceDue)}${before}`, tone: 'owes' });
  }

  if (column === 'pending' || column === 'in_production') {
    const timing = timingFlag(order, today);
    if (timing) flags.push(timing);
  }

  // The customer's "shipped" email goes out when a tracking number is saved.
  if (column === 'ready_fulfillment' && !pickup && !String(order?.trackingNumber || '').trim()) {
    flags.push({ text: 'No tracking number yet', tone: 'note' });
  }
  if (column === 'completed' && flags.length === 0 && pay.total > 0) flags.push({ text: 'Paid', tone: 'ok' });
  return flags;
}

/** A leather bag, or a crochet bag from the shop: nobody has to crochet it for this order. */
const isMadeBag = (order: any) => orderMaterial(order) === 'leather' || isReadyMadeOrder(order);

/** A new order for a bag that is made already, with nothing left to wait for: it goes straight to shipping or pickup. */
export function isAlreadyMade(order: any): boolean {
  if (boardColumnFor(order) !== 'pending' || isOnHold(order) || unpaidPayLink(order) || isHeldOwing(order)) return false;
  return isMadeBag(order);
}

/** The card's one button. It moves the card to the next column; a bag that is made already skips the making. */
export function boardNextStep(order: any): BoardStep | null {
  const pickup = isForPickup(order);
  switch (isAlreadyMade(order) ? 'in_production' : boardColumnFor(order)) {
    case 'pending':
      if (isOnHold(order)) return isMadeBag(order) ? { label: 'Take off hold', status: 'Placed' } : { label: 'Back to crocheting', status: 'Crocheting' };
      // Nothing is sold until a pay link is paid, and a held bag waits for the rest of its price.
      return unpaidPayLink(order) || isHeldOwing(order) ? null : { label: 'Start crocheting', status: 'Crocheting' };
    case 'in_production':
      return pickup ? { label: 'Ready for pickup', status: 'Pickup' } : { label: 'Mark shipped', status: 'Shipped' };
    case 'ready_fulfillment':
      // "Paid & Complete" is how this shop records delivered.
      return pickup ? { label: 'Mark picked up', status: 'Picked Up' } : { label: 'Mark delivered', status: 'Paid & Complete' };
    default:
      return null;
  }
}

/** Undoes a move made by mistake. A bag that was made already never was in Crocheting, so it goes back to New. */
export function boardPreviousStep(order: any): BoardStep | null {
  const toNew = { label: `Move back to ${BOARD_COLUMN_TITLES.pending}`, status: 'Placed' };
  switch (boardColumnFor(order)) {
    case 'in_production':
      return toNew;
    case 'ready_fulfillment':
      return isMadeBag(order) ? toNew : { label: `Move back to ${BOARD_COLUMN_TITLES.in_production}`, status: 'Crocheting' };
    case 'completed':
      // A sale over the counter was never on its way.
      if (tookItHome(order)) return toNew;
      return { label: `Move back to ${BOARD_COLUMN_TITLES.ready_fulfillment}`, status: isForPickup(order) ? 'Pickup' : 'Shipped' };
    default:
      return null;
  }
}

/** The status a dragged card takes in its new column, or null when it is already there. */
export function statusForColumn(order: any, column: BoardColumnId): string | null {
  if (boardColumnFor(order) === column) return null;
  const pickup = isForPickup(order);
  if (column === 'pending') return 'Placed';
  if (column === 'in_production') return 'Crocheting';
  if (column === 'ready_fulfillment') return pickup ? 'Pickup' : 'Shipped';
  return pickup ? 'Picked Up' : 'Paid & Complete';
}

/**
 * Orders still to make come most urgent first. Finished orders come most recent first.
 * Orders waiting for pickup or on their way keep the order they arrived in.
 */
export function sortBoardColumn<T>(orders: T[], column: BoardColumnId, today: Date = new Date()): T[] {
  const list = [...(orders || [])];
  if (column === 'ready_fulfillment') return list;
  const rank = new Map<T, number>();
  for (const order of list) {
    if (column === 'completed') {
      const finished = orderFinishedDate(order);
      rank.set(order, finished ? -finished.date.getTime() : Infinity);
    } else {
      const [due] = buildDueOrders([order], today);
      rank.set(order, due ? due.dueDate.getTime() : Infinity);
    }
  }
  const position = new Map(list.map((order, index) => [order, index] as const));
  return list.sort((a, b) => {
    const ra = rank.get(a) as number;
    const rb = rank.get(b) as number;
    if (ra !== rb) return ra < rb ? -1 : 1;
    return (position.get(a) as number) - (position.get(b) as number);
  });
}

/** The Done column shows the latest few, unless everything was asked for or a search is on. */
export function shownInDone<T>(orders: T[], showAll: boolean, query: string): T[] {
  return showAll || String(query || '').trim() ? orders : orders.slice(0, DONE_SHOWN);
}

/**
 * Orders, the board and the studio's search find an order by the same things: its number, the customer, the bag, and how
 * it was sold. `number` is the one on its row ("#29"); the one in the customer's emails ("#AB12C") finds it too.
 */
export function matchesOrderSearch(order: any, query: string, bagName: string, number?: number): boolean {
  const q = String(query || '').trim().toLowerCase();
  const typed = q.replace(/^#/, '');
  if (!typed || typed === String(number)) return true;
  // The long number in the records holds almost any two or three digits, so it takes a good part of it to mean this order.
  const numbers = typed.length > 3 ? [order?.id, order?.orderId, displayOrderNumber(order || {})] : [];
  const words = q === typed ? [
    order?.customerName, customerLabel(order), order?.customerEmail, order?.customerContact, order?.customerPhone,
    bagName, order?.recipeName, order?.model, order?.bagName, order?.yarnColorName,
    howSold(order)
  ] : [];
  return [...numbers, ...words].some((value) => String(value || '').toLowerCase().includes(typed));
}

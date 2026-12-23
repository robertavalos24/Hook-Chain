/**
 * What a Production board card says and what its buttons do.
 * Follows how an order moves through the studio:
 * new → crocheting → ready for pickup or shipped → picked up or delivered.
 */
import { isOrderFinished } from './orderStatus';
import { isPickupOrder, normalizeOrderPayments } from './orderPayments';
import { buildDueOrders, describeDue } from './studioTodo';
import { orderFinishedDate } from './reviewReminders';
import { orderMaterial } from './saleMaterial';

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
  if (!order || typeof order !== 'object') return false;
  if (order.isDonation === true || statusOf(order).includes('donat')) return false;
  return String(order.orderType || order.tenderType || '').toUpperCase() !== 'DONATION';
}

const INTERNAL_CODE = /^(r|m)\d+|^recipe-|^mat_|^id_|^test-/;

function cleanBagName(raw: unknown): string {
  const name = String(raw || '')
    .replace(/^Custom Commission:\s*/i, '')
    .replace(/^The\s+/i, '')
    .trim();
  return INTERNAL_CODE.test(name) ? '' : name;
}

/**
 * "Chelsea - Beige". The Orders page can pass the names it has already worked out
 * (it knows older orders' recipe codes), so both screens call a bag the same thing.
 */
export function boardBagName(order: any, model?: string, colour?: string): string {
  const name =
    cleanBagName(model) ||
    [order?.recipeName, order?.model, order?.bagName, order?.bagTitle, order?.baseModel].map(cleanBagName).find(Boolean) ||
    'Custom bag';
  const shade = String(colour ?? (order?.yarnColorName || order?.selectedColor || order?.color || '')).trim();
  return shade && !name.toLowerCase().includes(shade.toLowerCase()) ? `${name} - ${shade}` : name;
}

export function boardWho(order: any): string {
  const name = String(order?.customerName || '').trim() || 'Customer';
  return [name, isPickupOrder(order) ? 'pickup' : 'shipping', order?.isGift ? 'gift' : ''].filter(Boolean).join(', ');
}

function money(amount: number): string {
  const value = Math.round((Number(amount) || 0) * 100) / 100;
  return `$${Number.isInteger(value) ? value : value.toFixed(2)}`;
}

export function boardPrice(order: any): string {
  return money(normalizeOrderPayments(order).total);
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
  const pickup = isPickupOrder(order);
  const pay = normalizeOrderPayments(order);

  if (pay.overpaidAmount > 0.009) {
    flags.push({ text: `Overpaid by ${money(pay.overpaidAmount)}`, tone: 'owes' });
  } else if (pay.balanceDue > 0.009) {
    // Name the handover only when this card's next tap hands the bag over.
    const before = column === 'in_production' && !pickup ? ' before shipping' : column === 'ready_fulfillment' && pickup ? ' before pickup' : '';
    flags.push({ text: `Owes ${money(pay.balanceDue)}${before}`, tone: 'owes' });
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

/** A leather bag is sold ready-made, so its order goes straight to shipping or pickup. */
export function isReadyMadeLeather(order: any): boolean {
  return boardColumnFor(order) === 'pending' && !isOnHold(order) && orderMaterial(order) === 'leather';
}

/** The card's one button. It moves the card to the next column; a ready-made leather bag skips the making. */
export function boardNextStep(order: any): BoardStep | null {
  const pickup = isPickupOrder(order);
  switch (isReadyMadeLeather(order) ? 'in_production' : boardColumnFor(order)) {
    case 'pending':
      return { label: isOnHold(order) ? 'Back to crocheting' : 'Start crocheting', status: 'Crocheting' };
    case 'in_production':
      return pickup ? { label: 'Ready for pickup', status: 'Pickup' } : { label: 'Mark shipped', status: 'Shipped' };
    case 'ready_fulfillment':
      // "Paid & Complete" is how this shop records delivered.
      return pickup ? { label: 'Mark picked up', status: 'Picked Up' } : { label: 'Mark delivered', status: 'Paid & Complete' };
    default:
      return null;
  }
}

/** Undoes a move made by mistake. */
export function boardPreviousStep(order: any): BoardStep | null {
  switch (boardColumnFor(order)) {
    case 'in_production':
      return { label: `Move back to ${BOARD_COLUMN_TITLES.pending}`, status: 'Placed' };
    case 'ready_fulfillment':
      return { label: `Move back to ${BOARD_COLUMN_TITLES.in_production}`, status: 'Crocheting' };
    case 'completed':
      return { label: `Move back to ${BOARD_COLUMN_TITLES.ready_fulfillment}`, status: isPickupOrder(order) ? 'Pickup' : 'Shipped' };
    default:
      return null;
  }
}

/** The status a dragged card takes in its new column, or null when it is already there. */
export function statusForColumn(order: any, column: BoardColumnId): string | null {
  if (boardColumnFor(order) === column) return null;
  const pickup = isPickupOrder(order);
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

export function matchesBoardSearch(order: any, query: string, bagName: string): boolean {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  return [order?.id, order?.orderId, order?.customerName, order?.customerEmail, order?.recipeName, order?.model, order?.bagName, order?.yarnColorName, bagName]
    .some((value) => String(value || '').toLowerCase().includes(q));
}

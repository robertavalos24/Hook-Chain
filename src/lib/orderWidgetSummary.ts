/**
 * Compact, PII-free order summary for the studio's iOS Home Screen widget.
 * Being Made follows the Production board's New and Crocheting columns.
 * On Hold is Delayed / On hold, a leather bag whose deposit is paid while the rest is still owed, and
 * every leather bag marked On hold that has no order yet.
 */
import { customerFirstName, customerRealName } from './customerName';
import { isHeldOwing, type HoldDeposit } from './heldBags';
import { leatherBagName, type LeatherPiece } from './leatherPieces';
import { displayOrderNumber } from './orderNumber';
import { isDonatedBag, isOrderFinished } from './orderStatus';
import { orderStatusLabel } from './orderRows';
import { boardBagName, boardColumnFor, isOnBoard } from './productionBoard';
import { unpaidPayLink } from './salePlace';
import { buildDueOrders } from './studioTodo';
import { toDateInputValue } from './neededBy';

export const WIDGET_LIST_CAP = 8;
export const HOLD_NOTE_MAX = 72;

export type WidgetBucket = 'inProgress' | 'onHold';

export interface WidgetOrderCard {
  id: string;
  shortCode: string;
  bagName: string;
  customerFirstName: string;
  statusLabel: string;
  holdNote: string;
  dueDate: string;
  dueLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderWidgetSummary {
  updatedAt: string;
  inProgressCount: number;
  onHoldCount: number;
  inProgress: WidgetOrderCard[];
  onHold: WidgetOrderCard[];
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /(?:\+?1[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}/g;
const STREET = /\b\d{1,6}\s+[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,4}\s+(?:st|street|ave|avenue|rd|road|blvd|ln|lane|dr|drive|way|ct|court|blvd)\b/gi;

const lower = (value: unknown) => String(value ?? '').trim().toLowerCase();

const isoStamp = (value: unknown): string => {
  if (!value) return '';
  if (typeof (value as any)?.toDate === 'function') {
    const date = (value as any).toDate();
    return Number.isFinite(date?.getTime?.()) ? date.toISOString() : '';
  }
  const date = new Date(String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString() : String(value).trim();
};

/** Cuts a note on a word, and never leaves a dangling comma or a half-written email. */
export function truncateHoldNote(raw: unknown, max = HOLD_NOTE_MAX): string {
  const cleaned = String(raw ?? '')
    .replace(EMAIL, '')
    .replace(PHONE, '')
    .replace(STREET, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  if (cleaned.length <= max) return cleaned;
  const sliced = cleaned.slice(0, max);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = (lastSpace >= Math.floor(max * 0.6) ? sliced.slice(0, lastSpace) : sliced).replace(/[.,;:\s]+$/, '');
  return cut ? `${cut}…` : '';
}

function holdNoteOf(order: any): string {
  const own = [order?.holdReason, order?.holdNote, order?.delayReason, order?.delayNote]
    .map((value) => String(value ?? '').trim())
    .find(Boolean);
  if (own) return truncateHoldNote(own);
  if (isHeldOwing(order)) return truncateHoldNote('Waiting on the rest of the price');
  return truncateHoldNote(order?.notes);
}

function isCanceledOrArchived(order: any): boolean {
  if (order?.archivedToBookkeeping === true || order?.archived === true) return true;
  const status = lower(order?.status);
  return /cancel+ed|voided|archived/.test(status);
}

function isOnHoldStatus(order: any): boolean {
  return /^(delayed|on hold)$/.test(lower(order?.status)) || isHeldOwing(order);
}

/** Which widget bucket an order belongs in, or null when it should stay off the Home Screen. */
export function widgetBucketFor(order: any): WidgetBucket | null {
  if (!order || typeof order !== 'object') return null;
  if (!isOnBoard(order) || isDonatedBag(order)) return null;
  if (order.isCheckoutHold === true) return null;
  if (unpaidPayLink(order)) return null;
  if (isCanceledOrArchived(order)) return null;
  if (isOrderFinished(order.status)) return null;
  if (isOnHoldStatus(order)) return 'onHold';
  const column = boardColumnFor(order);
  if (column === 'pending' || column === 'in_production') return 'inProgress';
  return null;
}

function dueBits(order: any, today: Date): { dueDate: string; dueLabel: string } {
  const [due] = buildDueOrders([order], today);
  if (!due) return { dueDate: '', dueLabel: '' };
  const dueDate = toDateInputValue(due.dueDate);
  const dueLabel = due.dueDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  return { dueDate, dueLabel };
}

function cardFor(order: any, today: Date): WidgetOrderCard {
  const bagName = boardBagName(order).replace(/^The\s+/i, '').trim() || 'Custom bag';
  const realName = customerRealName(order);
  const first = customerFirstName(realName);
  const { dueDate, dueLabel } = dueBits(order, today);
  return {
    id: String(order.id || order.orderId || ''),
    shortCode: displayOrderNumber(order),
    bagName,
    customerFirstName: first,
    statusLabel: isOnHoldStatus(order) ? 'On hold' : orderStatusLabel(order.status || 'Placed'),
    holdNote: isOnHoldStatus(order) ? holdNoteOf(order) : '',
    dueDate,
    dueLabel,
    createdAt: isoStamp(order.createdAt || order.date || order.orderDate),
    updatedAt: isoStamp(order.updatedAt || order.createdAt)
  };
}

function sortCards(orders: any[], today: Date): any[] {
  const rank = new Map<any, number>();
  for (const order of orders) {
    const [due] = buildDueOrders([order], today);
    rank.set(order, due ? due.dueDate.getTime() : Number.POSITIVE_INFINITY);
  }
  return [...orders].sort((a, b) => (rank.get(a) as number) - (rank.get(b) as number));
}

/** A bag from Admin → Leather bags, with the hold it is under when a deposit was asked for. */
export type HeldLeatherBag = Pick<LeatherPiece, 'id' | 'name' | 'colour' | 'status' | 'updatedAt'> & {
  holdId?: string;
  deposit?: Pick<HoldDeposit, 'customerName' | 'status'>;
};

/** Leather bags on hold that no order speaks for: the order is only made once the deposit is paid. */
function bagsHeldWithoutOrder(bags: HeldLeatherBag[], orders: any[]): HeldLeatherBag[] {
  const orderIds = new Set((orders || []).map((order) => String(order?.id || order?.orderId || '')));
  return (bags || []).filter((bag) => bag?.status === 'on-hold' && !(bag.holdId && orderIds.has(bag.holdId)));
}

function cardForHeldBag(bag: HeldLeatherBag): WidgetOrderCard {
  const { deposit } = bag;
  const holdNote = !deposit ? 'No deposit asked for' : deposit.status === 'paid' ? 'Deposit paid' : 'Deposit not paid';
  return {
    id: String(bag.id || ''),
    shortCode: '',
    bagName: leatherBagName(bag),
    customerFirstName: deposit ? customerFirstName(deposit.customerName) : '',
    statusLabel: 'On hold',
    holdNote,
    dueDate: '',
    dueLabel: '',
    createdAt: isoStamp(bag.updatedAt),
    updatedAt: isoStamp(bag.updatedAt)
  };
}

/** Builds the widget feed from the studio's orders and its held leather bags. Never copies email, phone, address, or payment fields. */
export function buildOrderWidgetSummary(orders: any[], today: Date = new Date(), leatherBags: HeldLeatherBag[] = []): OrderWidgetSummary {
  const inProgressOrders: any[] = [];
  const onHoldOrders: any[] = [];
  for (const order of orders || []) {
    const bucket = widgetBucketFor(order);
    if (bucket === 'inProgress') inProgressOrders.push(order);
    else if (bucket === 'onHold') onHoldOrders.push(order);
  }
  const heldBags = bagsHeldWithoutOrder(leatherBags, orders);
  // Held bags first: they have no due date, and the end of a long list is cut off.
  const onHold = [...heldBags.map(cardForHeldBag), ...sortCards(onHoldOrders, today).map((order) => cardFor(order, today))];
  return {
    updatedAt: today.toISOString(),
    inProgressCount: inProgressOrders.length,
    onHoldCount: onHold.length,
    inProgress: sortCards(inProgressOrders, today).slice(0, WIDGET_LIST_CAP).map((order) => cardFor(order, today)),
    onHold: onHold.slice(0, WIDGET_LIST_CAP)
  };
}

const FEED_KEYS = ['updatedAt', 'inProgressCount', 'onHoldCount', 'inProgress', 'onHold'] as const;
const CARD_KEYS = ['id', 'shortCode', 'bagName', 'customerFirstName', 'statusLabel', 'holdNote', 'dueDate', 'dueLabel', 'createdAt', 'updatedAt'] as const;

/** Drops anything that is not a widget field, so a stored feed cannot pick up extra order data. */
export function sanitizeWidgetFeed(raw: any): OrderWidgetSummary {
  const card = (item: any): WidgetOrderCard => ({
    id: String(item?.id || ''),
    shortCode: String(item?.shortCode || ''),
    bagName: String(item?.bagName || 'Custom bag').replace(/^The\s+/i, ''),
    customerFirstName: String(item?.customerFirstName || ''),
    statusLabel: String(item?.statusLabel || ''),
    holdNote: truncateHoldNote(item?.holdNote),
    dueDate: String(item?.dueDate || ''),
    dueLabel: String(item?.dueLabel || ''),
    createdAt: String(item?.createdAt || ''),
    updatedAt: String(item?.updatedAt || '')
  });
  const list = (value: unknown) => (Array.isArray(value) ? value.slice(0, WIDGET_LIST_CAP).map(card) : []);
  return {
    updatedAt: String(raw?.updatedAt || ''),
    inProgressCount: Math.max(0, Number(raw?.inProgressCount) || 0),
    onHoldCount: Math.max(0, Number(raw?.onHoldCount) || 0),
    inProgress: list(raw?.inProgress),
    onHold: list(raw?.onHold)
  };
}

export function widgetFeedHasOnlySafeFields(feed: any): boolean {
  if (!feed || typeof feed !== 'object') return false;
  if (Object.keys(feed).some((key) => !FEED_KEYS.includes(key as any))) return false;
  const cards = [...(feed.inProgress || []), ...(feed.onHold || [])];
  return cards.every((card) => card && typeof card === 'object' && Object.keys(card).every((key) => CARD_KEYS.includes(key as any)));
}

export function emptyOrderWidgetSummary(today: Date = new Date()): OrderWidgetSummary {
  return {
    updatedAt: today.toISOString(),
    inProgressCount: 0,
    onHoldCount: 0,
    inProgress: [],
    onHold: []
  };
}

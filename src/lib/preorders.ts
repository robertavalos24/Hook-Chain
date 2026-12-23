/**
 * Leather preorders: a bag made for the customer, with half paid up front and the rest when it is ready.
 * Only so many are open at once, across every leather bag. After that, people join a waitlist and the
 * studio invites them as places open. Shared by the server, the leather page and the admin.
 */
import { isOrderFinished } from './orderStatus';
import { parseNeededBy } from './neededBy';

export const PREORDER_DEPOSIT_PERCENT = 50;
/** How many preorders can be open at once until the studio changes it in the admin. */
export const DEFAULT_PREORDER_LIMIT = 10;
export const MAX_PREORDER_LIMIT = 100;
/** How long an invited customer has before their place goes back. */
export const INVITE_HOURS = 48;

const toCents = (n: number) => Math.round(n * 100) / 100;

/** What is paid today and what is left for when the bag is ready. The two always add up to the total. */
export function preorderAmounts(total: number): { deposit: number; balance: number } {
  const deposit = toCents((total * PREORDER_DEPOSIT_PERCENT) / 100);
  return { deposit, balance: toCents(total - deposit) };
}

/** A real calendar date ("2027-03-15"), or an empty string. */
export function cleanReadyDate(raw: unknown): string {
  return parseNeededBy(raw) ? String(raw).trim() : '';
}

/** "March 15, 2027" */
export function formatReadyDate(raw: unknown): string {
  return parseNeededBy(raw)?.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) || '';
}

/** Today's date in the Dallas studio, written like a ready date so the two can be compared. */
export function studioToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

interface PreorderBag {
  preorder?: boolean;
  preorderReady?: string;
  price?: number;
}

/** Preorders stop by themselves once the ready date is today or has passed, so nobody is promised an old date. */
export function takesPreorders(bag: PreorderBag | null | undefined, now: Date = new Date()): boolean {
  const ready = cleanReadyDate(bag?.preorderReady);
  return Boolean(bag?.preorder && ready && ready > studioToday(now) && Number(bag.price) > 0);
}

/** A preorder takes up a place until the bag is shipped, handed over or cancelled. */
export function isPreorderOpen(order: any): boolean {
  if (order?.preorder !== true) return false;
  const status = String(order.status || '').toLowerCase().trim();
  return !isOrderFinished(status) && !/ship|transit|dispatch|complete|cancel|refund|void|donat/.test(status);
}

/** The preorder limit the studio typed, or null when it isn't a whole number the shop can use. */
export function readPreorderLimit(raw: unknown): number | null {
  const typed = String(raw ?? '').trim();
  if (!/^\d{1,3}$/.test(typed)) return null;
  const limit = Number(typed);
  return limit <= MAX_PREORDER_LIMIT ? limit : null;
}

export type WaitlistStatus = 'waiting' | 'invited' | 'ordered';

export interface WaitlistEntry {
  id: string;
  name: string;
  email: string;
  bagId: string;
  bagName: string;
  status: WaitlistStatus;
  joinedAt: string;
  invitedAt?: string;
  inviteExpiresAt?: string;
}

/** An invitation nobody used in time. Its place has gone back, and the studio can invite them again. */
export function inviteRanOut(entry: Pick<WaitlistEntry, 'status' | 'inviteExpiresAt'>, now = Date.now()): boolean {
  return entry.status === 'invited' && !(Date.parse(String(entry.inviteExpiresAt || '')) > now);
}

/** First come, first served; people who already preordered drop off the list. */
export function sortWaitlist<T extends Pick<WaitlistEntry, 'status' | 'joinedAt'>>(entries: T[]): T[] {
  return entries.filter((entry) => entry.status !== 'ordered').sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
}

/**
 * When a saved order means the customer should be told: "it's on its way" (shipped, with a
 * tracking number) or "ready for pickup".
 *
 * The email goes out with the save that earned it: pressing "Ready for pickup", saving a tracking
 * number, or adding the customer's email address afterwards. Any other edit to an order that was
 * already at that point emails nobody.
 */
import { customerFirstName } from './customerName';
import { timeInWords } from './dallasDay';

export type StatusEmailKind = 'shipped' | 'pickup';

/** The email address an order holds, as typed. Its `customerContact` is one too, unless the customer only gave a phone number. */
export function emailOnOrder(order: any): string {
  return [order?.customerEmail, order?.customerContact].map((at) => String(at || '').trim()).find((at) => at.includes('@')) || '';
}

/** The email address an order has on file, or "" when there is none to write to. */
export function customerEmailOnFile(order: any): string {
  const email = emailOnOrder(order);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : '';
}

/** The email this order calls for as it stands, if any. */
export function statusEmailKind(order: any): StatusEmailKind | null {
  if (!order || !customerEmailOnFile(order)) return null;
  const status = String(order.status || '').toLowerCase().trim();
  const pickup = String(order.deliveryMethod || '').toLowerCase() === 'pickup';
  if (!pickup && status === 'shipped' && String(order.trackingNumber || '').trim()) return 'shipped';
  if (pickup && (status === 'pickup' || status === 'ready for pickup')) return 'pickup';
  return null;
}

/** The email to send after a save: only the one this save made due. */
export function statusEmailAfterSave(before: any, after: any): StatusEmailKind | null {
  const kind = statusEmailKind(after);
  return kind && statusEmailKind(before) !== kind ? kind : null;
}

const EMAIL_NAMES: Record<StatusEmailKind, string> = { pickup: 'Ready for pickup', shipped: 'It’s on its way' };
const isKind = (kind: unknown): kind is StatusEmailKind => kind === 'pickup' || kind === 'shipped';

/** What the page says when the save it just made also emails the customer; "" when it emails nobody. */
export function statusEmailNotice(kind: unknown, order: any): string {
  if (!isKind(kind)) return '';
  const who = customerFirstName(order?.customerName) || 'The customer';
  return kind === 'pickup' ? `${who} is being emailed that it's ready.` : `${who} is being emailed the tracking number.`;
}

/** The page's own words about a save, followed by who it emailed, when it emailed anyone. */
export function withEmailNotice(saved: string, kind: unknown, order: any): string {
  const told = statusEmailNotice(kind, order);
  return told ? `${saved} ${told}` : saved;
}

/** How that email is kept on the order: one entry in `emailsSent` and one line in its activity. */
export function statusEmailRecord(kind: StatusEmailKind, to: string, sent: boolean, at: string) {
  return {
    entry: { kind, at, ...(sent ? {} : { failed: true }) },
    summary: sent ? `Emailed ${to}: ${EMAIL_NAMES[kind]}` : `The "${EMAIL_NAMES[kind]}" email to ${to} didn't send`
  };
}

/** The email this order's status called for, when the last try to send it failed. */
export function unsentStatusEmail(order: any): StatusEmailKind | null {
  const kind = statusEmailKind(order);
  if (!kind || !Array.isArray(order?.emailsSent)) return null;
  const tries = order.emailsSent.filter((entry: any) => entry?.kind === kind);
  return tries.length && tries[tries.length - 1].failed ? kind : null;
}

/**
 * What became of the confirmation email, which goes out by itself once an order is paid for. Its "sent" time is set when
 * it is tried, so one that failed has a time too. One that is still "sending" after a few minutes was cut off.
 */
export function confirmationEmailState(order: any, now = Date.now()): { isSent: boolean; words: string } | null {
  const { confirmationEmailStatus: status, confirmationEmailSentAt: sentAt, confirmationEmailLastAttemptAt } = order || {};
  if (!status && !sentAt) return null;
  const triedAt = confirmationEmailLastAttemptAt || sentAt;
  const again = 'To send it again, use “Email customer” in the order’s menu.';
  if (status === 'failed') return { isSent: false, words: `Not sent. ${`It failed ${timeInWords(triedAt)}`.trim()}. ${again}` };
  if (status === 'sending') return { isSent: false, words: now - Date.parse(triedAt) < 5 * 60_000 ? 'Sending' : `It may not have gone out. ${again}` };
  return { isSent: true, words: `Sent ${timeInWords(sentAt)}`.trim() };
}

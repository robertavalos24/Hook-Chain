/**
 * Saving a change in the admin.
 *
 * Each change is sent to the studio's server once. The page may say "saved" only when the server took it;
 * when it did not, the page says so plainly and leaves what was typed where it is.
 */

/** The line the admin shows when a change did not reach the shop's records. */
export const NOT_SAVED = "That change wasn't saved. Check your connection and try again.";

/** What the page should do once a change's save has finished. */
export type ChangeResult<T> =
  /** A later change to the same item is still saving. Say nothing yet: that one will report. */
  | { done: false }
  /** The item's last change is saved. The screen may stay as it is. */
  | { done: true; saved: true }
  /** The item's last change was not saved. Put back `putBack`: the item as it was last saved. */
  | { done: true; saved: false; putBack: T };

/**
 * For a change that shows on screen before it is saved, such as a stock count or a switch.
 *
 * Several quick taps on one item are saved one after another, in the order they were made, and only
 * the last one reports. If it was not saved, the page gets back the item as it was last saved, which
 * is not always what the screen showed just before the last tap.
 *
 * `before` is the item as the screen shows it now, `after` as it will show; `save` answers `true`
 * when the change was saved.
 */
export function createChangeQueue<T>() {
  const open = new Map<string, { lastSaved: T; latest: number; tail: Promise<boolean> }>();

  return async function change(
    key: string,
    shown: { before: T; after: T },
    save: () => Promise<boolean>,
  ): Promise<ChangeResult<T>> {
    let item = open.get(key);
    if (!item) {
      item = { lastSaved: shown.before, latest: 0, tail: Promise.resolve(false) };
      open.set(key, item);
    }
    const mine = (item.latest += 1);
    const wasSaved = (answer: unknown) => answer === true;
    const notSaved = () => false;
    const job = item.tail.then(save).then(wasSaved, notSaved);
    item.tail = job;

    const saved = await job;
    if (saved) item.lastSaved = shown.after;
    if (mine !== item.latest) return { done: false };

    open.delete(key);
    return saved ? { done: true, saved: true } : { done: true, saved: false, putBack: item.lastSaved };
  };
}

/** The part of a server reply that these readers need. A `fetch` Response fits. */
type ServerReply = { ok: boolean; status?: number; json: () => Promise<any> };

/** What came of a save. `status` is 0 when no answer came back. */
export type SaveReply = { ok: boolean; status: number; body: any };

/**
 * Reads the server's reply to a save without ever throwing. Only a clear yes counts: the request
 * arrived, the server answered with a success status, and its reply is readable and does not say
 * `success: false`. The reply and its status number are handed back either way (the number is 0
 * when the request never arrived).
 */
export async function readReply(request: Promise<ServerReply>): Promise<SaveReply> {
  try {
    const reply = await request;
    const status = Number(reply.status) || 0;
    let body: any = null;
    try {
      body = (await reply.json()) ?? null;
    } catch {
      body = null;
    }
    const saidYes = Boolean(reply.ok) && body !== null && body.success !== false;
    return { ok: saidYes, status, body };
  } catch {
    return { ok: false, status: 0, body: null };
  }
}

/**
 * Sends a save to the studio's server. When no answer came back, as on a phone that just changed networks, it is
 * sent once more: each save names its record, so twice is the same as once. A refusal is final.
 */
export async function sendSave(method: 'POST' | 'PUT' | 'DELETE', at: string, data?: unknown) {
  const send = () =>
    readReply(
      fetch(at, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout?.(20_000), // no save may hang for ever
      }),
    );
  const reply = await send();
  return reply.status === 0 ? send() : reply;
}

/**
 * Which boxes of a window were changed since it opened. Only those are saved: the others may have been changed on
 * another device meanwhile, and an older copy must not go back over them.
 */
export function changedBoxes<T extends object>(opened: T, now: T) {
  return (...boxes: Array<keyof T>): boolean => boxes.some((box) => JSON.stringify(now[box]) !== JSON.stringify(opened[box]));
}

/** As `readReply`, without the status number. */
export async function readAnswer(request: Promise<ServerReply>): Promise<{ ok: boolean; body: any }> {
  const { ok, body } = await readReply(request);
  return { ok, body };
}

/**
 * What to tell the owner when a save was refused. A mistake in what was typed comes back with the
 * shop's own plain sentence (status 400 or 409), which is passed on. Anything else is the server's
 * own trouble, in words that were not written for the owner, so `otherwise` is shown instead.
 */
export function whyNotSaved(reply: { status: number; body: any }, otherwise: string): string {
  return shopsOwnReason(reply, [400, 409]) || otherwise;
}

/**
 * The same for an email to a customer that did not go out. On those addresses the shop also has a
 * plain sentence for an order or code that is gone (404) and for its own email account refusing (502).
 */
export function whyNotSent(reply: { status: number; body: any }, otherwise: string): string {
  return shopsOwnReason(reply, [400, 404, 409, 502]) || otherwise;
}

/** The sentence the shop sent along, when the status says it was written for the owner. */
function shopsOwnReason(reply: { status: number; body: any }, writtenForTheOwner: number[]): string {
  const said = typeof reply.body?.error === 'string' ? reply.body.error.trim() : '';
  return writtenForTheOwner.includes(reply.status) ? said : '';
}

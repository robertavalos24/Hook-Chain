/**
 * Saving a change in the admin.
 *
 * A change is sent in more than one way, because each keeps a different copy of the shop's records
 * up to date. The page may say "saved" only when at least one of them worked; when none did, it
 * says so plainly and leaves what was typed where it is.
 */

/** The line the admin shows when a change did not reach the shop's records. */
export const NOT_SAVED = "That change wasn't saved. Check your connection and try again.";

/**
 * Tries every way of saving a change, in order, and tells whether any of them worked.
 * Each way answers `true` when it saved. Any other answer, or a way that breaks, counts as not saved.
 */
export async function savedAnyWay(...ways: Array<() => Promise<unknown>>): Promise<boolean> {
  let saved = false;
  for (const way of ways) {
    try {
      if ((await way()) === true) saved = true;
    } catch {
      // A way that breaks did not save; the next one may still.
    }
  }
  return saved;
}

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

/**
 * Reads the server's reply to a save without ever throwing. Only a clear yes counts: the request
 * arrived, the server answered with a success status, and its reply is readable and does not say
 * `success: false`. The reply and its status number are handed back either way (the number is 0
 * when the request never arrived).
 */
export async function readReply(request: Promise<ServerReply>): Promise<{ ok: boolean; status: number; body: any }> {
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

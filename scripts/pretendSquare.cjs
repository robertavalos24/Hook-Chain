/**
 * Plays Square for the checks, as far as the shop uses it: takes a card, makes a page to pay on (a pay link), closes one,
 * lists them, and shows an order or a payment. A page can be paid once, and not when it is closed.
 * It keeps what it was asked, so a check can look at what a customer would be charged. Asked for a payment it has
 * taken already, by its key, it gives that one back and charges nothing.
 */
let made = 0; // goes on in the next shop, so no two payments of a run share a number

/** What an order comes to: its lines, less its discounts. One that is meant for a line counts only when a line refers to it. */
const totalOf = ({ line_items: lines, discounts = [] }) => {
  const counts = ({ uid, scope }) => scope !== "LINE_ITEM" || lines.some(({ applied_discounts: applied = [] }) => applied.some((each) => each.discount_uid === uid));
  const sum = (amounts) => amounts.reduce((total, amount) => total + amount, 0);
  return sum(lines.map((line) => line.base_price_money.amount * Number(line.quantity))) - sum(discounts.filter(counts).map((off) => off.amount_money.amount));
};

function pretendSquare() {
  const asked = [];
  const orders = new Map();
  const pages = new Map(); // the ones that are open, by their link's id
  const onPages = new Map(); // what was paid on them, by the payment's id
  const cancelled = [];
  let refusing = false; // true: it does nothing for the shop. A number, as 503: that is its answer to everything. "silent": it gives none.
  const taken = new Map(); // the payments it took, by their key
  // What goes wrong with a card: { declines: "CVV_FAILURE" } (or another refusal, with its `category`), or { loses: n }
  // answers on the way back (or with `before`, the questions on the way there, so that nothing is charged).
  let cards = {};
  let lastMinute = null; // the payment that is made when a page is about to be closed

  const lose = (before) => {
    if (cards.loses > 0 && Boolean(cards.before) === before && cards.loses--) throw new Error("The connection was reset");
  };
  const refuse = (status, code, detail, category = "INVALID_REQUEST_ERROR") => reply(status, { errors: [{ category, code, detail }] });
  const takeCard = (call, body) => {
    lose(true);
    if (refusing) return refuse(500, "INTERNAL_SERVER_ERROR", "Try later.");
    if (body.idempotency_key.length > 45 || body.reference_id?.length > 40 || body.note?.length > 500) return refuse(400, "VALUE_TOO_LONG", "Field must not be greater than its limit.");
    const request = JSON.stringify(body);
    let paid = taken.get(body.idempotency_key);
    if (paid && paid.request !== request) return refuse(400, "IDEMPOTENCY_KEY_REUSED", "The provided idempotency key has already been used.");
    if (!paid) {
      if ([...taken.values()].some(({ asked }) => asked.source_id === body.source_id)) return refuse(400, "CARD_TOKEN_USED", "The provided card token (nonce) was already used to process the payment or refund.");
      if (cards.declines) return refuse(400, cards.declines, `Authorization error: '${cards.declines}'`, cards.category || "PAYMENT_METHOD_ERROR");
      const id = `sqpay${++made}`;
      paid = { request, asked: body, payment: { id, status: "COMPLETED", receipt_url: `https://squareup.example/receipt/${id}` } };
      taken.set(body.idempotency_key, paid);
    }
    call.made = paid.payment.id;
    lose(false);
    return reply(200, { payment: paid.payment });
  };

  const reply = (status, body) => ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) });

  /** What Square says no to on an order: a discount that doesn't say what kind it is, and more details than it keeps. */
  const problemWith = ({ discounts = [], metadata = {} }) => {
    if (discounts.some((off) => !/^FIXED_(AMOUNT|PERCENTAGE)$/.test(off.type))) return "Discount type is required.";
    const details = Object.entries(metadata);
    if (details.length > 10) return "Metadata must not have more than 10 entries.";
    if (details.some(([key, value]) => !/^[\w-]{1,60}$/.test(key) || typeof value !== "string" || value.length > 255)) return "Metadata is too long.";
    return "";
  };

  /** The customer pays on the newest page, or on the one with this order. Null when it is closed or paid, or when they only pay `asItCloses`. */
  const payPage = ({ order_id = [...pages.values()].pop()?.order_id, asItCloses, ...over } = {}) => {
    if (asItCloses) {
      lastMinute = { order_id, ...over };
      return null;
    }
    const page = [...pages.values()].find((open) => open.order_id === order_id);
    const order = orders.get(order_id);
    if (!page || order.state !== "DRAFT") return null;
    const id = `sqpay${++made}`;
    const payment = {
      id, order_id, status: "COMPLETED", source_type: "CARD", amount_money: { amount: totalOf(order), currency: "USD" },
      created_at: new Date(Date.now()).toISOString(), note: page.payment_note, receipt_url: `https://squareup.example/receipt/${id}`, ...over
    };
    Object.assign(order, { state: "OPEN", tenders: [{ id, payment_id: id, type: "CARD" }] });
    onPages.set(id, payment);
    return payment;
  };

  const answer = (method, path, body, cursor) => {
    const call = { path, body };
    if (refusing === "silent") return new Promise(() => {});
    if (typeof refusing === "number") return reply(refusing, { errors: [{ detail: "Not now." }] });
    if (method === "POST" && path === "/v2/payments") {
      asked.push(call);
      return takeCard(call, body);
    }
    if (method === "POST" && path === "/v2/online-checkout/payment-links") {
      const id = (call.made = `sqorder${++made}`);
      asked.push(call);
      const problem = problemWith(body.order);
      if (problem) return refuse(400, "BAD_REQUEST", problem);
      orders.set(id, { ...body.order, id, state: "DRAFT" });
      if (refusing) return reply(500, { errors: [{ detail: "Try later." }] });
      const page = { id: `link${made}`, url: `https://square.example/u/${made}`, order_id: id, payment_note: body.payment_note };
      pages.set(page.id, page);
      return reply(200, { payment_link: page });
    }
    const [, kind, name] = path.match(/^\/v2\/(online-checkout\/payment-links|orders|payments)(?:\/(.+))?$/) || [];
    if (method === "DELETE" && kind === "online-checkout/payment-links") {
      if (refusing) return reply(500, { errors: [{ detail: "Try later." }] });
      if (lastMinute) payPage(lastMinute);
      lastMinute = null;
      cancelled.push(name);
      const page = pages.get(name);
      if (page) orders.get(page.order_id).state = "CANCELED";
      return pages.delete(name) ? reply(200, {}) : reply(404, { errors: [{ detail: "Not found." }] });
    }
    if (method === "GET" && kind === "online-checkout/payment-links" && !name) {
      // Square shows a long list in parts. Here each part is one page long
      const at = Number(cursor);
      return reply(200, { payment_links: [...pages.values()].slice(at, at + 1), ...(at + 1 < pages.size ? { cursor: String(at + 1) } : {}) });
    }
    const shown = method === "GET" && { "online-checkout/payment-links": ["payment_link", pages], orders: ["order", orders], payments: ["payment", onPages] }[kind];
    return shown && shown[1].has(name) ? reply(200, { [shown[0]]: shown[1].get(name) }) : reply(404, { errors: [{ detail: "Not found." }] });
  };

  return {
    asked,
    cancelled,
    answer,
    taken: () => [...taken.values()].map(({ asked, payment }) => ({ ...asked, ...payment })),
    refuse: (on) => void (refusing = on),
    cards: (trouble) => void (cards = { ...trouble }),
    keep: (order) => void orders.set(order.id, order),
    payPage
  };
}

module.exports = { pretendSquare };

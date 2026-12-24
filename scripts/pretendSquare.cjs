/**
 * Plays Square for the checks, as far as the shop uses it: takes a card, makes a pay link, cancels one, and shows an order.
 * It keeps what it was asked, so a check can look at what a customer would be charged. Asked for a payment it has
 * taken already, by its key, it gives that one back and charges nothing.
 */
let made = 0; // goes on in the next shop, so no two payments of a run share a number

function pretendSquare() {
  const asked = [];
  const orders = new Map();
  const cancelled = [];
  let refusing = false;
  const taken = new Map(); // the payments it took, by their key
  // What goes wrong with a card: { declines: "CVV_FAILURE" } (or another refusal, with its `category`), or { loses: n }
  // answers on the way back (or with `before`, the questions on the way there, so that nothing is charged).
  let cards = {};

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

  const answer = (method, path, body) => {
    const call = { path, body };
    if (method === "POST" && path === "/v2/payments") {
      asked.push(call);
      return takeCard(call, body);
    }
    if (method === "POST" && path === "/v2/online-checkout/payment-links") {
      const id = (call.made = `sqorder${++made}`);
      asked.push(call);
      orders.set(id, { ...body.order, id });
      if (refusing) return reply(500, { errors: [{ detail: "Try later." }] });
      return reply(200, { payment_link: { id: `link${made}`, url: `https://square.example/u/${made}`, order_id: id } });
    }
    if (method === "DELETE" && path.startsWith("/v2/online-checkout/payment-links/")) {
      if (refusing) return reply(500, { errors: [{ detail: "Try later." }] });
      cancelled.push(path.split("/").pop());
      return reply(200, {});
    }
    const order = method === "GET" && path.startsWith("/v2/orders/") && orders.get(path.slice("/v2/orders/".length));
    return order ? reply(200, { order }) : reply(404, { errors: [{ detail: "Not found." }] });
  };

  return {
    asked,
    cancelled,
    answer,
    taken: () => [...taken.values()].map(({ asked, payment }) => ({ ...asked, ...payment })),
    refuse: (on) => void (refusing = on),
    cards: (trouble) => void (cards = { ...trouble }),
    keep: (order) => void orders.set(order.id, order)
  };
}

module.exports = { pretendSquare };

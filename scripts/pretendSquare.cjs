/**
 * Plays Square for the checks, as far as the shop uses it: takes a card, makes a pay link, cancels one, and shows an order.
 * It keeps what it was asked, so a check can look at what a customer would be charged.
 */
let made = 0; // goes on in the next shop, so no two payments of a run share a number

function pretendSquare() {
  const asked = [];
  const orders = new Map();
  const cancelled = [];
  let refusing = false;

  const reply = (status, body) => ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) });

  const answer = (method, path, body) => {
    const call = { path, body };
    if (method === "POST" && path === "/v2/payments") {
      const id = (call.made = `sqpay${++made}`);
      asked.push(call);
      return reply(200, { payment: { id, status: "COMPLETED", receipt_url: `https://squareup.example/receipt/${id}` } });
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

  return { asked, cancelled, answer, refuse: (on) => void (refusing = on), keep: (order) => void orders.set(order.id, order) };
}

module.exports = { pretendSquare };

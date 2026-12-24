import { cleanGiftNote, GIFT_FEE, giftLine } from "../src/lib/gift";
import { dollars } from "../src/lib/money";
import { isOrderNumber, newOrderNumber, type WebsiteOrder } from "../src/lib/orderNumber";
import { roundCurrency } from "../src/lib/orderPayments";
import { emailOnOrder } from "../src/lib/orderStatusEmail";
import { within } from "../src/lib/timeLimit";
import type { SoldBag } from "./bagCounts";
import { chargeCard, type SquareAccount } from "./squareCharge";

/**
 * Orders paid for on the website. Whatever is bought goes the same way: it is kept for the customer, their card is
 * charged what the page said, and the order is saved. The page gives each order its number, so however often it is
 * sent, it is charged once and written down once. Once the money is in, nothing the shop finds out can stop the order.
 */

type Db = FirebaseFirestore.Firestore;

/** A sentence that a customer can read as it is, with the status of the answer. */
export class ForCustomer extends Error {
  /** `full`: every preorder place is taken, and there is a waitlist. */
  constructor(sentence: string, readonly status: number, readonly full = false) {
    super(sentence);
  }
}

/**
 * Something a checkout looks up or writes down before the card is charged. When that fails, the customer reads the
 * reason that was meant for them, or else that nothing was charged.
 */
export async function beforeCharging<T>(step: Promise<T>): Promise<T> {
  try {
    return await step;
  } catch (err: any) {
    if (err instanceof ForCustomer) throw err;
    console.error("[Checkout] Stopped before the charge:", err?.message || err);
    throw new ForCustomer("Checkout isn’t available right now. Nothing was charged. Please try again in a moment.", 503);
  }
}

/** What the page is told when an order isn't placed. */
export interface Refusal {
  error: string;
  /** What became of the card. "unclear": nobody knows, and the page can send the order again with the same number. */
  card: "not charged" | "unclear";
  full?: boolean;
}

export const UNCLEAR = "We couldn’t confirm the payment with Square. Please message us before trying again, so you aren’t charged twice.";

/** An order that is stopped before Square is asked. One that was sent before may have been charged for then. */
export const stopped = (body: any, error: string): Refusal => (body?.again ? { error: UNCLEAR, card: "unclear" } : { error, card: "not charged" });

// ── What the customer typed ──────────────────────────────────────────

interface Typed {
  /** Who buys it and where it goes, as the order says it. */
  buyer: { customerName: string; customerEmail: string; [more: string]: any };
  /** What is still missing, in words for the customer. */
  problem: string;
}

const typed = (value: unknown, most: number) => String(value ?? "").trim().slice(0, most);
const emailProblem = (email: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "" : "Add your email so we can send your receipt.");

/** The customer of a custom order. The page doesn't ask where it goes. */
export function readCustomer(form: any): Typed {
  const buyer = { customerName: typed(form.customerName, 120), customerEmail: typed(form.customerEmail, 200) };
  return { buyer, problem: emailProblem(buyer.customerEmail) || (buyer.customerName ? "" : "Add your name so we know who the bag is for.") };
}

/** The customer of a bag that is shipped or collected. To collect one an email is enough, and `standIn` is their name. */
export function readDelivery(form: any, standIn: string): Typed {
  const isPickup = form.deliveryMethod === "pickup";
  const customerName = typed(form.customerName, 120);
  const customerEmail = typed(form.customerEmail, 200);
  const shippingAddress = typed(form.shippingAddress, 400);
  const giftNote = cleanGiftNote(form.giftNote);
  const isGift = Boolean(form.isGift || giftNote);
  const deliveryProblem = isPickup ? "" : !customerName ? "Add the name we should put on the parcel." : !shippingAddress ? "Add the address we should ship to." : "";
  return {
    problem: emailProblem(customerEmail) || deliveryProblem,
    buyer: {
      customerName: customerName || standIn,
      customerEmail,
      customerPhone: typed(form.customerPhone, 40),
      deliveryMethod: isPickup ? "pickup" : "shipping",
      shippingFee: 0,
      shippingAddress: isPickup ? "Dallas Studio Pickup (75219)" : shippingAddress,
      isGift,
      giftNote,
      giftFee: isGift ? GIFT_FEE : 0
    }
  };
}

/** The bag the page means. What can't be a record's name is a bag that isn't there: the database would fail on it. */
export const bagIdOn = (form: any): string => (/^[^/]{1,200}$/.test(String(form?.bagId ?? "")) ? String(form.bagId) : "none");

// ── What is bought ───────────────────────────────────────────────────

/** One order: who buys it, and how what they buy is kept, priced and taken. */
export interface Sale extends Typed {
  /** Keeps it for this order and says what it costs. Asked twice, it does the same. Throws why it can't be bought. */
  keep(): Promise<Offer>;
  /** Lets go of what was kept. */
  letGo?(): Promise<unknown>;
  /** Looks at it in the step that saves the order, before anything is written. `take` takes it off the shelf. */
  lock?(transaction: FirebaseFirestore.Transaction): Promise<{ missing: string[]; take(nowIso: string): SoldBag[] }>;
  /** What Square knows the payment by, when that isn't the order's number. */
  reference?: string;
}

interface Offer {
  /** What the order says of it. */
  order: Record<string, any>;
  total: number;
  /** What is paid now. */
  due: number;
  /** What the payment is called in Square. */
  note: string;
}

/** Reads what the page sent as a sale. `id` is the order's number. */
export type ReadSale = (form: any, id: string, db: Db) => Sale;

interface Shop {
  db: Db;
  square: SquareAccount;
  /** Asks the studio to look into a payment nobody knows about, or to write down an order that couldn't be saved. */
  tell(about: "unclear" | "unsaved", order: any): Promise<unknown> | void;
  send?: typeof fetch;
}

export type Placed =
  /** `saved` is false for a paid order that the shop's records didn't take. */
  | { ok: true; order: any; sold: SoldBag[]; isNew: boolean; saved: boolean }
  | { ok: false; status: number; answer: Refusal };

const NOT_THEIRS = "This order couldn’t be placed. Refresh the page and try again. Nothing was charged.";
export const NOTHING_TO_PAY = "This code takes off the whole price, so there’s nothing to pay here. Message us and we’ll set your order up.";
/** The note on a paid order whose bag went to someone else meanwhile. */
export const SOLD_MEANWHILE = "Check this order: the bag was sold or changed while the payment went through. Look in Orders to see if someone else bought the same bag.";

/** Places one order. `body.again`: it was sent before, and its card may have been charged. */
export async function placeOrder(kind: WebsiteOrder, body: any, readSale: ReadSale, { db, square, tell, send }: Shop): Promise<Placed> {
  const refuse = (status: number, answer: Refusal): Placed => ({ ok: false, status, answer });
  // The custom order page sends what was chosen apart from the card
  const form = body.commissionOrder ?? body;
  const id: string = [body.orderId, form.id].find((sent) => isOrderNumber(kind, sent)) ?? newOrderNumber(kind);
  const { buyer, problem, keep, letGo, lock, reference = id } = readSale(form, id, db);
  const missing = problem || (body.sourceId ? "" : "The card details are missing. Refresh the page and try again.");
  // Sent like this before, it was refused then as well
  if (missing) return refuse(400, { error: missing, card: "not charged" });

  const ref = db.collection("orders").doc(id);
  let keeping: Promise<Offer> | undefined;
  let offer: Offer | undefined;

  /** The order, when it is there already. */
  const find = async (): Promise<Placed | null> => {
    const order = (await ref.get()).data();
    if (!order) return null;
    if (emailOnOrder(order).toLowerCase() !== buyer.customerEmail.toLowerCase()) return refuse(409, stopped(body, NOT_THEIRS));
    return { ok: true, order, sold: [], isNew: false, saved: true };
  };
  /** What the order says before it is paid, as far as that is known. */
  const unpaid = () => ({
    id,
    orderId: id,
    ...buyer,
    ...offer?.order,
    notes: [offer?.order.notes, buyer.isGift && giftLine(buyer.giftNote)].filter(Boolean).join("\n"),
    total: offer?.total,
    totalPrice: offer?.total,
    amountPaid: offer?.due
  });
  /** Lets go of what is kept, also when keeping it is still under way. */
  const free = async () => {
    const freed = keeping?.catch(() => undefined).then(() => letGo?.());
    if (freed) await within(3_000, freed).catch((err) => console.warn(`[Checkout] What was kept for ${id} wasn't let go:`, err?.message || err));
  };
  const stop = async ({ status, message, full }: ForCustomer, card: Refusal["card"]): Promise<Placed> => {
    // When it was sent twice at the same moment, the other one may have bought the bag by now
    const there = keeping && (await within(3_000, find()).catch(() => null));
    if (!there && card === "unclear") {
      // What they buy stays theirs while nobody knows
      await tell("unclear", unpaid());
      return refuse(status, { error: UNCLEAR, card });
    }
    await free();
    return there || refuse(status, { error: message, card, ...(full ? { full } : {}) });
  };

  try {
    const there = await beforeCharging(within(10_000, find()));
    if (there) return there;
    keeping = keep();
    offer = await beforeCharging(within(10_000, keeping));
    if (offer.due <= 0) throw new ForCustomer(NOTHING_TO_PAY, 409);
    // Nobody pays another amount than the button said, such as when a price changed while the page was open
    if (body.amount != null && !(Math.abs(Number(body.amount) - offer.due) < 0.005)) {
      throw new ForCustomer(`The price has changed: ${dollars(offer.due)} is due today, not ${dollars(body.amount)}. Refresh the page and try again. Nothing was charged.`, 409);
    }
  } catch (err: any) {
    return stop(err, body.again ? "unclear" : "not charged");
  }

  const { total, due, note } = offer;
  const answer = await chargeCard(square, { orderId: reference, sourceId: String(body.sourceId), amount: due, email: buyer.customerEmail, note }, { send });
  if (answer.card === "unclear") return stop(new ForCustomer(UNCLEAR, 502), "unclear");
  if (answer.card === "not charged") {
    if (!answer.setUp) return stop(new ForCustomer(answer.reason, 400), "not charged");
    console.error(`[Checkout] ${id}: ${answer.reason}`);
    return stop(new ForCustomer("Card payments aren’t working right now. Nothing was charged. Message us and we’ll help.", 503), "not charged");
  }

  const { paymentId, receiptUrl } = answer;
  const nowIso = new Date().toISOString();
  const balanceDue = roundCurrency(total - due);
  const isPaid = balanceDue <= 0;
  const order = {
    ...unpaid(),
    balanceDue,
    paymentStatus: isPaid ? "paid_in_full" : "deposit_paid",
    status: isPaid ? "Paid In Full" : "Deposit Paid",
    payments: [{ id: `pay_${paymentId}`, amount: due, date: nowIso, method: "square", squarePaymentId: paymentId, type: isPaid ? "other" : "deposit" }],
    paymentId,
    receiptUrl,
    tenderType: "SQUARE_CARD",
    createdAt: nowIso,
    updatedAt: nowIso
  };
  /** The order and the bag it takes in one step: both are saved, or neither. An order that is there stays as it is. */
  const save = () =>
    db.runTransaction(async (transaction) => {
      const there = await transaction.get(ref);
      if (there.exists) return { order: there.data(), sold: [], isNew: false };
      const bag = await lock?.(transaction);
      const whole = bag?.missing.length ? { ...order, notes: [order.notes, SOLD_MEANWHILE].filter(Boolean).join("\n") } : order;
      transaction.set(ref, whole);
      return { order: whole, sold: bag?.take(nowIso) ?? [], isNew: true };
    });
  try {
    const written = await within(15_000, save()).catch(() => within(15_000, save()));
    // It was sent twice, and this one kept the bag once more after the other had bought it
    if (!written.isNew) await free();
    return { ok: true, ...written, saved: true };
  } catch (err: any) {
    // The studio gets it by email. Should that fail as well, this line holds all there is of it.
    console.error(`[Checkout] A paid order wasn't saved: ${JSON.stringify(order)}`, err?.message || err);
    await tell("unsaved", order);
    return { ok: true, order, sold: [], isNew: true, saved: false };
  }
}

import { orderMaterial } from "../src/lib/saleMaterial";
import { isSaleId, listInWords, newSaleId } from "../src/lib/registerSale";
import { SQUARE_NOTE } from "../src/lib/squareNotes";
import { customerEmailOnFile } from "../src/lib/orderStatusEmail";
import { lockBagsForSale, registerBagProblem, type SoldBag } from "./bagCounts";
import { leatherRegisterProblem, lockLeatherForSale } from "./leatherSales";
import { chargeCard, type SquareAccount } from "./squareCharge";
import { within } from "../src/lib/timeLimit";

/**
 * A sale rung up at the register. The register gives each sale its number, so however often it is sent, it is charged
 * once and written down once. From the moment the money is in, nothing stops it from being saved.
 */

type Db = FirebaseFirestore.Firestore;

/** What the register reads when a sale isn't saved. */
interface Refusal {
  error: string;
  /** What became of the card that was typed. It isn't there for a sale that was paid elsewhere. */
  card?: "charged" | "not charged" | "unclear";
  /** The payment, once the card is charged. */
  paymentId?: string;
  receiptUrl?: string;
}

export type RegisterResult =
  | { ok: true; order: any; sold: SoldBag[]; isNew: boolean; check?: string }
  | { ok: false; status: number; answer: Refusal };

const NO_RECORDS = "The shop's records couldn't be reached.";
/** How a note starts that asks the studio to look into a sale. */
const CHECK = "Check this sale:";
/** The note on a sale of more than the studio's list had. */
export const notEnoughLeft = (missing: string[]): string =>
  `${CHECK} your list didn't have enough of ${listInWords(missing)} left. Look in Orders to see if someone else bought the same bag.`;
const A_MONTH = 30 * 24 * 60 * 60 * 1000;

function saleRecord(body: any) {
  const { saleId, cart, amount, tenderType, marketId, marketName, customerName, customerEmail, sourceId, origin, paymentId, receiptUrl, soldMsAgo } = body;
  const now = Date.now();
  const id = isSaleId(saleId) ? saleId : newSaleId(now);
  // A sale that is saved later keeps the time it was made. The register says how long ago that was, as its clock may be wrong.
  const soldAt = typeof soldMsAgo === "number" && soldMsAgo > 0 && soldMsAgo <= A_MONTH ? now - soldMsAgo : now;
  const market = marketId && marketId !== "studio-in-person" ? String(marketId) : null;
  const soldFrom = origin || (market ? "Market_POS" : "Studio_In_Person");
  const material = orderMaterial({ items: cart });
  return {
    id,
    orderId: id,
    items: cart.map(({ item, quantity }: any) => ({
      id: item.id,
      name: item.name,
      quantity,
      price: item.retailPrice || item.price || 0,
      ...(item.material === "leather" ? { material: "leather" } : {})
    })),
    ...(material === "crochet" ? {} : { material }),
    totalAmount: Number(amount),
    status: "Paid & Complete",
    origin: soldFrom,
    tenderType: sourceId ? "SQUARE_CARD" : tenderType || "CASH",
    paymentId: paymentId || undefined,
    receiptUrl: receiptUrl || undefined,
    marketId: market,
    marketName: marketName || (soldFrom === "Studio_In_Person" ? "Dallas Atelier Studio (In-Person)" : null),
    customerName: customerName || "Walk-up Customer",
    customerEmail: customerEmail || "",
    createdAt: new Date(soldAt).toISOString(),
    updatedAt: new Date(now).toISOString()
  };
}

/** The sale, its bags and its market's totals in one step: all of it is saved, or nothing. One that is there stays as it is. */
function saveSale(db: Db, sale: any, cart: any[]): Promise<{ order: any; sold: SoldBag[]; isNew: boolean }> {
  const ref = db.collection("orders").doc(sale.id);
  return db.runTransaction(async (transaction) => {
    const there = await transaction.get(ref);
    if (there.exists) return { order: there.data(), sold: [], isNew: false };
    const crochet = await lockBagsForSale(db, transaction, cart);
    const leather = await lockLeatherForSale(db, transaction, cart);
    const marketRef = sale.marketId ? db.collection("markets").doc(sale.marketId) : null;
    const market = marketRef && (await transaction.get(marketRef)).data();

    const missing = [...crochet.missing, ...leather.missing];
    const order = missing.length
      ? { ...sale, notes: notEnoughLeft(missing) }
      : sale;
    transaction.set(ref, order);
    const sold = [...crochet.take(sale.updatedAt), ...leather.take(sale.id, sale.updatedAt)];
    if (marketRef && market) {
      transaction.update(marketRef, {
        bagsSold: Number(market.bagsSold || 0) + cart.reduce((sum, line) => sum + (Number(line.quantity) || 1), 0),
        grossRevenue: Number(market.grossRevenue || 0) + sale.totalAmount,
        updatedAt: sale.updatedAt
      });
    }
    return { order, sold, isNew: true };
  });
}

const refused = (status: number, answer: Refusal): RegisterResult => ({ ok: false, status, answer });

/**
 * Charges the card when one was typed, and saves the sale. `square` answers null while card payments aren't set up.
 * `again`: this sale was sent before, and its card may have been charged.
 */
export async function ringUp(body: any, db: Db, square: () => Promise<SquareAccount | null>): Promise<RegisterResult> {
  const cart: any[] = (Array.isArray(body.cart) ? body.cart : []).filter((line: any) => line?.item);
  if (!cart.length) return refused(400, { card: "not charged", error: "There is nothing in this sale." });
  const sale = saleRecord({ ...body, cart });

  if (body.sourceId) {
    const card = body.again ? "unclear" : "not charged";
    try {
      const { there, problem } = await within(10_000, beforeCharging(db, sale.id, cart, body.again));
      if (there) return saved({ order: there, sold: [], isNew: false });
      if (problem) return refused(409, { card, error: problem });
    } catch (err: any) {
      console.error("[Register] The records couldn't be read before a card was charged:", err?.message || err);
      return refused(503, { card, error: NO_RECORDS });
    }
    const account = await square();
    if (!account) return refused(503, { card, error: "Card payments aren't set up on the site." });
    const answer = await chargeCard(account, {
      orderId: sale.id,
      sourceId: String(body.sourceId),
      amount: sale.totalAmount,
      email: customerEmailOnFile(sale),
      note: `${SQUARE_NOTE.typedCard} ${body.customerName || "Walk-up Patron"}`
    });
    if (answer.card === "unclear") return refused(502, { card: "unclear", error: "Square didn't answer." });
    if (answer.card === "not charged") return refused(400, { card: "not charged", error: answer.reason });
    Object.assign(sale, { paymentId: answer.paymentId, receiptUrl: answer.receiptUrl || undefined });
  }

  try {
    return saved(await within(15_000, saveSale(db, sale, cart)));
  } catch (err: any) {
    console.error(`[Register] A paid sale wasn't saved (${sale.id}):`, err?.message || err);
    const { paymentId, receiptUrl } = sale;
    return refused(500, { ...(body.sourceId ? { card: "charged", paymentId, receiptUrl } : {}), error: NO_RECORDS });
  }
}

/** The sale, when it is there already, or what is wrong with its bags. */
async function beforeCharging(db: Db, id: string, cart: any[], again: boolean): Promise<{ there?: any; problem?: string }> {
  const there = (await db.collection("orders").doc(id).get()).data();
  // Once the card may have been charged, the sale stands, whatever has become of the bags.
  if (there || again) return { there };
  return { problem: (await leatherRegisterProblem(db, cart)) || (await registerBagProblem(db, cart)) };
}

/** The register shows the note about the bags again when it asks again. */
function saved(sale: { order: any; sold: SoldBag[]; isNew: boolean }): RegisterResult {
  const notes = String(sale.order.notes || "");
  return { ok: true, ...sale, ...(notes.startsWith(CHECK) ? { check: notes } : {}) };
}

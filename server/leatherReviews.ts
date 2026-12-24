import crypto from "crypto";
import { leatherBagName, retouchedPhoto, type LeatherReviewAsk } from "../src/lib/leatherPieces";
import { customerRealName } from "../src/lib/customerName";
import { orderEmail } from "../src/lib/reviewReminders";
import { readReviewRequest } from "../src/lib/reviewRequests";
import { LEATHER_COLLECTION } from "./leatherSales";

/**
 * Asking the buyer of a sold leather bag for a review.
 *
 * A bag sold on the site or at the register has an order, and its review belongs to that order. A bag the
 * studio marked sold by hand has none, so who bought it is kept here. These are not orders: they never
 * show among the sales or in the books.
 */

export const HAND_SALES_COLLECTION = "leatherHandSales";
const HAND_SALE_PREFIX = "handsale_";

type Db = FirebaseFirestore.Firestore;

export interface HandSale {
  /** Hard to guess, because knowing it is enough to leave the review. */
  id: string;
  bagId: string;
  bagName: string;
  bagPhoto: string;
  material: "leather";
  customerName: string;
  customerEmail: string;
  /** So the review page treats it like any order the customer already has. */
  status: "Delivered";
  createdAt: string;
  reviewRequestDispatchedAt?: string;
}

export const isHandSaleId = (id: string) => new RegExp(`^${HAND_SALE_PREFIX}[a-f0-9]{24}$`).test(id);

export class HandSaleRefused extends Error {}

/** Notes who bought a bag that was marked sold by hand. Asking again corrects the same note, so its link stays the same. */
export function saveHandSale(db: Db, bagId: string, buyer: { name: string; email: string }): Promise<HandSale> {
  return db.runTransaction(async (transaction) => {
    const bagRef = db.collection(LEATHER_COLLECTION).doc(bagId);
    const bag: any = (await transaction.get(bagRef)).data();
    if (bag?.status !== "sold-out") throw new HandSaleRefused("This bag isn’t marked sold any more. Refresh the page.");
    const before = bag.handSaleId ? (await transaction.get(db.collection(HAND_SALES_COLLECTION).doc(bag.handSaleId))).data() : null;
    const photo = retouchedPhoto(String(bag.photos?.[0] || ""));
    const sale: HandSale = {
      createdAt: new Date().toISOString(),
      ...before,
      id: before?.id || `${HAND_SALE_PREFIX}${crypto.randomBytes(12).toString("hex")}`,
      bagId,
      bagName: leatherBagName(bag),
      bagPhoto: photo.startsWith("/") ? `https://hookandchain.co${photo}` : photo,
      material: "leather",
      customerName: buyer.name,
      customerEmail: buyer.email,
      status: "Delivered"
    };
    transaction.set(db.collection(HAND_SALES_COLLECTION).doc(sale.id), sale);
    transaction.update(bagRef, { handSaleId: sale.id });
    return sale;
  });
}

/** What the admin shows on a sold bag: who bought it, and whether they were asked. `sale` is its order or its hand sale. */
export function reviewAskOf(sale: any, reviewedIds: Set<string>): LeatherReviewAsk {
  if (!sale) return { customerName: "", customerEmail: "", hasOrder: false, arrived: true, state: "not-asked", askedAt: "" };
  const { asked, askedAt, reviewed, arrived } = readReviewRequest(sale, reviewedIds);
  return {
    customerName: customerRealName(sale),
    customerEmail: orderEmail(sale),
    hasOrder: !isHandSaleId(String(sale.id || "")),
    arrived,
    state: reviewed ? "reviewed" : asked ? "asked" : "not-asked",
    askedAt: askedAt?.toISOString() || ""
  };
}

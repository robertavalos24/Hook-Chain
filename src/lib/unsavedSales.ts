/**
 * Paid sales that the shop's records don't have yet. They stay on this device and are sent again until the shop has
 * them (see useUnsavedSales.ts). A sale keeps its number, so however often it arrives, it is saved once.
 */
import { dollars } from "./money";
import {
  asPendingSale,
  bagStock,
  isRecentSale,
  listInWords,
  paidMessage,
  saleCountLabel,
  soldLines,
  type LastSale,
  type PendingSale,
  type SaleBag
} from "./registerSale";
import type { SaveReply } from "./studioSave";

export const UNSAVED_SALES_KEY = "hc_unsaved_sales";

export interface PaidSale extends PendingSale {
  /** The payment of a typed card. */
  paymentId?: string;
  receiptUrl?: string;
}

export function readUnsavedSales(raw: string | null): PaidSale[] {
  try {
    const list = JSON.parse(raw || "[]");
    return Array.isArray(list) ? list.flatMap((sale) => asPendingSale(sale) || []) : [];
  } catch (_) {
    return [];
  }
}

export const withoutSale = (list: PaidSale[], saleId: string) => list.filter((sale) => sale.saleId !== saleId);

export const keepSale = (list: PaidSale[], sale: PaidSale) =>
  list.some((kept) => kept.saleId === sale.saleId) ? list.map((kept) => (kept.saleId === sale.saleId ? sale : kept)) : [...list, sale];

/**
 * Keeps the sales on this device and sends them until the shop has them. `device` is where they are kept, `post` sends
 * one, and `heard` is told when the list changes and what came of each sale that was sent.
 */
export function unsavedSalesQueue(
  device: { read: () => string | null; write: (raw: string) => void },
  post: (sale: PaidSale) => Promise<SaveReply>,
  heard: { changed: (list: PaidSale[]) => void; sent: (sale: PaidSale, reply: SaveReply) => void }
) {
  const underway = new Map<string, Promise<void>>();
  let round: Promise<void> | null = null;

  const list = () => readUnsavedSales(device.read());
  // It starts from what is kept there now, because another open tab may have changed it.
  const change = (edit: (sales: PaidSale[]) => PaidSale[]) => {
    const next = edit(list());
    device.write(JSON.stringify(next));
    heard.changed(next);
  };

  const send = (sale: PaidSale): Promise<void> => {
    const already = underway.get(sale.saleId);
    if (already) return already;
    const job = post(sale).then((reply) => {
      underway.delete(sale.saleId);
      if (reply.ok) change((sales) => withoutSale(sales, sale.saleId));
      heard.sent(sale, reply);
    });
    underway.set(sale.saleId, job);
    return job;
  };

  const sendEach = async () => {
    for (const sale of list()) await send(sale);
  };

  return {
    keep: (sale: PaidSale) => change((sales) => keepSale(sales, sale)),
    remove: (saleId: string) => change((sales) => withoutSale(sales, saleId)),
    send,
    /** All of them, one after the other. Asked again meanwhile, it stays at one round. */
    sendAll: () => (round = round || sendEach().finally(() => (round = null)))
  };
}

/** What the shop is sent of a sale. How long ago it was made goes by this device's own clock, right or wrong. */
export function saleRequest({ cartTotal, startedAt, ...sale }: PaidSale, now: number) {
  return { ...sale, amount: cartTotal, soldMsAgo: Math.max(0, now - startedAt) };
}

/** What became of a typed card. Without a clear word about it, nobody knows. `again`: it was sent once before. */
export function cardOutcome(reply: SaveReply, again: boolean): "saved" | "charged" | "not charged" | "unclear" {
  if (reply.ok) return "saved";
  const card = reply.body?.card;
  if (card === "charged" || card === "not charged") return card;
  // The studio is locked: the sale didn't get as far as the card. The time before, it may have.
  return reply.status === 401 && !again ? "not charged" : "unclear";
}

/** A time such as "Dec 22, 2:14 PM". */
export const saleTime = (at: number) => new Date(at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** What the register asks while nobody knows whether a sale was paid. */
export function paymentQuestion(sale: PendingSale, now: number, canTryAgain: boolean): { title: string; text: string; yes: string } {
  const what = `${dollars(sale.cartTotal)} for ${saleCountLabel(sale.cart)}`;
  const isRecent = isRecentSale(sale, now);
  const when = isRecent ? "" : ` on ${saleTime(sale.startedAt)}`;
  if (sale.tenderType === "SQUARE_CARD") {
    return {
      title: "Was the card charged?",
      text: canTryAgain
        ? `The answer about the ${dollars(sale.cartTotal)} got lost. Try again: the card is never charged twice. Or look for it in the Square app, under Transactions.`
        : `${what} was being charged${when}${when && ","} when this page closed. Look for it in the Square app, under Transactions.`,
      yes: "Yes, it was charged"
    };
  }
  return {
    title: "Did the payment go through?",
    text: `${what} went to the Square app${when}. ${isRecent ? "Answer once the customer has paid." : "Look for it there, under Transactions."}`,
    yes: "Yes, it was paid"
  };
}

export function whyNotSavedYet(status: number): string {
  if (status === 0) return "The shop couldn't be reached. Check your connection.";
  return status === 401 ? "The studio has locked itself." : "The shop's records couldn't be reached.";
}

export const whatSavesIt = (status: number) =>
  status === 401 ? "Enter your PIN, and the studio tries again." : "Leave the studio open: it keeps trying by itself.";

export const unsavedCountLabel = (count: number) => (count === 1 ? "1 paid sale isn't saved yet." : `${count} paid sales aren't saved yet.`);

/** The bags of a sale: "Chelsea in Navy and 2x Sam Clutch in Rust". */
export const saleBags = (sale: PendingSale) => listInWords(sale.cart.map(({ item, quantity }) => (quantity > 1 ? `${quantity}x ${item.name}` : item.name)));

/** A sale the shop has now, as the "Paid" screen shows it. It is also the note for another open tab. */
export const finishedSale = (sale: PaidSale, answer: any, at: number): LastSale => ({
  at,
  total: sale.cartTotal,
  message: paidMessage(soldLines(sale.cart, answer.decrementedItems || [])),
  saleId: sale.saleId,
  check: answer.check || ""
});

/** Said when a kept sale got through. `check` is the shop's own sentence when something about its bags was odd. */
export const savedNowMessage = (sale: PaidSale, answer: any) =>
  [`The sale of ${dollars(sale.cartTotal)} is saved now.`, answer?.check].filter(Boolean).join(" ");

/** The bags without the ones in these sales. The shop's own list still has them. */
export function bagsLessUnsaved<T extends SaleBag>(bags: T[], sales: PaidSale[]): T[] {
  if (!sales.length) return bags;
  const sold = new Map<string, number>();
  for (const { item, quantity } of sales.flatMap((sale) => sale.cart)) sold.set(String(item.id), (sold.get(String(item.id)) || 0) + quantity);
  return bags.map((bag) => {
    const gone = !bag.isCustom && sold.get(String(bag.id));
    if (!gone) return bag;
    const stock = Math.max(0, bagStock(bag) - gone);
    return { ...bag, stock, Current_Stock: stock };
  });
}

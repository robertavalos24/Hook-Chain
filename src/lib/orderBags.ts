/**
 * Which bags an order took from the ones ready to sell, and what putting them back saves.
 * Shared by the box that deletes an order and the server, so both speak of the same bags.
 */
import { isOrderFinished } from "./orderStatus";
import { isHeldOwing } from "./heldBags";
import { countMessage, fieldsAfterReturn, readyCount } from "./readyMadeStock";
import { orderLines } from "./saleMaterial";

export interface TakenBag {
  id: string;
  name: string;
  quantity: number;
  leather: boolean;
  /** It was given away: putting it back takes the donation off the bag too. */
  donated?: boolean;
}

/** A bag that is back, as the server saved it. */
export interface ReturnedBag {
  id: string;
  name: string;
  /** How many came back, and how many are ready to sell now. */
  quantity: number;
  count: number;
  leather: boolean;
  /** What was saved on the bag, for the page and the server's own copy. */
  fields: Record<string, unknown>;
}

const isDonationOrder = (order: any): boolean => /donat/i.test(`${order.orderType} ${order.status}`);

/** How many a donation took off the ones ready to sell. One that was only written down took none. */
export const donatedQuantity = (entry: any): number => Number(entry.takenFromStock ?? entry.quantity ?? 1) || 0;

/** `entries` are the books: they say how many a donation took. */
export function bagsTaken(order: any, entries: any[] = []): TakenBag[] {
  // A leather preorder is made for its customer, and a held bag isn't sold until the rest is paid.
  if (!order || order.preorder === true || isHeldOwing(order)) return [];

  if (isDonationOrder(order)) {
    // "Undo donation" on the bag puts them back and removes the entry, so without one there are none left to put back.
    const entry = entries.find((e) => e?.id && String(e.id) === String(order.bookkeepingId));
    const id = String(entry?.selectedBagId || entry?.itemId || entry?.bagId || "");
    const quantity = entry ? donatedQuantity(entry) : 0;
    return id && quantity > 0 ? [{ id, name: String(entry.itemName || ""), quantity, leather: false, donated: true }] : [];
  }

  // A pay link takes nothing when it is made. Its leather bags are marked sold once it's paid; the crochet
  // ones are marked sold out by hand.
  const payLink = order.origin === "Remote_Invoice";
  const paid = Number(order.amountPaid) > 0;
  const lines = orderLines(order).filter(
    (line) => line.id && !line.id.startsWith("custom_") && (!payLink || (line.leather && paid))
  );

  const own = String(order.bagId || order.materialId || "");
  const all = lines.length || !own
    ? lines
    : [{ id: own, name: String(order.bagName || ""), quantity: 1, leather: order.material === "leather" }];

  const taken = new Map<string, TakenBag>();
  for (const { id, name, quantity, leather } of all) {
    taken.set(id, { id, name, quantity: quantity + (taken.get(id)?.quantity ?? 0), leather });
  }
  return [...taken.values()];
}

/** What putting a bag back saves on it, or null when there is nothing to put back. */
export function fieldsToPutBack(taken: TakenBag, bag: any, orderId: string): Record<string, unknown> | null {
  if (!bag) return null;
  if (taken.donated) {
    return {
      ...fieldsAfterReturn(bag, taken.quantity, { donationUndone: true }),
      donatedAt: null,
      donatedTo: null,
      donationEvent: null,
      taxWriteOff: false,
      writeOffAmount: null
    };
  }
  if (!taken.leather) return { ...fieldsAfterReturn(bag, taken.quantity), reservedBy: null, reservedAt: null };
  // There is one of each leather bag, and it remembers the order that sold it. Any other order, or a bag
  // marked sold out by hand, has no say in it.
  const soldByThisOrder = bag.status === "sold-out" && bag.soldOrderId === orderId;
  return soldByThisOrder ? { status: "available", soldOrderId: null, soldAt: null } : null;
}

/** The offer to put an order's bags back, in the box that deletes it. */
export interface PutBackOffer {
  lines: TakenBag[];
  /** On while the bag is still in the studio, off once the customer has it. */
  ticked: boolean;
  label: string;
  hint: string;
}

/** Null when the order took no bag, or its bag is no longer on the list. */
export function putBackOffer(order: any, bags: any[], entries: any[] = []): PutBackOffer | null {
  const lines: TakenBag[] = [];
  const effects: string[] = [];
  let onSale = false;
  for (const line of bagsTaken(order, entries)) {
    if (line.leather) {
      effects.push(`"${line.name}" is marked available again.`);
      onSale = true;
      lines.push(line);
      continue;
    }
    const bag = bags.find((b) => String(b?.id) === line.id);
    const after = fieldsToPutBack(line, bag, "");
    if (!after) continue;
    const stays = after.status === "Draft" ? "hidden from the shop" : after.status === "Donated" ? "marked as donated" : "";
    effects.push(`"${bag.name}" goes from ${readyCount(bag)} to ${after.stock} ready to sell${stays ? `, and stays ${stays}` : ""}.`);
    onSale ||= !stays;
    lines.push({ ...line, name: bag.name });
  }
  if (!lines.length) return null;

  const one = lines.length === 1 && lines[0].quantity === 1;
  return {
    lines,
    ticked: !isOrderFinished(order.status) && !isDonationOrder(order) && !/shipped/i.test(String(order.status)),
    label: `Put the ${one ? "bag" : "bags"} back${onSale ? " on sale" : ""}`,
    hint: `Tick this only if you still have ${one ? "it" : "them"}. ${effects.join(" ")}`
  };
}

/** What the page says about the bags once the order is gone. Not `ok` when one that was asked for didn't come back. */
export function putBackResult(asked: TakenBag[], returned: ReturnedBag[]): { ok: boolean; text: string } {
  const missing = asked.filter((line) => !returned.some((bag) => bag.id === line.id));
  const sentences = [
    ...returned.map(({ name, quantity, count, leather, fields }) =>
      leather
        ? `"${name}" is available again.`
        : countMessage(name, { before: count - quantity, count, hidden: fields.status === "Draft", donated: fields.status === "Donated" })
    ),
    ...missing.map(({ name, leather }) =>
      leather
        ? `"${name}" may still show as sold. Check it under Leather bags.`
        : `The "Ready to sell" count of "${name}" may not have changed. Check it under Ready-made bags.`
    )
  ];
  return { ok: missing.length === 0, text: sentences.join(" ") };
}

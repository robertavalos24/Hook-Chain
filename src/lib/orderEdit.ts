/**
 * What "Edit order" and "Order details" open with, and what they save. A register sale has no bag
 * name, colour or delivery of its own, so nothing is made up for it: only what was changed is saved.
 */
import { customerRealName } from './customerName';
import { isPickupOrder } from './orderPayments';
import { bagColour, bagNameFrom, hasMadeUpBag } from './saleMaterial';
import { doneAtTheCounter, howSold, orderDelivery, soldInPerson } from './salePlace';

export type DeliveryChoice = 'shipping' | 'pickup' | '';

export interface OrderEditStart {
  customerName: string;
  delivery: DeliveryChoice;
  address: string;
  bag: string;
  yarn: string;
  premiumYarn: boolean;
}

const STUDIO_ADDRESS = /^dallas studio\b/i;

export function orderEditStart(order: any): OrderEditStart {
  const breakdown = order?.itemizedBreakdown;
  const delivery = orderDelivery(order);
  const address = String(order?.shippingAddress || '').trim();
  const yarn = bagColour(order) || String(breakdown?.yarnColorName || '').trim();
  return {
    customerName: customerRealName(order),
    delivery: delivery === 'in-person' ? '' : delivery,
    // An order for pickup holds the studio's own address.
    address: STUDIO_ADDRESS.test(address) || isPickupOrder({ shippingAddress: address }) ? '' : address,
    bag: bagNameFrom(order, ['recipeName', 'bagName', 'model', 'baseModel'], String(breakdown?.styleName || '').trim()),
    yarn,
    premiumYarn: Boolean(order?.isPremiumYarn || breakdown?.isPremiumYarn || /^premium\s/i.test(yarn))
  };
}

/** The delivery box. A sale nobody was asked about starts with an answer of its own, so shipping is never assumed. */
export function deliveryChoices(order: any, words: { shipping: string; pickup: string }): Array<{ value: DeliveryChoice; label: string }> {
  const usual: Array<{ value: DeliveryChoice; label: string }> = [
    { value: 'shipping', label: words.shipping },
    { value: 'pickup', label: words.pickup }
  ];
  if (!howSold(order)) return usual;
  return [{ value: '', label: doneAtTheCounter(order) ? 'Customer took it home' : 'Not chosen yet' }, ...usual];
}

/** Where the bag goes. An order for pickup holds the studio's own address, as the website saves it, unless the customer's is on file. */
export function deliveryToSave(delivery: DeliveryChoice, address: string): { deliveryMethod: DeliveryChoice; shippingAddress: string } {
  const typed = address.trim();
  const to: Record<DeliveryChoice, string> = { shipping: typed, pickup: typed || 'Dallas Studio Pickup (75219)', '': '' };
  return { deliveryMethod: delivery, shippingAddress: to[delivery] };
}

/** "premium Beige yarn" when the premium box is ticked, the colour alone when it isn't. */
export function yarnInWords(typed: string, premium: boolean): string {
  const text = typed.trim();
  const wasPremium = /^premium\s/i.test(text);
  if (!premium && !wasPremium) return text;
  const colour = text.replace(/^premium\s+/i, '').replace(/(^|\s+)yarn$/i, '').trim();
  return premium ? ['premium', colour, 'yarn'].filter(Boolean).join(' ') : colour;
}

/** What an earlier version of "Edit order" made up is taken off again with the next save. */
const withoutMadeUp = (order: any): Record<string, string> =>
  hasMadeUpBag(order) ? { recipeName: '', bagName: '', yarnColorName: '', selectedColor: '' } : {};

/** The colour, if it was changed. `premiumYarn` is the box for premium yarn, in the pop-up that has one. */
export function colourToSave(order: any, typed: string, premiumYarn?: boolean): Record<string, string> {
  const start = orderEditStart(order);
  const changed = typed.trim() !== start.yarn || (premiumYarn ?? start.premiumYarn) !== start.premiumYarn;
  const yarn = premiumYarn === undefined ? typed.trim() : yarnInWords(typed, premiumYarn);
  return { ...withoutMadeUp(order), ...(changed ? { yarnColorName: yarn, selectedColor: yarn } : {}) };
}

/** The bag's name and colour, if they were changed. A bag can't be left without a name. */
export function bagToSave(order: any, edited: Pick<OrderEditStart, 'bag' | 'yarn' | 'premiumYarn'>): Record<string, string> {
  const bag = edited.bag.trim();
  return {
    ...colourToSave(order, edited.yarn, edited.premiumYarn),
    ...(bag && bag !== orderEditStart(order).bag ? { recipeName: bag, bagName: bag } : {})
  };
}

/** The customer's name, if it was changed. Null when it was emptied on an order that has to reach somebody. */
export function nameToSave(order: any, typed: string): { customerName?: string } | null {
  const name = typed.trim();
  const before = customerRealName(order);
  if (name === before) return {};
  if (!name && !soldInPerson(order)) return null;
  return { customerName: name };
}

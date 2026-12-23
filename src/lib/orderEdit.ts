/**
 * What "Edit order" and "Order details" open with, and what they save. A register sale has no bag
 * name, colour or delivery of its own, so nothing is made up for it: only what was changed is saved.
 */
import { customerRealName } from './customerName';
import { isPickupOrder, normalizeOrderPayments, normalizeShippingCarrier, roundCurrency } from './orderPayments';
import { statusAfterDetailsSave } from './orderRows';
import { emailOnOrder } from './orderStatusEmail';
import { bagColour, bagNameFrom, hasMadeUpBag } from './saleMaterial';
import { doneAtTheCounter, howSold, orderDelivery, soldInPerson, tookItHome } from './salePlace';
import { changedBoxes } from './studioSave';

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

/** It also put "shipping" on a sale the customer took home. */
const hasMadeUpDelivery = (order: any): boolean => Boolean(order?.deliveryMethod) && tookItHome(order);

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

/**
 * The email and the phone number, whichever was changed. `customerContact` holds the first of the two. In a donation
 * it holds the word "Donation" instead, by which the studio tells it from a sale, so there it stays.
 */
export function contactToSave(order: any, typedEmail: string, typedPhone: string): Record<string, string> {
  const before = { email: emailOnOrder(order), phone: String(order?.customerPhone || '').trim() };
  const now = { email: typedEmail.trim(), phone: typedPhone.trim() };
  const changed = changedBoxes(before, now);
  const contact = String(order?.customerContact || '').trim();
  const next = now.email || now.phone;
  return {
    ...(changed('email') && { customerEmail: now.email }),
    ...(changed('phone') && { customerPhone: now.phone }),
    ...(changed('email', 'phone') && next !== contact && ['', before.email, before.phone].includes(contact) ? { customerContact: next } : {})
  };
}

const NAME_MISSING = "Add the customer's name.";
const REASON_MISSING = 'Say why the price changed, for example "extra yarn" or "design change".';

/** What "Order details" asks for. */
export interface OrderDetails {
  status: string;
  delivery: DeliveryChoice;
  shippingAddress: string;
  shippingFee: number;
  carrier: string;
  trackingNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes: string;
  total: number;
  /** Why the total was changed. Asked for with each change, so it opens empty. */
  priceReason: string;
  yarnColorName: string;
}

export function orderDetailsStart(order: any): OrderDetails {
  const start = orderEditStart(order);
  return {
    status: order?.status || 'Placed',
    delivery: start.delivery,
    shippingAddress: start.address,
    shippingFee: Number(order?.shippingFee) || 0,
    carrier: normalizeShippingCarrier(order?.carrier),
    trackingNumber: order?.trackingNumber || '',
    customerName: start.customerName,
    customerEmail: emailOnOrder(order),
    customerPhone: order?.customerPhone || '',
    notes: order?.notes || '',
    total: normalizeOrderPayments(order).total,
    priceReason: '',
    yarnColorName: start.yarn
  };
}

/** What "Order details" saves: only what was changed. `problem` says what is still missing; nothing is sent then. */
export function detailsToSave(order: any, form: OrderDetails): { changes: Record<string, unknown>; problem: string } {
  const start = orderDetailsStart(order);
  const changed = changedBoxes(start, form);
  const name = nameToSave(order, form.customerName);
  const reason = form.priceReason.trim();
  const ships = form.delivery === 'shipping';
  const trackingNumber = ships ? form.trackingNumber.trim() : '';
  // The boxes for the parcel are there only while the order ships. One for pickup loses its old number.
  const parcel = ships ? changed('trackingNumber', 'carrier') : Boolean(start.trackingNumber);
  // The status goes along with a number: the server would take a parcel on its way for "Shipped", whatever was chosen.
  const status = statusAfterDetailsSave(form.status, { pickup: !ships, trackingNumber: parcel ? trackingNumber : '' });

  return {
    problem: !name
      ? NAME_MISSING
      : changed('total') && !reason
        ? REASON_MISSING
        : '',
    changes: {
      ...((changed('status') || (parcel && trackingNumber)) && { status }),
      ...((changed('delivery', 'shippingAddress') || hasMadeUpDelivery(order)) && deliveryToSave(form.delivery, form.shippingAddress)),
      ...(changed('shippingFee') && { shippingFee: Number(form.shippingFee) || 0 }),
      ...(parcel && { trackingNumber, ...(ships && { carrier: form.carrier }) }),
      ...name,
      ...contactToSave(order, form.customerEmail, form.customerPhone),
      ...(changed('notes') && { notes: form.notes.trim() }),
      ...(changed('total') && { total: form.total, finalPriceReason: reason }),
      ...colourToSave(order, form.yarnColorName)
    }
  };
}

/** The boxes after the order itself changed under them, by a payment or the other window: those nobody typed in follow. */
export function detailsAfterUpdate(before: any, after: any, form: OrderDetails): OrderDetails {
  const changed = changedBoxes(orderDetailsStart(before), form);
  const typed = Object.entries(form).filter(([box]) => changed(box as keyof OrderDetails));
  return { ...orderDetailsStart(after), ...Object.fromEntries(typed) };
}

/** What "Edit order" asks for. Numbers are kept the way they are typed. */
export interface OrderEditForm extends OrderEditStart {
  email: string;
  phone: string;
  addOns: string[];
  dueDate: string;
  notes: string;
  price: string;
  /** Why the price changed. It opens with the reason that was given before. */
  priceReason: string;
  estimatedHours: string;
  actualHours: string;
  materialsCost: string;
}

const addOnName = (addOn: any): string => (typeof addOn === 'string' ? addOn : String(addOn?.optionName || addOn?.name || '')).trim();

export function orderEditForm(order: any): OrderEditForm {
  const norm = normalizeOrderPayments(order);
  const addOns = [order.selectedOptions, order.itemizedBreakdown?.addOns, order.addOns].flatMap((list) => (Array.isArray(list) ? list : []));
  return {
    ...orderEditStart(order),
    email: emailOnOrder(order),
    phone: String(order.customerPhone || ''),
    addOns: Array.from(new Set(addOns.map(addOnName).filter(Boolean))),
    dueDate: norm.dueDate,
    notes: String(order.notes || ''),
    price: norm.total.toFixed(2),
    priceReason: norm.finalPriceReason,
    estimatedHours: String(norm.estimatedHours ?? ''),
    actualHours: String(norm.actualHours ?? ''),
    materialsCost: String(norm.actualMaterialsCost ?? '')
  };
}

/** A number as typed in a box, to two decimals, or null when the box is empty. */
export function typedNumber(typed: string): number | null {
  return typed.trim() && Number.isFinite(Number(typed)) ? Math.max(0, roundCurrency(Number(typed))) : null;
}

/** Whether a price needs a reason: it isn't the one the order has now, or not the first estimate. */
export function priceNeedsReason(order: any, typed: string): boolean {
  const { total, estimatedPrice } = normalizeOrderPayments(order);
  return [total, estimatedPrice ?? total].some((was) => was !== (typedNumber(typed) ?? 0));
}

/** What "Edit order" saves: only what was changed. `problem` says what is still missing; nothing is sent then. */
export function orderEditToSave(order: any, form: OrderEditForm): { changes: Record<string, unknown>; problem: string } {
  const changed = changedBoxes(orderEditForm(order), form);
  const name = nameToSave(order, form.customerName);
  const price = typedNumber(form.price);
  const priceChanged = price !== normalizeOrderPayments(order).total;
  const reason = form.priceReason.trim();
  const materialsCost = typedNumber(form.materialsCost);
  const options: any[] = Array.isArray(order.selectedOptions) ? order.selectedOptions : [];

  return {
    problem: !name
      ? NAME_MISSING
      : !price
        ? 'Type a final price above $0.'
        : priceNeedsReason(order, form.price) && !reason
          ? REASON_MISSING
          : '',
    changes: {
      ...name,
      ...contactToSave(order, form.email, form.phone),
      ...((changed('delivery', 'address') || hasMadeUpDelivery(order)) && deliveryToSave(form.delivery, form.address)),
      ...bagToSave(order, form),
      ...(changed('premiumYarn') && { isPremiumYarn: form.premiumYarn }),
      ...(changed('addOns') && {
        addOns: form.addOns,
        // One that stays keeps its price
        selectedOptions: form.addOns.map((name) => options.find((option) => addOnName(option) === name) ?? { stepTitle: 'Add-On', optionName: name, surcharge: 0 })
      }),
      ...(changed('dueDate') && { dueDate: form.dueDate }),
      ...(changed('notes') && { notes: form.notes.trim() }),
      ...(priceChanged && { total: price }),
      ...((priceChanged || changed('priceReason')) && { finalPriceReason: reason }),
      ...(changed('estimatedHours') && { estimatedHours: typedNumber(form.estimatedHours) }),
      ...(changed('actualHours') && { actualHours: typedNumber(form.actualHours) }),
      ...(changed('materialsCost') && { actualMaterialsCost: materialsCost, materialsCost })
    }
  };
}

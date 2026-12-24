/**
 * Customer emails, in the storefront's look: logo, ivory and ink, one clear button.
 * Pure functions (no sending) so they can be previewed and tested.
 * Email clients ignore web fonts and most CSS, so everything is inline with safe fallbacks.
 */

import { customerFirstName } from './customerName';
import { isHeldOwing } from './heldBags';
import { formatNeededBy } from './neededBy';
import { normalizeOrderPayments } from './orderPayments';
import { CUSTOM_DEPOSIT, isCustomPiece } from './registerSale';
import { orderLines, orderMaterial } from './saleMaterial';
import { orderDelivery, placeInWords, soldInPerson } from './salePlace';
import { formatReadyDate, INVITE_HOURS, PREORDER_DEPOSIT_PERCENT } from './preorders';

const SITE = 'https://hookandchain.co';
const LOGO = `${SITE}/brand/wordmark.png`;
const INSTAGRAM_URL = 'https://www.instagram.com/hook_an_chain';
const INSTAGRAM_HANDLE = '@hook_an_chain';
const STUDIO_EMAIL = 'hookanchain@gmail.com';

const C = { ivory: '#F5F0E8', paper: '#FCFAF6', ink: '#1C1814', text: '#4A4037', muted: '#6B5D4F', gold: '#7A5D33', rule: '#E6DDCF' };
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

export interface EmailOrder {
  id?: string;
  orderId?: string;
  orderNumber?: string;
  bagName?: string;
  model?: string;
  baseModel?: string;
  recipeName?: string;
  yarnColorName?: string;
  customerName?: string;
  amountPaid?: number;
  total?: number;
  totalPrice?: number;
  balanceDue?: number;
  deliveryMethod?: string;
  shippingAddress?: string;
  isGift?: boolean;
  giftNote?: string;
  giftFee?: number;
  carrier?: string;
  trackingNumber?: string;
  [key: string]: any;
}

export interface BuiltEmail {
  subject: string;
  html: string;
  text: string;
}

export function escapeEmailHtml(v: unknown): string {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}

const money = (n: unknown) => `$${(Number(n) || 0).toFixed(2)}`;

export { displayOrderNumber } from './orderNumber';
import { photoAtWidth } from '../utils/cloudinary';
import { displayOrderNumber } from './orderNumber';

/** What was bought, in the words an email needs. */
interface Bought {
  /** The one bag's name; "" when there are several, or when nobody can say what it was. */
  name: string;
  /** "bag" or "bags"; "order" with something typed in at the register, which may not be a bag. */
  thing: 'bag' | 'bags' | 'order';
  /** What follows "your": the name if there is one, otherwise the thing. */
  what: string;
  is: 'is' | 'are';
  its: 'its' | 'their';
  /** One line for each, with its price. Only a register sale and a pay link have them. */
  lines: string[];
  /** What the lines come to before any discount. */
  listed: number;
}

function bought(order: EmailOrder): Bought {
  const own = String(order.bagName || order.model || order.recipeName || order.baseModel || '').replace(/^The\s+/i, '').trim();
  const lines = own ? [] : orderLines(order).filter((line) => line.name);
  const several = lines.length > 1 || lines.some((line) => line.quantity > 1);
  // A name typed in at the register can be anything, so it stays in the list and out of the sentences.
  const typedIn = lines.some(isCustomPiece);
  const thing = typedIn ? 'order' : several ? 'bags' : 'bag';
  const name = own || (several || typedIn ? '' : lines[0]?.name || '');
  const many = thing === 'bags';
  return {
    name,
    thing,
    what: name || thing,
    is: many ? 'are' : 'is',
    its: many ? 'their' : 'its',
    lines: lines.map(({ name, quantity, price }) => `${quantity > 1 ? `${quantity} × ` : ''}${name}${price > 0 ? `, ${money(price * quantity)}` : ''}`),
    listed: lines.reduce((sum, line) => sum + line.price * line.quantity, 0),
  };
}

/** The row that names what was bought; none when nobody wrote it down. */
function boughtRows({ name, thing, lines }: Bought): Array<[string, string]> {
  if (!lines.length) return name ? [['Bag', name]] : [];
  return [[`${thing === 'order' ? 'Item' : 'Bag'}${lines.length > 1 || thing === 'bags' ? 's' : ''}`, lines.join('\n')]];
}

/** What was paid, what is still owed, and what was taken off. A register sale keeps its total and not its discount;
 *  for a deposit, what is missing from the price is still to pay. */
function amounts(order: EmailOrder, listed: number) {
  const kept = normalizeOrderPayments(order);
  const paid = Number(order.amountPaid ?? order.total ?? kept.amountPaid);
  const total = Number(order.total ?? order.totalPrice ?? kept.total);
  const owed = Math.max(0, Number(order.balanceDue ?? total - paid));
  const takenOff = order.orderType === CUSTOM_DEPOSIT ? 0 : Math.max(0, listed - total);
  return { paid, owed, discount: Number(order.discountAmount) || takenOff };
}

const firstName = (order: EmailOrder) => customerFirstName(order.customerName) || 'there';
/** Leather bags aren’t crocheted, so their emails don’t say so. */
const hasLeather = (order: EmailOrder) => orderMaterial(order) !== 'crochet';
const isPickup = (order: EmailOrder) => String(order.deliveryMethod || '').toLowerCase() === 'pickup';
/** A pay link, and a payment made in Square alone, never asked the customer about pickup or shipping. */
const neverAsked = (order: EmailOrder) => !order.deliveryMethod && !order.shippingAddress && /^(Remote_Invoice|Square)$/.test(order.origin);
const orderLink = (order: EmailOrder) => `${SITE}/orders/${encodeURIComponent(String(order.id || order.orderId || ''))}`;

function button(label: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 8px"><tr><td style="background:${C.ink}">
<a href="${escapeEmailHtml(href)}" style="display:inline-block;padding:14px 26px;font-family:${SANS};font-size:13px;letter-spacing:.16em;text-transform:uppercase;color:${C.ivory};text-decoration:none">${escapeEmailHtml(label)}</a>
</td></tr></table>`;
}

function rows(items: Array<[string, string]>): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${C.rule};margin-top:20px">${items
    .map(
      ([k, v]) => `<tr><td style="padding:11px 12px 11px 0;border-bottom:1px solid ${C.rule};font-family:${SANS};font-size:13px;color:${C.muted};vertical-align:top;white-space:nowrap">${escapeEmailHtml(k)}</td>
<td style="padding:11px 0;border-bottom:1px solid ${C.rule};font-family:${SANS};font-size:14px;color:${C.ink};text-align:right">${v}</td></tr>`
    )
    .join('')}</table>`;
}

const p = (html: string) => `<p style="margin:0 0 14px;font-family:${SANS};font-size:15px;line-height:1.65;color:${C.text}">${html}</p>`;

function layout(opts: { preheader: string; heading: string; body: string; photoUrl?: string; leather?: boolean }): string {
  const photo = opts.photoUrl
    ? `<tr><td style="padding:0 40px"><img src="${escapeEmailHtml(photoAtWidth(opts.photoUrl, 1200))}" alt="" width="520" style="display:block;width:100%;max-width:520px;height:auto;border:0"></td></tr>`
    : '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeEmailHtml(opts.heading)}</title></head>
<body style="margin:0;padding:0;background:${C.ivory}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeEmailHtml(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.ivory}"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:${C.paper}">
<tr><td align="center" style="padding:34px 40px 22px"><a href="${SITE}"><img src="${LOGO}" alt="Hook &amp; Chain" width="220" style="display:block;width:220px;max-width:70%;height:auto;border:0"></a></td></tr>
<tr><td style="padding:0 40px 24px"><h1 style="margin:0;font-family:${SERIF};font-weight:normal;font-size:30px;line-height:1.2;color:${C.ink};text-align:center">${escapeEmailHtml(opts.heading)}</h1></td></tr>
${photo}
<tr><td style="padding:26px 40px 36px">${opts.body}</td></tr>
<tr><td style="padding:22px 40px 30px;background:${C.ink}">
<p style="margin:0 0 6px;font-family:${SERIF};font-size:16px;color:${C.ivory}">Hook &amp; Chain</p>
<p style="margin:0;font-family:${SANS};font-size:12px;line-height:1.7;color:#C9B38C">${opts.leather ? 'Handmade' : 'Crocheted by hand'} in Dallas, Texas<br>
Questions? Reply to this email or message us on Instagram <a href="${INSTAGRAM_URL}" style="color:${C.ivory}">${INSTAGRAM_HANDLE}</a></p>
</td></tr>
</table></td></tr></table></body></html>`;
}

const pickupHowTo = () =>
  `To choose a pickup time, message us on Instagram at <a href="${INSTAGRAM_URL}" style="color:${C.gold}">${INSTAGRAM_HANDLE}</a> or just reply to this email. We usually reply within a day.`;
const pickupHowToText = () => `To choose a pickup time, message us on Instagram at ${INSTAGRAM_HANDLE} or reply to this email.`;

/** The text version of a sentence or a price, for mail readers that show no page. */
const plain = (text: string) => text.replace(/’/g, "'").replace(/−/g, '-');
const htmlLines = (text: string) => escapeEmailHtml(text).replace(/\n/g, '<br>');

/** For a bag the customer has already taken home: what they bought, where, and what they paid. */
function receiptEmail(order: EmailOrder, photoUrl?: string): BuiltEmail {
  const num = displayOrderNumber(order);
  const items = bought(order);
  const { paid, owed, discount } = amounts(order, items.listed);
  const place = placeInWords(order);
  const on = new Date(order.createdAt || NaN);

  const heading = `Thank you, ${items.is === 'are' ? 'they’re' : 'it’s'} yours`;
  const intro = `Hi ${firstName(order)}, thank you for shopping with us${place ? ` at ${place}` : ''}. Here’s your receipt.`;
  const details: Array<[string, string]> = [['Order', `#${num}`]];
  if (Number.isFinite(on.getTime())) details.push(['Date', on.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago' })]);
  details.push(...boughtRows(items));
  if (discount > 0.009) details.push(['Discount', `−${money(discount)}`]);
  details.push(['Paid', money(paid)]);
  if (owed > 0.009) details.push(['Left to pay', money(owed)]);

  const text = [heading, '', plain(intro), '', ...details.map(([k, v]) => `${k}: ${plain(v)}`), '', 'Hook & Chain, Dallas, Texas'].join('\n');
  const body = p(escapeEmailHtml(intro)) + rows(details.map(([k, v]) => [k, htmlLines(v)]));
  return { subject: `Your Hook & Chain receipt #${num}`, html: layout({ preheader: 'What you bought and what you paid.', heading, body, photoUrl, leather: hasLeather(order) }), text };
}

/** Sent once, right after payment. */
export function orderConfirmationEmail(order: EmailOrder, opts: { isCustom: boolean; photoUrl?: string }): BuiltEmail {
  if (soldInPerson(order) && !opts.isCustom) return receiptEmail(order, opts.photoUrl);

  const preorder = order.preorder === true;
  const num = displayOrderNumber(order);
  const items = bought(order);
  const bag = opts.isCustom && items.thing === 'order' ? 'bag' : items.what;
  const { paid, owed, discount } = amounts(order, items.listed);
  const giftFee = Number(order.giftFee || 0);
  const pickup = isPickup(order);
  const ready = preorder ? formatReadyDate(order.dueDate) : '';
  // Made after it is paid for, unlike a ready-made bag that is already on the shelf.
  const stillToMake = opts.isCustom || preorder;
  if (isHeldOwing(order)) return heldBagEmail(order, opts.photoUrl);
  const readyBy = ready ? ` We expect it to be ready around ${ready}.` : '';

  const heading = preorder ? 'Your preorder is in' : opts.isCustom ? 'Your custom order is in' : `Thank you, ${items.is === 'are' ? 'they’re' : 'it’s'} yours`;
  const intro = preorder
    ? `Hi ${escapeEmailHtml(firstName(order))}, thank you for your preorder. We’ll make your ${escapeEmailHtml(bag)} by hand in our Dallas studio.${readyBy} When it’s finished, we’ll send you a link to pay the rest.`
    : opts.isCustom
    ? `Hi ${escapeEmailHtml(firstName(order))}, thank you for your order. We’ll crochet your ${escapeEmailHtml(bag)} by hand in 5–7 business days, depending on when the yarn arrives.`
    : `Hi ${escapeEmailHtml(firstName(order))}, thank you for your order. Your ${escapeEmailHtml(bag)} ${items.is} set aside for you.`;
  const askLater = neverAsked(order) ? `${stillToMake ? 'When it’s finished, we’ll' : 'We’ll'} be in touch about pickup or shipping.` : '';
  const delivery = pickup
    ? `${stillToMake ? 'When it’s finished, it will be' : 'It will be'} ready at our Dallas studio${stillToMake ? '' : ' in 1–2 business days'}. ${pickupHowTo()}`
    : askLater
    ? askLater
    : `${stillToMake ? 'When it’s finished, we’ll ship it free.' : 'We’ll ship it free within 3–5 business days.'} You’ll get an email with tracking when it’s on its way.`;

  const colour = order.yarnColorName && !bag.toLowerCase().includes(String(order.yarnColorName).toLowerCase()) ? `, ${escapeEmailHtml(order.yarnColorName)}` : '';
  const details: Array<[string, string]> = [['Order', `#${escapeEmailHtml(num)}`]];
  for (const [k, v] of boughtRows(items)) details.push([k, htmlLines(v) + colour]);
  if (giftFee > 0) details.push(['Gift wrap & note', money(giftFee)]);
  const discountName = `Discount${order.discountCode ? ` (${order.discountCode})` : ''}`;
  if (discount > 0.009) details.push([discountName, `−${money(discount)}`]);
  details.push([owed > 0.009 ? 'Paid today' : 'Paid', money(paid)]);
  if (owed > 0.009) details.push(['Left to pay when it’s finished', `<strong>${money(owed)}</strong>`]);
  if (!askLater) details.push(['Delivery', pickup ? 'Pickup in Dallas' : `Free shipping${order.shippingAddress ? `<br><span style="color:${C.muted};font-size:13px">${escapeEmailHtml(order.shippingAddress)}</span>` : ''}`]);
  const neededBy = formatNeededBy(order.neededBy);
  if (neededBy) details.push(['You need it by', escapeEmailHtml(neededBy)]);
  if (ready) details.push(['Ready around', escapeEmailHtml(ready)]);

  const gift = order.isGift
    ? p(`This is a gift. We’ll wrap it in a gift bag${order.giftNote ? ` with your note handwritten inside: <em>“${escapeEmailHtml(order.giftNote)}”</em>,` : ''} and leave the price out of the box.`)
    : '';
  const policy = stillToMake
    ? `<p style="margin:18px 0 0;font-family:${SANS};font-size:12px;line-height:1.6;color:${C.muted}">${preorder ? 'Your bag is made just for you, so preorder deposits' : 'Custom bags are made just for you, so custom orders and deposits'} can’t be refunded. <a href="${SITE}/policies#refund" style="color:${C.muted}">Studio policies</a></p>`
    : '';

  const body = p(intro) + rows(details) + `<div style="height:18px"></div>` + p(delivery) + gift + button('Check your order', orderLink(order)) + policy;
  const subject = preorder
    ? `Your ${bag} preorder #${num}`
    : opts.isCustom
    ? `Your custom ${items.name ? `${items.name} ` : ''}order #${num}`
    : `Order confirmed${items.name ? `: ${items.name}` : ''} #${num}`;

  const text = [
    heading,
    '',
    preorder
      ? `Hi ${firstName(order)}, thank you for your preorder. We'll make your ${bag} by hand in our Dallas studio.${readyBy} When it's finished, we'll send you a link to pay the rest.`
      : opts.isCustom
      ? `Hi ${firstName(order)}, thank you for your order. We'll crochet your ${bag} by hand in 5–7 business days, depending on when the yarn arrives.`
      : `Hi ${firstName(order)}, thank you for your order. Your ${bag} ${items.is} set aside for you.`,
    '',
    `Order: #${num}`,
    ...boughtRows(items).map(([k, v]) => `${k}: ${v}`),
    ...(giftFee > 0 ? [`Gift wrap & note: ${money(giftFee)}`] : []),
    ...(discount > 0.009 ? [`${discountName}: -${money(discount)}`] : []),
    `${owed > 0.009 ? 'Paid today' : 'Paid'}: ${money(paid)}`,
    ...(owed > 0.009 ? [`Left to pay when it's finished: ${money(owed)}`] : []),
    ...(askLater ? [] : [`Delivery: ${pickup ? 'Pickup in Dallas' : `Free shipping${order.shippingAddress ? ` to ${order.shippingAddress}` : ''}`}`]),
    ...(neededBy ? [`You need it by: ${neededBy}`] : []),
    ...(ready ? [`Ready around: ${ready}`] : []),
    '',
    pickup ? pickupHowToText() : askLater ? plain(askLater) : "You'll get an email with tracking when it's on its way.",
    ...(order.isGift ? ['', `Gift: we'll wrap it in a gift bag${order.giftNote ? ` with your note "${order.giftNote}" handwritten inside` : ''}, and leave the price out.`] : []),
    '',
    `Check your order: ${orderLink(order)}`,
    ...(stillToMake ? ['', preorder ? "Preorder deposits can't be refunded." : "Custom orders and deposits can't be refunded."] : []),
    '',
    'Hook & Chain, Dallas, Texas',
  ].join('\n');

  return { subject, html: layout({ preheader: preorder ? 'Your place is saved.' : opts.isCustom ? 'We’ve started on your bag.' : `Your ${items.thing} ${items.is} set aside for you.`, heading, body, photoUrl: opts.photoUrl, leather: hasLeather(order) }), text };
}

/** Sent once, when a tracking number is saved on a shipping order. */
export function shippedEmail(order: EmailOrder, trackingUrl: string, photoUrl?: string): BuiltEmail {
  const { what: bag, thing, is, its } = bought(order);
  const heading = `Your ${thing} ${is} on ${its} way`;
  const num = displayOrderNumber(order);
  const tracking = String(order.trackingNumber || '').trim();
  const carrier = String(order.carrier || '').trim();
  const items: Array<[string, string]> = [['Order', `#${escapeEmailHtml(num)}`]];
  if (carrier || tracking) items.push(['Tracking', `${escapeEmailHtml(carrier)}${carrier && tracking ? ' ' : ''}${escapeEmailHtml(tracking)}`]);
  if (order.shippingAddress) items.push(['Going to', escapeEmailHtml(order.shippingAddress)]);
  const body =
    p(`Hi ${escapeEmailHtml(firstName(order))}, your ${escapeEmailHtml(bag)} ${is} packed and on ${its} way.`) +
    rows(items) +
    (trackingUrl ? button('Track your package', trackingUrl) : button('Check your order', orderLink(order)));
  const text = [
    heading,
    '',
    `Hi ${firstName(order)}, your ${bag} ${is} packed and on ${its} way.`,
    `Order: #${num}`,
    ...(tracking ? [`Tracking: ${carrier} ${tracking}`.trim()] : []),
    ...(trackingUrl ? [`Track it: ${trackingUrl}`] : [`Check your order: ${orderLink(order)}`]),
    '',
    'Hook & Chain, Dallas, Texas',
  ].join('\n');
  return { subject: `Your ${bag} ${is} on ${its} way`, html: layout({ preheader: `Your ${thing} ${is === 'are' ? 'have' : 'has'} shipped.`, heading, body, photoUrl, leather: hasLeather(order) }), text };
}

/** Sent once, when a pickup order is marked ready for pickup. */
export function pickupReadyEmail(order: EmailOrder, photoUrl?: string): BuiltEmail {
  const { what: bag, thing, is } = bought(order);
  const num = displayOrderNumber(order);
  const owed = Math.max(0, Number(order.balanceDue || 0));
  const giftFee = Number(order.giftFee || 0);
  const items: Array<[string, string]> = [['Order', `#${escapeEmailHtml(num)}`], ['Where', 'Our Dallas studio (75219)']];
  if (owed > 0.009) items.push(['To pay at pickup', `<strong>${money(owed)}</strong>`]);
  else if (giftFee > 0 && Number(order.amountPaid || 0) === 0) items.push(['Gift wrap & note, at pickup', money(giftFee)]);
  const body =
    p(`Hi ${escapeEmailHtml(firstName(order))}, your ${escapeEmailHtml(bag)} ${is} finished and ready for you.`) +
    rows(items) +
    `<div style="height:18px"></div>` +
    p(pickupHowTo()) +
    button('Message us on Instagram', INSTAGRAM_URL);
  const text = [
    `Your ${thing} ${is} ready for pickup`,
    '',
    `Hi ${firstName(order)}, your ${bag} ${is} finished and ready for you at our Dallas studio.`,
    `Order: #${num}`,
    ...(owed > 0.009 ? [`To pay at pickup: ${money(owed)}`] : []),
    '',
    pickupHowToText(),
    '',
    'Hook & Chain, Dallas, Texas',
  ].join('\n');
  return { subject: `Your ${bag} ${is} ready for pickup`, html: layout({ preheader: 'Message us to choose a pickup time.', heading: 'Ready for pickup', body, photoUrl, leather: hasLeather(order) }), text };
}

/** Sent once, about a week after the bag ships or is picked up. */
export function reviewRequestEmail(order: EmailOrder, photoUrl?: string): BuiltEmail {
  const { what: bag, is } = bought(order);
  const heading = `${is === 'are' ? 'How are' : 'How’s'} your ${bag}?`;
  const link = `${SITE}/review/${encodeURIComponent(String(order.id || order.orderId || ''))}`;
  const body =
    p(`Hi ${escapeEmailHtml(firstName(order))}, we hope you’re enjoying your ${escapeEmailHtml(bag)}.`) +
    p('Hook &amp; Chain is a small studio, and a few words from you help other people find us. It takes about a minute, and your review shows on the shop once we’ve read it.') +
    button('Leave a review', link) +
    `<p style="margin:14px 0 0;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted}">Got a photo of your bag out and about? Reply with it, or tag us on Instagram <a href="${INSTAGRAM_URL}" style="color:${C.gold}">${INSTAGRAM_HANDLE}</a>.</p>`;
  const text = [
    plain(heading),
    '',
    `Hi ${firstName(order)}, we hope you're enjoying your ${bag}.`,
    'A few words from you help other people find our small studio. It takes about a minute:',
    link,
    '',
    `Got a photo? Reply with it or tag us on Instagram ${INSTAGRAM_HANDLE}.`,
    '',
    'Hook & Chain, Dallas, Texas',
  ].join('\n');
  return { subject: heading, html: layout({ preheader: 'A minute of your time helps a small studio.', heading, body, photoUrl, leather: hasLeather(order) }), text };
}

export const EMAIL_STUDIO_ADDRESS = STUDIO_EMAIL;

// ── Emails the studio sends by hand from the admin ("Email" button) ─────────

/** Thank-you after the bag has been delivered or picked up. */
export function thankYouEmail(order: EmailOrder, photoUrl?: string, discount?: { code: string; label: string }): BuiltEmail {
  const { what: bag, is } = bought(order);
  const leather = hasLeather(order);
  // Discount codes don’t work on leather, so an email with a code points to the crochet shop.
  const toLeather = leather && !discount;
  const offer = discount
    ? p(`As a thank-you, here’s <strong>${escapeEmailHtml(discount.label)}</strong> your next ${leather ? 'crochet bag' : 'bag'} with the code <strong style="letter-spacing:.08em">${escapeEmailHtml(discount.code)}</strong> at checkout.`)
    : '';
  const body =
    p(`Hi ${escapeEmailHtml(firstName(order))}, thank you for choosing Hook &amp; Chain. We hope your ${escapeEmailHtml(bag)} ${is} everything you wanted.`) +
    p(`Every bag is ${leather ? 'made' : 'crocheted'} by hand in our Dallas studio, so it means a lot that yours went home with you.`) +
    offer +
    button(toLeather ? 'See the leather bags' : 'Shop the ready-made bags', toLeather ? `${SITE}/leather` : `${SITE}/boutique`) +
    `<p style="margin:14px 0 0;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted}">${leather ? 'Wipe with a soft, dry cloth and keep it away from water and long, direct sun.' : 'Spot clean with cool water and a mild soap, then reshape and dry flat.'} Questions? Just reply to this email.</p>`;
  const text = [
    'Thank you',
    '',
    `Hi ${firstName(order)}, thank you for choosing Hook & Chain. We hope your ${bag} ${is} everything you wanted.`,
    ...(discount ? ['', `As a thank-you, here's ${discount.label} your next ${leather ? 'crochet bag' : 'bag'} with the code ${discount.code} at checkout.`] : []),
    '',
    toLeather ? `See the leather bags: ${SITE}/leather` : `Shop the ready-made bags: ${SITE}/boutique`,
    '',
    'Hook & Chain, Dallas, Texas',
  ].join('\n');
  return { subject: `Thank you for your ${bag}`, html: layout({ preheader: 'From our Dallas studio.', heading: 'Thank you', body, photoUrl, leather: hasLeather(order) }), text };
}

/** A discount code made for one customer, sent when the studio creates it. */
export function discountCodeEmail(d: { code: string; label: string; appliesTo?: string; minSubtotal?: number; maxUses?: number; expiresOn?: string }): BuiltEmail {
  const works = d.appliesTo === 'ready' ? 'Ready-made bags' : d.appliesTo === 'custom' ? 'Custom orders' : 'Ready-made bags and custom orders';
  const lastDay = d.expiresOn
    ? new Date(`${d.expiresOn}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    : '';
  const details: Array<[string, string]> = [
    ['Your code', d.code],
    ['Works on', works],
  ];
  if (d.minSubtotal) details.push(['Bag price at least', money(d.minSubtotal)]);
  if (d.maxUses) details.push(['Can be used', d.maxUses === 1 ? 'Once' : `${d.maxUses} times`]);
  if (lastDay) details.push(['Last day', lastDay]);
  const [shopLabel, shopLink] = d.appliesTo === 'custom' ? ['Design your bag', `${SITE}/commission`] : ['Shop the ready-made bags', `${SITE}/boutique`];
  const howTo = 'Enter it at checkout with this same email address. The code is made for you, so it won’t work with a different one.';
  const body =
    p(`Hi there, here’s <strong>${escapeEmailHtml(d.label)}</strong> a Hook &amp; Chain bag, from our Dallas studio to you.`) +
    rows(details.map(([k, v]) => [k, k === 'Your code' ? `<strong style="letter-spacing:.08em">${escapeEmailHtml(v)}</strong>` : escapeEmailHtml(v)])) +
    `<div style="height:18px"></div>` +
    p(howTo) +
    button(shopLabel, shopLink);
  const text = [
    'A code just for you',
    '',
    `Hi there, here's ${d.label} a Hook & Chain bag, from our Dallas studio to you.`,
    '',
    ...details.map(([k, v]) => `${k}: ${v}`),
    '',
    howTo.replace(/’/g, "'"),
    '',
    `${shopLabel}: ${shopLink}`,
    '',
    'Hook & Chain, Dallas, Texas',
  ].join('\n');
  return { subject: `${d.label} a Hook & Chain bag`, html: layout({ preheader: `Use ${d.code} at checkout.`, heading: 'A code just for you', body }), text };
}

/** A preorder place has opened for someone on the waitlist. The link is theirs alone. */
export function preorderInviteEmail(invite: { name: string; bagName: string; price: number; readyDate?: string; token: string; expiresAt: string; photoUrl?: string }): BuiltEmail {
  const first = String(invite.name || '').trim().split(/\s+/)[0] || 'there';
  const link = `${SITE}/leather?invite=${encodeURIComponent(invite.token)}`;
  const lastMoment = `${new Date(invite.expiresAt).toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' })} Dallas time`;
  const ready = formatReadyDate(invite.readyDate);
  const details: Array<[string, string]> = [['Bag', invite.bagName], ['Price', money(invite.price)]];
  if (ready) details.push(['Ready around', ready]);
  details.push(['Saved for you until', lastMoment]);
  const intro = `a preorder place has opened and we’re saving it for you for ${INVITE_HOURS} hours.`;
  const how = `You pay ${PREORDER_DEPOSIT_PERCENT}% now and the rest when your bag is ready. The link is just for you, so please don’t share it.`;
  const body =
    p(`Hi ${escapeEmailHtml(first)}, ${intro}`) +
    rows(details.map(([k, v]) => [k, escapeEmailHtml(v)])) +
    `<div style="height:18px"></div>` +
    p(how) +
    button('Preorder your bag', link) +
    p('Changed your mind? You don’t need to do anything.');
  const text = [
    'Your preorder place is open',
    '',
    plain(`Hi ${first}, ${intro}`),
    '',
    ...details.map(([k, v]) => `${k}: ${v}`),
    '',
    plain(how),
    '',
    `Preorder your bag: ${link}`,
    '',
    'Hook & Chain, Dallas, Texas',
  ].join('\n');
  return { subject: `Your ${invite.bagName} preorder place is open`, html: layout({ preheader: `Saved for you for ${INVITE_HOURS} hours.`, heading: 'Your place is open', body, photoUrl: invite.photoUrl, leather: true }), text };
}

/** The link to pay half of a leather bag the studio is holding for someone. */
export function holdDepositEmail(hold: { customerName: string; bagName: string; total: number; deposit: number; balance: number; url: string }, photoUrl?: string): BuiltEmail {
  const first = customerFirstName(hold.customerName) || 'there';
  const details: Array<[string, string]> = [
    ['Bag', hold.bagName],
    ['Price', money(hold.total)],
    ['Deposit to pay now', money(hold.deposit)],
    ['Left to pay after that', money(hold.balance)],
  ];
  const intro = `we’ve put the ${hold.bagName} on hold for you. To keep it, please pay half the price as a deposit.`;
  const next = 'Once your deposit is in, we’ll send you a link for the rest and ask how you’d like to get your bag.';
  const policy = 'Please note that deposits for holds can’t be refunded.';
  const body =
    p(`Hi ${escapeEmailHtml(first)}, ${escapeEmailHtml(intro)}`) +
    rows(details.map(([k, v]) => [k, escapeEmailHtml(v)])) +
    `<div style="height:18px"></div>` +
    p(next) +
    p(`<strong>${policy}</strong> <a href="${SITE}/policies#refund" style="color:${C.text}">Studio policies</a>`) +
    button('Pay your deposit', hold.url);
  const text = [
    'Your bag is on hold',
    '',
    plain(`Hi ${first}, ${intro}`),
    '',
    ...details.map(([k, v]) => `${k}: ${v}`),
    '',
    plain(next),
    '',
    `${plain(policy)} ${SITE}/policies#refund`,
    '',
    `Pay your deposit: ${hold.url}`,
    '',
    'Hook & Chain, Dallas, Texas',
  ].join('\n');
  return { subject: `Your deposit link for the ${hold.bagName}`, html: layout({ preheader: `Pay ${money(hold.deposit)} to keep it on hold.`, heading: 'Your bag is on hold', body, photoUrl, leather: true }), text };
}

/** Sent when the deposit for a held bag is paid. */
function heldBagEmail(order: EmailOrder, photoUrl?: string): BuiltEmail {
  const { what: bag } = bought(order);
  const { paid, owed } = amounts(order, 0);
  const num = displayOrderNumber(order);
  const details: Array<[string, string]> = [
    ['Order', `#${num}`],
    ['Bag', bag],
    ['Paid today', money(paid)],
    ['Left to pay', money(owed)],
  ];
  const intro = `thank you, your deposit is in and the ${bag} is on hold for you.`;
  const next = 'We’ll send you a link to pay the rest, and we’ll be in touch about pickup or shipping.';
  const policy = 'Deposits for holds can’t be refunded.';
  const body =
    p(`Hi ${escapeEmailHtml(firstName(order))}, ${escapeEmailHtml(intro)}`) +
    rows(details.map(([k, v]) => [k, escapeEmailHtml(v)])) +
    `<div style="height:18px"></div>` +
    p(next) +
    button('Check your order', orderLink(order)) +
    `<p style="margin:18px 0 0;font-family:${SANS};font-size:12px;line-height:1.6;color:${C.muted}">${policy} <a href="${SITE}/policies#refund" style="color:${C.muted}">Studio policies</a></p>`;
  const text = [
    'Your deposit is in',
    '',
    plain(`Hi ${firstName(order)}, ${intro}`),
    '',
    ...details.map(([k, v]) => `${k}: ${v}`),
    '',
    plain(next),
    '',
    `Check your order: ${orderLink(order)}`,
    '',
    plain(policy),
    '',
    'Hook & Chain, Dallas, Texas',
  ].join('\n');
  return { subject: `Your deposit for the ${bag} #${num}`, html: layout({ preheader: 'Your bag is on hold for you.', heading: 'Your deposit is in', body, photoUrl, leather: true }), text };
}

/** How to look after a T-shirt yarn bag, or a leather one. */
export function careGuideEmail(order: EmailOrder, photoUrl?: string): BuiltEmail {
  const { what: bag, thing, is, its } = bought(order);
  const heading = `Caring for your ${thing}`;
  const leatherSteps: Array<[string, string]> = [
    ['Cleaning', 'Wipe with a soft, dry cloth. For a mark, use a barely damp cloth and dry it straight away.'],
    ['Drying', 'If it gets wet, blot it and let it dry on its own, away from heaters and hair dryers.'],
    ['Storing', 'Stuff it lightly with tissue so it keeps its shape, and keep it out of long, direct sun to protect the colour.'],
    ['Hardware', 'Keep the metal dry; wipe it with a soft cloth.'],
  ];
  const yarnSteps: Array<[string, string]> = [
    ['Cleaning', 'Spot clean with cool water and a mild soap. Dab, don’t scrub.'],
    ['Drying', 'Reshape it by hand and let it dry flat. Never tumble dry or wring it.'],
    ['Storing', 'Stuff it lightly with tissue so it keeps its shape, and keep it out of long, direct sun to protect the colour.'],
    ['Hardware', 'Keep metal rings and chains dry; wipe them with a soft cloth.'],
  ];
  const steps = hasLeather(order) ? leatherSteps : yarnSteps;
  const body =
    p(`Hi ${escapeEmailHtml(firstName(order))}, here’s how to keep your ${escapeEmailHtml(bag)} looking ${its} best.`) +
    rows(steps.map(([k, v]) => [k, escapeEmailHtml(v)])) +
    `<div style="height:18px"></div>` +
    p('If anything comes loose, reply to this email and we’ll help.');
  const text = [
    heading,
    '',
    `Hi ${firstName(order)}, here's how to keep your ${bag} looking ${its} best.`,
    ...steps.map(([k, v]) => `${k}: ${v.replace(/’/g, "'")}`),
    '',
    "If anything comes loose, reply to this email and we'll help.",
    '',
    'Hook & Chain, Dallas, Texas',
  ].join('\n');
  return { subject: `Caring for your ${bag}`, html: layout({ preheader: `Keep ${is === 'are' ? 'them' : 'it'} looking ${its} best.`, heading, body, photoUrl, leather: hasLeather(order) }), text };
}

/** A personal message in the studio's email style. */
export function personalNoteEmail(order: EmailOrder, message: string, photoUrl?: string): BuiltEmail {
  const paras = String(message || '').trim().split(/\n{2,}/).map((t) => p(escapeEmailHtml(t).replace(/\n/g, '<br>'))).join('');
  const body = p(`Hi ${escapeEmailHtml(firstName(order))},`) + paras + button('Check your order', orderLink(order));
  const text = [`Hi ${firstName(order)},`, '', String(message || '').trim(), '', `Check your order: ${orderLink(order)}`, '', 'Hook & Chain, Dallas, Texas'].join('\n');
  return { subject: `A note about your ${bought(order).what}`, html: layout({ preheader: String(message || '').trim().slice(0, 90), heading: 'From the studio', body, photoUrl, leather: hasLeather(order) }), text };
}

/** Puts a short personal note at the top of any studio email. */
export function addPersonalNote(email: BuiltEmail, note: string): BuiltEmail {
  const clean = String(note || '').trim();
  if (!clean) return email;
  const block = `<div style="margin:0 0 18px;padding:14px 16px;background:${C.ivory};border-left:3px solid ${C.gold}">${p(escapeEmailHtml(clean).replace(/\n/g, '<br>'))}</div>`;
  const marker = '<tr><td style="padding:26px 40px 36px">';
  const html = email.html.includes(marker) ? email.html.replace(marker, marker + block) : email.html;
  return { ...email, html, text: `${clean}\n\n${email.text}` };
}

export type StudioEmailKind = 'confirmation' | 'shipped' | 'pickup' | 'thanks' | 'care' | 'review' | 'note';

/** The emails offered in the admin, in the order they usually happen. */
export const STUDIO_EMAIL_KINDS: Array<{ kind: StudioEmailKind; label: string; hint: string }> = [
  { kind: 'confirmation', label: 'Order receipt', hint: 'What they bought and paid, sent again.' },
  { kind: 'shipped', label: 'It’s on its way', hint: 'Shipped, with tracking if it’s saved on the order.' },
  { kind: 'pickup', label: 'Ready for pickup', hint: 'It’s finished; message us to pick a time.' },
  { kind: 'thanks', label: 'Thank you', hint: 'After it’s delivered or picked up. Can include a discount code.' },
  { kind: 'care', label: 'Care guide', hint: 'How to clean, dry and store the bag.' },
  { kind: 'review', label: 'Ask for a review', hint: 'A link to leave a review on the shop.' },
  { kind: 'note', label: 'Personal note', hint: 'Write your own message.' },
];

/** Why an email makes no sense for an order, or "". Either one fits while nobody has chosen pickup or shipping. */
export function whyEmailDoesntFit(kind: StudioEmailKind, order: EmailOrder): string {
  if (kind !== 'shipped' && kind !== 'pickup') return '';
  const delivery = orderDelivery(order);
  if (delivery === 'in-person') return 'The customer took this bag home, so there’s nothing to ship or pick up.';
  if (delivery === 'pickup' && kind === 'shipped') return 'This is a pickup order. Send “Ready for pickup” instead.';
  if (delivery === 'shipping' && kind === 'pickup') return 'This order ships. Send “It’s on its way” instead.';
  return '';
}

export const emailFits = (kind: StudioEmailKind, order: EmailOrder): boolean => !whyEmailDoesntFit(kind, order);

/** To the studio: a buyer left a review that's waiting for approval. */
export function newReviewNoticeEmail(review: { rating: number; customerFirstName: string; bagName?: string; text: string; photoUrl?: string }): BuiltEmail {
  const stars = '★★★★★'.slice(0, Math.max(1, Math.min(5, Math.round(review.rating || 0))));
  const bag = String(review.bagName || 'their bag');
  const body =
    p(`<span style="color:${C.gold};font-size:18px;letter-spacing:2px">${stars}</span>`) +
    p(`<strong>${escapeEmailHtml(review.customerFirstName)}</strong> reviewed ${escapeEmailHtml(bag)}:`) +
    `<div style="margin:0 0 18px;padding:14px 16px;background:${C.ivory};border-left:3px solid ${C.gold}">${p(escapeEmailHtml(review.text).replace(/\n/g, '<br>'))}</div>` +
    p(review.photoUrl ? 'They added a photo (above).' : 'No photo.') +
    p('It won’t show on the shop until you approve it.') +
    button('Approve or hide it', `${SITE}/admin/reviews`);
  const text = [
    `New review to approve: ${stars} from ${review.customerFirstName}`,
    '',
    `${review.customerFirstName} reviewed ${bag}:`,
    review.text,
    '',
    review.photoUrl ? `Photo: ${review.photoUrl}` : 'No photo.',
    '',
    `Approve or hide it: ${SITE}/admin/reviews`,
  ].join('\n');
  return {
    subject: `New review to approve: ${stars} from ${review.customerFirstName}`,
    html: layout({ preheader: 'Waiting for your approval.', heading: 'New review', body, photoUrl: review.photoUrl }),
    text,
  };
}

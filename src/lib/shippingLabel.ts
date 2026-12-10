/**
 * Printable shipping (address) labels for studio orders.
 *
 * These are address labels only: they carry the studio return address, the
 * customer's name and address and the order number. Postage is bought
 * separately (Post Office, Pirate Ship, etc.) and the tracking number is then
 * pasted into the order as before. Nothing here writes to the server.
 */

import { isPickupOrder } from './orderPayments';

export type ShippingLabelSize = '4x6' | 'letter';

export const DEFAULT_RETURN_ADDRESS = 'Hook & Chain Studio\nDallas, TX 75219';
export const RETURN_ADDRESS_STORAGE_KEY = 'hc_label_return_address';

export interface ShippingLabelData {
  orderId: string;
  toName: string;
  toLines: string[];
  fromLines: string[];
  itemSummary: string;
  carrier: string;
  trackingNumber: string;
  warnings: string[];
}

const US_STATE_ZIP = /\b[A-Z]{2}\s+\d{5}(-\d{4})?\b/i;
const ZIP = /\b\d{5}(-\d{4})?\b/;

function cleanLine(line: string): string {
  return line.replace(/\s+/g, ' ').trim();
}

/**
 * Turns a free-text address into printable lines.
 * Newlines are kept as written. A one-line, comma-separated address such as
 * "123 Main St, Apt 4, Dallas, TX 75219" becomes
 * ["123 Main St", "Apt 4", "Dallas, TX 75219"].
 */
export function splitAddressLines(raw: unknown): string[] {
  const text = String(raw ?? '').replace(/\r/g, '').trim();
  if (!text) return [];

  const written = text.split('\n').map(cleanLine).filter(Boolean);
  if (written.length > 1) return written;

  const parts = text.split(',').map(cleanLine).filter(Boolean);
  if (parts.length < 3) return parts.length ? [parts.join(', ')] : [];

  let tail = parts.slice(-2);
  let head = parts.slice(0, -2);
  // "..., Dallas, TX, 75219" -> keep city, state and ZIP together.
  if (/^\d{5}(-\d{4})?$/.test(tail[1]) && head.length > 1) {
    tail = [parts[parts.length - 3], `${parts[parts.length - 2]} ${parts[parts.length - 1]}`];
    head = parts.slice(0, -3);
  }
  // A trailing country ("USA", "United States") stays on its own line.
  if (/^(usa|us|u\.s\.a?\.?|united states( of america)?)$/i.test(tail[1]) && head.length > 1) {
    return [...head.slice(0, -1), `${head[head.length - 1]}, ${tail[0]}`, tail[1]];
  }
  return [...head, tail.join(', ')];
}

export function orderLabelId(order: any): string {
  return String(order?.orderId || order?.id || '').trim();
}

export function orderItemSummary(order: any): string {
  const model = String(
    order?.recipeName || order?.bagName || order?.model || order?.baseModel || ''
  ).trim();
  const color = String(order?.yarnColorName || order?.selectedColor || order?.color || '').trim();
  return [model, color].filter(Boolean).join(' · ');
}

export function buildShippingLabelData(
  order: any,
  options: { returnAddress?: string; toName?: string; toAddress?: string } = {}
): ShippingLabelData {
  const toName = cleanLine(
    options.toName ?? String(order?.customerName || '')
  );
  const toLines = splitAddressLines(options.toAddress ?? order?.shippingAddress);
  const fromLines = splitAddressLines(options.returnAddress ?? DEFAULT_RETURN_ADDRESS);

  const warnings: string[] = [];
  if (isPickupOrder(order)) warnings.push('This order is set for studio pickup.');
  if (!toName) warnings.push('Add the customer’s name.');
  if (!toLines.length) {
    warnings.push('This order has no shipping address yet.');
  } else if (!ZIP.test(toLines.join(' '))) {
    warnings.push('The address has no ZIP code.');
  } else if (!US_STATE_ZIP.test(toLines.join(' '))) {
    warnings.push('Check the state and ZIP code (for example “TX 75219”).');
  }
  if (!fromLines.length) warnings.push('Add your return address.');

  return {
    orderId: orderLabelId(order),
    toName,
    toLines,
    fromLines,
    itemSummary: orderItemSummary(order),
    carrier: String(order?.carrier || '').trim(),
    trackingNumber: String(order?.trackingNumber || '').trim(),
    warnings,
  };
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function lines(values: string[]): string {
  return values.map((v) => `<div>${escapeHtml(v)}</div>`).join('');
}

/** The label's inner markup, shared by the on-screen preview and the print page. */
export function renderShippingLabelBody(data: ShippingLabelData): string {
  const meta = [
    data.orderId ? `Order ${escapeHtml(data.orderId)}` : '',
    data.itemSummary ? escapeHtml(data.itemSummary) : '',
  ]
    .filter(Boolean)
    .join(' &middot; ');

  return `
<div class="hc-label">
  <div class="hc-from">
    <div class="hc-tag">From</div>
    ${lines(data.fromLines)}
  </div>
  <div class="hc-to">
    <div class="hc-tag">Ship to</div>
    <div class="hc-to-name">${escapeHtml(data.toName)}</div>
    <div class="hc-to-lines">${lines(data.toLines)}</div>
  </div>
  <div class="hc-foot">
    <div>${meta}</div>
    <div class="hc-handle">Handmade in Dallas &middot; Handle with care</div>
  </div>
</div>`;
}

export const SHIPPING_LABEL_CSS = `
.hc-label { box-sizing: border-box; width: 4in; height: 6in; padding: 0.3in; border: 1px dashed #a8a29e;
  display: flex; flex-direction: column; font-family: Arial, Helvetica, sans-serif; color: #000; background: #fff; }
.hc-tag { font-size: 8pt; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #444; margin-bottom: 2pt; }
.hc-from { font-size: 9pt; line-height: 1.3; padding-bottom: 0.15in; border-bottom: 2px solid #000; }
.hc-to { flex: 1; display: flex; flex-direction: column; justify-content: center; padding: 0.2in 0 0.2in 0.25in; }
.hc-to-name { font-size: 16pt; font-weight: 700; line-height: 1.25; }
.hc-to-lines { font-size: 15pt; line-height: 1.3; }
.hc-foot { border-top: 1px solid #000; padding-top: 0.08in; font-size: 8pt; line-height: 1.35; }
.hc-handle { color: #444; }
`;

/** A complete document for printing one or more labels. */
export function renderShippingLabelDocument(
  labels: ShippingLabelData[],
  size: ShippingLabelSize = '4x6'
): string {
  const page =
    size === '4x6'
      ? '@page { size: 4in 6in; margin: 0; } .hc-label { border: none; }'
      : '@page { size: letter; margin: 0.5in; }';
  const bodies = labels
    .map((label) => `<section class="hc-page">${renderShippingLabelBody(label)}</section>`)
    .join('');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Shipping label</title>
<style>
html, body { margin: 0; padding: 0; background: #fff; }
${SHIPPING_LABEL_CSS}
${page}
.hc-page { break-after: page; page-break-after: always; }
.hc-page:last-child { break-after: auto; page-break-after: auto; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
</style></head><body>${bodies}</body></html>`;
}

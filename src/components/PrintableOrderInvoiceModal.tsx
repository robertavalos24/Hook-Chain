import React from 'react';
import { Printer, Download, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import CloseOnEscape from './CloseOnEscape';
import {
  normalizeOrderPayments,
  paymentInWords,
  paymentNote,
  roundCurrency,
  OrderPaymentEntry,
} from '../lib/orderPayments';
import { customerRealName } from '../lib/customerName';
import { CUSTOM_DEPOSIT } from '../lib/registerSale';
import { bagColour, bagNameFrom, lineNames, orderLines, orderMaterial, ownBagName } from '../lib/saleMaterial';
import { howSold, orderDelivery, placeInWords } from '../lib/salePlace';

export const INVOICE_FOOTER_TEXT =
  'Free shipping or Dallas studio pickup · Ships in 3–5 business days';
/** For a sale that isn't shipped, or that nobody has asked about yet. */
const PLAIN_FOOTER_TEXT = 'Thank you for shopping with us.';

export interface InvoiceLineItem {
  name: string;
  details: string;
  quantity: number;
  /** For all of them together. */
  amount: number;
}

export interface PrintableOrderInvoiceData {
  orderId: string;
  orderDate: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryMethodLabel: string;
  shippingAddress: string;
  /** Whether the list ends with the row for free shipping or pickup. */
  shippingRow: boolean;
  items: InvoiceLineItem[];
  /** What the register took off, or added, so the lines come to the total. */
  adjustment: { name: string; amount: number } | null;
  addOns: string[];
  total: number;
  estimatedPrice: number | null;
  finalPriceReason: string;
  overpaidAmount: number;
  payments: Array<{
    id: string;
    date: string;
    words: string;
    amount: number;
    note?: string;
  }>;
  amountPaid: number;
  balanceDue: number;
  isPaidInFull: boolean;
  statusHeadline: string;
  footer: string;
  /** The gift slip: what is inside, and how it was made. */
  giftBags: string;
  madeBy: string;
}

const NAME_FIELDS = ['recipeName', 'bagName', 'model', 'baseModel'];

/** What a register sale or a pay link charged for. A lower total is a discount; a deposit is only part of the price. */
function saleOnInvoice(order: any, total: number): Pick<PrintableOrderInvoiceData, 'items' | 'adjustment'> {
  const bags = bagNameFrom(order, NAME_FIELDS, 'Handmade bag');
  const colour = bagColour(order);
  const one = (name: string) => ({
    items: [{ name, details: colour ? `Colorway: ${colour}` : '', quantity: 1, amount: total }],
    adjustment: null,
  });
  if (order.orderType === CUSTOM_DEPOSIT) return one(`Deposit: ${bags}`);

  const lines = orderLines(order).filter((line) => line.name);
  const listed = roundCurrency(lines.reduce((sum, line) => sum + line.price * line.quantity, 0));
  if (ownBagName(order, NAME_FIELDS) || listed <= 0) return one(bags);

  const difference = roundCurrency(total - listed);
  return {
    items: lines.map((line) => ({ name: line.name, details: '', quantity: line.quantity, amount: roundCurrency(line.price * line.quantity) })),
    adjustment: Math.abs(difference) > 0.009 ? { name: difference < 0 ? 'Discount' : 'Price adjustment', amount: difference } : null,
  };
}

export function buildPrintableOrderInvoiceData(
  order: any
): PrintableOrderInvoiceData {
  const norm = normalizeOrderPayments(order);
  const orderId = String(order?.id || order?.orderId || 'HC-ORDER');
  const rawDate = order?.createdAt || order?.date || new Date().toISOString();
  const parsedDate = new Date(rawDate);
  const orderDate = Number.isNaN(parsedDate.getTime())
    ? String(rawDate)
    : parsedDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

  const customerName = customerRealName(order) || 'Customer';
  const customerEmail = String(
    order?.customerEmail || order?.customerContact || ''
  );
  const customerPhone = String(order?.customerPhone || '');

  // The register, a pay link or Square: the sale has no style, finish or delivery of its own.
  const atRegister = howSold(order) !== '';
  const delivery = orderDelivery(order);
  const place = placeInWords(order);
  const deliveryMethodLabel =
    delivery === 'in-person'
      ? `Bought ${place ? `at ${place}` : 'in person'}`
      : delivery === 'pickup'
      ? 'Dallas Studio Pickup (75219) — $0.00'
      : delivery === 'shipping'
      ? 'Free Insured Shipping — $0.00'
      : `${order.orderType === CUSTOM_DEPOSIT ? 'When it’s finished, we’ll' : 'We’ll'} be in touch about pickup or shipping.`;
  const shippingAddress =
    delivery === 'pickup'
      ? 'Dallas Studio (Oak Lawn, 75219)'
      : delivery === 'shipping'
      ? String(order?.shippingAddress || 'Standard Carrier Delivery')
      : '';
  const shippingRow = delivery === 'pickup' || delivery === 'shipping';

  const bagModel = String(
    order?.recipeName ||
      order?.bagName ||
      order?.model ||
      order?.baseModel ||
      'Handcrafted Artisan Bag'
  );
  const colorway = String(
    order?.yarnColorName || order?.selectedColor || order?.color || 'Signature Colorway'
  );
  const variation = order?.variationName ? ` (${order.variationName})` : '';

  const addOns: string[] = [];
  const breakdown = order?.itemizedBreakdown;
  if (breakdown && typeof breakdown === 'object') {
    if (Array.isArray(breakdown.addOns)) {
      breakdown.addOns.forEach((a: any) => {
        if (a && a.name) {
          const amt = Number(a.amount ?? a.price ?? 0);
          const pctLabel =
            a.type === 'percent' && Number(a.rate) > 0 ? ` (${Number(a.rate)}%)` : '';
          const label = `${a.name}${pctLabel}${amt > 0 ? ` (+$${amt.toFixed(2)})` : ' (Included)'}`;
          if (!addOns.includes(label)) addOns.push(label);
        }
      });
    }
    if (Array.isArray(breakdown.fees)) {
      breakdown.fees.forEach((f: any) => {
        if (f && f.name && Number(f.amount) > 0) {
          const label = `${f.name} (+$${Number(f.amount).toFixed(2)})`;
          if (!addOns.includes(label)) addOns.push(label);
        }
      });
    }
    if (breakdown.overridePrice !== null && breakdown.overridePrice !== undefined) {
      const ovLabel = `Custom Price Override: $${Number(breakdown.overridePrice).toFixed(2)}${
        breakdown.overrideReason ? ` (${breakdown.overrideReason})` : ''
      }`;
      if (!addOns.includes(ovLabel)) addOns.push(ovLabel);
    }
  }
  if (order?.hardwareColor && String(order.hardwareColor) !== 'None') {
    addOns.push(`Hardware: ${order.hardwareColor}`);
  }
  if (order?.liningColor && String(order.liningColor) !== 'None') {
    addOns.push(`Lining: ${order.liningColor}`);
  }
  if (order?.strapStyle) {
    addOns.push(`Strap: ${order.strapStyle}`);
  }
  if (Array.isArray(order?.selectedOptions)) {
    order.selectedOptions.forEach((opt: any) => {
      if (opt && (opt.optionName || opt.name)) {
        const label = `${opt.stepTitle ? `${opt.stepTitle}: ` : ''}${opt.optionName || opt.name}${
          Number(opt.surcharge) > 0 ? ` (+$${Number(opt.surcharge).toFixed(2)})` : ''
        }`;
        if (!addOns.includes(label)) addOns.push(label);
      }
    });
  }
  if (Array.isArray(order?.actualMaterials)) {
    order.actualMaterials.forEach((mat: any) => {
      if (
        mat &&
        mat.name &&
        String(mat.category || '').toLowerCase() !== 'yarn'
      ) {
        const label = `Add-on / Hardware: ${mat.name}`;
        if (!addOns.includes(label)) {
          addOns.push(label);
        }
      }
    });
  }
  if (addOns.length === 0 && !atRegister) {
    addOns.push('Standard Studio Finish (No extra add-ons)');
  }

  let items: InvoiceLineItem[] = [];
  let adjustment: PrintableOrderInvoiceData['adjustment'] = null;
  if (breakdown && typeof breakdown === 'object' && Number(breakdown.basePrice) > 0) {
    items.push({
      name: `${String(breakdown.styleName || bagModel)}${variation} (Base Style)`,
      details: `Colorway: ${String(breakdown.yarnDisplayLabel || colorway)}`,
      quantity: 1,
      amount: roundCurrency(Number(breakdown.basePrice)),
    });
    if (Array.isArray(breakdown.addOns)) {
      breakdown.addOns.forEach((a: any) => {
        if (a && a.name) {
          const amt = roundCurrency(Number(a.amount ?? a.price ?? 0));
          items.push({
            name: `Add-On: ${a.name}`,
            details:
              a.type === 'percent' && Number(a.rate) > 0
                ? `${Number(a.rate)}% of base price`
                : 'Custom studio add-on',
            quantity: 1,
            amount: amt,
          });
        }
      });
    }
    if (
      breakdown.estimatedHours > 0 &&
      breakdown.hourlyRate > 0 &&
      breakdown.includeLaborInPrice !== false
    ) {
      items.push({
        name: `Handcrafted Labor (${Number(breakdown.estimatedHours)} hrs × $${Number(
          breakdown.hourlyRate
        ).toFixed(2)}/hr)`,
        details: breakdown.estimatedMakeTimeLabel || 'Studio handwork',
        quantity: 1,
        amount: roundCurrency(Number(breakdown.laborCost ?? 0)),
      });
    }
    if (Array.isArray(breakdown.fees)) {
      breakdown.fees.forEach((f: any) => {
        if (f && f.name && Number(f.amount) > 0) {
          items.push({
            name: String(f.name),
            details: 'Studio service fee',
            quantity: 1,
            amount: roundCurrency(Number(f.amount)),
          });
        }
      });
    }
    const itemsSum = roundCurrency(items.reduce((sum, it) => sum + it.amount, 0));
    if (Math.abs(norm.total - itemsSum) > 0.009) {
      const diff = roundCurrency(norm.total - itemsSum);
      const reasonText =
        norm.finalPriceReason ||
        breakdown.overrideReason ||
        'Final price adjustment';
      items.push({
        name: `Final Price Adjustment (${reasonText})`,
        details: `Adjusted from estimate $${itemsSum.toFixed(2)} to final price $${norm.total.toFixed(2)}`,
        quantity: 1,
        amount: diff,
      });
    }
  } else if (atRegister || lineNames(order)) {
    ({ items, adjustment } = saleOnInvoice(order, norm.total));
  } else {
    items = [
      {
        name: `${bagModel}${variation}`,
        details: `Colorway: ${colorway}${
          norm.estimatedPrice && Math.abs(norm.estimatedPrice - norm.total) > 0.009
            ? ` · Adjusted from $${norm.estimatedPrice.toFixed(2)} estimate${
                norm.finalPriceReason ? ` (${norm.finalPriceReason})` : ''
              }`
            : ''
        }`,
        quantity: 1,
        amount: norm.total,
      },
    ];
  }

  const formattedPayments = norm.payments.map((p: OrderPaymentEntry, idx) => {
    const d = p.date ? new Date(p.date) : null;
    const dateLabel =
      d && !Number.isNaN(d.getTime())
        ? d.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })
        : String(p.date || '').slice(0, 10) || orderDate;
    return {
      id: String(p.id || `pay_${idx + 1}`),
      date: dateLabel,
      words: paymentInWords(order, p),
      amount: roundCurrency(Number(p.amount)),
      note: paymentNote(p) || undefined,
    };
  });

  const isPaidInFull =
    norm.paymentStatus === 'paid_in_full' ||
    (norm.total > 0 && norm.balanceDue <= 0.009 && norm.amountPaid > 0);

  return {
    orderId,
    orderDate,
    customerName,
    customerEmail,
    customerPhone,
    deliveryMethodLabel,
    shippingAddress,
    shippingRow,
    items,
    adjustment,
    addOns,
    total: norm.total,
    estimatedPrice: norm.estimatedPrice,
    finalPriceReason: norm.finalPriceReason,
    overpaidAmount: norm.overpaidAmount,
    payments: formattedPayments,
    amountPaid: norm.amountPaid,
    balanceDue: norm.balanceDue,
    isPaidInFull,
    statusHeadline:
      norm.overpaidAmount > 0
        ? `OVERPAID BY $${norm.overpaidAmount.toFixed(2)}`
        : isPaidInFull
        ? 'PAID IN FULL'
        : `BALANCE DUE: $${norm.balanceDue.toFixed(2)}`,
    footer: shippingRow ? INVOICE_FOOTER_TEXT : PLAIN_FOOTER_TEXT,
    giftBags: atRegister ? bagNameFrom(order, NAME_FIELDS, 'Handmade bag') : items[0]?.name || 'Handmade bag',
    madeBy: `${orderMaterial(order) === 'crochet' ? 'Crocheted by hand' : 'Handmade'} in Dallas, Texas. hookandchain.co`,
  };
}

/** "-$15.00" */
const signedAmount = (amount: number) => `${amount < 0 ? '-' : ''}$${Math.abs(amount).toFixed(2)}`;

/** The second half of the PDF fonts' own letters: accents, curly quotes, dashes. */
const PDF_LETTERS = new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 128 }, (_, i) => i + 128));
/** Letters those fonts don't have, and that don't come apart into a plain letter and an accent. */
const PLAIN_LETTERS: Record<string, string> = { Ł: 'L', ł: 'l', Đ: 'D', đ: 'd', ı: 'i' };

/** Keeps a name as it is written as far as the PDF's fonts can, and the file itself in plain characters. */
function escapePdfText(input: string): string {
  return Array.from(String(input || '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f]/g, ''))
    .map((letter) => {
      if (/[\\()]/.test(letter)) return `\\${letter}`;
      if (letter <= '~') return letter;
      const at = PDF_LETTERS.indexOf(letter);
      if (at >= 0) return `\\${(at + 128).toString(8)}`;
      return PLAIN_LETTERS[letter] || letter.normalize('NFD').replace(/[^\x20-\x7e]/g, '');
    })
    .join('');
}

/**
 * Generates a valid standalone PDF 1.4 document containing all invoice fields
 * so "Download PDF" works reliably without external dependencies or popups.
 */
export function generateOrderInvoicePdfBytes(order: any): Uint8Array {
  const inv = buildPrintableOrderInvoiceData(order);
  const lines: Array<{ text: string; bold?: boolean; size?: number; yGap?: number }> = [
    { text: 'HOOK & CHAIN STUDIO', bold: true, size: 16, yGap: 22 },
    { text: 'Handcrafted Slow-Fashion Bags - Dallas, TX 75219 (hookandchain.co)', size: 10, yGap: 18 },
    { text: '--------------------------------------------------------------------------', size: 10, yGap: 16 },
    { text: `INVOICE / RECEIPT - ORDER #${inv.orderId}`, bold: true, size: 13, yGap: 18 },
    { text: `Date: ${inv.orderDate}`, size: 10, yGap: 14 },
    { text: `Customer: ${inv.customerName}${inv.customerEmail ? ` (${inv.customerEmail})` : ''}`, size: 10, yGap: 14 },
    { text: inv.shippingRow ? `Fulfillment: ${inv.deliveryMethodLabel}` : inv.deliveryMethodLabel, size: 10, yGap: 18 },
    { text: 'ITEMS & ADD-ONS:', bold: true, size: 11, yGap: 15 },
  ];

  inv.items.forEach((item) => {
    lines.push({
      text: `${item.quantity}x ${item.name} - $${item.amount.toFixed(2)}`,
      bold: true,
      size: 10,
      yGap: 14,
    });
    if (!item.details) return;
    lines.push({
      text: `   ${item.details}`,
      size: 9,
      yGap: 13,
    });
  });
  if (inv.adjustment) {
    lines.push({ text: `${inv.adjustment.name}: ${signedAmount(inv.adjustment.amount)}`, size: 10, yGap: 14 });
  }

  inv.addOns.forEach((addon) => {
    lines.push({
      text: `   + ${addon}`,
      size: 9,
      yGap: 13,
    });
  });

  lines.push({
    text: '--------------------------------------------------------------------------',
    size: 10,
    yGap: 16,
  });
  lines.push({
    text: `ORDER TOTAL: $${inv.total.toFixed(2)}`,
    bold: true,
    size: 12,
    yGap: 18,
  });

  lines.push({
    text: `PAYMENTS RECORDED (${inv.payments.length}):`,
    bold: true,
    size: 11,
    yGap: 15,
  });

  if (inv.payments.length === 0) {
    lines.push({
      text: '   No payments recorded yet ($0.00)',
      size: 10,
      yGap: 14,
    });
  } else {
    inv.payments.forEach((p) => {
      lines.push({
        text: `   - ${p.date} | ${p.words}: $${p.amount.toFixed(2)}${p.note ? ` [${p.note}]` : ''}`,
        size: 10,
        yGap: 14,
      });
    });
  }

  lines.push({
    text: '--------------------------------------------------------------------------',
    size: 10,
    yGap: 16,
  });
  lines.push({
    text: `TOTAL PAID: $${inv.amountPaid.toFixed(2)}`,
    bold: true,
    size: 11,
    yGap: 16,
  });
  lines.push({
    text: inv.isPaidInFull
      ? 'PAYMENT STATUS: PAID IN FULL ($0.00 Balance Due)'
      : `BALANCE DUE: $${inv.balanceDue.toFixed(2)}`,
    bold: true,
    size: 13,
    yGap: 24,
  });
  lines.push({
    text: inv.footer,
    bold: true,
    size: 10,
    yGap: 16,
  });

  let y = 750;
  const contentOps: string[] = ['BT'];
  lines.forEach((line) => {
    const fontKey = line.bold ? '/F2' : '/F1';
    const fontSize = line.size || 10;
    contentOps.push(`${fontKey} ${fontSize} Tf`);
    contentOps.push(`1 0 0 1 48 ${y} Tm`);
    contentOps.push(`(${escapePdfText(line.text)}) Tj`);
    y -= line.yGap || 14;
  });
  contentOps.push('ET');
  const streamContent = contentOps.join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  objects.forEach((obj) => {
    offsets.push(pdf.length);
    pdf += obj;
  });

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new TextEncoder().encode(pdf);
}

interface PrintableOrderInvoiceModalProps {
  order: any | null;
  onClose: () => void;
}

export const PrintableOrderInvoiceModal: React.FC<
  PrintableOrderInvoiceModalProps
> = ({ order, onClose }) => {
  const [giftSlip, setGiftSlip] = React.useState(false);
  if (!order) return null;

  const invoice = buildPrintableOrderInvoiceData(order);

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleDownloadPdf = () => {
    const pdfBytes = generateOrderInvoicePdfBytes(order);
    const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HookAndChain-Invoice-${invoice.orderId}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div
      data-testid="printable-invoice-modal"
      className="fixed inset-0 z-50 bg-stone-900/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0"
      onClick={onClose}
    >
      <CloseOnEscape close={onClose} />
      <div
        className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-stone-200 overflow-hidden my-auto animate-fadeIn print:shadow-none print:border-none print:max-w-none print:rounded-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar (Hidden when printing) */}
        <div className="px-6 py-4 bg-[#FAF8F5] border-b border-stone-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2">
            <Printer size={17} className="text-[#7A5D33]" />
            <span className="font-serif font-bold text-base text-[#1C1917]">
              Invoice and receipt
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="invoice-gift-slip-toggle"
              onClick={() => setGiftSlip((v) => !v)}
              aria-pressed={giftSlip}
              title="A packing slip with the gift note and no prices"
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border font-mono text-xs font-semibold transition-colors cursor-pointer shadow-2xs ${
                giftSlip
                  ? 'bg-[#1C1917] text-white border-[#1C1917]'
                  : 'bg-white hover:bg-stone-100 text-stone-800 border-stone-300'
              }`}
            >
              <span>{giftSlip ? 'Show invoice' : 'Gift slip'}</span>
            </button>
            <button
              type="button"
              data-testid="invoice-download-pdf-btn"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 font-mono text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
            >
              <Download size={14} />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              data-testid="invoice-print-btn"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1C1917] hover:bg-[#7A5D33] text-white font-mono text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
            >
              <Printer size={14} />
              <span>Print invoice</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/60 transition-colors cursor-pointer"
              title="Close"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {giftSlip && (
          <div
            data-testid="gift-slip-document"
            className="p-10 sm:p-14 text-center text-[#1C1917] bg-white space-y-6"
          >
            <img
              src="/brand/wordmark.png"
              alt="Hook & Chain"
              width={840}
              height={341}
              className="h-12 w-auto object-contain mx-auto"
            />
            <p className="font-serif text-2xl leading-snug">A gift for you</p>
            <p className="text-sm text-stone-600">{invoice.giftBags}</p>
            {order.giftNote ? (
              <p className="font-serif text-xl leading-relaxed max-w-md mx-auto whitespace-pre-line">
                &ldquo;{String(order.giftNote)}&rdquo;
              </p>
            ) : (
              <p className="text-sm text-stone-400 print:hidden">No gift note on this order.</p>
            )}
            <p className="text-xs text-stone-500 pt-6 border-t border-stone-200 max-w-sm mx-auto">
              {invoice.madeBy}
            </p>
          </div>
        )}

        {/* Printable Invoice Body */}
        <div
          data-testid="printable-invoice-document"
          className={`${giftSlip ? 'hidden' : ''} p-6 sm:p-8 space-y-6 text-[#1C1917] bg-white max-h-[82vh] overflow-y-auto print:max-h-none print:overflow-visible`}
        >
          {/* Studio Header with Hook & Chain Logo */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-stone-200">
            <div className="flex items-center gap-3.5">
              <img
                src="/brand/wordmark.png"
                alt="Hook & Chain"
                data-testid="invoice-studio-logo"
                width={840}
                height={341}
                className="h-14 w-auto object-contain"
              />
              <div>
                <h2 className="font-serif font-bold text-xl tracking-tight text-[#1C1917]">
                  Hook &amp; Chain Studio
                </h2>
                <p className="text-xs text-stone-500 font-mono">
                  Slow-Fashion Handcrafted Studio &middot; Dallas, TX 75219
                </p>
              </div>
            </div>

            <div className="sm:text-right font-mono">
              <span className="text-[10px] uppercase tracking-widest text-stone-400 block">
                Official Order Invoice
              </span>
              <div
                data-testid="invoice-order-id"
                className="text-sm font-bold text-[#1C1917] mt-0.5"
              >
                Order #{invoice.orderId}
              </div>
              <div
                data-testid="invoice-order-date"
                className="text-xs text-stone-500 mt-0.5"
              >
                Date: {invoice.orderDate}
              </div>
            </div>
          </div>

          {/* Customer & Fulfillment Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAF8F5] p-4 rounded-xl border border-stone-200 text-xs">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 font-bold block mb-1">
                Billed To (Customer)
              </span>
              <div
                data-testid="invoice-customer-name"
                className="font-serif font-bold text-sm text-[#1C1917]"
              >
                {invoice.customerName}
              </div>
              {invoice.customerEmail && (
                <div className="font-mono text-stone-600 mt-0.5">
                  {invoice.customerEmail}
                </div>
              )}
              {invoice.customerPhone && (
                <div className="font-mono text-stone-600 mt-0.5">
                  {invoice.customerPhone}
                </div>
              )}
            </div>

            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 font-bold block mb-1">
                Fulfillment &amp; Delivery
              </span>
              <div data-testid="invoice-delivery" className="font-semibold text-stone-900">
                {invoice.deliveryMethodLabel}
              </div>
              {invoice.shippingAddress && (
                <div className="text-stone-600 mt-0.5">
                  {invoice.shippingAddress}
                </div>
              )}
            </div>
          </div>

          {/* Items & Add-ons Table */}
          <div>
            <h3 className="text-[11px] font-mono uppercase tracking-wider text-stone-500 font-bold mb-2">
              Commissioned Items &amp; Add-Ons
            </h3>
            <div className="rounded-xl border border-stone-200 overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-stone-50 border-b border-stone-200 font-mono text-[10.5px] uppercase tracking-wider text-stone-500">
                    <th className="py-2.5 px-4">Item &amp; Specifications</th>
                    <th className="py-2.5 px-3 text-center w-16">Qty</th>
                    <th className="py-2.5 px-4 text-right w-28">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {invoice.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-3 px-4">
                        <div
                          data-testid="invoice-item-name"
                          className="font-serif font-bold text-sm text-[#1C1917]"
                        >
                          {item.name}
                        </div>
                        {item.details && (
                          <div className="text-stone-600 text-xs mt-0.5">
                            {item.details}
                          </div>
                        )}
                        {invoice.addOns.length > 0 && (
                          <ul className="mt-1.5 space-y-0.5 text-[11px] text-stone-500 font-mono">
                            {invoice.addOns.map((addon, aIdx) => (
                              <li key={aIdx}>&bull; {addon}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-stone-700">
                        {item.quantity}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-stone-900">
                        ${item.amount.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                  {invoice.adjustment && (
                    <tr data-testid="invoice-adjustment">
                      <td colSpan={2} className="py-2.5 px-4 text-stone-600">
                        {invoice.adjustment.name}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-stone-900">
                        {signedAmount(invoice.adjustment.amount)}
                      </td>
                    </tr>
                  )}
                  {invoice.shippingRow && (
                    <tr className="bg-stone-50/60">
                      <td className="py-2.5 px-4 text-stone-600 font-mono text-[11px]">
                        Shipping / Dallas Studio Pickup
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-stone-500">
                        1
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-emerald-800">
                        $0.00 (Free)
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Payments Ledger & Balance Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            {/* Every Payment with Date and Method */}
            <div className="rounded-xl border border-stone-200 p-4 bg-stone-50/50 space-y-2">
              <span className="text-[10.5px] font-mono uppercase tracking-wider text-stone-500 font-bold block">
                Payments Recorded ({invoice.payments.length})
              </span>
              {invoice.payments.length === 0 ? (
                <p className="text-xs text-stone-500 font-mono py-2">
                  No payments recorded yet ($0.00).
                </p>
              ) : (
                <div
                  data-testid="invoice-payments-list"
                  className="divide-y divide-stone-200/70 text-xs"
                >
                  {invoice.payments.map((p) => (
                    <div
                      key={p.id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-mono font-semibold text-stone-800">
                          {p.words}
                        </div>
                        <div className="text-[10.5px] font-mono text-stone-500">
                          {p.date}
                          {p.note ? ` · ${p.note}` : ''}
                        </div>
                      </div>
                      <div className="font-mono font-bold text-emerald-800">
                        ${p.amount.toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Totals & Balance Due / PAID IN FULL */}
            <div className="rounded-xl border border-stone-200 p-4 bg-[#FAF8F5] space-y-2.5 text-xs">
              {invoice.estimatedPrice !== null &&
                Math.abs(invoice.estimatedPrice - invoice.total) > 0.009 && (
                  <div
                    data-testid="invoice-estimate-row"
                    className="flex items-center justify-between text-stone-500"
                  >
                    <span>Initial Estimate:</span>
                    <span className="font-mono line-through">
                      ${invoice.estimatedPrice.toFixed(2)}
                    </span>
                  </div>
                )}
              <div className="flex items-center justify-between">
                <span className="text-stone-600">
                  {invoice.estimatedPrice !== null &&
                  Math.abs(invoice.estimatedPrice - invoice.total) > 0.009
                    ? 'Final Order Price:'
                    : 'Order Total:'}
                </span>
                <span
                  data-testid="invoice-total-amount"
                  className="font-mono font-bold text-sm text-[#1C1917]"
                >
                  ${invoice.total.toFixed(2)}
                </span>
              </div>
              {invoice.finalPriceReason &&
                invoice.estimatedPrice !== null &&
                Math.abs(invoice.estimatedPrice - invoice.total) > 0.009 && (
                  <div
                    data-testid="invoice-final-price-reason"
                    className="text-[11px] font-mono text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1"
                  >
                    Price adjustment reason: {invoice.finalPriceReason}
                  </div>
                )}
              <div className="flex items-center justify-between">
                <span className="text-stone-600">Total Paid:</span>
                <span
                  data-testid="invoice-amount-paid"
                  className="font-mono font-bold text-emerald-800"
                >
                  ${invoice.amountPaid.toFixed(2)}
                </span>
              </div>

              {invoice.overpaidAmount > 0 && (
                <div
                  data-testid="invoice-overpaid-badge"
                  className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 font-mono text-xs font-bold flex items-center justify-between"
                >
                  <span>Overpaid by ${invoice.overpaidAmount.toFixed(2)}</span>
                  <span className="text-[10px] font-normal">Refund in Square</span>
                </div>
              )}

              <div className="pt-2.5 border-t border-stone-200 flex items-center justify-between">
                <span className="font-serif font-bold text-sm text-[#1C1917]">
                  {invoice.isPaidInFull ? 'Payment Status:' : 'Balance Due:'}
                </span>
                {invoice.isPaidInFull ? (
                  <span
                    data-testid="invoice-paid-in-full-badge"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 font-mono text-xs font-bold"
                  >
                    <CheckCircle2 size={13} className="text-emerald-700" />
                    <span>PAID IN FULL</span>
                  </span>
                ) : (
                  <span
                    data-testid="invoice-balance-due-amount"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-100 text-amber-950 border border-amber-300 font-mono text-sm font-bold"
                  >
                    <AlertTriangle size={13} className="text-amber-800" />
                    <span>${invoice.balanceDue.toFixed(2)}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Mandatory Shipping / Pickup Footer */}
          <div
            data-testid="invoice-footer"
            className="pt-4 border-t border-stone-200 text-center font-mono text-xs font-semibold text-stone-700"
          >
            {invoice.footer}
          </div>
        </div>
      </div>
    </div>
  );
};

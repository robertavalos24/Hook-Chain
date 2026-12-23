import React, { useState, useEffect } from 'react';
import { formatNeededBy, isNeededByTight } from '../lib/neededBy';
import { orderPlacedDate } from '../lib/studioTodo';
import { dollars } from '../lib/money';
import { withEmailNotice } from '../lib/orderStatusEmail';
import {
  CheckCircle2,
  AlertTriangle,
  DollarSign,
  Link2,
  Copy,
  Check,
  QrCode,
  X,
  ExternalLink,
  RefreshCw,
  Pencil,
  Trash2,
  Lock,
  Printer,
  Mail,
  Truck,
  MapPin,
  Tag,
} from 'lucide-react';
import CloseOnEscape from './CloseOnEscape';
import {
  applyOrderPaymentFields,
  normalizeOrderPayments,
  roundCurrency,
  OrderPaymentEntry,
  SHIPPING_CARRIERS,
  ShippingCarrier,
  normalizeShippingCarrier,
  getCarrierTrackingUrl,
  isPickupOrder,
} from '../lib/orderPayments';
import {
  OrderActivityTimeline,
  OrderMessagesTimeline,
} from './OrderActivityTimeline';

export function getAdminAuthHeaders(
  extraHeaders?: Record<string, string>
): Record<string, string> {
  const token =
    typeof window !== 'undefined' ? sessionStorage.getItem('hc_admin_token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extraHeaders || {}),
  };
}

/**
 * The line a pop-up shows when the shop's records did not take a change. The technical reason goes to the browser's
 * console for whoever looks after the site; it is never shown on screen.
 */
function notDone(what: string, reason?: unknown): string {
  if (reason !== undefined) console.error(what, reason);
  return `${what} Check your connection and try again.`;
}

/** "Order #123 for Ana Ruiz", or just "Order #123" when the order has no name. */
function orderLine(orderId: string, customerName?: string): string {
  const name = String(customerName || '').trim();
  return name ? `Order #${orderId} for ${name}` : `Order #${orderId}`;
}

export interface OrderTrackingAndPickupControlProps {
  order: any;
  onOrderUpdated?: (updatedOrder: any) => void;
  compact?: boolean;
  /** Show the full box straight away, even before the order reaches that step. */
  startOpen?: boolean;
  /** Adds a "Print address label" link to the tracking box. */
  onPrintLabel?: (order: any) => void;
  /** Adds a "Close" link, for a box the studio opened by hand. */
  onClose?: () => void;
}

/**
 * True once an order has reached the pickup / shipping step (or already has
 * tracking saved), so the pickup button or tracking box belongs on screen.
 */
export function isOrderAtHandoverStep(order: any): boolean {
  const status = String(order?.status || '').trim().toLowerCase();
  if (isPickupOrder(order)) return /pickup|picked up/.test(status);
  return (
    status.includes('crochet') ||
    status === 'in progress' ||
    status === 'shipped' ||
    Boolean(String(order?.trackingNumber || '').trim())
  );
}

export const OrderTrackingAndPickupControl: React.FC<
  OrderTrackingAndPickupControlProps
> = ({ order, onOrderUpdated, compact = false, startOpen = false, onPrintLabel, onClose }) => {
  const orderId = String(order?.id || order?.orderId || '');
  const pickup = isPickupOrder(order);
  const [carrier, setCarrier] = useState<ShippingCarrier>(() =>
    normalizeShippingCarrier(order?.carrier)
  );
  const [trackingNumber, setTrackingNumber] = useState<string>(() =>
    String(order?.trackingNumber || '')
  );
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Early on (new, delayed) the pickup / tracking box folds into a small link,
  // so each order shows its next step first. Tapping the link opens it.
  const [isOpenedEarly, setIsOpenedEarly] = useState(false);

  useEffect(() => {
    setCarrier(normalizeShippingCarrier(order?.carrier));
    setTrackingNumber(String(order?.trackingNumber || ''));
    setErrorMsg(null);
  }, [order?.id, order?.orderId, order?.carrier, order?.trackingNumber, order?.status]);

  if (!order || !orderId) return null;

  const isDonation =
    String(order?.status || '').toLowerCase().includes('donat') ||
    String(order?.orderType || order?.tenderType || '').toUpperCase() === 'DONATION';
  if (isDonation) return null;

  const handleSaveTracking = async (e?: React.MouseEvent | React.FormEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const cleanTracking = trackingNumber.trim();
    setIsSaving(true);
    setErrorMsg(null);
    setSavedNotice(null);
    try {
      const payload: Record<string, any> = {
        carrier,
        trackingNumber: cleanTracking,
        saveTracking: true,
        ...(cleanTracking ? { status: 'Shipped' } : {}),
      };
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: 'PUT',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `status ${res.status}`);
      }
      const updated = applyOrderPaymentFields(data.order);
      if (onOrderUpdated) {
        onOrderUpdated(updated);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hc-admin-data-refresh'));
      }
      const notice = withEmailNotice(cleanTracking ? 'Saved. Order marked as shipped.' : 'Saved', data.emailing, updated);
      setSavedNotice(notice);
      setTimeout(() => setSavedNotice(null), Math.max(2500, notice.length * 80));
    } catch (err: any) {
      setErrorMsg(notDone("The tracking number wasn't saved.", err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkPickedUp = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsSaving(true);
    setErrorMsg(null);
    setSavedNotice(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: 'PUT',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({
          markPickedUp: true,
          status: 'Picked Up',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `status ${res.status}`);
      }
      const updated = applyOrderPaymentFields(data.order);
      if (onOrderUpdated) {
        onOrderUpdated(updated);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hc-admin-data-refresh'));
      }
      setSavedNotice('Marked as picked up');
      setTimeout(() => setSavedNotice(null), 2500);
    } catch (err: any) {
      setErrorMsg(notDone("The order wasn't marked as picked up.", err));
    } finally {
      setIsSaving(false);
    }
  };

  const savedTracking = String(order?.trackingNumber || '').trim();
  const savedCarrier = normalizeShippingCarrier(order?.carrier || carrier);
  const trackingUrl = savedTracking
    ? getCarrierTrackingUrl(savedCarrier, savedTracking)
    : '';
  const isAlreadyPickedUp =
    String(order?.status || '').trim().toLowerCase() === 'picked up';
  const showFullControl = startOpen || isOpenedEarly || isOrderAtHandoverStep(order);
  // The same test the server uses before it sends the "shipped" email.
  const contactEmail = String(order?.customerEmail || (String(order?.customerContact || '').includes('@') ? order.customerContact : '') || '').trim();
  const hasCustomerEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contactEmail);
  const boxLinkClass =
    'min-h-[40px] inline-flex items-center text-[12px] text-stone-600 hover:text-stone-900 underline underline-offset-2 cursor-pointer';

  if (!showFullControl) {
    return (
      <div className={compact ? 'mt-2' : 'mt-2.5'} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          data-testid={`${pickup ? 'open-pickup' : 'open-tracking'}-controls-${orderId}`}
          onClick={() => setIsOpenedEarly(true)}
          className="min-h-[36px] inline-flex items-center gap-1.5 text-[12px] text-stone-500 hover:text-stone-900 underline underline-offset-2 cursor-pointer"
        >
          {pickup ? <MapPin size={12} /> : <Truck size={12} />}
          <span>{pickup ? 'Picked up already? Mark it here' : 'Shipped already? Add tracking'}</span>
        </button>
      </div>
    );
  }

  if (pickup) {
    return (
      <div
        data-testid={`order-pickup-controls-${orderId}`}
        className={`rounded-xl bg-[#FAF8F5] border border-stone-200/90 ${
          compact ? 'p-2.5 mt-2' : 'p-3 mt-2.5'
        } space-y-2`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-stone-700">
            <MapPin size={12} className="text-[#7A5D33] shrink-0" />
            <span>Dallas studio pickup (75219)</span>
          </span>
          {isAlreadyPickedUp ? (
            <span
              data-testid={`order-picked-up-badge-${orderId}`}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-bold"
            >
              <CheckCircle2 size={12} className="text-emerald-700" />
              <span>Picked up</span>
            </span>
          ) : (
            <button
              type="button"
              data-testid={`mark-picked-up-btn-${orderId}`}
              onClick={handleMarkPickedUp}
              disabled={isSaving}
              className="w-full sm:w-auto min-h-[44px] px-3.5 py-2 rounded-lg bg-[#1C1917] hover:bg-[#7A5D33] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 size={13} />
              <span>{isSaving ? 'Saving…' : 'Mark as picked up'}</span>
            </button>
          )}
        </div>
        {savedNotice && (
          <p className="text-[11px] text-emerald-700 font-semibold">
            {savedNotice}
          </p>
        )}
        {errorMsg && (
          <p className="text-[11px] text-rose-700 font-semibold">
            {errorMsg}
          </p>
        )}
        {onClose && (
          <div className="flex justify-end">
            <button type="button" data-testid={`order-handover-close-${orderId}`} onClick={onClose} className={boxLinkClass}>
              Close
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid={`order-tracking-controls-${orderId}`}
      className={`rounded-xl bg-[#FAF8F5] border border-stone-200/90 ${
        compact ? 'p-2.5 mt-2' : 'p-3 mt-2.5'
      } space-y-2`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <select
          aria-label="Carrier"
          data-testid={`order-carrier-select-${orderId}`}
          value={carrier}
          onChange={(e) => setCarrier(e.target.value as ShippingCarrier)}
          className="w-full sm:w-28 min-h-[44px] px-2.5 py-2 bg-white border border-stone-300 rounded-lg text-xs font-semibold text-stone-900 focus:outline-none focus:border-[#7A5D33]"
        >
          {SHIPPING_CARRIERS.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <input
          type="text"
          aria-label="Tracking number"
          data-testid={`order-tracking-input-${orderId}`}
          value={trackingNumber}
          onChange={(e) => setTrackingNumber(e.target.value)}
          placeholder="Tracking number"
          className="w-full sm:flex-1 min-h-[44px] px-3 py-2 bg-white border border-stone-300 rounded-lg text-xs text-stone-900 focus:outline-none focus:border-[#7A5D33]"
        />

        <button
          type="button"
          data-testid={`save-tracking-btn-${orderId}`}
          onClick={handleSaveTracking}
          disabled={isSaving}
          className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-lg bg-[#1C1917] hover:bg-[#7A5D33] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0"
        >
          {isSaving ? 'Saving…' : 'Save'}
        </button>
      </div>

      {savedTracking && trackingUrl && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px]">
          <a
            href={trackingUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`order-tracking-link-${orderId}`}
            className="inline-flex items-center gap-1 text-[#7A5D33] hover:underline font-bold break-all"
          >
            <Truck size={12} className="shrink-0" />
            <span>
              {savedCarrier}: {savedTracking}
            </span>
            <ExternalLink size={11} className="shrink-0" />
          </a>
          <a
            href={`/orders/${encodeURIComponent(orderId)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-stone-500 hover:text-stone-900 underline"
          >
            Customer order page
          </a>
        </div>
      )}

      {savedNotice && (
        <p className="text-[11px] text-emerald-700 font-semibold">
          {savedNotice}
        </p>
      )}
      {errorMsg && (
        <p className="text-[11px] text-rose-700 font-semibold">
          {errorMsg}
        </p>
      )}

      {(!savedTracking || onPrintLabel || onClose) && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          {!savedTracking && (
            <p className="text-[11px] text-stone-500 max-w-[52ch]">
              {hasCustomerEmail
                ? 'Saving a tracking number marks this order shipped and emails the customer their tracking link.'
                : 'Saving a tracking number marks this order shipped. No email is on file, so the customer is not emailed.'}
            </p>
          )}
          {(onPrintLabel || onClose) && (
            <div className="flex items-center gap-4 ml-auto">
              {onPrintLabel && (
                <button
                  type="button"
                  data-testid={`order-tracking-print-label-${orderId}`}
                  onClick={() => onPrintLabel(order)}
                  className={`${boxLinkClass} gap-1.5`}
                >
                  <Printer size={12} />
                  <span>Print address label</span>
                </button>
              )}
              {onClose && (
                <button type="button" data-testid={`order-handover-close-${orderId}`} onClick={onClose} className={boxLinkClass}>
                  Close
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface OrderPaymentSummaryProps {
  order: any;
  onOpenRecordPayment?: (order: any) => void;
  onOpenBalanceLink?: (order: any) => void;
  onOpenPrintInvoice?: (order: any) => void;
  onOpenShippingLabel?: (order: any) => void;
  onOpenEditOrder?: (order: any) => void;
  onOrderUpdated?: (updatedOrder: any) => void;
  compact?: boolean;
  hideActionButtons?: boolean;
  hideTrackingControls?: boolean;
}

export const OrderPaymentSummary: React.FC<OrderPaymentSummaryProps> = ({
  order,
  onOpenRecordPayment,
  onOpenBalanceLink,
  onOpenPrintInvoice,
  onOpenShippingLabel,
  onOpenEditOrder,
  onOrderUpdated,
  compact = false,
  hideActionButtons = false,
  hideTrackingControls = false,
}) => {
  const isDonation =
    String(order?.status || '').toLowerCase().includes('donat') ||
    String(order?.orderType || order?.tenderType || '').toUpperCase() === 'DONATION';

  if (isDonation) {
    return null;
  }

  const {
    total,
    amountPaid,
    balanceDue,
    overpaidAmount,
    paymentStatus,
    depositOwed,
    estimatedPrice,
    finalPriceReason,
    balanceLinkOutdated,
    dueDate,
    estimatedHours,
    actualHours,
    payments,
  } = normalizeOrderPayments(order);

  const isPaidInFull =
    paymentStatus === 'paid_in_full' || (total > 0 && balanceDue <= 0.009 && amountPaid > 0);
  const isUnpaid = amountPaid === 0 && payments.length === 0;
  const hasPriceAdjustment =
    estimatedPrice !== null && Math.abs(estimatedPrice - total) > 0.009;
  const hasExistingBalanceLink = Boolean(
    String(order?.balancePaymentLinkUrl || order?.depositPaymentLinkUrl || '').trim()
  );

  return (
    <div
      className={`space-y-1.5 ${compact ? 'mt-1.5' : 'mt-2 pt-2 border-t border-stone-200/80'}`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Primary Payment Status Line: "Deposit $X · Balance due $Y" or green "Paid in full" badge */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        {isPaidInFull ? (
          <span
            data-testid="paid-in-full-badge"
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-2xs"
          >
            <CheckCircle2 size={12} className="text-emerald-700 shrink-0" />
            <span>Paid in full</span>
            {total > 0 && (
              <span className="text-emerald-800/80 font-normal">
                ({dollars(total)})
              </span>
            )}
          </span>
        ) : (
          <span
            data-testid="deposit-balance-summary"
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-950 border border-amber-300"
          >
            <span>
              Deposit {dollars(amountPaid)}, balance due {dollars(balanceDue)}
            </span>
          </span>
        )}

        <span
          data-testid="total-deposit-paid"
          className="text-[10.5px] font-semibold text-stone-700"
        >
          Paid so far: {dollars(amountPaid)}
        </span>
      </div>

      {/* Confirmation Email Sent Status Indicator */}
      {(order?.confirmationEmailStatus || order?.confirmationEmailSentAt) && (
        <div
          data-testid="order-confirmation-email-status"
          className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-stone-600"
        >
          <span className="inline-flex items-center gap-1">
            <Mail size={10} className="text-[#7A5D33] shrink-0" />
            <span>
              Confirmation email:{' '}
              <strong
                className={
                  order.confirmationEmailStatus === 'sent'
                    ? 'text-emerald-800'
                    : order.confirmationEmailStatus === 'failed'
                    ? 'text-rose-700'
                    : 'text-amber-800'
                }
              >
                {order.confirmationEmailStatus === 'sent'
                  ? 'Sent'
                  : order.confirmationEmailStatus === 'failed'
                  ? 'Not sent (it failed)'
                  : order.confirmationEmailStatus === 'sending'
                  ? 'Sending'
                  : order.confirmationEmailSentAt
                  ? 'Sent'
                  : 'Not sent yet'}
              </strong>
            </span>
          </span>
          {order.confirmationEmailSentAt && (
            <span className="text-stone-400">
              {String(order.confirmationEmailSentAt).slice(0, 16).replace('T', ' ')}
            </span>
          )}
        </div>
      )}

      {/* Estimate vs Final Price adjustment badge */}
      {hasPriceAdjustment && estimatedPrice !== null && (
        <div
          data-testid="order-price-adjusted-badge"
          className="flex flex-wrap items-center justify-between gap-1 px-2 py-1 rounded-lg bg-amber-50/80 border border-amber-200 text-[10.5px] text-amber-950"
        >
          <span>
            Estimate <span className="line-through text-stone-500">{dollars(estimatedPrice)}</span>,{' '}
            <strong>final price {dollars(total)}</strong>
          </span>
          {finalPriceReason && (
            <span className="italic text-amber-900">({finalPriceReason})</span>
          )}
        </div>
      )}

      {/* Overpaid warning when new price is lower than what's already been paid */}
      {overpaidAmount > 0 && (
        <div
          data-testid="order-overpaid-badge"
          className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-300 text-rose-900 text-[11px] font-bold"
        >
          <span className="flex items-center gap-1">
            <AlertTriangle size={12} className="text-rose-700 shrink-0" />
            <span>Overpaid by {dollars(overpaidAmount)}</span>
          </span>
          <span className="text-[10px] font-normal text-rose-800">
            Refund the extra yourself in Square
          </span>
        </div>
      )}

      {/* Outdated balance link notice when total/balance changed after a link was made */}
      {balanceLinkOutdated && hasExistingBalanceLink && balanceDue > 0 && (
        <div
          data-testid="balance-link-outdated-badge"
          className="flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-amber-100/90 border border-amber-300 text-amber-950 text-[10.5px] font-semibold"
        >
          <span>The balance link is out of date. The balance is now {dollars(balanceDue)}.</span>
          {onOpenBalanceLink && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenBalanceLink(order);
              }}
              className="underline font-bold text-[#7A5D33] hover:text-[#006666] cursor-pointer"
            >
              Make a new link
            </button>
          )}
        </div>
      )}

      {/* The customer's "need it by" date, flagged when it's sooner than the usual making time */}
      {(order as any)?.neededBy && formatNeededBy((order as any).neededBy) && (
        <div
          data-testid="order-needed-by"
          className={`px-2 py-1 rounded-lg border text-[11px] ${
            isNeededByTight((order as any).neededBy, orderPlacedDate(order) || new Date())
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-stone-50 border-stone-200/80 text-stone-700'
          }`}
        >
          Customer needs it by <strong>{formatNeededBy((order as any).neededBy)}</strong>
          {isNeededByTight((order as any).neededBy, orderPlacedDate(order) || new Date()) ? ' (sooner than 5–7 days)' : ''}
        </div>
      )}

      {/* Due date & Labor hours comparison (Estimated vs Actual hours & $/hr) */}
      {(dueDate || estimatedHours !== null || actualHours !== null) && (
        <div
          data-testid="order-labor-comparison"
          className="flex flex-wrap items-center justify-between gap-1.5 px-2 py-1 rounded-lg bg-stone-50 border border-stone-200/80 text-[10px] text-stone-700"
        >
          {dueDate && (
            <span>
              Due: <strong className="text-stone-900">{dueDate}</strong>
            </span>
          )}
          {(estimatedHours !== null || actualHours !== null) && (
            <span>
              {estimatedHours !== null ? `Estimated ${estimatedHours} h` : 'No estimate'}
              {actualHours !== null && actualHours > 0 ? (
                <>
                  , took <strong>{actualHours} h</strong>,{' '}
                  <strong className="text-[#7A5D33]">
                    {dollars(total / actualHours)}/hr
                  </strong>
                </>
              ) : null}
            </span>
          )}
        </div>
      )}

      {/* For unpaid orders: show the deposit amount the customer owes with an Edit button */}
      {isUnpaid && total > 0 && (
        <div
          data-testid="unpaid-deposit-owed-row"
          className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-stone-50 border border-stone-200 text-[10.5px] text-stone-700"
        >
          <span>
            Deposit owed:{' '}
            <strong className="text-stone-900">{dollars(depositOwed)}</strong>
            {depositOwed < total ? ` (of ${dollars(total)})` : ''}
          </span>
          {onOpenRecordPayment && (
            <button
              type="button"
              data-testid="edit-unpaid-deposit-btn"
              onClick={(e) => {
                e.stopPropagation();
                onOpenRecordPayment({ ...order, __editUnpaidDeposit: true });
              }}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold text-[#7A5D33] hover:bg-teal-50 border border-teal-200 transition-colors cursor-pointer"
              title="Change the deposit the customer owes"
            >
              <Pencil size={10} />
              <span>Edit deposit</span>
            </button>
          )}
        </div>
      )}

      {/* Recorded Payments List with Edit (pencil) button for manual payments and read-only note for Square */}
      {payments.length > 0 && (
        <div
          data-testid="order-payments-list"
          className="rounded-lg border border-stone-200/90 bg-stone-50/70 divide-y divide-stone-200/60 px-2 py-1 space-y-0.5"
        >
          {payments.map((p, idx) => {
            const isSquarePayment = Boolean(p.squarePaymentId);
            const lastEdit =
              Array.isArray(p.editHistory) && p.editHistory.length > 0
                ? p.editHistory[p.editHistory.length - 1]
                : null;
            const editTooltip =
              Array.isArray(p.editHistory) && p.editHistory.length > 0
                ? p.editHistory
                    .map(
                      (h) =>
                        `${h.changedBy} changed ${dollars(h.oldAmount)} to ${dollars(h.newAmount)} (${String(h.changedAt || '').slice(0, 16).replace('T', ' ')})`
                    )
                    .join('\n')
                : '';

            return (
              <div
                key={p.id || idx}
                data-testid={`payment-row-${p.id || idx}`}
                className="py-1 flex items-start justify-between gap-2 text-[10.5px]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="font-bold text-stone-900">
                      {dollars(p.amount)}
                    </span>
                    <span className="text-stone-600 capitalize">
                      {p.method}, {p.type}
                    </span>
                    <span className="text-[9.5px] text-stone-400">
                      ({String(p.date || '').slice(0, 10)})
                    </span>
                  </div>
                  {p.note && (
                    <div className="text-[10px] text-stone-500 truncate" title={p.note}>
                      {p.note}
                    </div>
                  )}
                  {lastEdit && (
                    <div
                      data-testid="payment-edited-note"
                      title={editTooltip}
                      className="text-[9.5px] text-amber-800 italic mt-0.5"
                    >
                      Changed from {dollars(lastEdit.oldAmount)} to {dollars(lastEdit.newAmount)} by {lastEdit.changedBy} on{' '}
                      {String(lastEdit.changedAt || '').slice(0, 10)}
                    </div>
                  )}
                </div>

                <div className="shrink-0 flex items-center gap-1">
                  {isSquarePayment ? (
                    <span
                      data-testid="square-readonly-note"
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-stone-100 text-stone-500 border border-stone-200 text-[9.5px]"
                      title={`Square's number for this payment: ${p.squarePaymentId}`}
                    >
                      <Lock size={9} />
                      <span>Change this in Square</span>
                    </span>
                  ) : (
                    onOpenRecordPayment && (
                      <button
                        type="button"
                        data-testid="edit-payment-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenRecordPayment({ ...order, __editPayment: p });
                        }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold text-stone-700 hover:text-[#7A5D33] hover:bg-teal-50 border border-stone-200 hover:border-teal-200 transition-colors cursor-pointer"
                        title="Edit payment"
                      >
                        <Pencil size={10} />
                        <span>Edit</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Warning flag when balance is due so orders aren't shipped/picked up by mistake */}
      {!isPaidInFull && balanceDue > 0 && (
        <div
          data-testid="balance-due-shipping-warning"
          className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[10.5px] font-semibold"
        >
          <AlertTriangle size={12} className="text-rose-600 shrink-0" />
          <span>Balance due before shipping or pickup</span>
        </div>
      )}

      {/* Action Buttons: Edit order, Record payment, Send balance link & Print invoice */}
      {!hideActionButtons && (onOpenEditOrder || onOpenRecordPayment || onOpenBalanceLink || onOpenPrintInvoice || onOpenShippingLabel) && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {onOpenEditOrder && (
            <button
              type="button"
              data-testid="edit-order-btn"
              onClick={(e) => {
                e.stopPropagation();
                onOpenEditOrder(order);
              }}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3 py-2 rounded-lg text-[11px] font-semibold bg-white hover:bg-stone-100 text-stone-900 border border-stone-300 transition-colors cursor-pointer shadow-2xs"
            >
              <Pencil size={11} />
              <span>Edit order</span>
            </button>
          )}

          {onOpenRecordPayment && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const cleanOrder = { ...order };
                delete cleanOrder.__editPayment;
                delete cleanOrder.__editUnpaidDeposit;
                onOpenRecordPayment(cleanOrder);
              }}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3 py-2 rounded-lg text-[11px] font-semibold bg-stone-900 hover:bg-[#7A5D33] text-white transition-colors cursor-pointer shadow-2xs"
            >
              <DollarSign size={11} />
              <span>Record payment</span>
            </button>
          )}

          {onOpenBalanceLink && balanceDue > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenBalanceLink(order);
              }}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3 py-2 rounded-lg text-[11px] font-semibold bg-[#7A5D33] hover:bg-[#006666] text-white transition-colors cursor-pointer shadow-2xs"
            >
              <Link2 size={11} />
              <span>
                {balanceLinkOutdated && hasExistingBalanceLink
                  ? 'New balance link'
                  : 'Send balance link'}
              </span>
            </button>
          )}

          {onOpenPrintInvoice && (
            <button
              type="button"
              data-testid="print-invoice-btn"
              onClick={(e) => {
                e.stopPropagation();
                onOpenPrintInvoice(order);
              }}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3 py-2 rounded-lg text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 transition-colors cursor-pointer shadow-2xs"
            >
              <Printer size={11} />
              <span>Print invoice</span>
            </button>
          )}

          {onOpenShippingLabel && !isPickupOrder(order) && (
            <button
              type="button"
              data-testid="shipping-label-btn"
              onClick={(e) => {
                e.stopPropagation();
                onOpenShippingLabel(order);
              }}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3 py-2 rounded-lg text-[11px] font-semibold bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 transition-colors cursor-pointer shadow-2xs"
            >
              <Tag size={11} />
              <span>Shipping label</span>
            </button>
          )}
        </div>
      )}

      {/* Carrier & Tracking Number (or "Mark as picked up" for Dallas studio pickup) */}
      {!hideTrackingControls && (
        <OrderTrackingAndPickupControl
          order={order}
          onOrderUpdated={onOrderUpdated}
          compact={compact}
        />
      )}
    </div>
  );
};

interface RecordPaymentModalProps {
  order: any | null;
  onClose: () => void;
  onPaymentRecorded: (updatedOrder: any) => void;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  order,
  onClose,
  onPaymentRecorded,
}) => {
  const normalized = order ? normalizeOrderPayments(order) : null;

  const [editingPayment, setEditingPayment] = useState<OrderPaymentEntry | null>(
    null
  );
  const [editingUnpaidDeposit, setEditingUnpaidDeposit] =
    useState<boolean>(false);
  const [confirmingDelete, setConfirmingDelete] = useState<boolean>(false);

  const [amount, setAmount] = useState<string>('');
  const [method, setMethod] = useState<string>('cash');
  const [date, setDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [note, setNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (order) {
      const norm = normalizeOrderPayments(order);
      const preselectEdit: OrderPaymentEntry | null = order.__editPayment || null;
      const preselectUnpaidDeposit = Boolean(order.__editUnpaidDeposit);

      setConfirmingDelete(false);
      setError(null);

      if (preselectEdit && !preselectEdit.squarePaymentId) {
        setEditingPayment(preselectEdit);
        setEditingUnpaidDeposit(false);
        setAmount(Number(preselectEdit.amount).toFixed(2));
        setMethod(preselectEdit.method || 'cash');
        setDate(
          preselectEdit.date
            ? String(preselectEdit.date).slice(0, 10)
            : new Date().toISOString().slice(0, 10)
        );
        setNote(preselectEdit.note || '');
      } else if (preselectUnpaidDeposit && norm.amountPaid === 0) {
        setEditingPayment(null);
        setEditingUnpaidDeposit(true);
        setAmount(norm.depositOwed > 0 ? norm.depositOwed.toFixed(2) : '');
        setMethod('cash');
        setDate(new Date().toISOString().slice(0, 10));
        setNote('');
      } else {
        setEditingPayment(null);
        setEditingUnpaidDeposit(false);
        setAmount(norm.balanceDue > 0 ? norm.balanceDue.toFixed(2) : '');
        setMethod('cash');
        setDate(new Date().toISOString().slice(0, 10));
        setNote('');
      }
    }
  }, [order]);

  if (!order || !normalized) return null;

  const orderId = String(order.id || order.orderId || '');
  const isUnpaidOrder =
    normalized.amountPaid === 0 && normalized.payments.length === 0;

  const startEditingPayment = (p: OrderPaymentEntry) => {
    if (p.squarePaymentId) return;
    setEditingPayment(p);
    setEditingUnpaidDeposit(false);
    setConfirmingDelete(false);
    setError(null);
    setAmount(Number(p.amount).toFixed(2));
    setMethod(p.method || 'cash');
    setDate(
      p.date
        ? String(p.date).slice(0, 10)
        : new Date().toISOString().slice(0, 10)
    );
    setNote(p.note || '');
  };

  const resetToNewPayment = () => {
    setEditingPayment(null);
    setEditingUnpaidDeposit(false);
    setConfirmingDelete(false);
    setError(null);
    setAmount(
      normalized.balanceDue > 0 ? normalized.balanceDue.toFixed(2) : ''
    );
    setMethod('cash');
    setDate(new Date().toISOString().slice(0, 10));
    setNote('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = roundCurrency(parseFloat(amount));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Type an amount above $0.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    // What to say if the shop's records refuse it.
    let notSaved = "The payment wasn't saved.";
    try {
      if (editingUnpaidDeposit) {
        notSaved = "The deposit amount wasn't saved.";
        const res = await fetch(
          `/api/orders/${encodeURIComponent(orderId)}`,
          {
            method: 'PUT',
            headers: getAdminAuthHeaders(),
            body: JSON.stringify({
              depositOwed: numericAmount,
            }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.error || data.message || `status ${res.status}`);
        }
        onPaymentRecorded(applyOrderPaymentFields(data.order));
        onClose();
        return;
      }

      if (editingPayment && editingPayment.id) {
        notSaved = "The payment wasn't changed.";
        const res = await fetch(
          `/api/orders/${encodeURIComponent(orderId)}/payments/${encodeURIComponent(
            String(editingPayment.id)
          )}`,
          {
            method: 'PUT',
            headers: getAdminAuthHeaders(),
            body: JSON.stringify({
              amount: numericAmount,
              method,
              date: date
                ? new Date(date + 'T12:00:00Z').toISOString()
                : new Date().toISOString(),
              note: note.trim(),
              changedBy: 'Studio Admin',
            }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          throw new Error(data.error || data.message || `status ${res.status}`);
        }
        onPaymentRecorded(applyOrderPaymentFields(data.order));
        onClose();
        return;
      }

      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderId)}/payments`,
        {
          method: 'POST',
          headers: getAdminAuthHeaders(),
          body: JSON.stringify({
            amount: numericAmount,
            method,
            date: date
              ? new Date(date + 'T12:00:00Z').toISOString()
              : new Date().toISOString(),
            note: note.trim(),
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || `status ${res.status}`);
      }
      onPaymentRecorded(applyOrderPaymentFields(data.order));
      onClose();
    } catch (err: any) {
      setError(notDone(notSaved, err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!editingPayment || !editingPayment.id) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderId)}/payments/${encodeURIComponent(
          String(editingPayment.id)
        )}`,
        {
          method: 'DELETE',
          headers: getAdminAuthHeaders(),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        const errObj: any = new Error(data.error || data.message || `status ${res.status}`);
        if (data.stack) {
          errObj.ServerStack = data.stack;
        }
        throw errObj;
      }
      onPaymentRecorded(applyOrderPaymentFields(data.order));
      onClose();
    } catch (err: any) {
      setError(notDone("The payment wasn't deleted.", err?.ServerStack || err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <CloseOnEscape close={onClose} busy={isSubmitting} />
      <div
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2 text-stone-900">
            <div className="p-2 rounded-xl bg-teal-50 text-[#7A5D33] border border-teal-100">
              {editingPayment || editingUnpaidDeposit ? (
                <Pencil size={18} />
              ) : (
                <DollarSign size={18} />
              )}
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-stone-900">
                {editingUnpaidDeposit
                  ? 'Edit deposit'
                  : editingPayment
                  ? 'Edit payment'
                  : 'Record payment'}
              </h3>
              <p className="text-[11px] text-stone-500">
                {orderLine(orderId, order.customerName)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Current Payment Breakdown */}
        <div className="my-4 p-3.5 rounded-xl bg-[#FAF8F5] border border-stone-200 space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-stone-600">Order total</span>
            <span className="font-bold text-stone-900">
              {dollars(normalized.total)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-600">Paid so far</span>
            <span
              data-testid="modal-total-deposit-paid"
              className="font-semibold text-emerald-800"
            >
              {dollars(normalized.amountPaid)}
            </span>
          </div>
          {isUnpaidOrder && (
            <div className="flex justify-between items-center">
              <span className="text-stone-600">Deposit the customer owes</span>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-[#7A5D33]">
                  {dollars(normalized.depositOwed)}
                </span>
                {!editingUnpaidDeposit && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingUnpaidDeposit(true);
                      setEditingPayment(null);
                      setAmount(normalized.depositOwed.toFixed(2));
                    }}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold text-[#7A5D33] hover:bg-teal-50 border border-teal-200 cursor-pointer"
                  >
                    <Pencil size={10} />
                    <span>Edit</span>
                  </button>
                )}
              </div>
            </div>
          )}
          <div className="flex justify-between pt-1 border-t border-stone-200/80">
            <span className="font-semibold text-stone-900">Balance due</span>
            <span className="font-bold text-amber-900">
              {dollars(normalized.balanceDue)}
            </span>
          </div>
        </div>

        {/* Existing Payments History with Edit (pencil) button & Square read-only indicator */}
        {normalized.payments.length > 0 && (
          <div className="mb-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="block text-[10px] text-stone-500 font-bold">
                Payments so far ({normalized.payments.length})
              </span>
              {editingPayment && (
                <button
                  type="button"
                  onClick={resetToNewPayment}
                  className="text-[10px] font-semibold text-[#7A5D33] hover:underline cursor-pointer"
                >
                  Record a new payment instead
                </button>
              )}
            </div>
            <div className="max-h-36 overflow-y-auto divide-y divide-stone-100 border border-stone-200 rounded-xl bg-stone-50/60 px-3 py-1 text-[11px]">
              {normalized.payments.map((p, idx) => {
                const isSquare = Boolean(p.squarePaymentId);
                const isBeingEdited =
                  editingPayment && String(editingPayment.id) === String(p.id);
                const lastEdit =
                  Array.isArray(p.editHistory) && p.editHistory.length > 0
                    ? p.editHistory[p.editHistory.length - 1]
                    : null;

                return (
                  <div
                    key={p.id || idx}
                    className={`py-1.5 flex items-start justify-between gap-2 ${
                      isBeingEdited ? 'bg-teal-50/70 -mx-2 px-2 rounded-lg' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="font-bold text-stone-900">
                          {dollars(p.amount)}
                        </span>{' '}
                        <span className="text-stone-600 capitalize">
                          ({p.method}, {p.type})
                        </span>
                        <span className="text-[10px] text-stone-400">
                          {String(p.date || '').slice(0, 10)}
                        </span>
                      </div>
                      {p.note && (
                        <span className="block text-[10px] text-stone-500 truncate">
                          {p.note}
                        </span>
                      )}
                      {lastEdit && (
                        <span className="block text-[9.5px] text-amber-800 italic">
                          Changed from {dollars(lastEdit.oldAmount)} to {dollars(lastEdit.newAmount)} by {lastEdit.changedBy} on{' '}
                          {String(lastEdit.changedAt || '').slice(0, 10)})
                        </span>
                      )}
                    </div>

                    <div className="shrink-0 flex items-center gap-1">
                      {isSquare ? (
                        <span
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-stone-100 text-stone-500 border border-stone-200 text-[9.5px]"
                          title={`Square's number for this payment: ${p.squarePaymentId}`}
                        >
                          <Lock size={9} />
                          <span>Change this in Square</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEditingPayment(p)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-white hover:bg-teal-50 text-stone-700 hover:text-[#7A5D33] border border-stone-200 transition-colors cursor-pointer"
                          title="Edit this payment"
                        >
                          <Pencil size={10} />
                          <span>Edit</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {editingUnpaidDeposit ? (
            <div>
              <label className="block text-stone-800 font-semibold mb-1">
                Deposit the customer owes ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={normalized.total > 0 ? normalized.total : undefined}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-bold text-stone-900 focus:outline-none focus:border-[#7A5D33]"
              />
              <p className="mt-1.5 text-[11px] text-stone-500">
                This sets the deposit for this unpaid order. &ldquo;Send
                balance link&rdquo; then makes a Square link for this
                amount.
              </p>
              <button
                type="button"
                onClick={resetToNewPayment}
                className="mt-2 text-[11px] font-semibold text-[#7A5D33] hover:underline cursor-pointer"
              >
                Record a payment you received instead
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-800 font-semibold mb-1">
                    Amount ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-bold text-stone-900 focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>

                <div>
                  <label className="block text-stone-800 font-semibold mb-1">
                    How they paid
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-medium text-stone-900 focus:outline-none focus:border-[#7A5D33]"
                  >
                    <option value="cash">Cash</option>
                    <option value="Zelle">Zelle</option>
                    <option value="card in person">Card in person</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-stone-800 font-semibold mb-1">
                  Payment date
                </label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              <div>
                <label className="block text-stone-800 font-semibold mb-1">
                  Note (optional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="For example: paid the balance at pickup"
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 focus:outline-none focus:border-[#7A5D33]"
                />
              </div>
            </>
          )}

          {/* Delete Payment option with confirmation step when editing a manual payment */}
          {editingPayment && !editingPayment.squarePaymentId && (
            <div className="pt-2">
              {!confirmingDelete ? (
                <button
                  type="button"
                  data-testid="delete-payment-trigger-btn"
                  onClick={() => setConfirmingDelete(true)}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  <Trash2 size={12} />
                  <span>Delete payment</span>
                </button>
              ) : (
                <div
                  data-testid="delete-payment-confirm-box"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-300 space-y-2"
                >
                  <p className="text-[11px] font-medium text-rose-950">
                    Delete this {dollars(editingPayment.amount)}{' '}
                    {editingPayment.method} payment? The order&apos;s balance
                    and payment status change straight away.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="confirm-delete-payment-btn"
                      onClick={handleConfirmDelete}
                      disabled={isSubmitting}
                      className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      Delete payment
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      disabled={isSubmitting}
                      className="px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-stone-700 text-[11px] font-medium hover:bg-stone-50 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* The button bar stays in view while the form scrolls, and so does anything that went wrong. */}
          <div className="sticky -bottom-6 -mb-6 z-20 bg-white pt-3 pb-5 border-t border-stone-200 space-y-2.5">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {error}
            </div>
          )}
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2.5 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2.5 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-xl font-semibold transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw size={13} className="animate-spin" />
                  <span>Saving…</span>
                </>
              ) : (
                <span>
                  {editingUnpaidDeposit
                    ? 'Save deposit'
                    : editingPayment
                    ? 'Save changes'
                    : 'Save payment'}
                </span>
              )}
            </button>
          </div>
          </div>
        </form>
      </div>
    </div>
  );
};

interface SendBalanceLinkModalProps {
  order: any | null;
  onClose: () => void;
  onLinkCreated?: (updatedOrder: any) => void;
}

export const SendBalanceLinkModal: React.FC<SendBalanceLinkModalProps> = ({
  order,
  onClose,
  onLinkCreated,
}) => {
  const normalized = order ? normalizeOrderPayments(order) : null;
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkUrl, setLinkUrl] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [linkAmount, setLinkAmount] = useState<number>(0);
  const [showQr, setShowQr] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const orderId = order ? String(order.id || order.orderId || '') : '';

  const defaultRequestedAmount = normalized
    ? normalized.amountPaid === 0 && normalized.depositOwed > 0
      ? normalized.depositOwed
      : normalized.balanceDue
    : 0;

  const generateBalanceLink = async () => {
    if (!order || !normalized) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderId)}/balance-link`,
        {
          method: 'POST',
          headers: getAdminAuthHeaders(),
          body: JSON.stringify({ orderId }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success || !data.url) {
        throw new Error(data.error || data.message || `status ${res.status}`);
      }
      setLinkUrl(data.url);
      setQrDataUrl(data.qrCode || '');
      setLinkAmount(
        Number(data.linkAmount ?? data.balanceDue ?? defaultRequestedAmount)
      );
      if (data.order && onLinkCreated) {
        onLinkCreated(data.order);
      }
    } catch (err: any) {
      setError(notDone("The payment link wasn't made.", err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (order) {
      setLinkUrl('');
      setQrDataUrl('');
      setLinkAmount(defaultRequestedAmount);
      setShowQr(false);
      setCopied(false);
      generateBalanceLink();
    }
  }, [order?.id, order?.orderId, order?.depositOwed, order?.depositAmount]);

  if (!order || !normalized) return null;

  const displayedLinkAmount =
    linkAmount > 0 ? linkAmount : defaultRequestedAmount;

  const handleCopy = async () => {
    if (!linkUrl) return;
    try {
      await navigator.clipboard.writeText(linkUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (_) {
      const input = document.createElement('input');
      input.value = linkUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
    if (orderId) {
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(orderId)}/messages`,
          {
            method: 'POST',
            headers: getAdminAuthHeaders(),
            body: JSON.stringify({
              type: 'balance_link',
              recipient:
                order.customerEmail ||
                order.email ||
                order.customerName ||
                'Patron',
              subject: `Square Balance Payment Link ($${displayedLinkAmount.toFixed(2)})`,
              status: 'copied by admin',
            }),
          }
        );
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.order && onLinkCreated) {
          onLinkCreated(data.order);
        }
      } catch (_) {}
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <CloseOnEscape close={onClose} busy={isLoading} />
      <div
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2 text-stone-900">
            <div className="p-2 rounded-xl bg-teal-50 text-[#7A5D33] border border-teal-100">
              <Link2 size={18} />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-stone-900">
                Square payment link
              </h3>
              <p className="text-[11px] text-stone-500">
                {orderLine(orderId, order.customerName)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="py-4 space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-stone-200 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-stone-600">Bag</span>
              <span className="font-semibold text-stone-900">
                {order.recipeName || order.bagName || 'Custom order'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600">Paid so far</span>
              <span className="font-semibold text-emerald-800">
                {dollars(normalized.amountPaid)}
              </span>
            </div>
            <div className="flex justify-between pt-1 border-t border-stone-200/80">
              <span className="font-semibold text-stone-900">
                {normalized.amountPaid === 0 &&
                displayedLinkAmount < normalized.total
                  ? 'This link asks for a deposit of'
                  : 'This link asks for the balance of'}
              </span>
              <span className="font-bold text-sm text-[#7A5D33]">
                {dollars(displayedLinkAmount)}
              </span>
            </div>
          </div>

          {isLoading && (
            <div className="py-8 flex flex-col items-center justify-center gap-2 text-stone-600">
              <RefreshCw size={22} className="animate-spin text-[#7A5D33]" />
              <span className="text-xs">
                Making a Square link for {dollars(displayedLinkAmount)}
              </span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 space-y-2">
              <p className="font-medium">{error}</p>
              <button
                type="button"
                onClick={generateBalanceLink}
                className="px-3 py-1.5 bg-rose-700 text-white rounded-lg text-[11px] font-semibold cursor-pointer"
              >
                Try again
              </button>
            </div>
          )}

          {!isLoading && linkUrl && (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-stone-600 font-bold mb-1">
                  Payment link for order #{orderId}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={linkUrl}
                    className="flex-1 px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-[11px] text-stone-800 focus:outline-none"
                  />
                  <a
                    href={linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 border border-stone-200 rounded-xl text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors"
                    title="Open the link in a new tab"
                    aria-label="Open the link in a new tab"
                  >
                    <ExternalLink size={15} />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#1C1917] hover:bg-[#7A5D33] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check size={14} className="text-emerald-300" />
                      <span>Link copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      <span>Copy link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowQr((prev) => !prev)}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-900 border border-stone-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <QrCode size={14} />
                  <span>{showQr ? 'Hide QR code' : 'Show QR code'}</span>
                </button>
              </div>

              {showQr && qrDataUrl && (
                <div className="p-4 bg-[#FAF8F5] border border-stone-200 rounded-2xl flex flex-col items-center justify-center space-y-2 animate-fadeIn">
                  <img
                    src={qrDataUrl}
                    alt={`QR code to pay for order ${orderId}`}
                    className="w-44 h-44 rounded-xl border border-stone-200 bg-white p-2"
                  />
                  <span className="text-[11px] text-stone-600">
                    Scan to pay {dollars(displayedLinkAmount)}
                  </span>
                </div>
              )}

              <p className="text-[11px] text-stone-500 leading-relaxed">
                Send this link or QR code to your customer yourself, by text,
                DM or email. Nothing was emailed for you. Once they pay, the
                payment is added to this order by itself.
              </p>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-stone-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-stone-200 rounded-xl text-stone-700 font-medium hover:bg-stone-50 transition-colors cursor-pointer text-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

interface EditOrderModalProps {
  order: any | null;
  onClose: () => void;
  /** `emailing` is the email this save sends the customer, if it sends one. */
  onOrderUpdated: (updatedOrder: any, emailing?: unknown) => void;
}

const DEFAULT_EDIT_BAG_STYLES = [
  'Sam Clutch',
  'Ella B',
  'Chelsea',
  'Chelsea Mini',
  'Chelsea Double',
];

const DEFAULT_EDIT_ADDONS = [
  'braided handle',
  'premium yarn',
  'gold hardware',
  'hard bottom',
  'leatherette bottom',
  'fringe',
  'strap',
];

export const EditOrderModal: React.FC<EditOrderModalProps> = ({
  order,
  onClose,
  onOrderUpdated,
}) => {
  const normalized = order ? normalizeOrderPayments(order) : null;

  const [customerName, setCustomerName] = useState<string>('');
  const [customerEmail, setCustomerEmail] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [deliveryMethod, setDeliveryMethod] = useState<'shipping' | 'pickup'>('shipping');
  const [shippingAddress, setShippingAddress] = useState<string>('');
  const [bagStyle, setBagStyle] = useState<string>('');
  const [yarnColorName, setYarnColorName] = useState<string>('');
  const [isPremiumYarn, setIsPremiumYarn] = useState<boolean>(false);
  const [selectedAddOns, setSelectedAddOns] = useState<string[]>([]);
  const [customAddOnInput, setCustomAddOnInput] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Pricing & Estimate vs Final Price
  const [estimatedPrice, setEstimatedPrice] = useState<number>(0);
  const [finalPriceInput, setFinalPriceInput] = useState<string>('');
  const [finalPriceReason, setFinalPriceReason] = useState<string>('');

  // Labor Hours (Estimated vs Actual once bag is done) & Custom Materials Cost
  const [estimatedHoursInput, setEstimatedHoursInput] = useState<string>('');
  const [actualHoursInput, setActualHoursInput] = useState<string>('');
  const [actualMaterialsCostInput, setActualMaterialsCostInput] = useState<string>('');

  const [availableStyles, setAvailableStyles] = useState<string[]>(DEFAULT_EDIT_BAG_STYLES);
  const [availableAddOns, setAvailableAddOns] = useState<string[]>(DEFAULT_EDIT_ADDONS);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/config/price-builder')
      .then((r) => r.json())
      .then((res) => {
        if (Array.isArray(res?.data?.bagStyles) && res.data.bagStyles.length > 0) {
          setAvailableStyles(res.data.bagStyles.map((s: any) => String(s.name)));
        }
        if (Array.isArray(res?.data?.addOns) && res.data.addOns.length > 0) {
          setAvailableAddOns(res.data.addOns.map((a: any) => String(a.name)));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!order) return;
    const norm = normalizeOrderPayments(order);
    setCustomerName(String(order.customerName || ''));
    setCustomerEmail(String(order.customerEmail || order.customerContact || ''));
    setCustomerPhone(String(order.customerPhone || ''));
    setDeliveryMethod(
      String(order.deliveryMethod || '').toLowerCase() === 'pickup'
        ? 'pickup'
        : 'shipping'
    );
    setShippingAddress(String(order.shippingAddress || ''));
    setBagStyle(
      String(
        order.recipeName ||
          order.bagName ||
          order.model ||
          order.baseModel ||
          order.itemizedBreakdown?.styleName ||
          'Sam Clutch'
      )
    );
    const rawYarn = String(
      order.yarnColorName ||
        order.selectedColor ||
        order.itemizedBreakdown?.yarnColorName ||
        'Natural Linen'
    );
    setYarnColorName(rawYarn);
    setIsPremiumYarn(
      Boolean(
        order.isPremiumYarn ||
          order.itemizedBreakdown?.isPremiumYarn ||
          /^premium\s+/i.test(rawYarn)
      )
    );

    const existingAddOns: string[] = [];
    if (Array.isArray(order.selectedOptions)) {
      order.selectedOptions.forEach((opt: any) => {
        const name = String(opt?.optionName || opt?.name || '').trim();
        if (name && !existingAddOns.includes(name)) existingAddOns.push(name);
      });
    }
    if (Array.isArray(order.itemizedBreakdown?.addOns)) {
      order.itemizedBreakdown.addOns.forEach((a: any) => {
        const name = String(a?.name || '').trim();
        if (name && !existingAddOns.includes(name)) existingAddOns.push(name);
      });
    }
    if (Array.isArray(order.addOns)) {
      order.addOns.forEach((a: any) => {
        const name = typeof a === 'string' ? a.trim() : String(a?.name || '').trim();
        if (name && !existingAddOns.includes(name)) existingAddOns.push(name);
      });
    }
    setSelectedAddOns(existingAddOns);
    setDueDate(norm.dueDate || '');
    setNotes(String(order.notes || ''));

    const baselineEst =
      norm.estimatedPrice !== null && norm.estimatedPrice > 0
        ? norm.estimatedPrice
        : norm.total;
    setEstimatedPrice(baselineEst);
    setFinalPriceInput(norm.total.toFixed(2));
    setFinalPriceReason(norm.finalPriceReason || '');

    setEstimatedHoursInput(
      norm.estimatedHours !== null ? String(norm.estimatedHours) : ''
    );
    setActualHoursInput(
      norm.actualHours !== null ? String(norm.actualHours) : ''
    );
    const rawMatCost =
      order.actualMaterialsCost !== undefined && order.actualMaterialsCost !== null && order.actualMaterialsCost !== ''
        ? order.actualMaterialsCost
        : order.materialsCost !== undefined && order.materialsCost !== null && order.materialsCost !== ''
        ? order.materialsCost
        : '';
    setActualMaterialsCostInput(rawMatCost !== '' ? String(rawMatCost) : '');
    setError(null);
  }, [order]);

  if (!order || !normalized) return null;

  const orderId = String(order.id || order.orderId || '');
  const parsedFinalPrice = roundCurrency(parseFloat(finalPriceInput) || 0);
  const isPriceChangedFromCurrent =
    Math.abs(parsedFinalPrice - normalized.total) > 0.009;
  const isPriceDifferentFromEstimate =
    estimatedPrice > 0 && Math.abs(parsedFinalPrice - estimatedPrice) > 0.009;
  const requiresPriceReason =
    isPriceChangedFromCurrent || isPriceDifferentFromEstimate;

  const previewAmountPaid = normalized.amountPaid;
  const previewBalanceDue = Math.max(
    0,
    roundCurrency(parsedFinalPrice - previewAmountPaid)
  );
  const previewOverpaid = Math.max(
    0,
    roundCurrency(previewAmountPaid - parsedFinalPrice)
  );
  const previewStatus =
    parsedFinalPrice > 0 && previewBalanceDue <= 0.009 && previewAmountPaid > 0
      ? 'paid_in_full'
      : previewAmountPaid > 0
      ? 'deposit_paid'
      : 'unpaid';

  const hasExistingBalanceLink = Boolean(
    String(order.balancePaymentLinkUrl || order.depositPaymentLinkUrl || '').trim()
  );

  const parsedEstHours =
    estimatedHoursInput.trim() !== '' && Number.isFinite(Number(estimatedHoursInput))
      ? Math.max(0, Math.round(Number(estimatedHoursInput) * 100) / 100)
      : null;
  const parsedActualHours =
    actualHoursInput.trim() !== '' && Number.isFinite(Number(actualHoursInput))
      ? Math.max(0, Math.round(Number(actualHoursInput) * 100) / 100)
      : null;
  const parsedMaterialsCost =
    actualMaterialsCostInput.trim() !== '' && Number.isFinite(Number(actualMaterialsCostInput))
      ? Math.max(0, roundCurrency(Number(actualMaterialsCostInput)))
      : null;
  const defaultEstimatedMaterialsCost = roundCurrency(parsedFinalPrice * 0.25);
  const effectiveHourlyEarnings =
    parsedActualHours !== null && parsedActualHours > 0 && parsedFinalPrice > 0
      ? roundCurrency(parsedFinalPrice / parsedActualHours)
      : null;

  const toggleAddOnChip = (addonName: string) => {
    setSelectedAddOns((prev) =>
      prev.includes(addonName)
        ? prev.filter((a) => a !== addonName)
        : [...prev, addonName]
    );
  };

  const handleAddCustomAddOn = () => {
    const clean = customAddOnInput.trim();
    if (!clean) return;
    if (!selectedAddOns.includes(clean)) {
      setSelectedAddOns((prev) => [...prev, clean]);
    }
    setCustomAddOnInput('');
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!customerName.trim()) {
      setError("Add the customer's name.");
      return;
    }
    if (!Number.isFinite(parsedFinalPrice) || parsedFinalPrice <= 0) {
      setError('Type a final price above $0.');
      return;
    }
    if (requiresPriceReason && !finalPriceReason.trim()) {
      setError(
        'Say why the price changed, for example "extra yarn" or "design change".'
      );
      return;
    }

    const formattedYarn = isPremiumYarn
      ? `premium ${yarnColorName
          .replace(/^premium\s+/i, '')
          .replace(/\s+yarn$/i, '')
          .trim() || 'Natural Linen'} yarn`
      : yarnColorName.trim() || 'Natural Linen';

    setIsSubmitting(true);
    try {
      const payload = {
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        customerContact: customerEmail.trim() || customerPhone.trim(),
        deliveryMethod,
        shippingAddress:
          deliveryMethod === 'pickup'
            ? 'Dallas Studio Pickup (75219)'
            : shippingAddress.trim(),
        recipeName: bagStyle.trim() || 'Sam Clutch',
        bagName: bagStyle.trim() || 'Sam Clutch',
        yarnColorName: formattedYarn,
        selectedColor: formattedYarn,
        isPremiumYarn,
        selectedOptions: selectedAddOns.map((name) => {
          const existingOpt = Array.isArray(order.selectedOptions)
            ? order.selectedOptions.find(
                (o: any) =>
                  String(o?.optionName || o?.name || '').toLowerCase() ===
                  name.toLowerCase()
              )
            : null;
          return {
            stepTitle: existingOpt?.stepTitle || 'Add-On',
            optionName: name,
            surcharge: Number(existingOpt?.surcharge ?? 0),
          };
        }),
        addOns: selectedAddOns,
        dueDate: dueDate.trim(),
        notes: notes.trim(),
        estimatedPrice,
        total: parsedFinalPrice,
        customPrice: parsedFinalPrice,
        totalPrice: parsedFinalPrice,
        finalPriceReason: finalPriceReason.trim(),
        overrideReason: finalPriceReason.trim(),
        estimatedHours: parsedEstHours,
        actualHours: parsedActualHours,
        actualMaterialsCost: parsedMaterialsCost,
        materialsCost: parsedMaterialsCost,
      };

      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
        method: 'PUT',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || `status ${res.status}`);
      }

      onOrderUpdated(applyOrderPaymentFields(data.order), data.emailing);
      onClose();
    } catch (err: any) {
      setError(notDone("The order wasn't saved.", err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <CloseOnEscape close={onClose} busy={isSubmitting} />
      <div
        data-testid="edit-order-modal"
        className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn font-sans my-6 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2.5 text-stone-900">
            <div className="p-2 rounded-xl bg-teal-50 text-[#7A5D33] border border-teal-100">
              <Pencil size={18} />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-stone-900">
                Edit order
              </h3>
              <p className="text-[11px] text-stone-500">
                {orderLine(orderId, order.customerName)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSaveOrder} className="space-y-4 pt-4 text-xs">
          {/* 1. Customer & Fulfillment */}
          <div className="p-4 rounded-xl bg-[#FAF8F5] border border-stone-200 space-y-3">
            <h4 className="text-[11px] text-stone-600 font-bold">
              Customer and delivery
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Customer name
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  data-testid="edit-order-customer-name"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900"
                />
              </div>
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900"
                />
              </div>
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Phone
                </label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Shipping or pickup
                </label>
                <select
                  value={deliveryMethod}
                  onChange={(e) =>
                    setDeliveryMethod(e.target.value as 'shipping' | 'pickup')
                  }
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900"
                >
                  <option value="shipping">Free shipping</option>
                  <option value="pickup">Dallas studio pickup (75219)</option>
                </select>
              </div>
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Due date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  data-testid="edit-order-due-date"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900"
                />
              </div>
            </div>

            {deliveryMethod === 'shipping' && (
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Shipping address
                </label>
                <input
                  type="text"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Street, city, state and ZIP"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900"
                />
              </div>
            )}
          </div>

          {/* Bag style, colours and yarn, add-ons and notes */}
          <div className="p-4 rounded-xl bg-[#FAF8F5] border border-stone-200 space-y-3">
            <h4 className="text-[11px] text-stone-600 font-bold">
              Bag, colours and add-ons
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Bag style
                </label>
                <input
                  type="text"
                  list="edit-order-style-list"
                  value={bagStyle}
                  onChange={(e) => setBagStyle(e.target.value)}
                  data-testid="edit-order-bag-style"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900 font-medium"
                />
                <datalist id="edit-order-style-list">
                  {availableStyles.map((st) => (
                    <option key={st} value={st} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Colours and yarn
                </label>
                <input
                  type="text"
                  value={yarnColorName}
                  onChange={(e) => setYarnColorName(e.target.value)}
                  data-testid="edit-order-yarn-color"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900"
                />
                <label className="inline-flex items-center gap-1.5 mt-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPremiumYarn}
                    onChange={(e) => setIsPremiumYarn(e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#7A5D33] rounded"
                  />
                  <span className="text-[11px] text-stone-600">
                    Premium yarn (shows as &ldquo;premium{' '}
                    {yarnColorName
                      .replace(/^premium\s+/i, '')
                      .replace(/\s+yarn$/i, '')
                      .trim() || 'color'}{' '}
                    yarn&rdquo;)
                  </span>
                </label>
              </div>
            </div>

            <div>
              <label className="block text-stone-700 font-semibold mb-1.5">
                Add-ons
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {Array.from(new Set([...availableAddOns, ...selectedAddOns])).map(
                  (addon) => {
                    const active = selectedAddOns.includes(addon);
                    return (
                      <button
                        key={addon}
                        type="button"
                        onClick={() => toggleAddOnChip(addon)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#7A5D33] text-white border-[#7A5D33]'
                            : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {addon}
                      </button>
                    );
                  }
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customAddOnInput}
                  onChange={(e) => setCustomAddOnInput(e.target.value)}
                  placeholder="Type another add-on"
                  className="flex-1 px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-stone-900"
                />
                <button
                  type="button"
                  onClick={handleAddCustomAddOn}
                  className="px-3 py-1.5 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>

            <div>
              <label className="block text-stone-700 font-semibold mb-1">
                Studio notes
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                data-testid="edit-order-notes"
                className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900"
              />
            </div>
          </div>

          {/* 3. Set Final Price & Recalculated Balance Preview */}
          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-[11px] text-amber-950 font-bold">
                Final price
              </h4>
              <span className="text-[11px] text-stone-600">
                First estimate:{' '}
                <strong data-testid="edit-order-estimate-display" className="text-stone-900">
                  {dollars(estimatedPrice)}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-stone-800 font-semibold mb-1">
                  Final price ($). The estimate was {dollars(estimatedPrice)}.
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={finalPriceInput}
                  onChange={(e) => setFinalPriceInput(e.target.value)}
                  data-testid="edit-order-final-price-input"
                  className="w-full px-3 py-2 bg-white border border-stone-300 rounded-lg font-bold text-sm text-stone-900 focus:outline-none focus:border-[#7A5D33]"
                />
              </div>
              <div>
                <label className="block text-stone-800 font-semibold mb-1">
                  Why the price changed{requiresPriceReason ? '' : ' (optional)'}
                </label>
                <input
                  type="text"
                  required={requiresPriceReason}
                  value={finalPriceReason}
                  onChange={(e) => setFinalPriceReason(e.target.value)}
                  placeholder='For example "extra yarn" or "design change"'
                  data-testid="edit-order-price-reason-input"
                  className={`w-full px-3 py-2 bg-white border rounded-lg text-stone-900 focus:outline-none ${
                    requiresPriceReason && !finalPriceReason.trim()
                      ? 'border-rose-400 bg-rose-50/40'
                      : 'border-stone-300 focus:border-[#7A5D33]'
                  }`}
                />
              </div>
            </div>

            {/* Live Recalculated Payment Breakdown */}
            <div className="p-3 rounded-xl bg-white border border-stone-200 space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-stone-600">
                  Paid so far ({normalized.payments.length} {normalized.payments.length === 1 ? 'payment' : 'payments'}, all kept)
                </span>
                <span className="font-bold text-emerald-800">
                  {dollars(previewAmountPaid)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">New balance due</span>
                <span
                  data-testid="edit-order-preview-balance"
                  className="font-bold text-amber-900"
                >
                  {dollars(previewBalanceDue)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">New payment status</span>
                <span className="font-bold text-[#7A5D33]">
                  {previewStatus}
                </span>
              </div>

              {previewOverpaid > 0 && (
                <div
                  data-testid="edit-order-overpaid-preview"
                  className="mt-1.5 p-2 rounded-lg bg-rose-50 border border-rose-300 text-rose-900 font-bold flex items-center justify-between"
                >
                  <span>Overpaid by {dollars(previewOverpaid)}</span>
                  <span className="text-[10px] font-normal">
                    Refund the extra yourself in Square. Nothing is refunded for you.
                  </span>
                </div>
              )}

              {isPriceChangedFromCurrent && hasExistingBalanceLink && (
                <div className="mt-1.5 p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 text-[10.5px]">
                  The Square balance link already made will be marked{' '}
                  <strong>out of date</strong>, so you can make a new one for {dollars(previewBalanceDue)}.
                </div>
              )}
            </div>
          </div>

          {/* 4. Labor Hours Comparison (Estimated vs Actual Hours & $/hr) & Custom Materials Cost */}
          <div className="p-4 rounded-xl bg-[#FAF8F5] border border-stone-200 space-y-3">
            <h4 className="text-[11px] text-stone-600 font-bold">
              Hours and materials
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Estimated hours
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  value={estimatedHoursInput}
                  onChange={(e) => setEstimatedHoursInput(e.target.value)}
                  placeholder="For example 5"
                  data-testid="edit-order-estimated-hours-input"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900"
                />
              </div>
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Hours it took (once the bag is done)
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  value={actualHoursInput}
                  onChange={(e) => setActualHoursInput(e.target.value)}
                  placeholder="For example 5.5"
                  data-testid="edit-order-actual-hours-input"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900"
                />
              </div>
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  What the materials cost ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={actualMaterialsCostInput}
                  onChange={(e) => setActualMaterialsCostInput(e.target.value)}
                  placeholder={`Leave empty to use 25% (${dollars(defaultEstimatedMaterialsCost)})`}
                  data-testid="edit-order-materials-cost-input"
                  className="w-full px-3 py-2 bg-white border border-stone-200 rounded-lg text-stone-900"
                />
              </div>
            </div>

            <div
              data-testid="edit-order-earnings-per-hour"
              className="p-2.5 rounded-lg bg-white border border-stone-200 flex flex-wrap items-center justify-between gap-2 text-[11px]"
            >
              <span>
                Estimated <strong>{parsedEstHours !== null && parsedEstHours !== undefined ? `${parsedEstHours} h` : 'not set'}</strong>, took{' '}
                <strong>{parsedActualHours !== null && parsedActualHours !== undefined ? `${parsedActualHours} h` : 'not set'}</strong>, materials{' '}
                <strong>
                  {parsedMaterialsCost !== null
                    ? dollars(parsedMaterialsCost)
                    : `${dollars(defaultEstimatedMaterialsCost)} (25% of the price)`}
                </strong>
              </span>
              {effectiveHourlyEarnings !== null && (
                <span className="text-[#7A5D33] font-bold">
                  You earned {dollars(effectiveHourlyEarnings)} an hour
                </span>
              )}
            </div>
          </div>

          {/* Confirmation Email Audit Status in Order Details */}
          <div
            data-testid="edit-order-confirmation-email-box"
            className="p-3.5 rounded-xl bg-[#FAF8F5] border border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2">
              <Mail size={14} className="text-[#7A5D33]" />
              <span className="text-stone-700">
                Confirmation email:{' '}
                <strong
                  className={
                    order.confirmationEmailStatus === 'sent'
                      ? 'text-emerald-800'
                      : order.confirmationEmailStatus === 'failed'
                      ? 'text-rose-700'
                      : 'text-stone-800'
                  }
                >
                  {order.confirmationEmailStatus === 'sent'
                    ? 'Sent'
                    : order.confirmationEmailStatus === 'failed'
                    ? 'Not sent (it failed). You can send it again from the order’s menu.'
                    : order.confirmationEmailStatus === 'sending'
                    ? 'Sending'
                    : order.confirmationEmailSentAt
                    ? 'Sent'
                    : 'Not sent yet'}
                </strong>
              </span>
            </div>
            {order.confirmationEmailSentAt && (
              <span className="text-[11px] text-stone-500">
                Sent {String(order.confirmationEmailSentAt).slice(0, 16).replace('T', ' at ')} (UTC)
              </span>
            )}
          </div>

          {/* 5. Order Activity Log & Customer Messages */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <OrderActivityTimeline order={order} />
            <OrderMessagesTimeline order={order} />
          </div>

          {/* The button bar stays in view while the form scrolls, and so does anything that went wrong. */}
          <div className="sticky -bottom-6 -mb-6 z-20 bg-white pt-3 pb-5 border-t border-stone-200 space-y-2.5">
          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {error}
            </div>
          )}
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2.5 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              data-testid="save-edit-order-btn"
              className="flex-1 sm:flex-initial min-h-[44px] px-5 py-2.5 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-xl font-semibold transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw size={13} className="animate-spin" />
                  <span>Saving…</span>
                </>
              ) : (
                <span>Save order</span>
              )}
            </button>
          </div>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ResendConfirmationEmailModalProps {
  order: any | null;
  onClose: () => void;
  onResent?: (updatedOrder: any, message: string) => void;
}

export const ResendConfirmationEmailModal: React.FC<
  ResendConfirmationEmailModalProps
> = ({ order, onClose, onResent }) => {
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setIsSending(false);
  }, [order]);

  if (!order) return null;

  const orderId = String(order.id || order.orderId || '');
  const recipientEmail = String(
    order.customerEmail ||
      (String(order.customerContact || '').includes('@')
        ? order.customerContact
        : '')
  ).trim();
  const bagLabel = String(
    order.bagName || order.recipeName || order.model || 'this order'
  );

  const handleConfirmResend = async () => {
    if (!orderId) return;
    if (!recipientEmail || !recipientEmail.includes('@')) {
      setError("This order has no email address for the customer. Add one under Edit order first.");
      return;
    }

    setIsSending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderId)}/resend-confirmation`,
        {
          method: 'POST',
          headers: getAdminAuthHeaders(),
          body: JSON.stringify({ actor: 'Studio Admin' }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || data.reason || `status ${res.status}`);
      }

      const updatedOrder = data.order
        ? applyOrderPaymentFields(data.order)
        : applyOrderPaymentFields({
            ...order,
            confirmationEmailSentAt:
              data.confirmationEmailSentAt || new Date().toISOString(),
            confirmationEmailStatus: data.confirmationEmailStatus || 'sent',
          });

      if (onResent) {
        onResent(
          updatedOrder,
          `Confirmation email sent again to ${recipientEmail}.`
        );
      }
      onClose();
    } catch (err: any) {
      setError(notDone("The confirmation email wasn't sent.", err));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <CloseOnEscape close={onClose} busy={isSending} />
      <div
        data-testid="resend-confirmation-modal"
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2 text-[#1C1917]">
            <div className="p-2 rounded-xl bg-teal-50 text-[#7A5D33] border border-teal-100">
              <Mail size={18} />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-[#1C1917]">
                Resend confirmation
              </h3>
              <p className="text-[11px] text-stone-500">
                {orderLine(orderId, order.customerName)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSending}
            className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="py-4 space-y-3 text-xs text-stone-700">
          <p className="text-sm font-medium text-[#1C1917]">
            {recipientEmail ? (
              <>
                Send the order confirmation for <strong>{bagLabel}</strong> again to{' '}
                <span className="font-semibold text-[#7A5D33]">{recipientEmail}</span>?
              </>
            ) : (
              <>This order has no email address for the customer. Add one under Edit order first.</>
            )}
          </p>

          {order.confirmationEmailSentAt && (
            <div className="p-3 rounded-xl bg-[#FAF8F5] border border-stone-200 text-[11px] text-stone-600">
              <div>
                Last time:{' '}
                <strong className="text-stone-900">
                  {order.confirmationEmailStatus === 'failed'
                    ? 'not sent (it failed)'
                    : order.confirmationEmailStatus === 'sending'
                    ? 'sending'
                    : 'sent'}
                </strong>
              </div>
              <div>
                {String(order.confirmationEmailSentAt)
                  .slice(0, 16)
                  .replace('T', ' at ')}{' '}
                (UTC)
              </div>
            </div>
          )}

          <p className="text-stone-500">
            It is added to the order&apos;s activity list, with the time and
            who it went to.
          </p>

          {error && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {error}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSending}
            className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="confirm-resend-email-btn"
            onClick={handleConfirmResend}
            disabled={isSending || !recipientEmail}
            className="px-5 py-2 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-xl font-semibold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5 text-xs"
          >
            {isSending ? (
              <>
                <RefreshCw size={13} className="animate-spin" />
                <span>Sending…</span>
              </>
            ) : (
              <>
                <Mail size={13} />
                <span>Resend confirmation</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};




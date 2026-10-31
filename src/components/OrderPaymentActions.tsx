import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { normalizeOrderPayments, roundCurrency } from '../lib/orderPayments';

export function getAdminAuthHeaders(): Record<string, string> {
  const token =
    typeof window !== 'undefined' ? sessionStorage.getItem('hc_admin_token') : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

interface OrderPaymentSummaryProps {
  order: any;
  onOpenRecordPayment?: (order: any) => void;
  onOpenBalanceLink?: (order: any) => void;
  compact?: boolean;
}

export const OrderPaymentSummary: React.FC<OrderPaymentSummaryProps> = ({
  order,
  onOpenRecordPayment,
  onOpenBalanceLink,
  compact = false,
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
    paymentStatus,
    depositDisplayAmount,
    payments,
  } = normalizeOrderPayments(order);

  const isPaidInFull = paymentStatus === 'paid_in_full' || (total > 0 && balanceDue <= 0.009);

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
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 shadow-2xs"
          >
            <CheckCircle2 size={12} className="text-emerald-700 shrink-0" />
            <span>Paid in full</span>
            {total > 0 && (
              <span className="text-emerald-800/80 font-normal">
                (${total.toFixed(2)})
              </span>
            )}
          </span>
        ) : (
          <span
            data-testid="deposit-balance-summary"
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-mono font-bold bg-amber-50 text-amber-950 border border-amber-300"
          >
            <span>
              Deposit ${depositDisplayAmount.toFixed(2)} &middot; Balance due $
              {balanceDue.toFixed(2)}
            </span>
          </span>
        )}

        {payments.length > 0 && !compact && (
          <span className="text-[10px] font-mono text-stone-500">
            {payments.length} payment{payments.length === 1 ? '' : 's'} ($
            {amountPaid.toFixed(2)} / ${total.toFixed(2)})
          </span>
        )}
      </div>

      {/* Warning flag when balance is due so orders aren't shipped/picked up by mistake */}
      {!isPaidInFull && balanceDue > 0 && (
        <div
          data-testid="balance-due-shipping-warning"
          className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[10.5px] font-mono font-semibold"
        >
          <AlertTriangle size={12} className="text-rose-600 shrink-0" />
          <span>Balance due before shipping/pickup</span>
        </div>
      )}

      {/* Action Buttons: Record payment & Send balance link */}
      {(onOpenRecordPayment || onOpenBalanceLink) && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {onOpenRecordPayment && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenRecordPayment(order);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold bg-stone-900 hover:bg-[#008080] text-white transition-colors cursor-pointer shadow-2xs"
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold bg-[#008080] hover:bg-[#006666] text-white transition-colors cursor-pointer shadow-2xs"
            >
              <Link2 size={11} />
              <span>Send balance link</span>
            </button>
          )}
        </div>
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
  const defaultAmount =
    normalized && normalized.balanceDue > 0
      ? normalized.balanceDue.toFixed(2)
      : '';

  const [amount, setAmount] = useState<string>(defaultAmount);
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
      setAmount(norm.balanceDue > 0 ? norm.balanceDue.toFixed(2) : '');
      setMethod('cash');
      setDate(new Date().toISOString().slice(0, 10));
      setNote('');
      setError(null);
    }
  }, [order]);

  if (!order || !normalized) return null;

  const orderId = String(order.id || order.orderId || '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = roundCurrency(parseFloat(amount));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Please enter a valid payment amount greater than $0.00.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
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
        throw new Error(
          data.error || data.message || `Failed to record payment (${res.status})`
        );
      }
      onPaymentRecorded(data.order);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Unable to record payment. Verify admin login.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2 text-stone-900">
            <div className="p-2 rounded-xl bg-teal-50 text-[#008080] border border-teal-100">
              <DollarSign size={18} />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-stone-900">
                Record Payment
              </h3>
              <p className="text-[11px] text-stone-500 font-mono">
                Order #{orderId} &bull; {order.customerName || 'Client'}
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
            <span className="text-stone-600">Order Total:</span>
            <span className="font-mono font-bold text-stone-900">
              ${normalized.total.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-600">Amount Paid So Far:</span>
            <span className="font-mono font-semibold text-emerald-800">
              ${normalized.amountPaid.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between pt-1 border-t border-stone-200/80">
            <span className="font-semibold text-stone-900">Balance Due:</span>
            <span className="font-mono font-bold text-amber-900">
              ${normalized.balanceDue.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Existing Payments History */}
        {normalized.payments.length > 0 && (
          <div className="mb-4 space-y-1">
            <span className="block text-[10px] font-mono uppercase tracking-wider text-stone-500 font-bold">
              Recorded Payments ({normalized.payments.length})
            </span>
            <div className="max-h-28 overflow-y-auto divide-y divide-stone-100 border border-stone-200 rounded-xl bg-stone-50/60 px-3 py-1 text-[11px]">
              {normalized.payments.map((p, idx) => (
                <div
                  key={p.id || idx}
                  className="py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="truncate">
                    <span className="font-mono font-bold text-stone-900">
                      ${Number(p.amount).toFixed(2)}
                    </span>{' '}
                    <span className="text-stone-600 capitalize">
                      ({p.method} &bull; {p.type})
                    </span>
                    {p.note && (
                      <span className="block text-[10px] text-stone-500 truncate">
                        {p.note}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-stone-400 shrink-0">
                    {String(p.date || '').slice(0, 10)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-stone-800 font-semibold mb-1">
                Amount ($) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono font-bold text-stone-900 focus:outline-none focus:border-[#008080]"
              />
            </div>

            <div>
              <label className="block text-stone-800 font-semibold mb-1">
                Method *
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-medium text-stone-900 focus:outline-none focus:border-[#008080]"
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
              Payment Date *
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono text-stone-900 focus:outline-none focus:border-[#008080]"
            />
          </div>

          <div>
            <label className="block text-stone-800 font-semibold mb-1">
              Note (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Paid balance at Dallas studio pickup"
              className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 focus:outline-none focus:border-[#008080]"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {error}
            </div>
          )}

          <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-[#1C1917] hover:bg-[#008080] text-white rounded-xl font-semibold transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw size={13} className="animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Payment</span>
              )}
            </button>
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
  const [showQr, setShowQr] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const orderId = order ? String(order.id || order.orderId || '') : '';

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
        throw new Error(
          data.error ||
            data.message ||
            `Failed to create Square balance link (${res.status})`
        );
      }
      setLinkUrl(data.url);
      setQrDataUrl(data.qrCode || '');
      if (data.order && onLinkCreated) {
        onLinkCreated(data.order);
      }
    } catch (err: any) {
      setError(
        err?.message || 'Could not generate Square balance payment link.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (order) {
      setLinkUrl('');
      setQrDataUrl('');
      setShowQr(false);
      setCopied(false);
      generateBalanceLink();
    }
  }, [order?.id, order?.orderId]);

  if (!order || !normalized) return null;

  const handleCopy = async () => {
    if (!linkUrl) return;
    try {
      await navigator.clipboard.writeText(linkUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (_) {
      // Fallback copy
      const input = document.createElement('input');
      input.value = linkUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2 text-stone-900">
            <div className="p-2 rounded-xl bg-teal-50 text-[#008080] border border-teal-100">
              <Link2 size={18} />
            </div>
            <div>
              <h3 className="font-serif font-bold text-lg text-stone-900">
                Square Balance Payment Link
              </h3>
              <p className="text-[11px] text-stone-500 font-mono">
                Order #{orderId} &bull; {order.customerName || 'Client'}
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
              <span className="text-stone-600">Piece / Model:</span>
              <span className="font-semibold text-stone-900">
                {order.recipeName || order.bagName || 'Custom Commission'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600">Deposit / Paid:</span>
              <span className="font-mono font-semibold text-emerald-800">
                ${normalized.amountPaid.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between pt-1 border-t border-stone-200/80">
              <span className="font-semibold text-stone-900">
                Exact Balance Due:
              </span>
              <span className="font-mono font-bold text-sm text-[#008080]">
                ${normalized.balanceDue.toFixed(2)}
              </span>
            </div>
          </div>

          {isLoading && (
            <div className="py-8 flex flex-col items-center justify-center gap-2 text-stone-600">
              <RefreshCw size={22} className="animate-spin text-[#008080]" />
              <span className="font-mono text-xs">
                Creating live Square checkout link for $
                {normalized.balanceDue.toFixed(2)}...
              </span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 space-y-2">
              <p className="font-medium">{error}</p>
              <button
                type="button"
                onClick={generateBalanceLink}
                className="px-3 py-1.5 bg-rose-700 text-white rounded-lg font-mono text-[11px] font-semibold cursor-pointer"
              >
                Retry Square Link Creation
              </button>
            </div>
          )}

          {!isLoading && linkUrl && (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-stone-600 font-bold mb-1">
                  Square Checkout URL (Tagged with Order #{orderId})
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={linkUrl}
                    className="flex-1 px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl font-mono text-[11px] text-stone-800 focus:outline-none"
                  />
                  <a
                    href={linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 border border-stone-200 rounded-xl text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors"
                    title="Open Square Link in new tab"
                  >
                    <ExternalLink size={15} />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#1C1917] hover:bg-[#008080] text-white font-mono text-xs font-semibold transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check size={14} className="text-emerald-300" />
                      <span>Copied Link!</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowQr((prev) => !prev)}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-900 border border-stone-300 font-mono text-xs font-semibold transition-colors cursor-pointer"
                >
                  <QrCode size={14} />
                  <span>{showQr ? 'Hide QR Code' : 'QR Code'}</span>
                </button>
              </div>

              {showQr && qrDataUrl && (
                <div className="p-4 bg-[#FAF8F5] border border-stone-200 rounded-2xl flex flex-col items-center justify-center space-y-2 animate-fadeIn">
                  <img
                    src={qrDataUrl}
                    alt={`Square Balance QR Code for Order ${orderId}`}
                    className="w-44 h-44 rounded-xl border border-stone-200 bg-white p-2"
                  />
                  <span className="text-[11px] font-mono text-stone-600">
                    Scan to pay ${normalized.balanceDue.toFixed(2)} balance
                  </span>
                </div>
              )}

              <p className="text-[11px] text-stone-500 leading-relaxed">
                Share this link or QR code directly with your client via text,
                DM, or email. No automatic email was sent. When paid, the
                Square webhook automatically records the payment and marks this
                order <strong className="text-emerald-800">Paid in full</strong>.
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

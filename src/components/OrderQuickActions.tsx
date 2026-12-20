import React, { useState } from 'react';
import { ArrowRight, Copy, Mail, MessageSquare, Printer, Check, Star } from 'lucide-react';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import EmailCustomerModal from './EmailCustomerModal';

/**
 * One-tap next step for an order, plus quick ways to reach the customer.
 * The next step follows how an order moves through the studio:
 * new → crocheting → (label + tracking | ready for pickup) → picked up.
 */
export type NextStep =
  | { kind: 'status'; label: string; status: string }
  | { kind: 'label'; label: string }
  | null;

const isPickup = (order: any) => String(order?.deliveryMethod || '').toLowerCase() === 'pickup';

export function nextStepFor(order: any): NextStep {
  const s = String(order?.status || '').toLowerCase().trim();
  if (!s || s === 'placed' || s === 'new' || s === 'paid in full' || s === 'paid' || s === 'deposit paid' || s === 'reserved') {
    return { kind: 'status', label: 'Start crocheting', status: 'Crocheting' };
  }
  if (s === 'delayed' || s === 'on hold') return { kind: 'status', label: 'Back to crocheting', status: 'Crocheting' };
  if (s.includes('crochet') || s === 'in progress') {
    return isPickup(order)
      ? { kind: 'status', label: 'Ready for pickup', status: 'Pickup' }
      : { kind: 'label', label: 'Print shipping label' };
  }
  if (s === 'pickup' || s === 'ready for pickup') return { kind: 'status', label: 'Mark picked up', status: 'Picked Up' };
  // Paid & Complete = delivered or picked up
  if (s === 'shipped') return { kind: 'status', label: 'Mark delivered', status: 'Paid & Complete' };
  return null;
}

function smsHref(phone: string) {
  const digits = phone.replace(/[^\d+]/g, '');
  return digits.length >= 10 ? `sms:${digits}` : '';
}

interface Props {
  order: any;
  onSetStatus: (orderId: string, status: string) => void | Promise<void>;
  onPrintLabel?: (order: any) => void;
  className?: string;
}

const isDelivered = (order: any) => /shipped|picked up|complete|delivered/.test(String(order?.status || '').toLowerCase());

export default function OrderQuickActions({ order, onSetStatus, onPrintLabel, className = '' }: Props) {
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reviewSentAt, setReviewSentAt] = useState<string>(String(order?.reviewRequestDispatchedAt || ''));
  const [emailOpen, setEmailOpen] = useState(false);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const step = nextStepFor(order);
  const id = String(order?.id || order?.orderId || '');
  const email = String(order?.customerEmail || (String(order?.customerContact || '').includes('@') ? order.customerContact : '') || '').trim();
  const phone = String(order?.customerPhone || '').trim();
  const sms = phone ? smsHref(phone) : '';
  const address = !isPickup(order) ? String(order?.shippingAddress || '').trim() : '';
  const firstName = String(order?.customerName || '').trim().split(/\s+/)[0] || '';
  const bag = String(order?.bagName || order?.recipeName || 'your bag').replace(/^The\s+/i, '');

  const runStep = async () => {
    if (!step) return;
    if (step.kind === 'label') {
      onPrintLabel?.(order);
      return;
    }
    setBusy(true);
    try {
      await onSetStatus(id, step.status);
    } finally {
      setBusy(false);
    }
  };

  const askForReview = async () => {
    if (reviewSentAt && !window.confirm(`You already asked ${order?.customerName || 'this customer'} for a review. Send it again?`)) return;
    setReviewBusy(true);
    setReviewError('');
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(id)}/review-request`, { method: 'POST', headers: getAdminAuthHeaders() });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'The review request didn’t send.');
      setReviewSentAt(String(data.sentAt || new Date().toISOString()));
      window.dispatchEvent(new CustomEvent('hc-admin-data-refresh'));
    } catch (err: any) {
      setReviewError(err.message || 'The review request didn’t send.');
    } finally {
      setReviewBusy(false);
    }
  };

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(`${order?.customerName ? `${order.customerName}\n` : ''}${address}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };

  const chip =
    'min-h-[40px] min-w-[40px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 text-xs cursor-pointer';

  const canAskReview = Boolean(email) && isDelivered(order);
  if (!step && !email && !sms && !address) return null;

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${className}`}
      data-testid={`order-quick-actions-${id}`}
      onClick={(e) => e.stopPropagation()}
    >
      {step && (step.kind === 'status' || onPrintLabel) && (
        <button
          type="button"
          onClick={runStep}
          disabled={busy}
          data-testid={`order-next-step-${id}`}
          className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-lg bg-[#1C1814] hover:bg-[#7A5D33] text-[#F5F0E8] text-xs font-medium cursor-pointer disabled:opacity-50 transition-colors"
        >
          {step.kind === 'label' ? <Printer size={14} /> : <ArrowRight size={14} />}
          <span>{busy ? 'Saving…' : step.label}</span>
        </button>
      )}
      {email && (
        <button
          type="button"
          onClick={() => setEmailOpen(true)}
          className={chip}
          title={`Email ${email}`}
          aria-label={`Email ${order?.customerName || 'customer'}`}
          data-testid={`order-email-${id}`}
        >
          <Mail size={14} />
          <span className="hidden sm:inline">Email</span>
        </button>
      )}
      {sms && (
        <a href={sms} className={chip} title={`Text ${phone}`} aria-label={`Text ${order?.customerName || 'customer'}`}>
          <MessageSquare size={14} />
          <span className="hidden sm:inline">Text</span>
        </a>
      )}
      {canAskReview && (
        <button
          type="button"
          onClick={askForReview}
          disabled={reviewBusy}
          data-testid={`order-ask-review-${id}`}
          className={`${chip} disabled:opacity-50`}
          title={reviewSentAt ? `Review asked ${new Date(reviewSentAt).toLocaleDateString()}. Tap to send again.` : 'Email a review link to the customer'}
        >
          {reviewSentAt ? <Check size={14} className="text-emerald-700" /> : <Star size={14} />}
          <span>{reviewBusy ? 'Sending…' : reviewSentAt ? `Review asked ${new Date(reviewSentAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : 'Ask for a review'}</span>
        </button>
      )}
      {address && (
        <button type="button" onClick={copyAddress} className={chip} title="Copy name and address" aria-label="Copy shipping address">
          {copied ? <Check size={14} className="text-emerald-700" /> : <Copy size={14} />}
          <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy address'}</span>
        </button>
      )}
      {reviewError && <p role="alert" className="basis-full text-xs text-red-800">{reviewError}</p>}
      {emailOpen && (
        <EmailCustomerModal
          orders={[order]}
          customerName={order?.customerName}
          onClose={() => setEmailOpen(false)}
          onSent={(o) => {
            if (o?.reviewRequestDispatchedAt) setReviewSentAt(String(o.reviewRequestDispatchedAt));
          }}
        />
      )}
    </div>
  );
}

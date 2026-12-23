import React, { useEffect, useMemo, useState } from 'react';
import { X, Send } from 'lucide-react';
import CloseOnEscape from './CloseOnEscape';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { STUDIO_EMAIL_KINDS, type StudioEmailKind } from '../lib/emailTemplates';
import { isOrderFinished } from '../lib/orderStatus';

interface Props {
  /** The customer's orders, newest first is best; the first one is picked to start. */
  orders: any[];
  customerName?: string;
  onClose: () => void;
  onSent?: (order: any) => void;
}

const isPickup = (o: any) => String(o?.deliveryMethod || '').toLowerCase() === 'pickup';
const orderId = (o: any) => String(o?.id || o?.orderId || '');
const bagOf = (o: any) => String(o?.bagName || o?.model || o?.recipeName || 'Order').replace(/^Custom Commission:\s*/i, '');
const shortDate = (o: any) => {
  const raw = o?.createdAt || o?.date;
  const d = raw ? new Date(raw) : null;
  return d && Number.isFinite(d.getTime()) ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
};

/** Suggests the email that fits where the order is now. */
function suggestedKind(o: any): StudioEmailKind {
  const s = String(o?.status || '').toLowerCase();
  if (isOrderFinished(s)) return o?.reviewRequestDispatchedAt ? 'thanks' : 'review';
  if (s === 'shipped') return 'shipped';
  if (s === 'pickup' || s === 'ready for pickup') return 'pickup';
  return 'confirmation';
}

/** Pick an after-purchase email, see it, and send it from the site. No mail app needed. */
export default function EmailCustomerModal({ orders, customerName, onClose, onSent }: Props) {
  const list = useMemo(() => orders.filter((o) => orderId(o)), [orders]);
  const [selectedId, setSelectedId] = useState(orderId(list[0]));
  const order = list.find((o) => orderId(o) === selectedId) || list[0];
  const [kind, setKind] = useState<StudioEmailKind>(() => suggestedKind(list[0]));
  const [note, setNote] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [preview, setPreview] = useState<{ subject: string; html: string; to: string } | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const available = (k: StudioEmailKind) => {
    if (k === 'shipped') return !isPickup(order);
    if (k === 'pickup') return isPickup(order);
    return true;
  };

  useEffect(() => {
    if (!available(kind)) setKind(suggestedKind(order));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  // Live preview of exactly what will be sent
  useEffect(() => {
    if (!order) return;
    let active = true;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(orderId(order))}/studio-email`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
          body: JSON.stringify({ kind, note: note || (kind === 'note' ? ' ' : ''), discountCode, preview: true })
        });
        const json = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.ok && json?.success) {
          setPreview({ subject: json.subject, html: json.html, to: json.to });
          setPreviewError('');
        } else {
          setPreview(null);
          setPreviewError(kind === 'note' && !note.trim() ? 'Write your message to see it here.' : json?.error || 'Couldn’t show a preview.');
        }
      } catch (_) {
        if (active) setPreviewError('Couldn’t show a preview.');
      }
    }, 350);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [order, kind, note, discountCode]);

  const send = async () => {
    if (!order) return;
    setSending(true);
    setResult(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId(order))}/studio-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
        body: JSON.stringify({ kind, note, discountCode })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        setResult({ ok: true, text: `Sent to ${json.to}.` });
        onSent?.(json.order);
      } else {
        setResult({ ok: false, text: json?.error || 'The email didn’t send.' });
      }
    } catch (_) {
      setResult({ ok: false, text: 'The email didn’t send. Check your connection and try again.' });
    } finally {
      setSending(false);
    }
  };

  const sentBefore = (k: StudioEmailKind) =>
    (Array.isArray(order?.emailsSent) ? order.emailsSent : []).filter((e: any) => e?.kind === k && !e.failed).map((e: any) => e.at).pop() ||
    (k === 'review' ? order?.reviewRequestDispatchedAt : '');

  if (!order) return null;
  const to = preview?.to || String(order.customerEmail || '');

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="email-modal-title" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <CloseOnEscape close={onClose} busy={sending} />
      <div className="bg-[#FCFAF6] w-full max-w-5xl rounded-t-2xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden" data-testid="email-modal">
        <div className="px-5 sm:px-6 py-4 border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 id="email-modal-title" className="font-serif text-xl text-stone-900">Email {customerName || order.customerName || 'customer'}</h3>
            <p className="text-[13px] text-stone-600 truncate">{to ? `To ${to}` : 'This order has no email address yet.'}</p>
          </div>
          <button type="button" onClick={onClose} className="w-10 h-10 rounded-full border border-stone-200 flex items-center justify-center hover:bg-stone-100 shrink-0" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="p-5 sm:p-6 space-y-5 border-b lg:border-b-0 lg:border-r border-stone-200">
            {list.length > 1 && (
              <div>
                <label htmlFor="email-order" className="block text-[13px] font-medium text-stone-800 mb-1">Which order</label>
                <select id="email-order" value={selectedId} onChange={(e) => setSelectedId(e.target.value)} className="w-full min-h-[44px] px-3 border border-stone-300 rounded-md bg-white text-sm">
                  {list.map((o) => (
                    <option key={orderId(o)} value={orderId(o)}>
                      {bagOf(o)}{shortDate(o) ? `, ${shortDate(o)}` : ''} ({o.status || 'Placed'})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <fieldset>
              <legend className="block text-[13px] font-medium text-stone-800 mb-2">What to send</legend>
              <div className="space-y-2">
                {STUDIO_EMAIL_KINDS.map((k) => {
                  const ok = available(k.kind);
                  const before = sentBefore(k.kind);
                  return (
                    <label
                      key={k.kind}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer ${!ok ? 'opacity-40 cursor-not-allowed' : kind === k.kind ? 'border-[#7A5D33] bg-[#7A5D33]/5 ring-1 ring-[#7A5D33]' : 'border-stone-200 bg-white hover:bg-stone-50'}`}
                    >
                      <input type="radio" name="email-kind" className="mt-1 accent-[#7A5D33]" checked={kind === k.kind} disabled={!ok} onChange={() => setKind(k.kind)} data-testid={`email-kind-${k.kind}`} />
                      <span className="min-w-0">
                        <span className="block text-[14px] text-stone-900">{k.label}</span>
                        <span className="block text-[12px] text-stone-600">{ok ? k.hint : k.kind === 'shipped' ? 'For orders that ship.' : 'For pickup orders.'}</span>
                        {before && <span className="block text-[11px] text-[#7A5D33] mt-0.5">Sent {new Date(before).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {kind === 'thanks' && (
              <div>
                <label htmlFor="email-code" className="block text-[13px] font-medium text-stone-800 mb-1">Discount code to include (optional)</label>
                <input id="email-code" value={discountCode} onChange={(e) => setDiscountCode(e.target.value.toUpperCase())} placeholder="THANKYOU10" className="w-full min-h-[44px] px-3 border border-stone-300 rounded-md bg-white text-sm tracking-wide" />
                <p className="text-[12px] text-stone-500 mt-1">Create codes under More tools, Discount codes.</p>
              </div>
            )}

            <div>
              <label htmlFor="email-note" className="block text-[13px] font-medium text-stone-800 mb-1">
                {kind === 'note' ? 'Your message' : 'Add a short personal note (optional)'}
              </label>
              <textarea id="email-note" data-testid="email-note" value={note} onChange={(e) => setNote(e.target.value)} rows={kind === 'note' ? 6 : 3} placeholder={kind === 'note' ? 'Hi! Just a quick update on your bag…' : 'Thank you again, I loved making this one!'} className="w-full px-3 py-2 border border-stone-300 rounded-md bg-white text-sm resize-y" />
            </div>
          </div>

          <div className="p-5 sm:p-6 bg-stone-100/60 flex flex-col min-h-[420px]">
            <p className="text-[12px] uppercase tracking-[0.14em] text-stone-500 mb-2">Preview</p>
            {preview ? (
              <>
                <p className="text-[14px] text-stone-900 mb-2"><span className="text-stone-500">Subject:</span> {preview.subject}</p>
                <iframe title="Email preview" srcDoc={preview.html} sandbox="" className="flex-1 w-full min-h-[380px] bg-white rounded-lg border border-stone-200" data-testid="email-preview" />
              </>
            ) : (
              <p className="text-[13px] text-stone-600">{previewError || 'Loading preview…'}</p>
            )}
          </div>
        </div>

        <div className="px-5 sm:px-6 py-4 border-t border-stone-200 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <p className={`text-[13px] ${result ? (result.ok ? 'text-emerald-800' : 'text-rose-700') : 'text-stone-500'}`} role="status">
            {result ? result.text : 'Sends from the studio’s email. Replies come to the studio inbox.'}
          </p>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={onClose} className="min-h-[44px] px-4 rounded-md border border-stone-300 text-sm">
              {result?.ok ? 'Done' : 'Cancel'}
            </button>
            <button type="button" onClick={send} disabled={sending || !to || !preview} data-testid="email-send" className="min-h-[44px] px-5 rounded-md bg-[#1C1814] hover:bg-[#7A5D33] text-[#F5F0E8] text-sm inline-flex items-center gap-2 disabled:opacity-50">
              <Send size={15} /> {sending ? 'Sending…' : 'Send email'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

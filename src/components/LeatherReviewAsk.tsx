import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { readBuyerToAsk, type LeatherPiece } from '../lib/leatherPieces';
import { readReply, whyNotSent } from '../lib/studioSave';

const field =
  'w-full min-h-[44px] px-3 rounded-lg border border-stone-300 bg-white text-[15px] text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#8E4F2B]/40 focus:border-[#8E4F2B]';
const linkButton = 'min-h-[44px] text-[14px] text-[#8E4F2B] underline underline-offset-2';

const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** On a sold leather bag: asks its buyer for a review. Nothing is emailed until the studio presses Send. */
export default function LeatherReviewAsk({
  piece,
  onSent,
  showToast
}: {
  piece: LeatherPiece;
  /** Called with the saved order, when the bag has one. */
  onSent: (order?: any) => Promise<void> | void;
  showToast?: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(piece.review?.customerName || '');
  const [email, setEmail] = useState(piece.review?.customerEmail || '');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const ask = piece.review;
  if (!ask) return null;
  const buyer = ask.customerName || 'This buyer';
  if (ask.state === 'reviewed') {
    return (
      <p className="w-full sm:pl-20 text-[13px] text-emerald-800 flex items-center gap-1.5" data-testid="leather-review-left">
        <Check className="w-4 h-4 shrink-0" /> {buyer} left a review. You can read it under Reviews.
      </p>
    );
  }
  // An order's own email is where its receipt went, so it isn't typed again here.
  const knownEmail = ask.hasOrder ? ask.customerEmail : '';

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!knownEmail) {
      const typed = readBuyerToAsk({ name, email });
      if ('error' in typed) {
        setError(typed.error);
        return;
      }
    }
    setSending(true);
    setError('');
    const answer = await readReply(
      fetch(`/api/leather-pieces/${encodeURIComponent(piece.id)}/review-request`, {
        method: 'POST',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify(knownEmail ? {} : { name, email })
      })
    );
    if (answer.ok) {
      showToast?.(`Review request sent to ${knownEmail || email.trim()}.`);
      setOpen(false);
      await onSent(answer.body.order);
    } else {
      setError(whyNotSent(answer, 'The review request wasn’t sent. Check your connection and try again.'));
    }
    setSending(false);
  };

  if (!open) {
    return (
      <div className="w-full sm:pl-20 flex flex-wrap items-center gap-x-4" data-testid="leather-review">
        {ask.state === 'asked' && (
          <p className="text-[13px] text-emerald-800 flex items-center gap-1.5" data-testid="leather-review-asked">
            <Check className="w-4 h-4 shrink-0" /> {ask.customerName || 'The buyer'} was asked for a review{ask.askedAt ? ` on ${longDate(ask.askedAt)}` : ''}.
          </p>
        )}
        <button type="button" onClick={() => setOpen(true)} className={linkButton} data-testid="leather-review-open">
          {ask.state === 'asked' ? 'Ask again' : 'Ask for a review'}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={send} noValidate className="w-full sm:ml-20 rounded-xl border border-stone-300 bg-[#FAF8F5] p-4 space-y-3" data-testid="leather-review-form">
      <div>
        <h3 className="text-[15px] font-semibold text-stone-900">Ask for a review of {piece.name}</h3>
        <p className="mt-1 text-[13px] text-stone-600">
          {knownEmail
            ? `We’ll email ${ask.customerName ? `${ask.customerName} (${knownEmail})` : knownEmail} a link to leave one.`
            : ask.hasOrder
              ? 'This order has no email. We’ll add the one you type to the order, and email a link to leave a review.'
              : 'You marked this bag sold by hand, so tell us who bought it. We’ll email them a link to leave a review.'}
        </p>
        {!ask.arrived && <p className="mt-1 text-[13px] text-[#92400E]">This order isn’t marked shipped or picked up yet, so they may not have the bag.</p>}
      </div>
      {!knownEmail && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-[13px] text-stone-600 mb-1">Buyer’s name</span>
            <input className={field} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} autoComplete="off" autoFocus data-testid="leather-review-name" />
          </label>
          <label className="block">
            <span className="block text-[13px] text-stone-600 mb-1">Email</span>
            <input className={field} type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} autoComplete="off" data-testid="leather-review-email" />
          </label>
        </div>
      )}
      {error && <p className="text-[14px] text-red-700" role="alert">{error}</p>}
      <div className="flex flex-col sm:flex-row gap-2">
        <button type="submit" disabled={sending} className="min-h-[44px] px-5 rounded-lg bg-[#241812] text-[#F2EBE0] text-[14px] font-medium hover:bg-[#3a281d] disabled:opacity-60" data-testid="leather-review-send">
          {sending ? 'Sending…' : 'Send the email'}
        </button>
        <button type="button" onClick={() => setOpen(false)} disabled={sending} className="min-h-[44px] px-4 rounded-lg text-[14px] text-stone-700 hover:bg-stone-200/60">
          Cancel
        </button>
      </div>
    </form>
  );
}

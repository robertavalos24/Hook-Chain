import React, { useState } from 'react';
import { Copy, Mail } from 'lucide-react';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { holdAmounts, readHoldRequest, type HoldDeposit } from '../lib/heldBags';
import { leatherBagName, type LeatherPiece } from '../lib/leatherPieces';
import { shortDollars } from '../lib/money';
import { readReply, whyNotSaved, whyNotSent } from '../lib/studioSave';

type Toast = (msg: string, type?: 'success' | 'error') => void;

const field =
  'w-full min-h-[44px] px-3 rounded-lg border border-stone-300 bg-white text-[15px] text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#8E4F2B]/40 focus:border-[#8E4F2B]';
const quietButton =
  'min-h-[44px] px-4 rounded-lg border border-stone-300 bg-white text-[14px] text-stone-800 inline-flex items-center justify-center gap-2 hover:bg-stone-50 disabled:opacity-60';

/** Asks who a bag is held for, then puts it on hold and makes the link for half its price. */
export function HoldDepositForm({
  piece,
  onDone,
  onClose,
  onJustHold,
  showToast
}: {
  piece: LeatherPiece;
  /** The bag is on hold and its link is made. */
  onDone: () => Promise<void> | void;
  onClose: () => void;
  /** Left out for a bag that is on hold already. */
  onJustHold?: () => void;
  showToast?: Toast;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const { deposit, balance } = holdAmounts(piece.price);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const asked = readHoldRequest({ name, email });
    if (asked.ok === false) {
      setError((asked as { error: string }).error);
      return;
    }
    setWorking(true);
    setError('');
    const answer = await readReply(
      fetch(`/api/leather-pieces/${encodeURIComponent(piece.id)}/hold`, {
        method: 'POST',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({ name, email })
      })
    );
    setWorking(false);
    if (!answer.ok) {
      setError(whyNotSent(answer, 'We couldn’t tell if the bag was put on hold. Refresh the page to check before you try again.'));
      return;
    }
    if (answer.body.emailed) showToast?.(`On hold. The deposit link was emailed to ${name.trim()}.`);
    else if (email.trim()) showToast?.('On hold, but the email didn’t send. Copy the link or email it again.', 'error');
    else showToast?.('On hold. Copy the link and send it to your customer.');
    await onDone();
  };

  return (
    <form onSubmit={submit} noValidate className="w-full sm:ml-20 rounded-xl border border-[#92400E]/30 bg-[#FAF8F5] p-4 space-y-3" data-testid="hold-form">
      <div>
        <h3 className="text-[15px] font-semibold text-stone-900">Hold {leatherBagName(piece)} for a customer</h3>
        <p className="mt-1 text-[13px] text-stone-600">
          They pay {shortDollars(deposit)} now, which is half. {shortDollars(balance)} is left for later. The deposit can’t be refunded, and the email and payment page say so.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block">
          <span className="block text-[13px] text-stone-600 mb-1">Customer’s name</span>
          <input className={field} value={name} onChange={(e) => { setName(e.target.value); setError(''); }} autoComplete="off" autoFocus data-testid="hold-name" />
        </label>
        <label className="block">
          <span className="block text-[13px] text-stone-600 mb-1">Email (leave empty to send the link yourself)</span>
          <input className={field} type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} autoComplete="off" data-testid="hold-email" />
        </label>
      </div>
      {error && <p className="text-[14px] text-red-700" role="alert">{error}</p>}
      <div className="flex flex-col sm:flex-row gap-2">
        <button type="submit" disabled={working} className="min-h-[44px] px-5 rounded-lg bg-[#241812] text-[#F2EBE0] text-[14px] font-medium hover:bg-[#3a281d] disabled:opacity-60" data-testid="hold-send">
          {working ? 'Making the link…' : email.trim() ? 'Hold and email the link' : 'Hold and make a link'}
        </button>
        {onJustHold && (
          <button type="button" onClick={onJustHold} disabled={working} className={quietButton} data-testid="hold-only">
            Hold without a deposit
          </button>
        )}
        <button type="button" onClick={onClose} disabled={working} className="min-h-[44px] px-4 rounded-lg text-[14px] text-stone-700 hover:bg-stone-200/60">
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Who a held bag is for, and whether they have paid. */
export function HoldDepositLine({ pieceId, hold, onChanged, showToast }: { pieceId: string; hold: HoldDeposit; onChanged: () => Promise<void> | void; showToast?: Toast }) {
  const [sending, setSending] = useState(false);

  if (hold.status === 'paid') {
    return (
      <p className="w-full sm:pl-20 text-[13px] text-emerald-800" data-testid="hold-paid">
        On hold for {hold.customerName}. The {shortDollars(hold.deposit)} deposit is paid. Send the link for the other {shortDollars(hold.balance)} from Orders.
      </p>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(hold.url);
      showToast?.('Deposit link copied');
    } catch {
      showToast?.('The link wasn’t copied. Press and hold the link to copy it.', 'error');
    }
  };

  const emailAgain = async () => {
    setSending(true);
    const answer = await readReply(fetch(`/api/leather-pieces/${encodeURIComponent(pieceId)}/hold/email`, { method: 'POST', headers: getAdminAuthHeaders() }));
    setSending(false);
    if (answer.ok) showToast?.(`The deposit link was emailed to ${hold.customerName}.`);
    else showToast?.(whyNotSent(answer, 'The email didn’t send. Check your connection and try again.'), 'error');
    await onChanged();
  };

  return (
    <div className="w-full sm:pl-20 space-y-2" data-testid="hold-waiting">
      <p className="text-[13px] text-[#92400E]">
        On hold for {hold.customerName}. The {shortDollars(hold.deposit)} deposit isn’t paid yet.
        {hold.customerEmail && (hold.emailedAt ? ` The link was emailed to ${hold.customerEmail}.` : ' The email with the link didn’t go out.')}
      </p>
      <a href={hold.url} target="_blank" rel="noopener noreferrer" className="block text-[13px] text-stone-600 underline underline-offset-2 break-all">{hold.url}</a>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy} className={quietButton} data-testid="hold-copy">
          <Copy className="w-4 h-4" /> Copy link
        </button>
        {hold.customerEmail && (
          <button type="button" onClick={emailAgain} disabled={sending} className={quietButton} data-testid="hold-email-again">
            <Mail className="w-4 h-4" /> {sending ? 'Sending…' : hold.emailedAt ? 'Email it again' : 'Email the link'}
          </button>
        )}
      </div>
    </div>
  );
}

/** Asks before a tap ends a hold that a customer has a link or a deposit for. True when it may go ahead. */
export function mayEndHold(hold: HoldDeposit | undefined): boolean {
  if (!hold) return true;
  return window.confirm(
    hold.status === 'paid'
      ? `${hold.customerName} has paid a ${shortDollars(hold.deposit)} deposit for this bag. End the hold anyway? Their order and deposit stay in Orders.`
      : `End the hold for ${hold.customerName}? Their deposit link will stop working.`
  );
}

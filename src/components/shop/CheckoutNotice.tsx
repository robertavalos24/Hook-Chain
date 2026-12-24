import React from 'react';
import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import type { Checkout } from '../../lib/useCheckout';

const linkStyle = 'underline underline-offset-2 text-[#7A5D33]';

/** What is missing, right at its box, for a page so long that the pay button is out of sight. */
export function StillNeeded({ checkout, box }: { checkout: Checkout; box: string }) {
  return checkout.missing === box ? <p className="text-[13px] text-red-800">{checkout.problem}</p> : null;
}

interface Props {
  checkout: Checkout;
  /** The bag. */
  about: string;
  /** When Square's card form can't load, the card can be typed on Square's own page instead. */
  hasSquaresPage?: boolean;
  /** The page's own corners. */
  className?: string;
}

/**
 * Stands above the pay button: what is still missing, that the card form didn't load, why a payment didn't go
 * through, or that nobody knows yet whether it did.
 */
export default function CheckoutNotice({ checkout: { step, problem, form, loadFormAgain }, about, hasSquaresPage = false, className = '' }: Props) {
  const box = `p-3 border text-[13px] leading-snug ${className}`;
  if (step === 'checking') {
    return (
      <p role="status" className={`${box} bg-[#FCFAF6] border-[#DDD3C4] text-[#1C1814]`} data-testid="payment-check">
        We haven’t heard back about your payment yet, so we’re checking. Please keep this page open.
      </p>
    );
  }
  if (step === 'unclear') {
    return (
      <div role="alert" className={`${box} bg-[#FCFAF6] border-[#7A5D33] text-[#1C1814] space-y-1`} data-testid="payment-check">
        <p className="font-medium">We don’t know yet if your payment went through.</p>
        <p>
          {problem || 'Check it again in a moment.'} It’s the same payment, so your card can’t be charged twice. If it stays like this,{' '}
          <Link to={`/contact?payment=${encodeURIComponent(about)}`} target="_blank" className={linkStyle}>
            message us
          </Link>
          .
        </p>
      </div>
    );
  }
  if (form === 'failed' && !hasSquaresPage) {
    return (
      <p role="alert" className={`${box} bg-[#FCFAF6] border-[#7A5D33] text-[#1C1814]`} data-testid="card-form-failed">
        The card form didn’t load.{' '}
        <button type="button" onClick={loadFormAgain} className={`${linkStyle} cursor-pointer`}>
          Try again
        </button>
        , or{' '}
        <Link to={`/contact?about=${encodeURIComponent(about)}`} className={linkStyle}>
          message us
        </Link>{' '}
        and we’ll help you buy it.
      </p>
    );
  }
  if (!problem) return null;
  return (
    <p role="alert" className={`${box} bg-red-50 border-red-200 text-red-800 flex items-start gap-2`} data-testid="checkout-problem">
      <Info size={15} className="shrink-0 mt-px" />
      <span>{problem}</span>
    </p>
  );
}

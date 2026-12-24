import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink } from 'lucide-react';
import { PickupContactNote } from '../PickupContactNote';
import { dollars } from '../../lib/money';
import { formatNeededBy } from '../../lib/neededBy';
import { displayOrderNumber } from '../../lib/orderNumber';

export interface OrderReceipt {
  orderId?: string;
  bagName?: string;
  receiptUrl?: string;
  /** What is still to pay, and whether the shop's records took the order (only said when they didn't). */
  balanceDue?: number;
  saved?: boolean;
  isReservation?: boolean;
  holdDurationDays?: number;
  expiresAt?: string;
  [key: string]: any;
}

interface Props {
  receipt: OrderReceipt;
  fallbackBagName?: string;
  deliveryMethod: 'shipping' | 'pickup';
  holdDurationDays: number;
  giftFee?: number;
  /** An "order it again" bag, crocheted to order. */
  isRemake?: boolean;
  /** A bag of the customer's own choice, crocheted to order. The studio asks later where it goes. */
  isCustom?: boolean;
  neededBy?: string;
  /** A leather bag still to be made: when it should be ready and what is left to pay. */
  preorder?: { readyDate: string; balance: number };
  onDone: () => void;
}

/** The checkout drawer's last screen: a paid order, or a pickup hold. */
export default function OrderCompleteScreen({ receipt, fallbackBagName, deliveryMethod, holdDurationDays, giftFee = 0, isRemake = false, isCustom = false, neededBy = '', preorder, onDone }: Props) {
  const balance = isCustom ? receipt.balanceDue || 0 : 0;
  const number = `#${displayOrderNumber({ id: receipt.orderId })}`;
  return (
    <div className="p-6 sm:p-8 flex-1 flex flex-col items-center justify-center text-center space-y-4">
      <div className="w-14 h-14 rounded-full bg-[#7A5D33]/10 text-[#7A5D33] flex items-center justify-center">
        <CheckCircle2 size={32} />
      </div>
      {receipt.isReservation ? (
        <div>
          <h3 className="mx-display text-[28px] text-[#1C1814]">We’re holding it for you</h3>
          <p className="text-[14px] text-[#4A4037] mt-2 max-w-sm mx-auto leading-relaxed">
            <span className="text-[#1C1814]">{receipt.bagName || fallbackBagName}</span> is set aside under hold number{' '}
            <span className="font-medium text-[#1C1814]">{number}</span>. Nothing has been charged.
          </p>
          <div className="mt-4 p-4 bg-stone-50 border border-stone-200 rounded-xl text-left max-w-sm mx-auto space-y-2 text-xs">
            <div className="flex items-center justify-between text-[#1C1814]/80 border-b border-stone-200/80 pb-2">
              <span className="text-[13px] text-[#6B5D4F]">Pickup</span>
              <span className="text-[#1C1814]">Our Dallas studio, 75219</span>
            </div>
            <div className="flex items-center justify-between text-[#1C1814]/80 border-b border-stone-200/80 pb-2">
              <span className="text-[13px] text-[#6B5D4F]">Ready</span>
              <span className="text-[#1C1814]">In 1–2 business days</span>
            </div>
            <div className="flex items-center justify-between text-[#1C1814]/80 pt-0.5">
              <span className="text-[13px] text-[#6B5D4F]">Held for</span>
              <span className="text-[#1C1814]">
                {receipt.holdDurationDays || holdDurationDays} days
                {receipt.expiresAt && ` (until ${new Date(receipt.expiresAt).toLocaleDateString()})`}
              </span>
            </div>
          </div>
          <p className="text-xs text-[#1C1814]/75 mt-3 max-w-xs mx-auto font-medium">
            You pay when you collect it, by card or phone tap{giftFee > 0 ? `, plus $${giftFee} for the gift wrap and note` : ''}.
          </p>
          <PickupContactNote className="text-xs text-[#1C1814]/75 mt-2 max-w-xs mx-auto" />
        </div>
      ) : (
        <div>
          <h3 className="mx-display text-[28px] text-[#1C1814]">{preorder ? 'Your place is saved' : 'Thank you, it’s yours'}</h3>
          <p className="text-[14px] text-[#4A4037] mt-2 max-w-sm mx-auto leading-relaxed">
            {preorder || balance > 0 ? 'Deposit received.' : 'Payment received.'} Your order number is <span className="font-medium text-[#1C1814]">{number}</span>.{' '}
            {preorder
              ? `We’ll make your bag by hand and expect it to be ready around ${preorder.readyDate}. When it’s finished, we’ll email you a link to pay the remaining $${preorder.balance.toFixed(2)}.`
              : isRemake || isCustom
              ? `We’ll crochet yours in 5–7 business days${neededBy ? ` and do our best to have it to you by ${formatNeededBy(neededBy)}` : ''}, then ${isCustom ? 'ship it free or have it ready for pickup in Dallas' : deliveryMethod === 'shipping' ? 'ship it free' : 'let you know it’s ready to collect'}.${balance > 0 ? ` The remaining ${dollars(balance)} is due when it’s finished.` : ''}`
              : deliveryMethod === 'shipping'
              ? 'We’ll ship it free within 3–5 business days.'
              : 'It will be ready to collect from our Dallas studio in 1–2 business days.'}
          </p>
          {deliveryMethod === 'pickup' && !preorder && (
            <PickupContactNote className="text-[13px] text-[#4A4037] mt-2 max-w-sm mx-auto leading-relaxed" />
          )}
        </div>
      )}

      {receipt.orderId && !receipt.isReservation && receipt.saved !== false && (
        <Link
          to={`/orders/${encodeURIComponent(receipt.orderId)}`}
          className="inline-flex items-center gap-1.5 text-xs text-[#7A5D33] hover:underline font-bold"
        >
          Check your order status
        </Link>
      )}

      {receipt.receiptUrl && (
        <a
          href={receipt.receiptUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-[#7A5D33] hover:underline font-bold"
        >
          View your Square receipt <ExternalLink size={13} />
        </a>
      )}

      <button type="button" onClick={onDone} className="mt-4 mx-btn mx-btn--ink cursor-pointer">
        Keep browsing
      </button>
    </div>
  );
}

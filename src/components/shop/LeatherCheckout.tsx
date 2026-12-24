import { photoAtWidth } from '../../utils/cloudinary';
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import TermsNotice from './TermsNotice';
import { ShieldCheck, X } from 'lucide-react';
import { GIFT_FEE, GIFT_FEE_LABEL } from '../../lib/gift';
import { formatLeatherPrice, leatherBagName, retouchedPhoto, type LeatherPiece } from '../../lib/leatherPieces';
import { dollars } from '../../lib/money';
import { PREORDER_DEPOSIT_PERCENT, formatReadyDate, preorderAmounts } from '../../lib/preorders';
import { trackSiteEvent } from '../../lib/siteStats';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';
import { emailNeeds, useCheckout } from '../../lib/useCheckout';
import { PickupContactNote } from '../PickupContactNote';
import CheckoutNotice from './CheckoutNotice';
import OrderCompleteScreen, { type OrderReceipt } from './OrderCompleteScreen';

type Bag = Pick<LeatherPiece, 'id' | 'name' | 'size' | 'colour' | 'price' | 'photos'>;
type Delivery = 'shipping' | 'pickup';

const field =
  'w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-white border border-[#DDD3C4] focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33]';
const fieldLabel = 'block text-[13px] font-medium text-[#1C1814] mb-1';

/** Set when the bag is being preordered: half is paid today, for a bag that is still to be made. */
export interface PreorderCheckout {
  readyDate: string;
  /** The private key and details from a waitlist invitation. */
  invite?: { token: string; name: string; email: string };
  /** Every place was taken while this was open. */
  onFull: () => void;
}

/**
 * Checkout for one leather bag, in the same drawer style as the crochet shop and with the same Square
 * account. The server looks up the price itself and holds the bag while the card is charged.
 */
export default function LeatherCheckout({ bag, preorder, onClose, onSold }: { bag: Bag; preorder?: PreorderCheckout; onClose: () => void; onSold: (bagId: string) => void }) {
  const [delivery, setDelivery] = useState<Delivery>('shipping');
  const [name, setName] = useState(preorder?.invite?.name || '');
  const [email, setEmail] = useState(preorder?.invite?.email || '');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [isGift, setIsGift] = useState(false);
  const [giftNote, setGiftNote] = useState('');
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(true);

  const total = bag.price + (isGift ? GIFT_FEE : 0);
  const { deposit, balance } = preorderAmounts(total);
  const dueToday = preorder ? deposit : total;
  const readyDate = formatReadyDate(preorder?.readyDate);
  const bagName = leatherBagName(bag);
  const photo = retouchedPhoto(bag.photos?.[0] || '');

  const checkout = useCheckout({
    opened: receipt ? '' : bag.id,
    due: dueToday,
    label: bagName,
    places: { card: 'leather-card', google: 'leather-google-pay', afterpay: 'leather-afterpay' },
    needs: [
      [delivery === 'shipping' && !name.trim(), 'Add the name we should put on the parcel.', 'leather-buy-name'],
      ...emailNeeds(email, 'leather-buy-email'),
      [delivery === 'shipping' && !address.trim(), 'Add the address we should ship to.', 'leather-buy-address']
    ],
    payment: {
      kind: preorder ? 'preorder' : 'leather',
      order: {
        bagId: bag.id,
        deliveryMethod: delivery,
        customerName: name.trim(),
        customerEmail: email.trim(),
        customerPhone: phone.trim(),
        shippingAddress: delivery === 'shipping' ? address.trim() : '',
        isGift,
        giftNote: isGift ? giftNote.trim() : '',
        ...(preorder?.invite ? { inviteToken: preorder.invite.token } : {})
      },
      onPaid: (order) => {
        setReceipt(order);
        onSold(bag.id);
        trackSiteEvent('purchase');
      },
      onFull: preorder?.onFull
    }
  });
  const { wallets } = checkout;

  const close = () => {
    if (!checkout.isUnderWay) onClose();
  };
  const closeRef = useRef(close);
  closeRef.current = close;

  useEffect(() => {
    trackSiteEvent('checkout_open', { bagId: bag.id });
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [bag.id]);

  const anyWallet = wallets.apple || wallets.google || wallets.afterpay;
  const deliveryChoice = (value: Delivery, title: string, when: string) => (
    <button
      type="button"
      aria-pressed={delivery === value}
      onClick={() => setDelivery(value)}
      className={`p-3 border text-left transition-colors cursor-pointer ${delivery === value ? 'border-[#7A5D33] bg-[#7A5D33]/5 ring-1 ring-[#7A5D33]' : 'border-[#DDD3C4] bg-white hover:bg-[#FCFAF6]'}`}
    >
      <span className="block text-[14px] font-medium">{title}</span>
      <span className="block mt-0.5 text-[13px] text-[#4A4037]">{when}</span>
    </button>
  );

  return (
    <div
      className="mx-drawer fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 overscroll-none"
      data-testid="leather-checkout"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leather-checkout-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div ref={panelRef} tabIndex={-1} className="bg-[#F5F0E8] text-[#1C1814] w-full max-w-lg h-[92dvh] sm:h-[85dvh] max-h-[760px] shadow-2xl overflow-hidden mx-drawer__panel flex flex-col outline-none">
        <div className="p-4 sm:p-5 border-b border-[#DDD3C4] bg-white flex items-center justify-between shrink-0">
          <h2 id="leather-checkout-title" className="mx-display text-[26px] sm:text-[28px]">{receipt ? (preorder ? 'Preorder confirmed' : 'Order confirmed') : preorder ? 'Preorder' : 'Checkout'}</h2>
          <button type="button" onClick={close} disabled={checkout.isUnderWay} className="w-11 h-11 -mr-2 flex items-center justify-center hover:bg-[#F5F0E8] transition-colors cursor-pointer disabled:opacity-40" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {receipt ? (
          <OrderCompleteScreen receipt={receipt} fallbackBagName={bagName} deliveryMethod={delivery} holdDurationDays={0} preorder={preorder && { readyDate, balance }} onDone={onClose} />
        ) : (
          <form noValidate onSubmit={(e) => { e.preventDefault(); checkout.submit(); }} className="flex flex-col flex-1 min-h-0">
            <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain flex-1 min-h-0">
              {/* What is being paid for stays as it is until the payment is settled */}
              <fieldset disabled={checkout.step !== 'idle'} className="min-w-0 space-y-6 disabled:opacity-60 transition-opacity">
                <div className="flex gap-4 pb-5 border-b border-[#DDD3C4]">
                  {photo && <img src={photoAtWidth(photo, 400)} alt="" className="w-20 h-[100px] object-contain bg-[#F2ECE0] shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <p className="mx-display text-[24px] leading-tight">{bag.name}</p>
                    <p className="mt-1 text-[14px] text-[#4A4037]">{[bag.size, bag.colour].filter(Boolean).join(', ')}</p>
                    <p className="mt-2 text-[16px] tabular-nums">{formatLeatherPrice(bag.price)}</p>
                    {preorder && <p className="mt-1 text-[14px] text-[#4A4037]" data-testid="preorder-ready">Made for you, ready around {readyDate}</p>}
                  </div>
                </div>

                <fieldset>
                  <legend className="text-[13px] font-medium mb-2">How would you like to receive it?</legend>
                  <div className="grid grid-cols-2 gap-3">
                    {deliveryChoice('shipping', 'Free shipping', preorder ? 'Ships when it’s ready' : 'Ships in 3–5 business days')}
                    {deliveryChoice('pickup', 'Pick up in Dallas', preorder ? 'We’ll email you when it’s ready' : 'Ready in 1–2 business days')}
                  </div>
                  {delivery === 'pickup' && !preorder && <PickupContactNote className="mt-3 text-[13px] leading-relaxed text-[#4A4037]" lead="After you order, message us" />}
                </fieldset>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="leather-buy-name" className={fieldLabel}>{delivery === 'shipping' ? 'Full name' : 'Name (optional)'}</label>
                    <input id="leather-buy-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="leather-buy-email" className={fieldLabel}>Email</label>
                      <input id="leather-buy-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
                    </div>
                    <div>
                      <label htmlFor="leather-buy-phone" className={fieldLabel}>Phone (optional)</label>
                      <input id="leather-buy-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={field} />
                    </div>
                  </div>
                  {delivery === 'shipping' && (
                    <div>
                      <label htmlFor="leather-buy-address" className={fieldLabel}>Shipping address</label>
                      <input id="leather-buy-address" autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street address, City, State, ZIP" className={field} />
                    </div>
                  )}
                  <div>
                    <label className="flex items-center gap-2.5 text-[14px] cursor-pointer min-h-[44px]">
                      <input type="checkbox" checked={isGift} onChange={(e) => setIsGift(e.target.checked)} className="w-4 h-4 accent-[#7A5D33]" data-testid="leather-gift" />
                      <span>Wrap it as a gift <span className="text-[#6B5D4F]">(+${GIFT_FEE})</span></span>
                    </label>
                    {isGift && (
                      <div className="mt-1">
                        <label htmlFor="leather-gift-note" className="block text-[13px] leading-relaxed text-[#4A4037] mb-1">
                          We’ll wrap it with your note handwritten inside, and leave the price out of the box. Your note (optional):
                        </label>
                        <textarea id="leather-gift-note" rows={2} maxLength={200} value={giftNote} onChange={(e) => setGiftNote(e.target.value)} className={`${field} resize-none`} />
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  {wallets.apple && (
                    <button type="button" onClick={checkout.payWithApple} aria-label="Buy with Apple Pay" className="w-full h-11 mb-3 cursor-pointer disabled:opacity-50" style={{ WebkitAppearance: '-apple-pay-button', appearance: '-apple-pay-button' as any }} />
                  )}
                  {/* Always in the page so Square can attach its buttons; they take no space until it does. */}
                  <div id="leather-google-pay" className="w-full [&:not(:empty)]:mb-3" />
                  <div id="leather-afterpay" className="w-full [&:not(:empty)]:mb-1" />
                  {wallets.afterpay && <p className="text-[12px] text-center text-[#6B5D4F] mb-3">Split {preorder ? 'today’s payment' : 'the total'} into 4 payments with Afterpay. Afterpay decides who qualifies.</p>}
                  {anyWallet && <p className="text-[13px] text-center text-[#6B5D4F] my-4">Or pay by card</p>}

                  <div className={checkout.form === 'failed' ? 'hidden' : ''}>
                    <p className={fieldLabel}>Card details</p>
                    {checkout.form === 'loading' && <p className="py-3 text-[13px] text-[#6B5D4F]" role="status">Loading the secure card form…</p>}
                    <div id="leather-card" className="min-h-[89px]" />
                  </div>
                </div>

                <dl className="border-t border-[#DDD3C4] pt-4 space-y-1.5 text-[14px]">
                  <div className="flex justify-between"><dt>{bag.name}</dt><dd className="tabular-nums">{dollars(bag.price)}</dd></div>
                  <div className="flex justify-between"><dt>{delivery === 'shipping' ? 'Shipping' : 'Pickup'}</dt><dd>Free</dd></div>
                  {isGift && <div className="flex justify-between"><dt>{GIFT_FEE_LABEL}</dt><dd className="tabular-nums">{dollars(GIFT_FEE)}</dd></div>}
                  {preorder && (
                    <>
                      <div className="flex justify-between"><dt>Total</dt><dd className="tabular-nums">{dollars(total)}</dd></div>
                      <div className="flex justify-between pt-2 font-medium"><dt>Pay today ({PREORDER_DEPOSIT_PERCENT}%)</dt><dd className="tabular-nums" data-testid="preorder-deposit">{dollars(deposit)}</dd></div>
                      <div className="flex justify-between"><dt>Pay when it’s ready</dt><dd className="tabular-nums" data-testid="preorder-balance">{dollars(balance)}</dd></div>
                    </>
                  )}
                  <p className="pt-2 text-[12px] text-[#6B5D4F]">
                    {preorder ? 'Your bag is made just for you, so the deposit can’t be refunded.' : 'Each bag is made by hand, so all sales are final.'}{' '}
                    <Link to="/policies#refund" className="underline underline-offset-2 hover:text-[#7A5D33]">Read the policy</Link>
                  </p>
                  <TermsNotice />
                </dl>
              </fieldset>
            </div>

            <div className="p-4 border-t border-[#DDD3C4] bg-white shrink-0 space-y-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <CheckoutNotice checkout={checkout} about={bagName} />
              <button type="submit" disabled={checkout.isBusy || checkout.form !== 'ready'} className="w-full mx-btn mx-btn--ink !min-h-[52px] disabled:opacity-50 cursor-pointer" data-testid="leather-pay">
                {checkout.buttonText ?? `Pay ${dollars(dueToday)}`}
              </button>
              <p className="flex items-center justify-center gap-1.5 text-[12px] text-[#6B5D4F]">
                <ShieldCheck size={13} className="text-[#7A5D33]" /> Secure payment by Square
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

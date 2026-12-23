import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { PickupContactNote } from '../components/PickupContactNote';
import { StudioHeader } from '../components/StudioHeader';
import { StudioFooter } from '../components/StudioFooter';
import { getCarrierTrackingUrl, normalizeShippingCarrier } from '../lib/orderPayments';
import { deliveryInWords, describeOrderProgress, formatOrderDate } from '../lib/orderProgress';
import { formatNeededBy } from '../lib/neededBy';
import { displayOrderNumber } from '../lib/orderNumber';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';

interface PublicOrderStatus {
  orderId: string;
  status: string;
  /** "shipping", "pickup", "in-person" for a bag the customer took home, or "" while nobody has chosen. */
  deliveryMethod: string;
  /** The market or the studio, for a bag bought in person. */
  boughtAt: string;
  carrier: string;
  trackingNumber: string;
  trackingUrl: string;
  bagName: string;
  several: boolean;
  bagPhoto: string;
  colour: string;
  isMadeToOrder: boolean;
  isPreorder: boolean;
  isHeld: boolean;
  placedAt: string;
  dueDate: string;
  neededBy: string;
}

const INSTAGRAM_URL = 'https://www.instagram.com/hook_an_chain';

/** The private page a customer reaches from their confirmation email: where their bag is now. */
export default function CustomerOrderPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const [orderData, setOrderData] = useState<PublicOrderStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  // "missing": there is no such order. "away": it can't be looked up right now, which says nothing about the order.
  const [problem, setProblem] = useState<'' | 'missing' | 'away'>('');
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!orderId) {
        setProblem('missing');
        setLoading(false);
        return;
      }
      setLoading(true);
      setProblem('');
      try {
        const res = await fetch(`/api/public/orders/${encodeURIComponent(orderId)}`);
        if (res.status === 400 || res.status === 404) {
          if (active) setProblem('missing');
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        const json = await res.json();
        if (!active) return;
        const tracking = String(json.trackingNumber || '').trim();
        const carrier = tracking || json.carrier ? normalizeShippingCarrier(json.carrier) : '';
        setOrderData({
          orderId: String(json.orderId || orderId),
          status: String(json.status || 'Placed'),
          deliveryMethod: String(json.deliveryMethod ?? 'shipping'),
          boughtAt: String(json.boughtAt || ''),
          carrier,
          trackingNumber: tracking,
          trackingUrl: String(json.trackingUrl || getCarrierTrackingUrl(carrier, tracking)),
          bagName: String(json.bagName || ''),
          several: Boolean(json.several),
          bagPhoto: String(json.bagPhoto || ''),
          colour: String(json.colour || ''),
          isMadeToOrder: Boolean(json.isMadeToOrder),
          isPreorder: Boolean(json.isPreorder),
          isHeld: Boolean(json.isHeld),
          placedAt: String(json.placedAt || ''),
          dueDate: String(json.dueDate || ''),
          neededBy: String(json.neededBy || '')
        });
      } catch (_) {
        if (active) setProblem('away');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [orderId, tries]);

  const isPickup = orderData?.deliveryMethod === 'pickup';
  const bag = orderData?.bagName || 'your bag';
  const progress = orderData
    ? describeOrderProgress(
        {
          status: orderData.status,
          deliveryMethod: orderData.deliveryMethod,
          isMadeToOrder: orderData.isMadeToOrder,
          isPreorder: orderData.isPreorder,
          isHeld: orderData.isHeld,
          several: orderData.several,
          placedAt: orderData.placedAt,
          dueDate: orderData.dueDate,
          neededBy: orderData.neededBy,
          hasTracking: Boolean(orderData.trackingNumber)
        },
        bag
      )
    : null;
  const [deliveryLabel, deliveryText] = orderData ? deliveryInWords(orderData.deliveryMethod, orderData.boughtAt) : ['', ''];
  const number = orderData ? displayOrderNumber({ id: orderData.orderId }) : '';
  const placed = orderData?.placedAt ? new Date(orderData.placedAt) : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F0E8] text-[#1C1814]">
      <StudioHeader />
      <main className="flex-1 w-full max-w-5xl mx-auto px-6 sm:px-10 pt-28 sm:pt-36 pb-20">
        {loading ? (
          <div className="py-24 text-center" role="status">
            <div className="w-7 h-7 border-2 border-[#7A5D33] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-[15px] text-[#4A4037]">Finding your order…</p>
          </div>
        ) : problem === 'away' ? (
          <div className="max-w-lg py-10" role="alert">
            <h1 className="mx-display text-[40px] sm:text-[52px] leading-[1.05]">We can’t look up your order right now</h1>
            <p className="mt-5 text-[16px] leading-relaxed text-[#4A4037]">Your order isn’t affected. Please try again in a moment.</p>
            <button type="button" onClick={() => setTries((n) => n + 1)} className="mt-8 mx-btn mx-btn--ink">Try again</button>
          </div>
        ) : problem || !orderData || !progress ? (
          <div className="max-w-lg py-10">
            <h1 className="mx-display text-[40px] sm:text-[52px] leading-[1.05]">We couldn’t find that order</h1>
            <p className="mt-5 text-[16px] leading-relaxed text-[#4A4037]">
              Check the link in your confirmation email, or message us on{' '}
              <a href={INSTAGRAM_URL} className="underline underline-offset-2 text-[#7A5D33]">Instagram</a> with your name and we’ll look it up.
            </p>
            <Link to="/boutique" className="mt-8 inline-flex mx-btn mx-btn--ink">Back to the shop</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-10 md:gap-16 items-start">
            {orderData.bagPhoto ? (
              <div className="aspect-[4/5] bg-[#EAE3D6] overflow-hidden max-w-sm md:max-w-none">
                <img
                  src={optimizeCloudinaryUrl(orderData.bagPhoto, 'f_auto,q_auto,c_fill,g_auto,ar_4:5,w_800')}
                  alt={bag}
                  width={800}
                  height={1000}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="hidden md:block" />
            )}

            <div>
              <p className="text-[13px] text-[#6B5D4F]">
                Order #{number}
                {placed && Number.isFinite(placed.getTime()) ? `, placed ${placed.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}` : ''}
              </p>
              <h1 className="mx-display text-[40px] sm:text-[56px] leading-[1.02] mt-2" data-testid="order-headline">
                {progress.headline}
              </h1>
              <p className="mt-4 text-[17px] leading-relaxed text-[#4A4037] max-w-md">{progress.detail}</p>

              {(progress.expectedDate || orderData.neededBy) && (
                <dl className="mt-6 grid gap-1 text-[15px]">
                  {progress.expectedDate && (
                    <div className="flex flex-wrap gap-x-2">
                      <dt className="text-[#6B5D4F]">
                        {orderData.isMadeToOrder ? 'Expected to be finished by' : orderData.deliveryMethod === 'shipping' ? 'Ships by' : 'Ready by'}
                      </dt>
                      <dd className="text-[#1C1814]" data-testid="order-expected">{formatOrderDate(progress.expectedDate)}</dd>
                    </div>
                  )}
                  {orderData.neededBy && formatNeededBy(orderData.neededBy) && progress.stage < 2 && (
                    <div className="flex flex-wrap gap-x-2">
                      <dt className="text-[#6B5D4F]">You told us you need it by</dt>
                      <dd className="text-[#1C1814]">{formatNeededBy(orderData.neededBy)}</dd>
                    </div>
                  )}
                </dl>
              )}

              {progress.steps.length > 0 && (
                <ol className="mt-10 border-l border-[#1C1814]/15 ml-[7px]" aria-label="Order progress" data-testid="order-steps">
                  {progress.steps.map((step) => (
                    <li key={step.label} className="relative pl-7 pb-6 last:pb-0" aria-current={step.state === 'current' ? 'step' : undefined}>
                      <span
                        aria-hidden="true"
                        className={`absolute -left-[8px] top-[5px] w-[15px] h-[15px] rounded-full border ${
                          step.state === 'done'
                            ? 'bg-[#1C1814] border-[#1C1814]'
                            : step.state === 'current'
                            ? 'bg-[#F5F0E8] border-[#7A5D33] ring-4 ring-[#7A5D33]/15'
                            : 'bg-[#F5F0E8] border-[#1C1814]/25'
                        }`}
                      />
                      <span
                        className={`text-[16px] ${
                          step.state === 'upcoming' ? 'text-[#6B5D4F]' : 'text-[#1C1814]'
                        } ${step.state === 'current' ? 'font-medium' : ''}`}
                      >
                        {step.label}
                        {step.state === 'current' && progress.delayed ? ', running late' : ''}
                      </span>
                    </li>
                  ))}
                </ol>
              )}

              <div className="mt-10 pt-8 border-t border-[#1C1814]/15 space-y-4">
                {orderData.bagName && (
                  <div className="flex flex-wrap justify-between gap-2 text-[15px]" data-testid="order-bag">
                    <span className="text-[#6B5D4F]">{orderData.several ? 'Bags' : 'Bag'}</span>
                    <span className="text-right">{bag}{orderData.colour && !bag.toLowerCase().includes(orderData.colour.toLowerCase()) ? `, ${orderData.colour}` : ''}</span>
                  </div>
                )}
                <div className="flex flex-wrap justify-between gap-2 text-[15px]" data-testid="order-delivery">
                  <span className="text-[#6B5D4F]">{deliveryLabel}</span>
                  <span className="text-right">{deliveryText}</span>
                </div>

                {orderData.trackingNumber && (
                  <div className="pt-2 space-y-3" data-testid="order-tracking">
                    <div className="flex flex-wrap justify-between gap-2 text-[15px]">
                      <span className="text-[#6B5D4F]">Tracking{orderData.carrier ? ` (${orderData.carrier})` : ''}</span>
                      <span className="font-mono text-[14px] break-all">{orderData.trackingNumber}</span>
                    </div>
                    {orderData.trackingUrl && (
                      <a
                        href={orderData.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mx-btn mx-btn--ink inline-flex items-center gap-2"
                      >
                        Track your parcel <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                )}

                {isPickup && progress.stage < 3 && (
                  <PickupContactNote className="text-[15px] leading-relaxed text-[#4A4037]" />
                )}
              </div>

              {progress.stage >= 2 && orderId && (
                <div className="mt-10 p-6 bg-[#FBF8F3] border border-[#1C1814]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="mx-display text-[24px]">{orderData.several ? 'How are your bags?' : 'How is your bag?'}</p>
                    <p className="text-[14px] text-[#4A4037] mt-1">A few words help other people choose, and mean a lot to a small studio.</p>
                  </div>
                  <Link to={`/review/${encodeURIComponent(orderId)}`} className="mx-btn mx-btn--ink shrink-0">Leave a review</Link>
                </div>
              )}

              <p className="mt-10 text-[14px] leading-relaxed text-[#6B5D4F]">
                Questions about your order? Reply to your confirmation email or message us on{' '}
                <a href={INSTAGRAM_URL} className="underline underline-offset-2 text-[#7A5D33]">Instagram</a>.
              </p>
            </div>
          </div>
        )}
      </main>
      <StudioFooter />
    </div>
  );
}

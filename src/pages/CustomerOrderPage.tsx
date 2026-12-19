import React, { useEffect, useState } from 'react';
import { PickupContactNote } from '../components/PickupContactNote';
import { useParams, Link } from 'react-router-dom';
import { StudioHeader } from '../components/StudioHeader';
import { StudioFooter } from '../components/StudioFooter';
import { getCarrierTrackingUrl, normalizeShippingCarrier } from '../lib/orderPayments';
import { Package, Truck, MapPin, CheckCircle2, ExternalLink, Clock, ArrowLeft } from 'lucide-react';

interface PublicOrderStatus {
  orderId: string;
  status: string;
  deliveryMethod: 'shipping' | 'pickup' | string;
  carrier: string;
  trackingNumber: string;
  trackingUrl: string;
}

export default function CustomerOrderPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const [orderData, setOrderData] = useState<PublicOrderStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const loadOrderStatus = async () => {
      if (!orderId) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setLoading(true);
      setNotFound(false);
      try {
        const res = await fetch(`/api/public/orders/${encodeURIComponent(orderId)}`);
        if (!res.ok) {
          if (active) {
            setNotFound(true);
            setLoading(false);
          }
          return;
        }
        const json = await res.json();
        if (active) {
          const cleanTracking = String(json.trackingNumber || '').trim();
          const cleanCarrier = cleanTracking || json.carrier ? normalizeShippingCarrier(json.carrier) : '';
          setOrderData({
            orderId: String(json.orderId || orderId),
            status: String(json.status || 'Placed'),
            deliveryMethod: json.deliveryMethod === 'pickup' ? 'pickup' : 'shipping',
            carrier: cleanCarrier,
            trackingNumber: cleanTracking,
            trackingUrl: String(json.trackingUrl || getCarrierTrackingUrl(cleanCarrier, cleanTracking))
          });
          setLoading(false);
        }
      } catch (_) {
        if (active) {
          setNotFound(true);
          setLoading(false);
        }
      }
    };
    loadOrderStatus();
    return () => {
      active = false;
    };
  }, [orderId]);

  const isPickup = orderData?.deliveryMethod === 'pickup';
  const statusLower = String(orderData?.status || '').toLowerCase();
  const isShipped = statusLower === 'shipped' || statusLower === 'delivered';
  const isPickedUp = statusLower === 'picked up';
  const isCompleted = statusLower === 'completed' || statusLower === 'paid & complete' || isPickedUp;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F0E8] text-[#1C1814]">
      <StudioHeader />
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-16">
        <div className="mb-6">
          <Link
            to="/boutique"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-stone-600 hover:text-[#1C1814] min-h-[44px] py-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Boutique
          </Link>
        </div>

        {loading ? (
          <div className="bg-white border border-stone-200/80 rounded-2xl p-8 sm:p-10 shadow-sm text-center">
            <div className="w-8 h-8 border-2 border-[#7A5D33] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-sm text-stone-600 font-medium">Loading order status...</p>
          </div>
        ) : notFound || !orderData ? (
          <div className="bg-white border border-stone-200/80 rounded-2xl p-8 sm:p-10 shadow-sm text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-stone-100 text-stone-600 flex items-center justify-center mx-auto">
              <Package className="w-6 h-6" />
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl text-[#1C1814]">Order Not Found</h1>
            <p className="text-sm text-stone-600 max-w-md mx-auto leading-relaxed">
              We could not locate an order matching <span className="font-mono text-stone-800">{orderId}</span>. Please check your confirmation link or contact the Dallas studio for assistance.
            </p>
            <div className="pt-2">
              <Link
                to="/boutique"
                className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 bg-[#1C1814] text-white text-xs font-semibold uppercase tracking-[0.18em] rounded-lg hover:bg-stone-800 transition-colors"
              >
                Explore Boutique
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-stone-200/90 rounded-2xl p-6 sm:p-10 shadow-sm space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-stone-200/80">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-stone-500 font-semibold mb-1">
                  Hook &amp; Chain Studio · Order Status
                </p>
                <h1 className="font-serif text-2xl sm:text-3xl text-[#1C1814]">
                  Order <span className="font-mono text-xl sm:text-2xl">#{orderData.orderId}</span>
                </h1>
              </div>
              <div className="inline-flex items-center self-start sm:self-auto gap-2 px-3.5 py-2 rounded-full text-xs font-bold uppercase tracking-wider border bg-[#F5F0E8] border-stone-300 text-[#1C1814]">
                {isShipped ? (
                  <Truck className="w-4 h-4 text-[#7A5D33]" />
                ) : isCompleted ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                ) : (
                  <Clock className="w-4 h-4 text-amber-700" />
                )}
                <span>{orderData.status}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F5F0E8] border border-stone-200/80">
                <p className="text-[11px] uppercase tracking-[0.16em] text-stone-500 font-semibold mb-1">
                  Current Status
                </p>
                <p className="text-base font-bold text-[#1C1814]">{orderData.status}</p>
              </div>

              <div className="p-4 rounded-xl bg-[#F5F0E8] border border-stone-200/80">
                <p className="text-[11px] uppercase tracking-[0.16em] text-stone-500 font-semibold mb-1">
                  Delivery Method
                </p>
                <p className="text-base font-bold text-[#1C1814] flex items-center gap-2">
                  {isPickup ? (
                    <>
                      <MapPin className="w-4 h-4 text-[#7A5D33] shrink-0" />
                      <span>Dallas Studio Pickup (75219)</span>
                    </>
                  ) : (
                    <>
                      <Truck className="w-4 h-4 text-[#7A5D33] shrink-0" />
                      <span>Complimentary Shipping</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {!isPickup && orderData.trackingNumber ? (
              <div className="p-5 sm:p-6 rounded-xl bg-[#F0FDF4]/60 border border-emerald-200/90 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-emerald-800 font-bold">
                      Shipment Tracking
                    </p>
                    <p className="text-sm text-stone-700 mt-1">
                      Carrier:{' '}
                      <span className="font-semibold text-[#1C1814]">
                        {orderData.carrier || 'USPS'}
                      </span>
                    </p>
                  </div>
                  <div className="font-mono text-sm font-semibold text-[#1C1814] bg-white px-3 py-1.5 rounded-lg border border-stone-200 break-all">
                    {orderData.trackingNumber}
                  </div>
                </div>

                {orderData.trackingUrl && (
                  <div className="pt-1">
                    <a
                      href={orderData.trackingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#7A5D33] hover:bg-[#1C1814] text-white text-xs font-bold uppercase tracking-[0.16em] rounded-lg transition-colors shadow-sm"
                    >
                      <span>Track Package with {orderData.carrier || 'Carrier'}</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                )}
              </div>
            ) : isPickup ? (
              <div className="p-5 rounded-xl bg-[#F5F0E8] border border-stone-200/90 space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-stone-700">
                  Dallas Studio Pickup · Oak Lawn (75219)
                </p>
                <p className="text-sm text-stone-600 leading-relaxed">
                  {isPickedUp
                    ? 'This order has been marked as picked up from our Dallas studio.'
                    : 'Your piece will be ready at our Dallas studio. Check back here for status updates.'}
                </p>
                {!isPickedUp && <PickupContactNote className="text-sm text-stone-600 leading-relaxed" />}
              </div>
            ) : (
              <div className="p-5 rounded-xl bg-[#F5F0E8] border border-stone-200/90 space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-stone-700">
                  Tracking Information
                </p>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Your tracking link will appear on this page as soon as your parcel is dispatched from our Dallas studio.
                </p>
              </div>
            )}

            {(isShipped || isCompleted) && orderId && (
              <div className="p-5 border border-[#1C1814]/10 bg-[#FBF8F3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="mx-display text-[22px] text-[#1C1814]">How is your bag?</p>
                  <p className="text-[14px] text-[#4A4037] mt-1">A few words help other people choose, and mean a lot to a small studio.</p>
                </div>
                <Link to={`/review/${encodeURIComponent(orderId)}`} className="mx-btn mx-btn--ink shrink-0">Leave a review</Link>
              </div>
            )}
          </div>
        )}
      </main>
      <StudioFooter />
    </div>
  );
}

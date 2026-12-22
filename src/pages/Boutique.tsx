import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Link, useSearchParams, useNavigate, useParams } from 'react-router-dom';
import { ShoppingBag, Archive, ShieldCheck, Truck, CheckCircle2, ArrowLeft, X, Info } from 'lucide-react';
import { ReadyMadeBag } from '../lib/firebase';
import { initializeSquarePayments } from '../utils/squarePayment';
import { optimizeCloudinaryUrl, getResponsiveImageProps } from '../utils/cloudinary';
import { normalizePublicImageUrl, stripBagNameArticle } from '../lib/publicMedia';
import { CHECKOUT_HOLD_MESSAGE } from '../lib/checkoutHold';
import StudioHeader from '../components/StudioHeader';
import StudioFooter from '../components/StudioFooter';
import { FALLBACK_BAG_IMAGE } from '../constants/images';
import { isItemPublished } from '../lib/publishedFilter';
import { PAGE_META } from '../lib/pageMeta';
import { fetchPublicCatalog, peekPublicCatalog } from '../lib/publicCatalogFetch';
import { bagDetails } from '../lib/bagDetails';
import { buildProductSchema, buildShopListSchema } from '../lib/productSchema';
import {
  availabilityLabel,
  getBagPrice,
  getBagSlug,
  getBagStock,
  isBagAvailable,
  isBagDonated,
  isBagOnHold,
  slugifyBagName,
  type ProductReviewItem
} from '../lib/shopBag';
import ProductReviews from '../components/shop/ProductReviews';
import PhoneBuyBar from '../components/shop/PhoneBuyBar';
import OrderCompleteScreen from '../components/shop/OrderCompleteScreen';
import DiscountCodeField, { type AppliedDiscount } from '../components/shop/DiscountCodeField';
import { PickupContactNote } from '../components/PickupContactNote';
import { trackSiteEvent } from '../lib/siteStats';
import { GIFT_FEE, GIFT_FEE_LABEL } from '../lib/gift';
import { formatNeededBy, isNeededByTight, toDateInputValue } from '../lib/neededBy';
import { useBodyScrollLock } from '../lib/useBodyScrollLock';

export { slugifyBagName, getBagSlug } from '../lib/shopBag';
export type { ProductReviewItem } from '../lib/shopBag';

export default function Boutique() {
  const navigate = useNavigate();
  const { slug: routeSlugParam } = useParams<{ slug?: string }>();
  const normalizedRouteSlug = routeSlugParam ? decodeURIComponent(routeSlugParam).trim().toLowerCase() : '';
  const [searchParams] = useSearchParams();
  const orderConfirmed = searchParams.get('status') === 'order_confirmed';
  const orderId = searchParams.get('order_id');

  // State Management
  const [bags, setBags] = useState<ReadyMadeBag[]>([]);
  const [allCatalogBags, setAllCatalogBags] = useState<ReadyMadeBag[]>([]);
  const [publicReviews, setPublicReviews] = useState<ProductReviewItem[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<boolean>(false);
  
  // Checkout Modal State
  const [selectedBag, setSelectedBag] = useState<ReadyMadeBag | null>(null);
  // While the checkout is open, swipes scroll the checkout, never the shop behind it.
  useBodyScrollLock(Boolean(selectedBag));
  const [deliveryMethod, setDeliveryMethod] = useState<'shipping' | 'pickup'>('shipping');
  const [isGift, setIsGift] = useState(false);
  // "Order it again": the same bag crocheted to order, paid in full, no stock taken.
  const [isRemake, setIsRemake] = useState(false);
  const [neededBy, setNeededBy] = useState('');
  const [acceptedRemakeTerms, setAcceptedRemakeTerms] = useState(false);
  const [discount, setDiscount] = useState<AppliedDiscount | null>(null);
  // What the customer pays: bag price less any discount code, plus gift wrap.
  const dueTotal = selectedBag ? Math.max(0, getBagPrice(selectedBag) - (discount?.amountOff || 0)) + (isGift ? GIFT_FEE : 0) : 0;
  const wantsRemake = searchParams.get('again') === '1';
  const [giftNote, setGiftNote] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [isProcessingCheckout, setIsProcessingCheckout] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [cardInstance, setCardInstance] = useState<any>(null);
  const [applePayInstance, setApplePayInstance] = useState<any>(null);
  const [isApplePayAvailable, setIsApplePayAvailable] = useState<boolean>(false);
  const activeApplePayRef = useRef<any>(null);
  // The wallet buttons are wired once per drawer; these refs let them read the latest form values.
  const validateCheckoutRef = useRef<() => boolean>(() => true);
  const walletPaymentRef = useRef<((wallet: any, walletName: string, paymentReq?: any) => Promise<void>) | null>(null);
  const activePaymentRequestRef = useRef<any>(null);
  const [googlePayInstance, setGooglePayInstance] = useState<any>(null);
  const [afterpayInstance, setAfterpayInstance] = useState<any>(null);
  // Latest total for the Afterpay window (discounts and gift wrap can change it after it is set up).
  const afterpayTotalRef = useRef<string>('0.00');
  const [isSquareInitializing, setIsSquareInitializing] = useState<boolean>(false);
  const [isReserving, setIsReserving] = useState<boolean>(false);
  const [orderCompletedReceipt, setOrderCompletedReceipt] = useState<any>(null);
  const [holdDurationDays, setHoldDurationDays] = useState<number>(() => {
    try {
      const stored = localStorage.getItem("hc_reservation_hold_days");
      return stored ? Number(stored) || 5 : 5;
    } catch {
      return 5;
    }
  });

  // Dynamic Shipping Fee (Synced with Admin Settings via Public Catalog, default fallback 0, no localStorage)
  const [shippingPrice, setShippingPrice] = useState<number>(0);

  // Dynamic Socials Profile
  const [socials, setSocials] = useState<{ instagram?: string; tiktok?: string; etsy?: string; handle?: string }>(() => {
    try {
      const cached = localStorage.getItem("hc_studio_socials");
      if (cached) return JSON.parse(cached);
    } catch (_) {}
    return { instagram: "https://www.instagram.com/hook_an_chain", tiktok: "https://www.tiktok.com/@hookandchain2", etsy: "https://www.etsy.com/shop/HookandChainStudio", handle: "@hook_an_chain" };
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('status') === 'order_confirmed') {
      sessionStorage.removeItem('hc_checkout_hold');
      return;
    }
    if (params.get('checkout') !== 'cancel') return;
    const raw = sessionStorage.getItem('hc_checkout_hold');
    sessionStorage.removeItem('hc_checkout_hold');
    if (!raw) return;
    try {
      const pending = JSON.parse(raw);
      fetch('/api/ready-made/release-hold', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bagId: pending.bagId, sessionId: pending.sessionId })
      }).catch(() => undefined);
    } catch (_) {}
  }, []);

  useEffect(() => {
    fetch("/api/config/socials")
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setSocials(data.data);
          try {
            localStorage.setItem("hc_studio_socials", JSON.stringify(data.data));
          } catch (_) {}
        }
      })
      .catch(console.warn);

    const handleSocialsUpdated = (e: any) => {
      if (e.detail) setSocials(e.detail);
    };
    window.addEventListener("hc_socials_updated", handleSocialsUpdated);
    return () => window.removeEventListener("hc_socials_updated", handleSocialsUpdated);
  }, []);

  // Listen for Escape key to close checkout modal
  useEffect(() => {
    if (!selectedBag) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedBag(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedBag]);

  // Handle #archive direct URL hash by redirecting to dedicated /archive route
  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === '#archive' || window.location.hash.toLowerCase().includes('archive')) {
        navigate('/archive', { replace: true });
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, [navigate]);

  // Hydrate boutique catalog exclusively via secure public catalog API
  const loadBoutiqueCatalog = useCallback((fresh = false) => {
    if (fresh || !peekPublicCatalog()) setIsLoading(true);
    setLoadError(false);

    fetchPublicCatalog({ fresh })
      .then(json => {
        const publicBags = json?.data?.readyMadeBags;
        const allPublicBags = json?.data?.allReadyMadeBags || publicBags;
        if (Array.isArray(publicBags)) {
          const normalizedActive = publicBags
            .filter((b: any) => isItemPublished(b) && !isBagDonated(b))
            .map((b: any) => {
              const cleanName = stripBagNameArticle(String(b.name || 'Handcrafted Crochet Bag').replace(/^The\s+/i, ''));
              return {
                ...b,
                name: cleanName,
                slug: b.slug || slugifyBagName(cleanName),
                description: stripBagNameArticle(b.description || ''),
                imageUrl: normalizePublicImageUrl(b.imageUrl),
                photoUrl: normalizePublicImageUrl(b.photoUrl),
                photos: Array.isArray(b.photos) ? b.photos.map((photo: unknown) => normalizePublicImageUrl(photo)).filter(Boolean) : b.photos
              };
            });
          setBags(normalizedActive);
        }
        if (Array.isArray(allPublicBags)) {
          const normalizedAll = allPublicBags
            .filter((b: any) => isItemPublished(b) && !isBagDonated(b))
            .map((b: any) => {
              const cleanName = stripBagNameArticle(String(b.name || 'Handcrafted Crochet Bag').replace(/^The\s+/i, ''));
              return {
                ...b,
                name: cleanName,
                slug: b.slug || slugifyBagName(cleanName),
                description: stripBagNameArticle(b.description || ''),
                imageUrl: normalizePublicImageUrl(b.imageUrl),
                photoUrl: normalizePublicImageUrl(b.photoUrl),
                photos: Array.isArray(b.photos) ? b.photos.map((photo: unknown) => normalizePublicImageUrl(photo)).filter(Boolean) : b.photos
              };
            });
          setAllCatalogBags(normalizedAll);
        }
        if (json?.data?.shippingFee !== undefined || json?.data?.shippingPrice !== undefined) {
          const fee = Number(json?.data?.shippingFee ?? json?.data?.shippingPrice);
          if (!isNaN(fee) && fee >= 0) setShippingPrice(fee);
        }
        if (Array.isArray(json?.data?.reviews)) {
          setPublicReviews(json.data.reviews.filter((r: any) => r && r.approved === true));
        }
      })
      .catch((err) => {
        console.error('Failed to load boutique catalog:', err);
        setLoadError(true);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  useEffect(() => {
    loadBoutiqueCatalog();
    const handleSettingsUpdated = (e: any) => {
      if (e?.detail?.standardShippingFee !== undefined) {
        const fee = Number(e.detail.standardShippingFee);
        if (!isNaN(fee) && fee >= 0) setShippingPrice(fee);
      }
    };
    window.addEventListener('hc_settings_updated', handleSettingsUpdated);
    return () => window.removeEventListener('hc_settings_updated', handleSettingsUpdated);
  }, [loadBoutiqueCatalog]);

  // The Double Sort:
  // Primary: availability (Available & in stock first, phased-out/sold-out archived second)
  // Secondary: price (lowest to highest)
  const sortedBags = useMemo(() => {
    return [...bags].sort((a, b) => {
      const availA = isBagAvailable(a) ? 1 : 0;
      const availB = isBagAvailable(b) ? 1 : 0;

      // Primary sort by availability
      if (availA !== availB) {
        return availB - availA; // Available (1) before sold out / phased out (0)
      }

      // Secondary sort by price (ascending)
      const priceA = getBagPrice(a);
      const priceB = getBagPrice(b);
      return priceA - priceB;
    });
  }, [bags]);

  // Counts for available vs sold-out / phased out (matches admin active count)
  const availableCount = useMemo(() => {
    return bags.filter(isBagAvailable).length;
  }, [bags]);

  const soldOutCount = useMemo(() => {
    return bags.filter((b) => !isBagAvailable(b) && !isBagOnHold(b)).length;
  }, [bags]);

  // Available pieces, plus any piece sitting on a checkout hold, stay on the shop floor.
  const visibleBags = useMemo(() => {
    return sortedBags.filter((bag) => isBagAvailable(bag) || isBagOnHold(bag));
  }, [sortedBags]);

  // Maison filter chips: group pieces by silhouette (the part of the name before " - ")
  const bagFamily = (bag: { name?: string }) => String(bag?.name || '').split(/\s[-–—]\s/)[0].trim();
  const [familyFilter, setFamilyFilter] = useState<string>('All');
  const families = useMemo(() => {
    const seen = new Map<string, number>();
    visibleBags.forEach((b) => {
      const f = bagFamily(b);
      if (f) seen.set(f, (seen.get(f) || 0) + 1);
    });
    return Array.from(seen.keys());
  }, [visibleBags]);
  const familyCounts = useMemo(() => {
    const counts = new Map<string, number>();
    visibleBags.forEach((b) => {
      const f = bagFamily(b);
      if (f) counts.set(f, (counts.get(f) || 0) + 1);
    });
    return counts;
  }, [visibleBags]);
  const [priceOrder, setPriceOrder] = useState<'low' | 'high'>('low');
  const shownBags = useMemo(() => {
    const list = familyFilter === 'All' ? visibleBags : visibleBags.filter((b) => bagFamily(b) === familyFilter);
    if (priceOrder === 'low') return list;
    // Bags on a checkout hold stay at the end either way.
    return [...list].sort(
      (a, b) => Number(isBagAvailable(b)) - Number(isBagAvailable(a)) || getBagPrice(b) - getBagPrice(a)
    );
  }, [visibleBags, familyFilter, priceOrder]);

  // Resolve product page bag when /boutique/:slug is active (checks published active and sold-out ready-made bags)
  const matchedProductBag = useMemo(() => {
    if (!normalizedRouteSlug) return null;
    const pool = (allCatalogBags.length > 0 ? allCatalogBags : bags).filter(isItemPublished);
    // 1. Exact slug match on available bag first
    const exactAvailable = pool.find(
      (b) => getBagSlug(b) === normalizedRouteSlug && isBagAvailable(b)
    );
    if (exactAvailable) return exactAvailable;
    // 2. Exact slug match on any published bag (including sold out)
    const exactAny = pool.find((b) => getBagSlug(b) === normalizedRouteSlug);
    if (exactAny) return exactAny;
    // 3. Base silhouette slug match (e.g. /boutique/sam-clutch matches "Sam Clutch — Red")
    const baseAvailable = pool.find((b) => {
      const basePart = slugifyBagName(String(b.name || '').split('—')[0].split('-')[0]);
      const stylePart = slugifyBagName(String((b as any).style || ''));
      return (basePart === normalizedRouteSlug || stylePart === normalizedRouteSlug) && isBagAvailable(b);
    });
    if (baseAvailable) return baseAvailable;
    const baseAny = pool.find((b) => {
      const basePart = slugifyBagName(String(b.name || '').split('—')[0].split('-')[0]);
      const stylePart = slugifyBagName(String((b as any).style || ''));
      return basePart === normalizedRouteSlug || stylePart === normalizedRouteSlug;
    });
    return baseAny || null;
  }, [normalizedRouteSlug, allCatalogBags, bags]);

  useEffect(() => {
    setActivePhotoIndex(0);
  }, [normalizedRouteSlug, matchedProductBag?.id]);

  // Once the shopper edits the form, an earlier "add your…" message no longer applies.
  useEffect(() => {
    setCheckoutError(null);
  }, [customerName, customerEmail, customerPhone, shippingAddress, deliveryMethod]);

  // Count one product view per piece per page visit.
  useEffect(() => {
    if (matchedProductBag?.id) trackSiteEvent('product_view', { bagId: String(matchedProductBag.id) });
  }, [matchedProductBag?.id]);

  // Hosted Square checkout returns here; count the purchase once per order.
  useEffect(() => {
    if (!orderConfirmed) return;
    const key = `hc_purchase_${searchParams.get('order_id') || 'hosted'}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      return;
    }
    trackSiteEvent('purchase');
  }, [orderConfirmed, searchParams]);

  // Approved reviews assigned to the currently viewed product page bag
  const matchedBagReviews = useMemo(() => {
    if (!matchedProductBag) return [];
    const bagId = String(matchedProductBag.id || '').trim();
    const bagSlug = getBagSlug(matchedProductBag);
    const bagBaseSlug = slugifyBagName(String(matchedProductBag.name || '').split('—')[0].split('-')[0]);
    const bagNameLower = String(matchedProductBag.name || '')
      .replace(/^The\s+/i, '')
      .toLowerCase()
      .trim();

    return publicReviews.filter((r) => {
      if (!r || r.approved !== true) return false;
      if (bagId && String(r.bagId || '').trim() === bagId) return true;
      const rSlug = String(r.bagSlug || '').toLowerCase().trim();
      if (rSlug && (rSlug === bagSlug || (bagBaseSlug && rSlug === bagBaseSlug))) return true;
      const rName = String(r.bagName || '').replace(/^The\s+/i, '').toLowerCase().trim();
      if (rName && bagNameLower && rName === bagNameLower) return true;
      return false;
    });
  }, [matchedProductBag, publicReviews]);

  // Dynamic SEO Head Injection & Schema.org ItemList / Product JSON-LD
  useEffect(() => {
    const prevTitle = document.title;

    // Track elements created by this effect for clean teardown
    const createdElements: HTMLElement[] = [];
    const originalMetaValues: Record<string, string | null> = {};

    const setMetaTag = (attr: 'name' | 'property', key: string, content: string) => {
      let element = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attr, key);
        document.head.appendChild(element);
        createdElements.push(element);
      } else if (originalMetaValues[`${attr}:${key}`] === undefined) {
        originalMetaValues[`${attr}:${key}`] = element.getAttribute('content');
      }
      element.setAttribute('content', content);
    };

    // Canonical Link
    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    let prevCanonical: string | null = null;
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
      createdElements.push(canonicalEl);
    } else {
      prevCanonical = canonicalEl.getAttribute('href');
    }

    // Geo-Targeting Tags for Dallas, TX Local SEO
    setMetaTag('name', 'geo.region', 'US-TX');
    setMetaTag('name', 'geo.placename', 'Dallas');
    setMetaTag('name', 'geo.position', '32.8125;-96.8087');
    setMetaTag('name', 'ICBM', '32.8125, -96.8087');

    let scriptEl = document.getElementById('hc-boutique-product-schema') as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'hc-boutique-product-schema';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }

    if (normalizedRouteSlug && matchedProductBag) {
      const bagPrice = getBagPrice(matchedProductBag);
      const isAvail = isBagAvailable(matchedProductBag);
      const bagSlug = getBagSlug(matchedProductBag);
      const canonicalUrl = `https://hookandchain.co/boutique/${bagSlug}`;
      const rawImg =
        (matchedProductBag as any).photoUrl ||
        matchedProductBag.imageUrl ||
        (Array.isArray(matchedProductBag.photos) && matchedProductBag.photos.length > 0 ? matchedProductBag.photos[0] : '') ||
        'https://hookandchain.co/icon-512.png';
      const safeImg = normalizePublicImageUrl(rawImg) || 'https://hookandchain.co/icon-512.png';
      const formattedBagImg = safeImg.startsWith('http')
        ? safeImg
        : `https://hookandchain.co${safeImg.startsWith('/') ? '' : '/'}${safeImg}`;
      const displayName = stripBagNameArticle(matchedProductBag.name);

      const prodTitle = `${displayName}${bagPrice > 0 ? ` — $${bagPrice.toFixed(2)}` : ''} | Hook & Chain Boutique • Dallas, TX`;
      const prodDesc = stripBagNameArticle(
        matchedProductBag.description ||
        `${displayName}${bagPrice > 0 ? ` ($${bagPrice.toFixed(2)})` : ''} — handmade crochet bag by Hook & Chain in Dallas, TX 75219. ${availabilityLabel(matchedProductBag)}. Free shipping or Dallas studio pickup.`
      );

      document.title = prodTitle;
      setMetaTag('name', 'description', prodDesc);
      setMetaTag('property', 'og:type', 'product');
      setMetaTag('property', 'og:title', prodTitle);
      setMetaTag('property', 'og:description', prodDesc);
      setMetaTag('property', 'og:url', canonicalUrl);
      setMetaTag('property', 'og:site_name', 'Hook & Chain');
      setMetaTag('property', 'og:image', formattedBagImg);
      setMetaTag('name', 'twitter:card', 'summary_large_image');
      setMetaTag('name', 'twitter:title', prodTitle);
      setMetaTag('name', 'twitter:description', prodDesc);
      setMetaTag('name', 'twitter:image', formattedBagImg);
      canonicalEl.setAttribute('href', canonicalUrl);

      const singleProductSchema: Record<string, any> = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: displayName,
        description: prodDesc,
        image: [formattedBagImg],
        sku: `HC-${matchedProductBag.id || bagSlug}`,
        category: 'Handbags & Clutches',
        material: 'Premium T-Shirt Yarn',
        brand: {
          '@type': 'Brand',
          name: 'Hook & Chain'
        },
        offers: {
          '@type': 'Offer',
          url: canonicalUrl,
          price: bagPrice.toFixed(2),
          priceCurrency: 'USD',
          availability: isAvail ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          itemCondition: 'https://schema.org/NewCondition',
          seller: {
            '@type': 'Organization',
            name: 'Hook & Chain',
            url: 'https://hookandchain.co'
          }
        }
      };

      if (matchedBagReviews.length > 0) {
        const avgRating = (
          matchedBagReviews.reduce((acc, r) => acc + Math.min(5, Math.max(1, Number(r.rating) || 5)), 0) /
          matchedBagReviews.length
        ).toFixed(1);
        singleProductSchema.aggregateRating = {
          '@type': 'AggregateRating',
          ratingValue: avgRating,
          reviewCount: String(matchedBagReviews.length),
          bestRating: '5',
          worstRating: '1'
        };
        singleProductSchema.review = matchedBagReviews.map((r) => ({
          '@type': 'Review',
          author: {
            '@type': 'Person',
            name: String(r.customerFirstName || 'Patron')
          },
          datePublished: String(r.createdAt || new Date().toISOString()).split('T')[0],
          reviewBody: String(r.text || ''),
          reviewRating: {
            '@type': 'Rating',
            ratingValue: String(Math.min(5, Math.max(1, Number(r.rating) || 5))),
            bestRating: '5',
            worstRating: '1'
          }
        }));
      }

      scriptEl.textContent = JSON.stringify(singleProductSchema, null, 2);
    } else if (normalizedRouteSlug && !matchedProductBag && !isLoading) {
      document.title = 'Bag Not Found | Hook & Chain Boutique • Dallas, TX';
      setMetaTag('name', 'description', 'This ready-made bag could not be found in the Hook & Chain Dallas boutique.');
    } else {
      document.title = PAGE_META.boutique.title;
      const boutiqueDescription = PAGE_META.boutique.description;
      setMetaTag('name', 'description', boutiqueDescription);

      // OpenGraph Tags
      setMetaTag('property', 'og:type', 'website');
      setMetaTag('property', 'og:title', PAGE_META.boutique.title);
      setMetaTag('property', 'og:description', boutiqueDescription);
      setMetaTag('property', 'og:url', 'https://hookandchain.co/boutique');
      setMetaTag('property', 'og:site_name', 'Hook & Chain');

      // Twitter Tags
      setMetaTag('name', 'twitter:card', 'summary_large_image');
      setMetaTag('name', 'twitter:title', PAGE_META.boutique.title);
      setMetaTag('name', 'twitter:description', boutiqueDescription);

      canonicalEl.setAttribute('href', 'https://hookandchain.co/boutique');

      const inStockBags = bags.filter((b) => getBagStock(b) > 0);
      const primaryImage = inStockBags.find((b) => b.imageUrl)?.imageUrl || 'https://hookandchain.co/icon-512.png';
      const formattedPrimaryImage = primaryImage.startsWith('http') 
        ? primaryImage 
        : `https://hookandchain.co${primaryImage.startsWith('/') ? '' : '/'}${primaryImage}`;
      
      setMetaTag('property', 'og:image', formattedPrimaryImage);
      setMetaTag('name', 'twitter:image', formattedPrimaryImage);

      const productSchema = {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Ready-to-Ship Handcrafted Crochet Purses | Hook & Chain',
        description: 'Handmade crochet bags, clutches and totes, ready to ship or to pick up at our Dallas studio.',
        url: 'https://hookandchain.co/boutique',
        numberOfItems: inStockBags.length,
        itemListElement: inStockBags.map((bag, index) => {
          const bagPrice = getBagPrice(bag);
          const bagSlug = getBagSlug(bag);
          const safeListImg = normalizePublicImageUrl(bag.imageUrl) || 'https://hookandchain.co/icon-512.png';
          const bagImage = safeListImg.startsWith('http')
            ? safeListImg
            : `https://hookandchain.co${safeListImg.startsWith('/') ? '' : '/'}${safeListImg}`;
          const listName = stripBagNameArticle(bag.name);
          return {
            '@type': 'ListItem',
            position: index + 1,
            item: {
              '@type': 'Product',
              name: listName,
              description: stripBagNameArticle(bag.description || `${listName} - Handmade crochet bag by Hook & Chain studio in Dallas, TX (75219).`),
              image: bagImage,
              sku: `HC-${bag.id || index + 1}`,
              brand: {
                '@type': 'Brand',
                name: 'Hook & Chain'
              },
              offers: {
                '@type': 'Offer',
                price: bagPrice.toFixed(2),
                priceCurrency: 'USD',
                availability: 'https://schema.org/InStock',
                itemCondition: 'https://schema.org/NewCondition',
                url: `https://hookandchain.co/boutique/${bagSlug}`,
                seller: {
                  '@type': 'Organization',
                  name: 'Hook & Chain',
                  url: 'https://hookandchain.co'
                }
              }
            }
          };
        })
      };
      scriptEl.textContent = JSON.stringify(productSchema, null, 2);
    }

    return () => {
      document.title = prevTitle;
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
      createdElements.forEach((el) => {
        if (el && el.parentNode) {
          el.parentNode.removeChild(el);
        }
      });
      Object.entries(originalMetaValues).forEach(([attrKey, origVal]) => {
        const [attr, key] = attrKey.split(':');
        const existing = document.querySelector(`meta[${attr}="${key}"]`);
        if (existing) {
          if (origVal !== null) {
            existing.setAttribute('content', origVal);
          } else {
            existing.parentNode?.removeChild(existing);
          }
        }
      });
      if (canonicalEl && prevCanonical) {
        canonicalEl.setAttribute('href', prevCanonical);
      }
    };
  }, [bags, normalizedRouteSlug, matchedProductBag, matchedBagReviews, isLoading]);

  // Mount Square Web Payments SDK (Digital Wallets & Card) when selectedBag is active
  useEffect(() => {
    let isMounted = true;
    let localCard: any = null;
    let localApplePay: any = null;
    let localGooglePay: any = null;
    let localAfterpay: any = null;
    let applePayCleanup: (() => void) | null = null;
    let googlePayCleanup: (() => void) | null = null;
    let afterpayCleanup: (() => void) | null = null;

    if (!selectedBag) {
      if (cardInstance) {
        try { cardInstance.destroy(); } catch (_) {}
        setCardInstance(null);
      }
      if (applePayInstance) {
        try { applePayInstance.destroy(); } catch (_) {}
        setApplePayInstance(null);
      }
      if (googlePayInstance) {
        try { googlePayInstance.destroy(); } catch (_) {}
        setGooglePayInstance(null);
      }
      if (afterpayInstance) {
        try { afterpayInstance.destroy?.(); } catch (_) {}
        setAfterpayInstance(null);
      }
      return;
    }

    async function attachSquarePayments() {
      setIsSquareInitializing(true);
      setCheckoutError(null);
      try {
        const cardContainer = document.getElementById('card-container');
        const applePayContainer = document.getElementById('apple-pay-button');
        const googlePayContainer = document.getElementById('google-pay-button');
        const afterpayContainer = document.getElementById('afterpay-button');

        if (!cardContainer || !isMounted) return;

        cardContainer.innerHTML = '';
        if (applePayContainer) applePayContainer.innerHTML = '';
        if (googlePayContainer) googlePayContainer.innerHTML = '';
        if (afterpayContainer) afterpayContainer.innerHTML = '';

        const { payments } = await initializeSquarePayments();
        const resolvedPayments = payments && typeof payments.then === 'function'
          ? await payments
          : payments;

        if (!resolvedPayments) {
          console.warn('Square payments instance not available.');
          if (isMounted) setIsSquareInitializing(false);
          return;
        }

        // 1. Initialize Square PaymentRequest for 1-click digital wallets
        const price = getBagPrice(selectedBag);
        const shippingFee = 0;
        const totalAmountStr = (price + shippingFee).toFixed(2);

        let paymentRequest: any = null;
        if (typeof resolvedPayments.paymentRequest === 'function') {
          try {
            paymentRequest = resolvedPayments.paymentRequest({
              countryCode: 'US',
              currencyCode: 'USD',
              total: {
                amount: totalAmountStr,
                label: selectedBag.name || 'Hook & Chain Studio'
              }
            });
          } catch (reqErr) {
            console.warn('Square paymentRequest initialization notice:', reqErr);
          }
        }

        // 2. Safe Apple Pay Mounting (managed via React state & refs)
        if (paymentRequest && typeof resolvedPayments.applePay === 'function') {
          try {
            const applePay = await resolvedPayments.applePay(paymentRequest);
            if (isMounted) {
              localApplePay = applePay;
              activeApplePayRef.current = applePay;
              activePaymentRequestRef.current = paymentRequest;
              setApplePayInstance(applePay);
              setIsApplePayAvailable(true);
            }
          } catch (appleErr) {
            console.warn('Square Apple Pay initialization notice (domain verification / device requirement):', appleErr);
            if (isMounted) {
              setIsApplePayAvailable(false);
            }
          }
        }

        // 3. Safe Google Pay Mounting (isolated in try/catch)
        if (paymentRequest && typeof resolvedPayments.googlePay === 'function' && googlePayContainer) {
          try {
            const googlePay = await resolvedPayments.googlePay(paymentRequest);
            if (isMounted) {
              await googlePay.attach('#google-pay-button', { buttonSizeMode: 'fill', buttonColor: 'black' });
              localGooglePay = googlePay;
              setGooglePayInstance(googlePay);

              const handleGooglePayClick = async (e: Event) => {
                e.preventDefault();
                setCheckoutError(null);
                if (!validateCheckoutRef.current()) return;
                await walletPaymentRef.current?.(googlePay, 'Google Pay', paymentRequest);
              };
              googlePayContainer.addEventListener('click', handleGooglePayClick);
              googlePayCleanup = () => {
                googlePayContainer.removeEventListener('click', handleGooglePayClick);
              };
            }
          } catch (gpayErr) {
            console.warn('Square Google Pay initialization notice:', gpayErr);
          }
        }

        // 3b. Afterpay (pay in 4). It gets its own payment request so the Apple Pay and
        // Google Pay sheets don't start asking for a shipping address. Square only shows it
        // when Afterpay is on for the account and the total is within Afterpay's limits;
        // otherwise afterpayClearpay() throws and the button simply isn't shown.
        if (typeof resolvedPayments.afterpayClearpay === 'function'
          && typeof resolvedPayments.paymentRequest === 'function'
          && afterpayContainer) {
          try {
            const isPickup = deliveryMethod === 'pickup';
            const bagLabel = selectedBag.name || 'Hook & Chain Studio';
            afterpayTotalRef.current = totalAmountStr;
            const afterpayRequest = resolvedPayments.paymentRequest({
              countryCode: 'US',
              currencyCode: 'USD',
              total: { amount: totalAmountStr, label: bagLabel },
              requestShippingContact: true
            });
            afterpayRequest.addEventListener?.('afterpay_shippingaddresschanged', () => ({
              shippingOptions: [{
                id: isPickup ? 'studio-pickup' : 'free-shipping',
                amount: '0.00',
                label: isPickup ? 'Pickup at the Dallas studio' : 'Free shipping',
                taxLineItems: [{ amount: '0.00', label: 'Tax' }],
                total: { amount: afterpayTotalRef.current, label: bagLabel }
              }]
            }));
            const afterpay = await resolvedPayments.afterpayClearpay(afterpayRequest);
            if (!isMounted) {
              try { afterpay.destroy?.(); } catch (_) {}
            } else {
              await afterpay.attach('#afterpay-button');
              localAfterpay = afterpay;
              setAfterpayInstance(afterpay);

              const handleAfterpayClick = async (e: Event) => {
                e.preventDefault();
                setCheckoutError(null);
                if (!validateCheckoutRef.current()) return;
                await walletPaymentRef.current?.(afterpay, 'Afterpay', afterpayRequest);
              };
              afterpayContainer.addEventListener('click', handleAfterpayClick);
              afterpayCleanup = () => {
                afterpayContainer.removeEventListener('click', handleAfterpayClick);
              };
            }
          } catch (afterpayErr) {
            // Not turned on in Square, amount outside Afterpay's limits, or unsupported browser.
            console.warn('Square Afterpay initialization notice:', afterpayErr);
          }
        }

        // 4. Mount manual encrypted card field
        if (typeof resolvedPayments.card === 'function') {
          const card = await resolvedPayments.card({
            style: {
              input: {
                backgroundColor: '#FFFFFF',
                color: '#1C1814',
                fontSize: '14px'
              },
              'input::placeholder': {
                color: '#A8A29E'
              },
              '.input-container.is-focus': {
                borderColor: '#7A5D33'
              }
            }
          });

          if (!isMounted) {
            try { card.destroy(); } catch (_) {}
            return;
          }

          await card.attach('#card-container');
          localCard = card;

          if (isMounted) {
            setCardInstance(card);
            setIsSquareInitializing(false);
          }
        }
      } catch (err: any) {
        console.warn('Square payments initialization notice:', err);
        if (isMounted) {
          setIsSquareInitializing(false);
        }
      }
    }

    const timer = setTimeout(attachSquarePayments, 100);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      if (googlePayCleanup) googlePayCleanup();
      if (afterpayCleanup) afterpayCleanup();
      if (localAfterpay) {
        try { localAfterpay.destroy?.(); } catch (_) {}
      }
      if (localApplePay) {
        try { localApplePay.destroy(); } catch (_) {}
      }
      if (localGooglePay) {
        try { localGooglePay.destroy(); } catch (_) {}
      }
      if (localCard) {
        try { localCard.destroy(); } catch (_) {}
      }
      activeApplePayRef.current = null;
      activePaymentRequestRef.current = null;
      setCardInstance(null);
      setApplePayInstance(null);
      setIsApplePayAvailable(false);
      setGooglePayInstance(null);
      setAfterpayInstance(null);
    };
  }, [selectedBag, deliveryMethod]);

  const handleApplePayDirect = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!activeApplePayRef.current) return;
    setCheckoutError(null);
    if (!validateCheckoutDetails()) return;
    await handleWalletPayment(activeApplePayRef.current, 'Apple Pay', activePaymentRequestRef.current);
  };

  // Handle 1-Click Digital Wallet Tokenization (Apple Pay, Google Pay & Afterpay)
  const handleWalletPayment = async (
    wallet: any,
    walletName: string,
    paymentReq?: any
  ) => {
    if (!selectedBag) return;

    setIsProcessingCheckout(true);
    setCheckoutError(null);

    const price = getBagPrice(selectedBag);
    const shippingFee = 0;
    const totalAmount = Math.max(0, price - (discount?.amountOff || 0)) + shippingFee + (isGift ? GIFT_FEE : 0);

    try {
      if (walletName === 'Afterpay') afterpayTotalRef.current = totalAmount.toFixed(2);
      if (paymentReq && typeof paymentReq.update === 'function') {
        try {
          paymentReq.update({
            total: {
              amount: totalAmount.toFixed(2),
              label: selectedBag.name
            }
          });
        } catch (_) {}
      }

      const tokenResult = await wallet.tokenize();
      if (tokenResult.status !== 'OK' || !tokenResult.token) {
        if (tokenResult.errors && Array.isArray(tokenResult.errors) && tokenResult.errors.length > 0) {
          const fieldIssues = tokenResult.errors.map((err: any) => err.message).filter(Boolean);
          throw new Error(fieldIssues.join(' '));
        }
        throw new Error(`${walletName} closed before the payment went through. Nothing was charged. Try again or pay by card.`);
      }

      const sourceId = tokenResult.token;

      // Submit authorized token directly to live backend endpoint
      const response = await fetch(isRemake ? '/api/ready-made/remake-checkout' : '/api/ready-made/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bagId: selectedBag.id,
          bagName: selectedBag.name,
          sourceId,
          amount: totalAmount,
          deliveryMethod,
          shippingFee,
          customerName: customerName.trim() || undefined,
          customerEmail: customerEmail.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          shippingAddress: deliveryMethod === 'shipping' ? shippingAddress.trim() : 'Dallas Studio Pickup (75219)',
          isGift,
          giftNote: isGift ? giftNote.trim() : '',
          neededBy: isRemake ? neededBy : '',
          discountCode: discount?.code || ''
        })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || `Failed to complete ${walletName} authorization.`);
      }

      setOrderCompletedReceipt(data);
      trackSiteEvent('purchase');
      setIsProcessingCheckout(false);
    } catch (err: any) {
      console.error(`${walletName} Checkout Error:`, err);
      const errName = String(err?.name || '');
      if (walletName === 'Afterpay' && /Afterpay/i.test(errName)) {
        setCheckoutError('Afterpay isn’t available for this total. Please pay by card instead.');
        setIsProcessingCheckout(false);
        return;
      }
      setCheckoutError(err.message || `Unable to complete payment via ${walletName}.`);
      setIsProcessingCheckout(false);
    }
  };

  // Launch live Square Online Checkout Link (Zero Mock / Real Gateway)
  const handleInitiateSquareCheckout = async (bag: ReadyMadeBag) => {
    if (isBagOnHold(bag) || !isBagAvailable(bag)) {
      setCheckoutError(isBagOnHold(bag) ? CHECKOUT_HOLD_MESSAGE : 'This piece isn’t available to purchase right now.');
      return;
    }
    setIsRemake(false);
    setDiscount(null);
    setSelectedBag(bag);
    setDeliveryMethod('shipping');
    trackSiteEvent('checkout_open', { bagId: bag.id });
    setIsGift(false);
    setGiftNote('');
    setCheckoutError(null);
    setOrderCompletedReceipt(null);
  };

  // Order a sold-out bag again: same drawer, made to order.
  const handleStartRemake = (bag: ReadyMadeBag) => {
    setIsRemake(true);
    setDiscount(null);
    setSelectedBag(bag);
    setDeliveryMethod('shipping');
    trackSiteEvent('checkout_open', { bagId: bag.id, again: true });
    setIsGift(false);
    setGiftNote('');
    setNeededBy('');
    setAcceptedRemakeTerms(false);
    setCheckoutError(null);
    setOrderCompletedReceipt(null);
  };

  // Links from the archive ("?again=1") open the order-again drawer once the bag has loaded.
  const remakeOpenedRef = useRef(false);
  useEffect(() => {
    if (!wantsRemake || remakeOpenedRef.current || !matchedProductBag) return;
    if (isBagAvailable(matchedProductBag) || isBagOnHold(matchedProductBag) || getBagPrice(matchedProductBag) <= 0) return;
    remakeOpenedRef.current = true;
    handleStartRemake(matchedProductBag);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsRemake, matchedProductBag]);

  // Same contact checks for the card form and for Apple Pay / Google Pay.
  const validateCheckoutDetails = (): boolean => {
    // Validate required contact details with smooth scroll-to-focus
    if (!customerEmail.trim()) {
      const emailEl = document.getElementById('customer-email-input');
      if (emailEl) {
        emailEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        emailEl.focus();
      }
      setCheckoutError('Add your email so we can send your receipt.');
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      document.getElementById('customer-email-input')?.focus();
      setCheckoutError('That email address doesn’t look right. Please check it.');
      return false;
    }

    if (deliveryMethod === 'shipping' && !customerName.trim()) {
      setCheckoutError('Add the name we should put on the parcel.');
      return false;
    }

    if (deliveryMethod === 'shipping' && !shippingAddress.trim()) {
      const addrEl = document.getElementById('shipping-address-input');
      if (addrEl) {
        addrEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        addrEl.focus();
      }
      setCheckoutError('Add the address we should ship to.');
      return false;
    }

    if (isRemake && !acceptedRemakeTerms) {
      document.getElementById('remake-terms')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setCheckoutError('Tick the box to confirm you understand it’s made for you and can’t be refunded.');
      return false;
    }

    return true;
  };

  validateCheckoutRef.current = validateCheckoutDetails;
  walletPaymentRef.current = handleWalletPayment;

  const handleExecuteSquareCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBag) return;
    if (!isRemake && (isBagOnHold(selectedBag) || !isBagAvailable(selectedBag))) {
      setCheckoutError(isBagOnHold(selectedBag) ? CHECKOUT_HOLD_MESSAGE : 'This piece isn’t available to purchase right now.');
      return;
    }

    setCheckoutError(null);

    if (!validateCheckoutDetails()) return;

    if (isRemake && !(cardInstance && typeof cardInstance.tokenize === 'function')) {
      setCheckoutError('The card form didn’t load. Refresh the page and try again, or message us and we’ll help.');
      return;
    }

    setIsProcessingCheckout(true);

    const price = getBagPrice(selectedBag);
    const shippingFee = 0;
    const totalAmount = Math.max(0, price - (discount?.amountOff || 0)) + shippingFee + (isGift ? GIFT_FEE : 0);

    try {
      // 1. If in-app Square card instance is mounted, tokenize first!
      if (cardInstance && typeof cardInstance.tokenize === 'function') {
        const tokenResult = await cardInstance.tokenize();
        if (tokenResult.status !== 'OK' || !tokenResult.token) {
          let formatted = 'Enter your card number, expiry date and security code.';
          if (tokenResult.errors && Array.isArray(tokenResult.errors) && tokenResult.errors.length > 0) {
            const fieldIssues = tokenResult.errors.map((err: any) => {
              const msg = (err.message || '').replace(/\.$/, '');
              return msg;
            }).filter(Boolean);
            if (fieldIssues.length > 0) {
              formatted = `Check your card details: ${fieldIssues.join(', ')}.`;
            }
          }
          setCheckoutError(formatted);
          setIsProcessingCheckout(false);
          const cardEl = document.getElementById('card-container');
          if (cardEl) {
            cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }

        const sourceId = tokenResult.token;

        // Call direct ready-made boutique checkout endpoint
        const response = await fetch(isRemake ? '/api/ready-made/remake-checkout' : '/api/ready-made/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bagId: selectedBag.id,
            bagName: selectedBag.name,
            sourceId,
            amount: totalAmount,
            deliveryMethod,
            shippingFee,
            customerName: customerName.trim() || undefined,
            customerEmail: customerEmail.trim() || undefined,
            customerPhone: customerPhone.trim() || undefined,
            shippingAddress: deliveryMethod === 'shipping' ? shippingAddress.trim() : 'Dallas Studio Pickup (75219)',
            isGift,
            giftNote: isGift ? giftNote.trim() : '',
            neededBy: isRemake ? neededBy : '',
            discountCode: discount?.code || ''
          })
        });

        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.error || 'Your card wasn’t charged. Please check the details and try again.');
        }

        // Show receipt in modal
        setOrderCompletedReceipt(data);
        trackSiteEvent('purchase');
        setIsProcessingCheckout(false);
        return;
      }

      // 2. Fallback to hosted Square Checkout Link if card element was bypassed
        const response = await fetch('/api/ready-made/checkout-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [
            {
              id: selectedBag.id,
              name: selectedBag.name,
              price: price,
              quantity: 1
            }
          ],
          bagId: selectedBag.id,
          bagName: selectedBag.name,
          unitPrice: price,
          shippingFee: shippingFee,
          deliveryMethod: deliveryMethod,
          customerName: customerName.trim() || undefined,
          customerEmail: customerEmail.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          shippingAddress: deliveryMethod === 'shipping' ? shippingAddress.trim() : 'Dallas Studio Pickup (75219)',
          isGift,
          giftNote: isGift ? giftNote.trim() : '',
          discountCode: discount?.code || '',
          successUrl: `${window.location.origin}/boutique?status=order_confirmed&order_id={CHECKOUT_ORDER_ID}`,
          cancelUrl: `${window.location.origin}/boutique`
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.url) {
        throw new Error(data.error || 'Checkout couldn’t start. Please try again in a moment.');
      }

      if (data.sessionId && data.bagId) {
        sessionStorage.setItem('hc_checkout_hold', JSON.stringify({ bagId: data.bagId, sessionId: data.sessionId }));
      }

      // Redirect directly to Square hosted payment rail
      window.location.href = data.url;
    } catch (err: any) {
      console.warn('Square Checkout Notice:', err.message || err);
      setCheckoutError(
        err.message || 'We couldn’t reach Square. Please try again in a moment.'
      );
      setIsProcessingCheckout(false);
    }
  };

  // Handle Atelier Reservation for Dallas Studio Pickup (Dallas, TX 75219)
  const handleReserveBag = async () => {
    if (!selectedBag) return;
    if (!customerEmail.trim() && !customerPhone.trim()) {
      setCheckoutError('Add your email or phone so we can arrange your pickup.');
      return;
    }

    setIsReserving(true);
    setCheckoutError(null);

    try {
      const response = await fetch('/api/ready-made/reserve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bagId: selectedBag.id,
          bagName: selectedBag.name,
          customerName: customerName.trim() || undefined,
          customerEmail: customerEmail.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          holdDurationDays,
          isGift,
          giftNote: isGift ? giftNote.trim() : ''
        })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'We couldn’t place the hold. Please try again.');
      }

      setOrderCompletedReceipt({
        ...data,
        isReservation: true,
        orderId: data.reservationId,
        bagName: selectedBag.name
      });
      setIsReserving(false);
    } catch (err: any) {
      console.error('Studio Reservation Error:', err);
      setCheckoutError(err.message || 'We couldn’t place the hold. Please try again.');
      setIsReserving(false);
    }
  };

  // Product Schema.org JSON-LD for Search Engine Rich Snippets (Prices & InStock availability)
  const productSchemaJson = useMemo(
    () =>
      normalizedRouteSlug && matchedProductBag
        ? buildProductSchema(matchedProductBag, matchedBagReviews)
        : buildShopListSchema(bags),
    [bags, normalizedRouteSlug, matchedProductBag, matchedBagReviews]
  );

  return (
    <div className="min-h-screen bg-[#F5F0E8] text-[#1C1814] font-sans antialiased selection:bg-[#7A5D33] selection:text-white flex flex-col">
      {/* Schema.org Product Rich Results Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: productSchemaJson }}
      />
      {/* Studio Global Navigation */}
      <StudioHeader />

      {/* Main Container */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-8 md:px-12 py-8 sm:py-12">
        {/* Order Confirmed Banner */}
        {orderConfirmed && (
          <div role="status" className="mx-drawer__panel mb-10 p-6 sm:p-8 bg-[#1C1814] text-[#F5F0E8] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="w-6 h-6 text-[#C9B38C] shrink-0 mt-1" />
              <div>
                <h2 className="mx-display !text-[#F5F0E8] text-[26px] sm:text-[30px]">
                  Thank you, your payment went through
                </h2>
                <p className="text-[14px] text-[#F5F0E8]/75 mt-2 leading-relaxed max-w-xl">
                  Your order is confirmed and the piece is yours. Shipped orders go out free within 3–5 business days. Pickup orders are ready at our Dallas studio in 1–2 business days; message us on Instagram or by email to choose a time.
                  {orderId && orderId !== '{CHECKOUT_ORDER_ID}' && (
                    <span className="block mt-1 text-[13px] text-[#F5F0E8]/60">
                      Order reference: {orderId}
                    </span>
                  )}
                </p>
              </div>
            </div>
            <Link
              to="/boutique"
              className="mx-link text-[14px] text-[#F5F0E8] shrink-0 self-end sm:self-center min-h-[44px] inline-flex items-center"
            >
              Close
            </Link>
          </div>
        )}

        {normalizedRouteSlug ? (
          /* ==========================================================
             PUBLIC PRODUCT PAGE VIEW (/boutique/<slug>)
             ========================================================== */
          isLoading ? (
            <div className="mb-14" aria-hidden="true" data-testid="product-detail-skeleton" data-page-loading>
              <div className="mb-6 h-10" />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 bg-white border border-[#1C1814]/10 rounded-2xl p-6 sm:p-10 shadow-xs">
                <div className="lg:col-span-6">
                  <div className="aspect-[4/5] w-full min-h-[280px] bg-[#F5F2EC] rounded-2xl border border-[#1C1814]/10" />
                </div>
                <div className="lg:col-span-6 space-y-6 min-h-[280px]">
                  <div className="h-4 w-40 bg-[#F5F2EC] rounded" />
                  <div className="h-10 w-3/4 bg-[#F5F2EC] rounded" />
                  <div className="h-8 w-32 bg-[#F5F2EC] rounded" />
                  <div className="h-24 w-full bg-[#F5F2EC] rounded" />
                  <div className="grid grid-cols-2 gap-3">
                    <div className="h-16 bg-[#F5F2EC] rounded-xl" />
                    <div className="h-16 bg-[#F5F2EC] rounded-xl" />
                  </div>
                  <div className="h-12 w-full bg-[#1C1814]/10 rounded-xl" />
                </div>
              </div>
            </div>
          ) : !matchedProductBag || !isItemPublished(matchedProductBag) ? (
            <div
              data-testid="bag-not-found-view"
              className="py-20 text-center bg-white border border-[#1C1814]/10 rounded-2xl p-8 sm:p-12 max-w-lg mx-auto shadow-2xs my-8"
            >
              <ShoppingBag className="w-10 h-10 text-[#1C1814]/30 mx-auto mb-4" />
              <h1 className="font-serif text-2xl sm:text-3xl text-[#1C1814] mb-2 font-normal">
                This item isn't available
              </h1>
              <p className="text-xs sm:text-sm text-[#1C1814]/80 leading-relaxed mb-6 font-normal">
                This item isn&apos;t available right now. Explore our current ready-to-ship collection or commission a custom piece.
              </p>
              <Link
                to="/boutique"
                data-testid="back-to-boutique-link"
                className="bg-[#1C1814] text-[#F5F0E8] px-6 py-3.5 rounded-xl text-xs font-semibold uppercase tracking-[0.2em] hover:bg-[#7A5D33] transition-all inline-flex items-center justify-center gap-2 min-h-[44px]"
              >
                <ArrowLeft size={14} />
                <span>Back to Boutique</span>
              </Link>
            </div>
          ) : (
            (() => {
              const bag = matchedProductBag;
              const price = getBagPrice(bag);
              const isAvail = isBagAvailable(bag);
              const galleryPhotos = (() => {
                const rawList: string[] = [];
                if (Array.isArray(bag.photos)) {
                  bag.photos.forEach((p) => {
                    const photo = normalizePublicImageUrl(p);
                    if (photo) rawList.push(photo);
                  });
                }
                const leadPhoto = normalizePublicImageUrl((bag as any).photoUrl);
                if (leadPhoto && !rawList.includes(leadPhoto)) {
                  rawList.unshift(leadPhoto);
                }
                const imagePhoto = normalizePublicImageUrl(bag.imageUrl);
                if (imagePhoto && !rawList.includes(imagePhoto)) {
                  rawList.push(imagePhoto);
                }
                return rawList.length > 0 ? rawList : [FALLBACK_BAG_IMAGE];
              })();
              const mainPhoto = galleryPhotos[Math.min(activePhotoIndex, galleryPhotos.length - 1)] || FALLBACK_BAG_IMAGE;
              const details = bagDetails(bag);

              return (
                <section data-testid="product-detail-page" className="mb-14">
                  <div className="mb-6">
                    <Link
                      to="/boutique"
                      data-testid="product-back-to-boutique"
                      className="inline-flex items-center gap-2 mx-label !text-[10px] text-[#6B5D4F] hover:text-[#1C1814] transition-colors min-h-[44px]"
                    >
                      <ArrowLeft size={13} strokeWidth={1.25} />
                      <span>Ready-made</span>
                      <span className="text-[#1C1814]/30">/</span>
                      <span className="text-[#1C1814]">{bag.name}</span>
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
                    {/* Left Column: Photo Gallery */}
                    <div className="lg:col-span-7 space-y-4">
                      <div className="mx-vt-bag relative aspect-[4/5] w-full min-h-[280px] bg-[#EAE3D6] overflow-hidden">
                        {(() => {
                          const mainImgProps = getResponsiveImageProps(mainPhoto, {
                            width: 1000,
                            height: 1250,
                            sizes: '(max-width: 1024px) 100vw, 50vw'
                          });
                          return (
                            <picture className="block w-full h-full">
                              {mainImgProps.webpSrcSet && (
                                <source
                                  type="image/webp"
                                  srcSet={mainImgProps.webpSrcSet}
                                  sizes={mainImgProps.sizes}
                                />
                              )}
                              <img
                                src={mainImgProps.src || optimizeCloudinaryUrl(mainPhoto, 'f_auto,q_auto,w_1000')}
                                srcSet={mainImgProps.srcSet}
                                sizes={mainImgProps.sizes}
                                width={mainImgProps.width}
                                height={mainImgProps.height}
                                loading="eager"
                                {...({ fetchpriority: "high" } as Record<string, string>)}
                                decoding="async"
                                alt={bag.name}
                                className={`w-full h-full object-cover object-center ${!isAvail ? 'mx-muted' : ''}`}
                                onError={(e) => {
                                  const img = e.currentTarget;
                                  if (!img.dataset.fallback) {
                                    img.dataset.fallback = 'true';
                                    img.src = FALLBACK_BAG_IMAGE;
                                    img.className = 'w-full h-full object-contain p-10 opacity-40 bg-stone-100';
                                  }
                                }}
                              />
                            </picture>
                          );
                        })()}
                        <div className="absolute top-4 left-4 z-10">
                          <span
                            data-testid="product-availability-badge"
                            className={`inline-flex items-center gap-2 mx-label !text-[9px] px-3 py-2 ${
                              isAvail ? 'bg-[#F5F0E8]/92 text-[#1C1814]' : 'bg-[#1C1814]/90 text-[#F5F0E8]'
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${isAvail ? 'bg-[#7A5D33]' : 'bg-[#F5F0E8]/60'}`} />
                            <span>{availabilityLabel(matchedProductBag)}</span>
                          </span>
                        </div>
                      </div>

                      {galleryPhotos.length > 1 && (
                        <div
                          data-testid="product-photo-gallery-thumbs"
                          className="flex items-center gap-3 overflow-x-auto pb-1"
                        >
                          {galleryPhotos.map((photoUrl, idx) => (
                            <button
                              key={`${photoUrl}-${idx}`}
                              type="button"
                              onClick={() => setActivePhotoIndex(idx)}
                              className={`relative w-20 h-24 overflow-hidden border shrink-0 transition-all cursor-pointer ${
                                idx === activePhotoIndex
                                  ? 'border-[#1C1814]'
                                  : 'border-transparent opacity-60 hover:opacity-100'
                              }`}
                            >
                              <img
                                src={optimizeCloudinaryUrl(photoUrl, 'f_webp,q_auto,w_240')}
                                width={80}
                                height={96}
                                loading="lazy"
                                decoding="async"
                                alt={`${bag.name} view ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Right Column: Editorial Product Details & Acquire CTA */}
                    <div className="lg:col-span-5 flex flex-col lg:sticky lg:top-[110px]">
                      <div className="space-y-7">
                        <div>
                          <div className="flex flex-wrap items-center gap-3 mb-5">
                            <span className="mx-label !text-[10px] text-[#7A5D33]">Ready-made · Made by hand</span>
                            <span className="text-[#1C1814]/30">·</span>
                            <span className="mx-label !text-[10px] text-[#6B5D4F]">{availabilityLabel(bag)}</span>
                          </div>

                          <h1
                            data-testid="product-detail-title"
                            className="mx-display text-[40px] sm:text-[52px] leading-[1.05] min-h-[2.5rem]"
                          >
                            {bag.name}
                          </h1>

                          <div className="mt-4 flex items-baseline gap-3">
                            {price > 0 ? (
                              <span
                                data-testid="product-detail-price"
                                className="text-[20px] tracking-[0.04em] text-[#1C1814]"
                              >
                                ${price.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-lg font-serif italic text-[#1C1814]/70">
                                Price coming soon
                              </span>
                            )}
                            <span className="mx-label !text-[9px] text-[#6B5D4F]">
                              USD · Tax included where applicable
                            </span>
                          </div>
                          {isAvail && getBagStock(bag) > 0 && (
                            <p className="mt-2 text-[14px] text-[#4A4037]" data-testid="product-stock-line">
                              {getBagStock(bag) >= 2
                                ? `${getBagStock(bag)} ready to ship`
                                : 'Last one ready to ship. More can be made to order.'}
                            </p>
                          )}
                        </div>

                        {/* Description */}
                        <div className="pt-4 border-t border-[#1C1814]/10">
                          <h2 className="mx-label !text-[10px] text-[#6B5D4F] mb-3">
                            About this bag
                          </h2>
                          <p
                            data-testid="product-detail-description"
                            className="text-[15px] text-[#4A4037] leading-[1.8]"
                          >
                            {details.prose}
                          </p>
                        </div>

                        {/* Dimensions & Specifications from Item Data */}
                        <div className="pt-4 border-t border-[#1C1814]/10 space-y-3">
                          <h2 className="mx-label !text-[10px] text-[#6B5D4F]">
                            Details
                          </h2>
                          <div className="mx-spec text-[14px]">
                            {details.rows.map((row) => (
                              <div className="mx-spec__row" key={row.label}>
                                <span className="mx-spec__k">{row.label}</span>
                                <span
                                  className="mx-spec__v"
                                  {...(row.label === 'Size' ? { 'data-testid': 'product-detail-dimensions' } : {})}
                                >
                                  {row.value}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Fulfillment Badge & Primary Acquire Action */}
                      <div className="mt-8 pt-6 border-t border-[#1C1814]/15 space-y-4">
                        <div className="flex items-center gap-2 mx-label !text-[10px] text-[#4A4037]">
                          <Truck size={14} strokeWidth={1.25} className="text-[#7A5D33] shrink-0" />
                          <span>Free shipping or Dallas studio pickup</span>
                        </div>

                        {!isAvail ? (
                          <>
                            {(isBagOnHold(bag) || price <= 0) && (
                            <button
                              type="button"
                              disabled
                              data-testid="product-acquire-btn"
                              className="w-full mx-btn !min-h-[54px] border-[#1C1814]/20 text-[#6B5D4F] cursor-not-allowed"
                            >
                              {isBagOnHold(bag) ? 'On hold' : 'Sold out'}
                            </button>
                            )}
                            {isBagOnHold(bag) && (
                              <p className="text-sm text-[#1C1814]/75 leading-relaxed">{CHECKOUT_HOLD_MESSAGE}</p>
                            )}
                            {!isBagOnHold(bag) && price > 0 && (
                              <>
                                <button
                                  type="button"
                                  data-testid="order-again-btn"
                                  onClick={() => handleStartRemake(bag)}
                                  className="w-full mx-btn mx-btn--ink !min-h-[54px] cursor-pointer"
                                >
                                  Order it again, ${price.toFixed(2)}
                                </button>
                                <p className="text-sm text-[#4A4037] leading-relaxed">
                                  We’ll crochet one just like it for you in 5–7 business days.{' '}
                                  <Link
                                    to={`/commission?model=${encodeURIComponent(details.silhouette)}${details.colour ? `&colour=${encodeURIComponent(details.colour)}` : ''}`}
                                    className="underline underline-offset-2 text-[#7A5D33]"
                                  >
                                    Change the colour or details
                                  </Link>
                                </p>
                              </>
                            )}
                            {!isBagOnHold(bag) && price <= 0 && (
                              <Link
                                to={`/commission?model=${encodeURIComponent(details.silhouette)}${details.colour ? `&colour=${encodeURIComponent(details.colour)}` : ''}`}
                                className="w-full mx-btn mx-btn--ink !min-h-[54px]"
                              >
                                Make me one like this
                              </Link>
                            )}
                          </>
                        ) : price <= 0 ? (
                          <button
                            type="button"
                            disabled
                            className="w-full mx-btn !min-h-[54px] border-[#1C1814]/20 text-[#6B5D4F] cursor-not-allowed"
                          >
                            Price coming soon
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              data-testid="product-acquire-btn"
                              onClick={() => handleInitiateSquareCheckout(bag)}
                              className="w-full mx-btn mx-btn--ink !min-h-[54px] cursor-pointer"
                            >
                              <span>Buy now</span>
                            </button>
                            <PhoneBuyBar
                              key={bag.id}
                              name={stripBagNameArticle(String(bag.name || ''))}
                              price={price}
                              onBuy={() => handleInitiateSquareCheckout(bag)}
                            />
                          </>
                        )}

                        <div className="pt-4">
                          <details className="mx-acc">
                            <summary>Shipping &amp; pickup</summary>
                            <p>Free shipping within the US, or collect from the Dallas studio (75219). Ready-made pieces ship in 3–5 business days.</p>
                          </details>
                          <details className="mx-acc">
                            <summary>Care</summary>
                            <p>Spot clean with cool water and a mild soap, then reshape and dry flat. Keep out of long, direct sun to protect the colour.</p>
                          </details>
                        </div>
                      </div>
                    </div>
                  </div>

                  <ProductReviews reviews={matchedBagReviews} />
                </section>
              );
            })()
          )
        ) : (
          <>
            {/* Maison listing header */}
            <section className="mb-12 sm:mb-16 pt-6 sm:pt-10 text-center">
              <h1 className="mx-display mx-mask text-[48px] sm:text-[76px]">
                <span>Ready-made pieces</span>
              </h1>
              <p className="mt-6 max-w-xl mx-auto text-[15px] sm:text-[16px] leading-[1.8] text-[#4A4037]">
                Each bag is crocheted by hand in our Dallas studio. Ready for studio pickup or free shipping in 3–5 business days. If one sells out, we can make you another.
              </p>

              <div className="mt-12 flex flex-col md:flex-row items-center justify-between gap-6 border-y border-[#1C1814]/10 py-4">
                <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Filter by silhouette">
                  {['All', ...families].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFamilyFilter(f)}
                      aria-pressed={familyFilter === f}
                      className={`mx-label !text-[10px] px-4 min-h-[40px] border transition-colors ${
                        familyFilter === f
                          ? 'bg-[#1C1814] text-[#F5F0E8] border-[#1C1814]'
                          : 'border-[#1C1814]/15 text-[#1C1814] hover:border-[#1C1814]'
                      }`}
                    >
                      {f}
                      <span className={`ml-2 tabular-nums ${familyFilter === f ? 'opacity-70' : 'text-[#6B5D4F]'}`}>
                        {f === 'All' ? visibleBags.length : familyCounts.get(f) || 0}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mx-label !text-[10px] text-[#6B5D4F]">
                  <label className="inline-flex items-center gap-2 min-h-[44px] text-[#1C1814]">
                    <span className="text-[#6B5D4F]">Price</span>
                    <select
                      value={priceOrder}
                      onChange={(e) => setPriceOrder(e.target.value === 'high' ? 'high' : 'low')}
                      data-testid="price-order"
                      className="mx-label !text-[10px] bg-transparent border-b border-[#1C1814]/30 py-1 pr-1 cursor-pointer focus:outline-none focus-visible:border-[#1C1814]"
                    >
                      <option value="low">Low to high</option>
                      <option value="high">High to low</option>
                    </select>
                  </label>
                  <span>
                    {availableCount} {availableCount === 1 ? 'piece' : 'pieces'} available
                  </span>
                  <Link to="/archive" id="view-archive-link" className="mx-link inline-flex items-center gap-2 min-h-[44px] text-[#1C1814]">
                    <Archive size={13} strokeWidth={1.25} />
                    The archive{soldOutCount > 0 ? ` (${soldOutCount})` : ''}
                  </Link>
                </div>
              </div>
            </section>

            {/* Loading State */}
            {isLoading && (
              <div className="py-24 text-center" data-page-loading>
                <div className="inline-block w-8 h-8 border-2 border-[#1C1814]/20 border-t-[#7A5D33] rounded-full animate-spin mb-4" />
                <p className="text-xs uppercase tracking-[0.25em] text-[#1C1814]/75">
                  Loading bags...
                </p>
              </div>
            )}

            {/* Error State */}
            {!isLoading && loadError && (
              <div className="py-16 text-center bg-white border border-[#1C1814]/15 rounded-2xl p-8 max-w-md mx-auto shadow-2xs space-y-3">
                <p className="font-serif text-lg text-[#1C1814]">Couldn&apos;t load bags, tap to retry</p>
                <button
                  onClick={() => loadBoutiqueCatalog(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#1C1814] bg-[#1C1814] text-[#F5F0E8] text-xs font-semibold uppercase tracking-wider hover:bg-[#7A5D33] hover:border-[#7A5D33] transition-all cursor-pointer"
                >
                  Retry Catalog
                </button>
              </div>
            )}

            {/* Empty State: shown only when zero bags are Available */}
            {!isLoading && !loadError && availableCount === 0 && (
              <div className="py-20 text-center bg-white border border-[#1C1814]/10 rounded-2xl p-8 max-w-lg mx-auto shadow-2xs">
                <ShoppingBag className="w-10 h-10 text-[#1C1814]/30 mx-auto mb-4" />
                <h3 className="font-serif text-xl text-[#1C1814] mb-2 font-normal">
                  Every ready-made bag has sold
                </h3>
                <p className="text-xs sm:text-sm text-[#1C1814]/85 leading-relaxed mb-6 font-normal">
                  New bags are on the hook. You can order one of the sold-out bags again from the archive, or start a custom order in your own colours.
                </p>
                <div className="flex flex-col sm:flex-row justify-center gap-3">
                  <Link
                    to="/archive"
                    className="border border-[#1C1814]/30 px-6 py-3 text-xs uppercase tracking-widest hover:border-[#1C1814] transition-all inline-flex items-center justify-center min-h-[44px]"
                  >
                    See the archive
                  </Link>
                  <Link
                    to="/commission?model=Sam%20Clutch"
                    className="bg-[#1C1814] text-white px-6 py-3 text-xs uppercase tracking-widest hover:bg-[#1C1814]/90 transition-all shadow-2xs inline-flex items-center justify-center min-h-[44px]"
                  >
                    Start a custom order
                  </Link>
                </div>
              </div>
            )}

            {/* Product grid (Maison) */}
            {!isLoading && visibleBags.length > 0 && (
              <div className="mx-shop-grid flex flex-wrap justify-center gap-y-14" data-testid="ready-made-grid">
                {shownBags.map((bag, cardIndex) => {
                  const price = getBagPrice(bag);
                  const isSoldOut = !isBagAvailable(bag);
                  const bagSlug = getBagSlug(bag);
                  const family = bagFamily(bag);
                  const colourway = String(bag.name || '').slice(family.length).replace(/^\s*[-–—]\s*/, '');
                  const rawCardImg =
                    (bag as any).photoUrl ||
                    bag.imageUrl ||
                    (Array.isArray(bag.photos) ? bag.photos[0] : '') ||
                    FALLBACK_BAG_IMAGE;
                  const altCardImg = (Array.isArray(bag.photos) ? bag.photos : []).find(
                    (u: string) => typeof u === 'string' && u && u !== rawCardImg
                  );
                  const cardImgProps = getResponsiveImageProps(rawCardImg, {
                    width: 800,
                    height: 1000,
                    sizes: '(max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw'
                  });

                  return (
                    <article
                      key={bag.id}
                      id={`bag-card-${bag.id}`}
                      onClick={() => navigate(`/boutique/${bagSlug}`)}
                      className={`mx-card group relative flex flex-col cursor-pointer ${isSoldOut ? 'mx-card--sold' : ''}`}
                    >
                      <Link
                        to={`/boutique/${bagSlug}`}
                        onClick={(e) => e.stopPropagation()}
                        data-vt-bag
                        className="relative aspect-[4/5] w-full bg-[#EAE3D6] overflow-hidden block"
                      >
                        <picture className="block w-full h-full">
                          {cardImgProps.webpSrcSet && (
                            <source type="image/webp" srcSet={cardImgProps.webpSrcSet} sizes={cardImgProps.sizes} />
                          )}
                          <img
                            src={cardImgProps.src || optimizeCloudinaryUrl(rawCardImg, 'f_auto,q_auto,w_800')}
                            srcSet={cardImgProps.srcSet}
                            sizes={cardImgProps.sizes}
                            width={cardImgProps.width}
                            height={cardImgProps.height}
                            alt={bag.name}
                            className="mx-card__img w-full h-full object-cover object-center"
                            loading={cardIndex < 2 ? 'eager' : 'lazy'}
                            {...(cardIndex < 2 ? ({ fetchpriority: 'high' } as Record<string, string>) : {})}
                            decoding="async"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (!img.dataset.fallback) {
                                img.dataset.fallback = 'true';
                                img.src = FALLBACK_BAG_IMAGE;
                                img.className = 'w-full h-full object-contain p-10 opacity-40 bg-[#EAE3D6]';
                              }
                            }}
                          />
                        </picture>
                        {altCardImg && (
                          <img
                            src={optimizeCloudinaryUrl(altCardImg, 'f_auto,q_auto,c_fill,w_800,h_1000')}
                            alt=""
                            aria-hidden="true"
                            loading="lazy"
                            decoding="async"
                            className="mx-card__alt absolute inset-0 w-full h-full object-cover object-center"
                          />
                        )}
                        {isBagOnHold(bag) && (
                          <span className="absolute top-3 left-3 text-[12px] bg-[#F5F0E8]/90 text-[#1C1814] px-2.5 py-1">On hold</span>
                        )}
                      </Link>

                      <div className="pt-5 text-center flex flex-1 flex-col items-center">
                        <h2 className="mx-display text-[22px] sm:text-[26px] leading-tight">
                          <Link to={`/boutique/${bagSlug}`} onClick={(e) => e.stopPropagation()}>
                            {family || bag.name}
                          </Link>
                        </h2>
                        {colourway && <p className="mt-1 text-[14px] text-[#6B5D4F]">{colourway}</p>}
                        <p className="mt-2.5 text-[14px] tracking-[0.06em] text-[#1C1814]">
                          {price > 0 ? `$${price.toFixed(0)}` : <em className="text-[#6B5D4F]">Price coming soon</em>}
                        </p>
                        {!isSoldOut && getBagStock(bag) >= 2 && (
                          <p className="mt-1 text-[13px] text-[#6B5D4F]">{getBagStock(bag)} ready to ship</p>
                        )}

                        {price > 0 && !isSoldOut && <span aria-hidden="true" className="block h-4 shrink-0 mt-auto" />}
                        {price > 0 && !isSoldOut && (
                          <button
                            type="button"
                            id={`purchase-btn-${bag.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleInitiateSquareCheckout(bag);
                            }}
                            className="mx-card__buy w-full max-w-[220px] min-h-[44px] inline-flex items-center justify-center border border-[#1C1814]/80 mx-label !text-[10px] text-[#1C1814] transition-colors hover:bg-[#1C1814] hover:text-[#F5F0E8] focus-visible:bg-[#1C1814] focus-visible:text-[#F5F0E8]"
                          >
                            Buy now
                          </button>
                        )}
                        {price > 0 && isSoldOut && (
                          <span className="mx-card__status mt-2 text-[14px] italic min-h-[44px] inline-flex items-center text-[#6B5D4F]">
                            {isBagOnHold(bag) ? 'On hold' : 'Sold out'}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Custom order callout (Maison dark band) */}
        <section className="mt-24 sm:mt-32 bg-[#1C1814] text-[#F5F0E8] px-8 sm:px-14 py-16 sm:py-20 grid md:grid-cols-[1.3fr_1fr] gap-10 items-end">
          <div>
            <p className="mx-label text-[#C9B38C] mb-4">Custom order</p>
            <h2 className="mx-display !text-[#F5F0E8] text-[36px] sm:text-[52px]">
              Looking for another colour or silhouette?
            </h2>
            <p className="mt-5 max-w-lg text-[15px] leading-[1.8] text-[#F5F0E8]/75">
              Choose the yarn, handle and hardware and we will crochet it for you in 5–7 business days, depending on when the yarn arrives.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row gap-3 md:justify-self-end">
            <Link to="/commission?model=Sam%20Clutch" className="mx-btn mx-btn--light">Begin a custom order</Link>
            <Link to="/archive" className="mx-btn mx-btn--light !border-[#F5F0E8]/30">The archive</Link>
          </div>
        </section>
      </main>

      {/* Live Square Checkout Drawer / Modal (Zero Simulation) */}
      {selectedBag && (
        <div
          className="mx-drawer fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 overscroll-none"
          data-testid="checkout-dialog"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedBag(null);
          }}
        >
          <div className="bg-[#F5F0E8] text-[#1C1814] w-full max-w-lg h-[92dvh] sm:h-[85dvh] max-h-[720px] shadow-2xl border border-stone-200 overflow-hidden mx-drawer__panel flex flex-col">
            {/* Modal Header - Pinned */}
            <div className="p-4 sm:p-5 border-b border-[#1C1814]/10 bg-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="mx-display text-[24px] sm:text-[28px] text-[#1C1814]">
                  {orderCompletedReceipt ? (orderCompletedReceipt.isReservation ? 'On hold for you' : 'Order confirmed') : isRemake ? 'Order it again' : 'Checkout'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBag(null)}
                className="w-8 h-8 rounded-full border border-stone-200 flex items-center justify-center hover:bg-stone-100 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Form or Receipt Confirmation */}
            {orderCompletedReceipt ? (
              <OrderCompleteScreen
                receipt={orderCompletedReceipt}
                fallbackBagName={selectedBag?.name}
                deliveryMethod={deliveryMethod}
                holdDurationDays={holdDurationDays}
                giftFee={isGift ? GIFT_FEE : 0}
                isRemake={isRemake}
                neededBy={isRemake ? neededBy : ''}
                onDone={() => {
                  setSelectedBag(null);
                  setOrderCompletedReceipt(null);
                }}
              />
            ) : (
              <form noValidate onSubmit={handleExecuteSquareCheckout} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                {/* Scrollable Form Body */}
                <div className="p-4 sm:p-6 space-y-5 overflow-y-auto overscroll-contain flex-1 min-h-0" data-testid="checkout-scroll">
                  {/* Selected Bag Preview */}
                  <div className="flex gap-4 p-3.5 bg-white border border-[#1C1814]/10 rounded-xl">
                    <img
                      src={optimizeCloudinaryUrl(
                        (selectedBag as any).photoUrl || selectedBag.imageUrl || (Array.isArray(selectedBag.photos) ? selectedBag.photos[0] : '') || FALLBACK_BAG_IMAGE,
                        'f_auto,q_auto,w_300'
                      )}
                      alt={selectedBag.name}
                      loading="lazy"
                      decoding="async"
                      className="w-16 h-20 object-cover rounded-lg bg-stone-100 shrink-0"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.fallback) {
                          img.dataset.fallback = 'true';
                          img.src = FALLBACK_BAG_IMAGE;
                          img.className = 'w-16 h-20 object-contain p-3 opacity-40 rounded-lg bg-stone-100 shrink-0';
                        }
                      }}
                    />
                    <div className="flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="font-serif text-sm font-medium text-[#1C1814] line-clamp-1">
                          {selectedBag.name}
                        </h4>
                        <p className="text-xs text-[#1C1814]/80 line-clamp-2 mt-0.5 font-medium">
                          {isRemake ? 'Crocheted for you, just like the photo, in 5–7 business days' : 'Made by hand in Dallas'}
                        </p>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-[#1C1814]/80">Price</span>
                        <span className="text-base font-mono font-bold text-[#1C1814]">
                          ${getBagPrice(selectedBag).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Delivery Selection */}
                  <div className="space-y-2">
                    <p className="block text-[13px] font-medium text-[#1C1814]">
                      How would you like to receive it?
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setDeliveryMethod('shipping')}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          deliveryMethod === 'shipping'
                            ? 'border-[#7A5D33] bg-[#7A5D33]/5 ring-1 ring-[#7A5D33]'
                            : 'border-stone-200 bg-white hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium">Free shipping</span>
                          <span className="text-xs font-mono font-bold">$0.00</span>
                        </div>
                        <p className="text-xs text-[#1C1814]/80">{isRemake ? 'Ships when it’s finished' : 'Ships in 3–5 business days'}</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryMethod('pickup')}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          deliveryMethod === 'pickup'
                            ? 'border-[#7A5D33] bg-[#7A5D33]/5 ring-1 ring-[#7A5D33]'
                            : 'border-stone-200 bg-white hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium">Pick up in Dallas</span>
                          <span className="text-xs font-mono font-bold">$0.00</span>
                        </div>
                        <p className="text-xs text-[#1C1814]/80">{isRemake ? 'Ready when it’s finished' : 'Ready in 1–2 business days'}</p>
                      </button>
                    </div>
                  </div>

                  {/* Customer Info (Pre-populates Square checkout) */}
                  <div className="space-y-3">
                    <div>
                      <label className="block text-[13px] font-medium text-[#1C1814] mb-1">
                        {deliveryMethod === 'shipping' ? 'Full name' : 'Name'}
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Jordan Miller"
                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[13px] font-medium text-[#1C1814] mb-1">
                          Email
                        </label>
                        <input
                          id="customer-email-input"
                          type="email"
                          required
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="jordan@example.com"
                          className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33]"
                        />
                      </div>

                      <div>
                        <label className="block text-[13px] font-medium text-[#1C1814] mb-1">
                          Phone (optional)
                        </label>
                        <input
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="(214) 555-0199"
                          className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33]"
                        />
                      </div>
                    </div>

                    {deliveryMethod === 'shipping' && (
                      <div>
                        <label className="block text-[13px] font-medium text-[#1C1814] mb-1">
                          Shipping address
                        </label>
                        <input
                          id="shipping-address-input"
                          type="text"
                          required
                          value={shippingAddress}
                          onChange={(e) => setShippingAddress(e.target.value)}
                          placeholder="Street address, City, State, ZIP"
                          className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33]"
                        />
                      </div>
                    )}

                    {deliveryMethod === 'pickup' && (
                      <PickupContactNote
                        className="text-[13px] leading-relaxed text-[#4A4037]"
                        lead="After you order, message us"
                      />
                    )}

                    <div className="pt-1">
                      <label className="flex items-center gap-2.5 text-[13px] text-[#1C1814] cursor-pointer min-h-[44px]">
                        <input
                          type="checkbox"
                          data-testid="gift-checkbox"
                          checked={isGift}
                          onChange={(e) => setIsGift(e.target.checked)}
                          className="w-4 h-4 accent-[#7A5D33] cursor-pointer"
                        />
                        <span>Wrap it as a gift <span className="text-[#6B5D4F]">(+${GIFT_FEE})</span></span>
                      </label>
                      {isGift && (
                        <div className="mt-1 space-y-1">
                          <label htmlFor="gift-note-input" className="block text-[13px] text-[#4A4037]">
                            We’ll wrap it in a gift bag with your note handwritten inside, and leave the price out of the box. Leave a note (optional):
                          </label>
                          <textarea
                            id="gift-note-input"
                            data-testid="gift-note-input"
                            value={giftNote}
                            onChange={(e) => setGiftNote(e.target.value.slice(0, 200))}
                            maxLength={200}
                            rows={2}
                            placeholder="Happy birthday, love you"
                            className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33] resize-none"
                          />
                          <p className="text-[12px] text-[#6B5D4F] text-right">{giftNote.length}/200</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {isRemake && (
                    <div className="space-y-3">
                      <div>
                        <label htmlFor="remake-needed-by" className="block text-[13px] font-medium text-[#1C1814] mb-1">
                          Need it by a certain date? (optional)
                        </label>
                        <input
                          id="remake-needed-by"
                          data-testid="remake-needed-by"
                          type="date"
                          value={neededBy}
                          min={toDateInputValue(new Date())}
                          onChange={(e) => setNeededBy(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33]"
                        />
                        {neededBy && isNeededByTight(neededBy) && (
                          <p className="mt-1.5 text-[13px] leading-relaxed text-[#7A5D33]" data-testid="needed-by-tight">
                            {formatNeededBy(neededBy)} is sooner than our usual 5–7 business days. We’ll do our best and message you if it’s tight.
                          </p>
                        )}
                      </div>
                      <label id="remake-terms" className="flex items-start gap-3 p-3.5 bg-white border border-[#1C1814]/10 rounded-xl cursor-pointer">
                        <input
                          type="checkbox"
                          data-testid="remake-terms"
                          checked={acceptedRemakeTerms}
                          onChange={(e) => setAcceptedRemakeTerms(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[#1C1814] shrink-0"
                        />
                        <span className="text-[13px] leading-relaxed text-[#1C1814]">
                          I understand this bag is made just for me, so it can’t be refunded. Each one is crocheted by hand, so it may differ slightly from the photo.{' '}
                          <Link to="/policies#refund" className="underline underline-offset-2 text-[#7A5D33]">Read the policy</Link>
                        </span>
                      </label>
                    </div>
                  )}

                  {/* 1-Click Digital Wallets (Square Apple Pay, Google Pay & Afterpay).
                      The containers are always in the page so Square can attach its buttons;
                      they take no space until something is attached. */}
                  <div className={isApplePayAvailable || googlePayInstance || afterpayInstance ? 'pt-1' : ''} data-testid="wallet-buttons">
                      {isApplePayAvailable && (
                        <div id="apple-pay-button" className="w-full mb-3">
                          <button
                            type="button"
                            id="btn-apple-pay-boutique"
                            onClick={handleApplePayDirect}
                            disabled={isProcessingCheckout}
                            data-testid="apple-pay-button"
                            style={{ borderRadius: 6 }}
                            className="w-full h-10 bg-black text-white flex items-center justify-center gap-[5px] hover:bg-black/90 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer font-['-apple-system','BlinkMacSystemFont','SF_Pro_Text','Helvetica_Neue',Arial,sans-serif]"
                            title="Buy with Apple Pay"
                            aria-label="Buy with Apple Pay"
                          >
                            <span className="text-[16px] leading-none font-normal" aria-hidden="true">Buy with</span>
                            <svg className="h-[18px] w-[18px] fill-current -mt-[3px] ml-[2px]" viewBox="0 0 170 170" aria-hidden="true">
                              <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.7-3.04-7.58-7.7-11.64-13.99-5.99-9.35-10.74-20.17-14.25-32.48-3.51-12.31-5.27-23.75-5.27-34.33 0-14.46 3.65-26.47 10.96-36.03 7.31-9.57 16.59-14.42 27.84-14.56 5.86 0 12.01 1.63 18.45 4.89 6.44 3.26 10.74 4.96 12.91 5.12 1.63-.16 6.16-1.93 13.59-5.31 7.43-3.38 13.78-4.89 19.06-4.53 14.56 1.09 25.86 6.78 33.91 17.07-12.18 7.39-18.17 17.39-17.96 30 0 9.78 3.73 17.93 11.19 24.45 7.46 6.52 16.3 10.32 26.52 11.41-2.17 6.74-4.78 13.48-7.83 20.21zm-28.81-118.82c0 7.83-2.93 15.32-8.8 22.49-6.95 8.37-15.32 13.15-25.1 14.34-.33-1.09-.49-2.18-.49-3.26 0-7.39 3.04-14.99 9.13-22.82 3.26-4.13 7.28-7.49 12.06-10.1 4.78-2.61 9.13-4.02 13.04-4.24.11 1.2.16 2.4.16 3.59z"/>
                            </svg>
                            <span className="text-[18px] leading-none font-semibold -ml-[2px]" aria-hidden="true">Pay</span>
                          </button>
                        </div>
                      )}
                      <div id="google-pay-button" className="w-full [&:not(:empty)]:mb-3"></div>
                      <div id="afterpay-button" className="w-full [&:not(:empty)]:mb-1" data-testid="afterpay-button"></div>
                      {afterpayInstance && (
                        <p className="text-[12px] leading-relaxed text-center text-[#6B5D4F] mb-3">
                          Split the total into 4 payments with Afterpay. Afterpay decides who qualifies.
                        </p>
                      )}
                      {(isApplePayAvailable || googlePayInstance || afterpayInstance) && (
                        <div className="text-[13px] text-center text-[#6B5D4F] my-4">
                          Or pay by card
                        </div>
                      )}
                  </div>

                  {/* Square Web Payments Card Authorization */}
                  <div className="space-y-2.5 pt-1">
                    <label className="block text-[13px] font-medium text-[#1C1814]">
                      Card details
                    </label>
                    <div className={`p-3.5 bg-white border rounded-xl transition-colors ${
                      checkoutError ? 'border-red-300 ring-1 ring-red-200' : 'border-stone-200'
                    }`}>
                      {isSquareInitializing && (
                        <div className="py-3 flex items-center justify-center gap-2 text-xs text-[#1C1814]/60">
                          <div className="w-3.5 h-3.5 border-2 border-[#1C1814]/20 border-t-[#7A5D33] rounded-full animate-spin" />
                          <span>Loading the secure card form…</span>
                        </div>
                      )}
                      {!isSquareInitializing && !cardInstance && (
                        <p className="py-2 text-[13px] leading-relaxed text-[#4A4037]">
                          You’ll enter your card on Square’s secure payment page next.
                        </p>
                      )}
                      <div id="card-container" className={cardInstance || isSquareInitializing ? 'min-h-[85px]' : ''} />
                    </div>


                  </div>

                  {/* Order Total Breakdown */}
                  <div className="p-3.5 bg-stone-100 rounded-xl space-y-1.5 text-xs">
                    <div className="flex justify-between text-[#1C1814]/85 font-medium">
                      <span>Subtotal</span>
                      <span className="font-mono">${getBagPrice(selectedBag).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-[#1C1814]/85 font-medium">
                      <span>Shipping</span>
                      <span className="font-mono">$0.00</span>
                    </div>
                    {isGift && (
                      <div className="flex justify-between text-[#1C1814]/85 font-medium" data-testid="gift-fee-line">
                        <span>{GIFT_FEE_LABEL}</span>
                        <span className="font-mono">${GIFT_FEE.toFixed(2)}</span>
                      </div>
                    )}
                    {discount && (
                      <div className="flex justify-between text-[#1C1814]/85 font-medium" data-testid="discount-line">
                        <span>Discount ({discount.code})</span>
                        <span className="font-mono">−${Math.min(discount.amountOff, getBagPrice(selectedBag)).toFixed(2)}</span>
                      </div>
                    )}
                    <DiscountCodeField
                      kind="ready"
                      subtotal={getBagPrice(selectedBag)}
                      applied={discount}
                      onChange={setDiscount}
                      email={customerEmail}
                      onEmailChange={setCustomerEmail}
                      className="pt-1"
                    />
                    <div className="pt-2 border-t border-stone-200 flex justify-between font-bold text-sm text-[#1C1814]">
                      <span>Total</span>
                      <span className="font-mono text-[#7A5D33] text-base">
                        ${dueTotal.toFixed(2)}
                      </span>
                    </div>
                    <p className={`pt-1 text-[12px] text-[#6B5D4F] font-normal ${isRemake ? 'hidden' : ''}`}>
                      Each bag is made by hand, so all sales are final.{' '}
                      <Link to="/policies#refund" className="underline underline-offset-2 hover:text-[#7A5D33]">Read the policy</Link>
                    </p>
                  </div>
                </div>

                {/* Pinned Sticky Footer - ALWAYS 100% VISIBLE ON SCREEN */}
                <div className="p-3.5 sm:p-4 border-t border-[#1C1814]/10 bg-white shrink-0 space-y-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
                  {/* Real-time Inline Error in Footer */}
                  {checkoutError && (
                    <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 leading-snug flex items-center gap-2 animate-in fade-in duration-200">
                      <Info size={14} className="text-red-600 shrink-0" />
                      <span className="font-medium text-xs line-clamp-2">{checkoutError}</span>
                    </div>
                  )}

                  {/* Due Summary Line */}
                  <div className="flex items-center justify-between text-xs px-1">
                    <div className="flex items-center gap-1.5 text-[#1C1814]/85 font-medium">
                      <span className="font-bold text-[#1C1814]">Total</span>
                      <span className="text-xs text-[#1C1814]/50">•</span>
                      <span className="text-xs text-[#7A5D33] font-bold">
                        {deliveryMethod === 'shipping' ? 'Free shipping' : 'Pickup in Dallas'}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-base text-[#1C1814]">
                      ${dueTotal.toFixed(2)}
                    </span>
                  </div>

                  {/* Primary Payment Action Button */}
                  <button
                    type="submit"
                    id="authorize-card-payment-btn"
                    disabled={isProcessingCheckout || isSquareInitializing || isReserving}
                    className="w-full mx-btn mx-btn--ink !min-h-[52px] disabled:opacity-50 cursor-pointer"
                  >
                    {isProcessingCheckout ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                        <span>Processing payment…</span>
                      </>
                    ) : isSquareInitializing ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                        <span>Loading secure checkout…</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={15} className="shrink-0 text-[#C9B38C]" />
                        <span>{(() => { const due = dueTotal.toFixed(2); return cardInstance ? `Pay $${due}` : `Continue to payment, $${due}`; })()}</span>
                      </>
                    )}
                  </button>

                  {/* Secondary Action: Reserve for Studio Pickup & Security Disclaimer */}
                  <div className={`flex items-center pt-1 px-1 text-xs ${deliveryMethod === 'pickup' && !isRemake ? 'justify-between' : 'justify-center'}`}>
                    {deliveryMethod === 'pickup' && !isRemake && (
                    <button
                      type="button"
                      onClick={handleReserveBag}
                      disabled={isProcessingCheckout || isSquareInitializing || isReserving}
                      className="text-[13px] text-[#1C1814]/80 hover:text-[#7A5D33] underline underline-offset-2 transition-colors cursor-pointer disabled:opacity-40 min-h-[44px]"
                    >
                      {isReserving ? 'Holding it…' : 'Hold it and pay at pickup'}
                    </button>
                    )}
                    <div className="flex items-center gap-1.5 text-[#1C1814]/70 text-[12px]">
                      <ShieldCheck size={13} className="text-[#7A5D33]" />
                      <span>Secure payment by Square</span>
                    </div>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Studio Global Footer */}
      <StudioFooter />
    </div>
  );
}

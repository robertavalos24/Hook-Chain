import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Link, useSearchParams, useNavigate, useParams } from 'react-router-dom';
import { 
  ShoppingBag, 
  Archive, 
  Sparkles, 
  ShieldCheck, 
  Truck, 
  Clock, 
  CheckCircle2, 
  ArrowRight, 
  ArrowLeft,
  X,
  ExternalLink,
  Lock,
  Layers,
  Info,
  Star
} from 'lucide-react';
import { ReadyMadeBag } from '../lib/firebase';
import { initializeSquarePayments } from '../utils/squarePayment';
import { optimizeCloudinaryUrl, getResponsiveImageProps } from '../utils/cloudinary';
import { normalizePublicImageUrl, stripBagNameArticle } from '../lib/publicMedia';
import { CHECKOUT_HOLD_MESSAGE } from '../lib/checkoutHold';
import StudioHeader from '../components/StudioHeader';
import StudioFooter from '../components/StudioFooter';
import { FALLBACK_BAG_IMAGE } from '../constants/images';
import { isItemPublished } from '../lib/publishedFilter';

export interface ProductReviewItem {
  id: string;
  bagId: string;
  bagName?: string;
  bagSlug?: string;
  rating: number;
  customerFirstName: string;
  text: string;
  photoUrl?: string;
  approved: boolean;
  createdAt?: string;
}

export function slugifyBagName(name: string): string {
  return String(name || 'handcrafted-crochet-bag')
    .replace(/^The\s+/i, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getBagSlug(bag: Partial<ReadyMadeBag> & { slug?: string }): string {
  if (bag?.slug && typeof bag.slug === 'string' && bag.slug.trim()) {
    return bag.slug.trim().toLowerCase();
  }
  return slugifyBagName(String(bag?.name || ''));
}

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
  const [deliveryMethod, setDeliveryMethod] = useState<'shipping' | 'pickup'>('shipping');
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
  const activePaymentRequestRef = useRef<any>(null);
  const [googlePayInstance, setGooglePayInstance] = useState<any>(null);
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
  const loadBoutiqueCatalog = useCallback(() => {
    setIsLoading(true);
    setLoadError(false);

    fetch('/api/public/catalog')
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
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

  // Helper to identify donated bags (strictly hidden from public boutique)
  const isBagDonated = (bag: ReadyMadeBag): boolean => {
    if (!bag) return false;
    const s = String(bag.status || '').trim().toLowerCase();
    return Boolean(bag.isDonated === true || s === 'donated' || s.includes('donat'));
  };

  // Helper to extract numeric price from admin price fields (supports $105, $110, $113, etc.) - NO hardcoded fallbacks
  const getBagPrice = (bag: ReadyMadeBag): number => {
    if (!bag) return 0;
    const candidates = [
      (bag as any).retailPrice,
      bag.price,
      (bag as any).salePrice,
      (bag as any).sale_price,
      (bag as any).retail_price,
      (bag as any).retailSurcharge
    ];
    for (const c of candidates) {
      if (c !== undefined && c !== null && c !== '') {
        const num = Number(c);
        if (!isNaN(num) && num > 0) return num;
      }
    }
    return 0;
  };

  // Helper to extract numeric stock exactly as admin uses
  const getBagStock = (bag: ReadyMadeBag): number => {
    return Number(bag.stock ?? bag.Current_Stock ?? bag.quantity ?? 0);
  };

  // Helper to determine if a bag is buyable: Active with quantity 1 or more AND a valid price saved in admin
  // Phased Out, Donated, Archived, Sold, missing price, or quantity 0 means it isn't for sale.
  const isBagOnHold = (bag: ReadyMadeBag): boolean => {
    if (!bag) return false;
    if ((bag as any).onHold === true) return true;
    return String(bag.status || '').trim().toLowerCase() === 'on hold';
  };

  const availabilityLabel = (bag: ReadyMadeBag): string => {
    if (isBagOnHold(bag)) return 'On hold';
    if (isBagAvailable(bag)) return 'In stock';
    if (bag.phasedOut || bag.status === 'Phased Out') return 'Phased out';
    return 'Sold out';
  };

  const isBagAvailable = (bag: ReadyMadeBag): boolean => {
    if (!bag) return false;
    if (!isItemPublished(bag)) return false;
    if (isBagDonated(bag)) return false;
    if (isBagOnHold(bag)) return false;
    const stock = getBagStock(bag);
    if (stock < 1) return false;
    const price = getBagPrice(bag);
    if (price <= 0) return false;

    if (bag.phasedOut === true || bag.isPhasedOut === true) return false;

    const s = String(bag.status || '').trim().toLowerCase().replace(/[-_\s]+/g, ' ');
    if (
      s === 'phased out' ||
      s === 'archived' ||
      s === 'sold' ||
      s === 'sold out' ||
      s.includes('phased') ||
      s.includes('archived') ||
      s.includes('sold')
    ) {
      return false;
    }

    return s === 'active' || s === 'available' || s === '';
  };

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
        `${displayName}${bagPrice > 0 ? ` ($${bagPrice.toFixed(2)})` : ''} — Handcrafted 1-of-1 crochet bag by Hook & Chain in Dallas, TX 75219. ${availabilityLabel(matchedProductBag)}. Free shipping or Dallas studio pickup.`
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
      document.title = 'Ready-to-Ship Handcrafted Crochet Bags & Purses | Hook & Chain • Dallas, TX';
      const boutiqueDescription = 'Shop one-of-a-kind, ready-to-ship crochet bags from Hook & Chain in Dallas, TX 75219. Free shipping or Dallas studio pickup. Custom commissions are available separately.';
      setMetaTag('name', 'description', boutiqueDescription);

      // OpenGraph Tags
      setMetaTag('property', 'og:type', 'website');
      setMetaTag('property', 'og:title', 'Ready-to-Ship Handcrafted Crochet Bags & Purses | Hook & Chain • Dallas, TX');
      setMetaTag('property', 'og:description', boutiqueDescription);
      setMetaTag('property', 'og:url', 'https://hookandchain.co/boutique');
      setMetaTag('property', 'og:site_name', 'Hook & Chain');

      // Twitter Tags
      setMetaTag('name', 'twitter:card', 'summary_large_image');
      setMetaTag('name', 'twitter:title', 'Ready-to-Ship Handcrafted Crochet Bags & Purses | Hook & Chain • Dallas, TX');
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
        description: 'One-of-a-kind handcrafted heirloom crochet bags, clutches, and totes available for immediate dispatch or Dallas studio pickup.',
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
              description: stripBagNameArticle(bag.description || `${listName} - Handcrafted slow-fashion 1-of-1 heirloom crochet bag by Hook & Chain atelier in Dallas, TX (75219).`),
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
    let applePayCleanup: (() => void) | null = null;
    let googlePayCleanup: (() => void) | null = null;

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
      return;
    }

    async function attachSquarePayments() {
      setIsSquareInitializing(true);
      setCheckoutError(null);
      try {
        const cardContainer = document.getElementById('card-container');
        const applePayContainer = document.getElementById('apple-pay-button');
        const googlePayContainer = document.getElementById('google-pay-button');

        if (!cardContainer || !isMounted) return;

        cardContainer.innerHTML = '';
        if (applePayContainer) applePayContainer.innerHTML = '';
        if (googlePayContainer) googlePayContainer.innerHTML = '';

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
                label: selectedBag.name || 'Hook & Chain Atelier'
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
              await googlePay.attach('#google-pay-button');
              localGooglePay = googlePay;
              setGooglePayInstance(googlePay);

              const handleGooglePayClick = async (e: Event) => {
                e.preventDefault();
                await handleWalletPayment(googlePay, 'Google Pay', paymentRequest);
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

        // 4. Mount manual encrypted card field
        if (typeof resolvedPayments.card === 'function') {
          const card = await resolvedPayments.card({
            style: {
              input: {
                backgroundColor: '#FFFFFF',
                color: '#1C1917',
                fontSize: '14px'
              },
              'input::placeholder': {
                color: '#A8A29E'
              },
              '.input-container.is-focus': {
                borderColor: '#008080'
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
    };
  }, [selectedBag, deliveryMethod]);

  const handleApplePayDirect = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!activeApplePayRef.current) return;
    await handleWalletPayment(activeApplePayRef.current, 'Apple Pay', activePaymentRequestRef.current);
  };

  // Handle 1-Click Digital Wallet Tokenization (Apple Pay & Google Pay)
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
    const totalAmount = price + shippingFee;

    try {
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
        throw new Error(`${walletName} authorization was cancelled or failed.`);
      }

      const sourceId = tokenResult.token;

      // Submit authorized token directly to live backend endpoint
      const response = await fetch('/api/ready-made/checkout', {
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
          shippingAddress: deliveryMethod === 'shipping' ? shippingAddress.trim() : 'Dallas Studio Pickup (75219)'
        })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || `Failed to complete ${walletName} authorization.`);
      }

      setOrderCompletedReceipt(data);
      setIsProcessingCheckout(false);
    } catch (err: any) {
      console.error(`${walletName} Checkout Error:`, err);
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
    setSelectedBag(bag);
    setDeliveryMethod('shipping');
    setCheckoutError(null);
    setOrderCompletedReceipt(null);
  };

  const handleExecuteSquareCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBag) return;
    if (isBagOnHold(selectedBag) || !isBagAvailable(selectedBag)) {
      setCheckoutError(isBagOnHold(selectedBag) ? CHECKOUT_HOLD_MESSAGE : 'This piece isn’t available to purchase right now.');
      return;
    }

    setCheckoutError(null);

    // Validate required contact details with smooth scroll-to-focus
    if (!customerEmail.trim()) {
      const emailEl = document.getElementById('customer-email-input');
      if (emailEl) {
        emailEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        emailEl.focus();
      }
      setCheckoutError('Please enter your email address to receive your order receipt and tracking.');
      return;
    }

    if (deliveryMethod === 'shipping' && !shippingAddress.trim()) {
      const addrEl = document.getElementById('shipping-address-input');
      if (addrEl) {
        addrEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        addrEl.focus();
      }
      setCheckoutError('Please enter your shipping address for insured studio dispatch.');
      return;
    }

    setIsProcessingCheckout(true);

    const price = getBagPrice(selectedBag);
    const shippingFee = 0;
    const totalAmount = price + shippingFee;

    try {
      // 1. If in-app Square card instance is mounted, tokenize first!
      if (cardInstance && typeof cardInstance.tokenize === 'function') {
        const tokenResult = await cardInstance.tokenize();
        if (tokenResult.status !== 'OK' || !tokenResult.token) {
          let formatted = 'Please enter your card number, expiration date, and CVV to complete your order.';
          if (tokenResult.errors && Array.isArray(tokenResult.errors) && tokenResult.errors.length > 0) {
            const fieldIssues = tokenResult.errors.map((err: any) => {
              const msg = (err.message || '').replace(/\.$/, '');
              return msg;
            }).filter(Boolean);
            if (fieldIssues.length > 0) {
              formatted = `Please check your card details: ${fieldIssues.join(', ')}.`;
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
        const response = await fetch('/api/ready-made/checkout', {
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
            shippingAddress: deliveryMethod === 'shipping' ? shippingAddress.trim() : 'Dallas Studio Pickup (75219)'
          })
        });

        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.error || 'Failed to complete Square card authorization.');
        }

        // Show receipt in modal
        setOrderCompletedReceipt(data);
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
          successUrl: `${window.location.origin}/boutique?status=order_confirmed&order_id={CHECKOUT_ORDER_ID}`,
          cancelUrl: `${window.location.origin}/boutique`
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.url) {
        throw new Error(data.error || 'Failed to initialize Square secure checkout.');
      }

      if (data.sessionId && data.bagId) {
        sessionStorage.setItem('hc_checkout_hold', JSON.stringify({ bagId: data.bagId, sessionId: data.sessionId }));
      }

      // Redirect directly to Square hosted payment rail
      window.location.href = data.url;
    } catch (err: any) {
      console.warn('Square Checkout Notice:', err.message || err);
      setCheckoutError(
        err.message || 'Unable to connect to Square payment gateway. Please verify your card details.'
      );
      setIsProcessingCheckout(false);
    }
  };

  // Handle Atelier Reservation for Dallas Studio Pickup (Dallas, TX 75219)
  const handleReserveBag = async () => {
    if (!selectedBag) return;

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
          holdDurationDays
        })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to reserve this piece. Please verify availability.');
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
      setCheckoutError(err.message || 'Failed to reserve this bag for Dallas studio pickup.');
      setIsReserving(false);
    }
  };

  // Product Schema.org JSON-LD for Search Engine Rich Snippets (Prices & InStock availability)
  const productSchemaJson = useMemo(() => {
    if (normalizedRouteSlug && matchedProductBag) {
      const bagPrice = getBagPrice(matchedProductBag);
      const isAvail = isBagAvailable(matchedProductBag);
      const bagSlug = getBagSlug(matchedProductBag);
      const rawImg =
        (matchedProductBag as any).photoUrl ||
        matchedProductBag.imageUrl ||
        (Array.isArray(matchedProductBag.photos) && matchedProductBag.photos.length > 0 ? matchedProductBag.photos[0] : '') ||
        'https://hookandchain.co/icon-512.png';
      const safeSchemaImg = normalizePublicImageUrl(rawImg) || 'https://hookandchain.co/icon-512.png';
      const bagImage = safeSchemaImg.startsWith('http')
        ? safeSchemaImg
        : `https://hookandchain.co${safeSchemaImg.startsWith('/') ? '' : '/'}${safeSchemaImg}`;
      const schemaName = stripBagNameArticle(matchedProductBag.name || 'Handcrafted Crochet Bag');

      const productSchemaObj: Record<string, any> = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        '@id': `https://hookandchain.co/boutique/${bagSlug}#product`,
        name: schemaName,
        description: stripBagNameArticle(
          matchedProductBag.description ||
          `${schemaName} - Handcrafted slow-fashion 1-of-1 heirloom crochet bag by Hook & Chain atelier in Dallas, TX (75219).`
        ),
        image: [bagImage],
        sku: `HC-${matchedProductBag.id || bagSlug}`,
        category: 'Handbags & Clutches',
        material: 'Premium T-Shirt Yarn',
        brand: {
          '@type': 'Brand',
          name: 'Hook & Chain'
        },
        offers: {
          '@type': 'Offer',
          price: bagPrice.toFixed(2),
          priceCurrency: 'USD',
          availability: isAvail ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          itemCondition: 'https://schema.org/NewCondition',
          url: `https://hookandchain.co/boutique/${bagSlug}`,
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
        productSchemaObj.aggregateRating = {
          '@type': 'AggregateRating',
          ratingValue: avgRating,
          reviewCount: String(matchedBagReviews.length),
          bestRating: '5',
          worstRating: '1'
        };
        productSchemaObj.review = matchedBagReviews.map((r) => ({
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

      return JSON.stringify(productSchemaObj);
    }

    const inStockBags = bags.filter((b) => getBagStock(b) > 0);
    const activeList = inStockBags.length > 0 ? inStockBags : bags;

    const items = activeList.map((bag, index) => {
      const bagPrice = getBagPrice(bag);
      const isAvailable = getBagStock(bag) > 0;
      const bagSlug = getBagSlug(bag);
      const bagImage = bag.imageUrl
        ? (bag.imageUrl.startsWith('http') ? bag.imageUrl : `https://hookandchain.co${bag.imageUrl.startsWith('/') ? '' : '/'}${bag.imageUrl}`)
        : 'https://hookandchain.co/icon-512.png';

      return {
        '@type': 'ListItem',
        position: index + 1,
        item: {
          '@type': 'Product',
          '@id': `https://hookandchain.co/boutique/${bagSlug}`,
          name: bag.name || 'Handcrafted Crochet Bag',
          description: bag.description || `${bag.name} - Handcrafted slow-fashion 1-of-1 heirloom crochet bag by Hook & Chain atelier in Dallas, TX (75219). Hand-stitched with premium T-shirt yarn.`,
          image: bagImage,
          sku: `HC-${bag.id || index + 1}`,
          category: 'Handbags & Clutches',
          material: 'Premium T-Shirt Yarn',
          brand: {
            '@type': 'Brand',
            name: 'Hook & Chain'
          },
          offers: {
            '@type': 'Offer',
            price: bagPrice.toFixed(2),
            priceCurrency: 'USD',
            availability: isAvailable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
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
    });

    return JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Ready-to-Ship Handcrafted Crochet Purses | Hook & Chain',
      description: 'One-of-a-kind handcrafted heirloom crochet bags, clutches, and totes available for immediate dispatch or Dallas studio pickup.',
      url: 'https://hookandchain.co/boutique',
      numberOfItems: items.length,
      itemListElement: items
    });
  }, [bags, normalizedRouteSlug, matchedProductBag, matchedBagReviews]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] font-sans antialiased selection:bg-[#008080] selection:text-white flex flex-col">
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
          <div className="mb-10 p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-serif text-lg font-normal tracking-wide text-emerald-900">
                  Payment Confirmed &mdash; Thank You For Supporting Slow Fashion
                </h2>
                <p className="text-xs text-emerald-800 mt-1 leading-relaxed">
                  Your Square order has been finalized. We are carefully packing your handcrafted 1-of-1 heirloom for immediate dispatch from our Dallas studio.
                  {orderId && (
                    <span className="block mt-1 font-mono text-xs text-emerald-700 font-semibold">
                      Square Reference: {orderId}
                    </span>
                  )}
                </p>
              </div>
            </div>
            <Link
              to="/boutique"
              className="text-xs uppercase tracking-widest text-emerald-800 font-bold underline hover:text-emerald-950 shrink-0 self-end sm:self-center"
            >
              Dismiss
            </Link>
          </div>
        )}

        {normalizedRouteSlug ? (
          /* ==========================================================
             PUBLIC PRODUCT PAGE VIEW (/boutique/<slug>)
             ========================================================== */
          isLoading ? (
            <div className="mb-14" aria-hidden="true" data-testid="product-detail-skeleton">
              <div className="mb-6 h-10" />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 bg-white border border-[#1C1917]/10 rounded-2xl p-6 sm:p-10 shadow-xs">
                <div className="lg:col-span-6">
                  <div className="aspect-[4/5] w-full min-h-[280px] bg-[#F5F2EC] rounded-2xl border border-[#1C1917]/10" />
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
                  <div className="h-12 w-full bg-[#1C1917]/10 rounded-xl" />
                </div>
              </div>
            </div>
          ) : !matchedProductBag || !isItemPublished(matchedProductBag) ? (
            <div
              data-testid="bag-not-found-view"
              className="py-20 text-center bg-white border border-[#1C1917]/10 rounded-2xl p-8 sm:p-12 max-w-lg mx-auto shadow-2xs my-8"
            >
              <ShoppingBag className="w-10 h-10 text-[#1C1917]/30 mx-auto mb-4" />
              <h1 className="font-serif text-2xl sm:text-3xl text-[#1C1917] mb-2 font-normal">
                This item isn't available
              </h1>
              <p className="text-xs sm:text-sm text-[#1C1917]/80 leading-relaxed mb-6 font-normal">
                This item isn&apos;t available right now. Explore our current ready-to-ship collection or commission a custom piece.
              </p>
              <Link
                to="/boutique"
                data-testid="back-to-boutique-link"
                className="bg-[#1C1917] text-[#FAF8F5] px-6 py-3.5 rounded-xl text-xs font-semibold uppercase tracking-[0.2em] hover:bg-[#008080] transition-all inline-flex items-center justify-center gap-2 min-h-[44px]"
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
              const dimensionsText = String((bag as any).dimensions || bag.specs || '').trim();
              const styleText = String((bag as any).style || bag.category || 'Handcrafted Heirloom').trim();
              const colorText = String((bag as any).color || '').trim();
              const handleText = String((bag as any).handleStyle || '').trim();
              const hardwareText = String((bag as any).hardwareColor || '').trim();

              return (
                <section data-testid="product-detail-page" className="mb-14">
                  <div className="mb-6">
                    <Link
                      to="/boutique"
                      data-testid="product-back-to-boutique"
                      className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-[#1C1917]/70 hover:text-[#008080] transition-colors py-2"
                    >
                      <ArrowLeft size={14} />
                      <span>Back to Ready-Made Boutique</span>
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 bg-white border border-[#1C1917]/10 rounded-2xl p-6 sm:p-10 shadow-xs">
                    {/* Left Column: Photo Gallery */}
                    <div className="lg:col-span-6 space-y-4">
                      <div className="relative aspect-[4/5] w-full min-h-[280px] bg-[#F5F2EC] rounded-2xl overflow-hidden border border-[#1C1917]/10">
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
                                className={`w-full h-full object-cover object-center transition-all duration-300 ${
                                  !isAvail ? 'filter grayscale-25 opacity-85' : ''
                                }`}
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
                            className={`inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.18em] px-3.5 py-1.5 rounded-full font-semibold shadow-2xs ${
                              isAvail
                                ? 'bg-emerald-900/95 text-[#FAF8F5] border border-emerald-400/30'
                                : 'bg-stone-800/95 text-[#FAF8F5] border border-white/20'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isAvail ? 'bg-emerald-400' : 'bg-stone-400'
                              }`}
                            />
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
                              className={`relative w-20 h-24 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                                idx === activePhotoIndex
                                  ? 'border-[#008080] ring-2 ring-[#008080]/20'
                                  : 'border-[#1C1917]/10 opacity-70 hover:opacity-100'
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
                    <div className="lg:col-span-6 flex flex-col justify-between">
                      <div className="space-y-6">
                        <div>
                          <div className="flex flex-wrap items-center gap-2.5 mb-3">
                            <span className="text-xs uppercase tracking-[0.2em] text-[#008080] font-semibold font-mono">
                              1-of-1 Ready-Made Original
                            </span>
                            <span className="text-[#1C1917]/30">•</span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider ${
                                isAvail
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-stone-100 text-stone-600 border border-stone-200'
                              }`}
                            >
                              {availabilityLabel(bag)}
                            </span>
                          </div>

                          <h1
                            data-testid="product-detail-title"
                            className="font-serif text-3xl sm:text-4xl font-normal text-[#1C1917] tracking-tight leading-tight min-h-[2.5rem]"
                          >
                            {bag.name}
                          </h1>

                          <div className="mt-4 flex items-baseline gap-3">
                            {price > 0 ? (
                              <span
                                data-testid="product-detail-price"
                                className="text-3xl font-mono font-bold text-[#1C1917] tracking-tight"
                              >
                                ${price.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-lg font-serif italic text-[#1C1917]/70">
                                Price coming soon
                              </span>
                            )}
                            <span className="text-xs font-mono text-[#1C1917]/60 uppercase tracking-wider">
                              USD · Tax included where applicable
                            </span>
                          </div>
                        </div>

                        {/* Description */}
                        <div className="pt-4 border-t border-[#1C1917]/10">
                          <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#1C1917]/60 font-semibold mb-2">
                            Atelier Notes &amp; Description
                          </h2>
                          <p
                            data-testid="product-detail-description"
                            className="text-sm text-[#1C1917]/85 leading-relaxed font-normal"
                          >
                            {bag.description ||
                              (bag.specs
                                ? bag.specs
                                : 'Individually sculpted by hand in our Dallas studio with dense structural crochet ribbing, premium T-shirt yarn, and heirloom hardware.')}
                          </p>
                        </div>

                        {/* Dimensions & Specifications from Item Data */}
                        <div className="pt-4 border-t border-[#1C1917]/10 space-y-3">
                          <h2 className="text-xs font-mono uppercase tracking-[0.18em] text-[#1C1917]/60 font-semibold">
                            Dimensions &amp; Specifications
                          </h2>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#1C1917]/10">
                              <span className="block text-[10px] font-mono uppercase tracking-wider text-[#1C1917]/50">
                                Silhouette
                              </span>
                              <span className="font-semibold text-[#1C1917] mt-0.5 block">
                                {styleText}
                              </span>
                            </div>
                            <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#1C1917]/10">
                              <span className="block text-[10px] font-mono uppercase tracking-wider text-[#1C1917]/50">
                                Dimensions / Specs
                              </span>
                              <span
                                data-testid="product-detail-dimensions"
                                className="font-mono font-semibold text-[#1C1917] mt-0.5 block"
                              >
                                {dimensionsText || 'Standard Atelier Proportions · Handcrafted 1-of-1'}
                              </span>
                            </div>
                            {colorText && (
                              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#1C1917]/10">
                                <span className="block text-[10px] font-mono uppercase tracking-wider text-[#1C1917]/50">
                                  Yarn Palette
                                </span>
                                <span className="font-semibold text-[#008080] mt-0.5 block">
                                  {colorText}
                                </span>
                              </div>
                            )}
                            {(handleText || hardwareText) && (
                              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#1C1917]/10">
                                <span className="block text-[10px] font-mono uppercase tracking-wider text-[#1C1917]/50">
                                  Hardware &amp; Handle
                                </span>
                                <span className="font-semibold text-[#1C1917] mt-0.5 block">
                                  {[handleText, hardwareText].filter(Boolean).join(' • ')}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Fulfillment Badge & Primary Acquire Action */}
                      <div className="mt-8 pt-6 border-t border-[#1C1917]/15 space-y-4">
                        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-[#FAF8F5] border border-[#1C1917]/15 text-xs font-mono text-[#1C1917]">
                          <Truck size={15} className="text-[#008080] shrink-0" />
                          <span className="font-medium">Free shipping or Dallas studio pickup</span>
                        </div>

                        {!isAvail ? (
                          <>
                            <button
                              type="button"
                              disabled
                              data-testid="product-acquire-btn"
                              className="w-full py-4 px-6 rounded-xl bg-stone-200 text-stone-600 text-xs font-bold uppercase tracking-[0.22em] cursor-not-allowed min-h-[48px]"
                            >
                              {isBagOnHold(bag) ? 'On hold' : 'Sold out'}
                            </button>
                            {isBagOnHold(bag) && (
                              <p className="text-sm text-[#1C1917]/75 leading-relaxed">{CHECKOUT_HOLD_MESSAGE}</p>
                            )}
                          </>
                        ) : price <= 0 ? (
                          <button
                            type="button"
                            disabled
                            className="w-full py-4 px-6 rounded-xl bg-stone-200 text-stone-600 text-xs font-bold uppercase tracking-[0.22em] cursor-not-allowed min-h-[48px]"
                          >
                            Price coming soon
                          </button>
                        ) : (
                          <button
                            type="button"
                            data-testid="product-acquire-btn"
                            onClick={() => handleInitiateSquareCheckout(bag)}
                            className="w-full py-4 px-6 rounded-xl bg-[#1C1917] hover:bg-[#008080] active:scale-[0.99] text-[#FAF8F5] text-xs font-semibold uppercase tracking-[0.22em] transition-all duration-300 shadow-sm cursor-pointer min-h-[48px] flex items-center justify-center gap-2"
                          >
                            <span>Acquire</span>
                            <ArrowRight size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Product Reviews Section — Shown ONLY when approved reviews exist for this bag */}
                  {matchedBagReviews.length > 0 && (
                    <div
                      data-testid="product-reviews-section"
                      className="mt-10 bg-white border border-[#1C1917]/10 rounded-2xl p-6 sm:p-10 shadow-xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#1C1917]/10">
                        <div>
                          <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#008080] font-semibold block mb-1">
                            Verified Collector Notes
                          </span>
                          <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#1C1917]">
                            Reviews
                          </h2>
                        </div>
                        <div className="flex items-center gap-3 bg-[#FAF8F5] px-4 py-2.5 rounded-xl border border-[#1C1917]/10">
                          <div className="flex items-center gap-0.5 text-amber-500">
                            {[1, 2, 3, 4, 5].map((starIdx) => {
                              const avg =
                                matchedBagReviews.reduce(
                                  (sum, r) => sum + Math.min(5, Math.max(1, Number(r.rating) || 5)),
                                  0
                                ) / matchedBagReviews.length;
                              return (
                                <Star
                                  key={starIdx}
                                  size={15}
                                  className={
                                    starIdx <= Math.round(avg)
                                      ? 'fill-amber-500 text-amber-500'
                                      : 'text-stone-300'
                                  }
                                />
                              );
                            })}
                          </div>
                          <span className="font-mono text-sm font-bold text-[#1C1917]">
                            {(
                              matchedBagReviews.reduce(
                                (sum, r) => sum + Math.min(5, Math.max(1, Number(r.rating) || 5)),
                                0
                              ) / matchedBagReviews.length
                            ).toFixed(1)}
                          </span>
                          <span className="text-xs text-[#1C1917]/60 font-mono">
                            ({matchedBagReviews.length}{' '}
                            {matchedBagReviews.length === 1 ? 'review' : 'reviews'})
                          </span>
                        </div>
                      </div>

                      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                        {matchedBagReviews.map((rev) => {
                          const stars = Math.min(5, Math.max(1, Math.round(Number(rev.rating) || 5)));
                          const revImgProps = rev.photoUrl
                            ? getResponsiveImageProps(rev.photoUrl, {
                                width: 320,
                                height: 320,
                                sizes: '120px'
                              })
                            : null;
                          return (
                            <article
                              key={rev.id}
                              data-testid={`product-review-card-${rev.id}`}
                              className="p-5 rounded-xl bg-[#FAF8F5] border border-[#1C1917]/10 flex flex-col justify-between gap-4"
                            >
                              <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1 text-amber-500" aria-label={`${stars} out of 5 stars`}>
                                    {[1, 2, 3, 4, 5].map((s) => (
                                      <Star
                                        key={s}
                                        size={14}
                                        className={
                                          s <= stars
                                            ? 'fill-amber-500 text-amber-500'
                                            : 'text-stone-300'
                                        }
                                      />
                                    ))}
                                  </div>
                                  <span className="text-xs font-semibold text-[#1C1917]">
                                    {rev.customerFirstName}
                                  </span>
                                </div>
                                <p className="text-sm text-[#1C1917]/85 leading-relaxed font-normal">
                                  {rev.text}
                                </p>
                              </div>

                              {rev.photoUrl && revImgProps && (
                                <div className="pt-2">
                                  <picture className="inline-block">
                                    {revImgProps.webpSrcSet && (
                                      <source
                                        type="image/webp"
                                        srcSet={revImgProps.webpSrcSet}
                                        sizes={revImgProps.sizes}
                                      />
                                    )}
                                    <img
                                      src={revImgProps.src}
                                      srcSet={revImgProps.srcSet}
                                      sizes={revImgProps.sizes}
                                      width={96}
                                      height={96}
                                      loading="lazy"
                                      decoding="async"
                                      alt={`Review photo by ${rev.customerFirstName}`}
                                      className="w-24 h-24 rounded-lg object-cover border border-[#1C1917]/15"
                                    />
                                  </picture>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>
              );
            })()
          )
        ) : (
          <>
            {/* Studio Hero Header */}
            <section className="mb-10 sm:mb-14">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#1C1917]/15 pb-8">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#008080]"></span>
                    <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#1C1917]">
                      Slow-Fashion Atelier &bull; Dallas, TX 75219
                    </span>
                  </div>
                  <h1 className="text-3xl sm:text-5xl font-serif font-light tracking-tight text-[#1C1917] leading-tight">
                    Ready-Made Boutique
                  </h1>
                  <p className="mt-4 text-xs sm:text-sm text-[#1C1917]/85 font-normal leading-relaxed">
                    Each piece below is an individually sculpted 1-of-1 original, hand-crocheted with structural tension and premium fiber cords in our Dallas workspace. Available for immediate studio pickup or prompt insured shipment.
                  </p>
                  <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#1C1917]/15 text-xs text-[#1C1917] font-mono font-medium shadow-2xs">
                    <Truck size={13} className="text-[#008080]" />
                    <span>Free shipping or Dallas studio pickup · Ships in 3–5 business days</span>
                  </div>
                </div>

                {/* Atelier Transparency Badges */}
                <div className="flex flex-wrap gap-4 text-xs text-[#1C1917] font-medium pt-2 lg:pt-0">
                  <div className="flex items-center gap-2 bg-white border border-[#1C1917]/15 px-3.5 py-2 rounded-lg shadow-2xs">
                    <Sparkles size={14} className="text-[#008080]" />
                    <span>1-of-1 Heirloom Originals</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white border border-[#1C1917]/15 px-3.5 py-2 rounded-lg shadow-2xs">
                    <Truck size={14} className="text-amber-800" />
                    <span>Prompt Dispatch (1&ndash;2 Days)</span>
                  </div>
                  <div className="flex items-center gap-2 bg-white border border-[#1C1917]/15 px-3.5 py-2 rounded-lg shadow-2xs">
                    <ShieldCheck size={14} className="text-stone-800" />
                    <span>Square 256-Bit SSL Checkout</span>
                  </div>
                </div>
              </div>

              {/* Controls Bar: Inventory Counts + Sleek Archive Toggle */}
              <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 text-xs text-[#1C1917]/80 font-medium">
                  <span>
                    <strong className="font-bold text-[#1C1917]">{availableCount}</strong>{' '}
                    {availableCount === 1 ? 'bag available' : 'bags available'} to ship
                  </span>
                  {soldOutCount > 0 && (
                    <>
                      <span className="text-[#1C1917]/40">&bull;</span>
                      <span>
                        <strong className="font-bold text-[#1C1917]">{soldOutCount}</strong>{' '}
                        archived in studio vault
                      </span>
                    </>
                  )}
                </div>

                {/* Link to Dedicated Studio Archive */}
                <Link
                  to="/archive"
                  id="view-archive-link"
                  className="group flex items-center gap-2.5 px-4 py-2.5 rounded-full border border-[#1C1917]/20 bg-white hover:border-[#1C1917] text-[#1C1917] text-xs tracking-wider uppercase transition-all duration-300 min-h-[44px] shadow-2xs"
                >
                  <Archive
                    size={14}
                    className="text-[#1C1917]/60 group-hover:scale-110 transition-transform duration-300"
                  />
                  <span className="font-medium text-[11px]">
                    View Studio Archive{soldOutCount > 0 ? ` (${soldOutCount} Sold)` : ''}
                  </span>
                  <ArrowRight size={13} className="text-[#1C1917]/40 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </section>

            {/* Loading State */}
            {isLoading && (
              <div className="py-24 text-center">
                <div className="inline-block w-8 h-8 border-2 border-[#1C1917]/20 border-t-[#008080] rounded-full animate-spin mb-4" />
                <p className="text-xs uppercase tracking-[0.25em] text-[#1C1917]/60">
                  Loading bags...
                </p>
              </div>
            )}

            {/* Error State */}
            {!isLoading && loadError && (
              <div className="py-16 text-center bg-white border border-[#1C1917]/15 rounded-2xl p-8 max-w-md mx-auto shadow-2xs space-y-3">
                <p className="font-serif text-lg text-[#1C1917]">Couldn&apos;t load bags, tap to retry</p>
                <button
                  onClick={loadBoutiqueCatalog}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] text-xs font-semibold uppercase tracking-wider hover:bg-[#008080] hover:border-[#008080] transition-all cursor-pointer"
                >
                  Retry Catalog
                </button>
              </div>
            )}

            {/* Empty State: shown only when zero bags are Available */}
            {!isLoading && !loadError && availableCount === 0 && (
              <div className="py-20 text-center bg-white border border-[#1C1917]/10 rounded-2xl p-8 max-w-lg mx-auto shadow-2xs">
                <ShoppingBag className="w-10 h-10 text-[#1C1917]/30 mx-auto mb-4" />
                <h3 className="font-serif text-xl text-[#1C1917] mb-2 font-normal">
                  All Ready-Made Pieces Currently Claimed
                </h3>
                <p className="text-xs sm:text-sm text-[#1C1917]/85 leading-relaxed mb-6 font-normal">
                  Every ready-to-ship piece has found a patron. You can view past creations in our archive or commission an heirloom made precisely to your specifications.
                </p>
                <div className="flex flex-col sm:flex-row justify-center gap-3">
                  <Link
                    to="/archive"
                    className="border border-[#1C1917]/30 px-6 py-3 text-xs uppercase tracking-widest hover:border-[#1C1917] transition-all inline-flex items-center justify-center min-h-[44px]"
                  >
                    View Studio Archive
                  </Link>
                  <Link
                    to="/commission?model=Sam%20Clutch"
                    className="bg-[#1C1917] text-white px-6 py-3 text-xs uppercase tracking-widest hover:bg-[#1C1917]/90 transition-all shadow-2xs inline-flex items-center justify-center min-h-[44px]"
                  >
                    Commission Bespoke Bag &rarr;
                  </Link>
                </div>
              </div>
            )}

            {/* Product Grid: 1 Col Mobile, 2 Col Tablet, 3 Col Desktop (Warm Studio Minimal) */}
            {!isLoading && visibleBags.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
                {visibleBags.map((bag) => {
                  const price = getBagPrice(bag);
                  const isSoldOut = !isBagAvailable(bag);
                  const bagSlug = getBagSlug(bag);

                  return (
                    <article
                      key={bag.id}
                      id={`bag-card-${bag.id}`}
                      onClick={() => navigate(`/boutique/${bagSlug}`)}
                      className={`group relative flex flex-col bg-white border rounded-2xl overflow-hidden transition-all duration-300 cursor-pointer ${
                        isSoldOut
                          ? 'border-[#1C1917]/10 opacity-90'
                          : 'border-[#1C1917]/10 hover:border-[#1C1917]/30 shadow-xs hover:shadow-md'
                      }`}
                    >
                      {/* Bag Image Presentation Container */}
                      <Link
                        to={`/boutique/${bagSlug}`}
                        onClick={(e) => e.stopPropagation()}
                        className="relative aspect-[4/5] w-full bg-[#F5F2EC] overflow-hidden block"
                      >
                        {(() => {
                          const rawCardImg =
                            (bag as any).photoUrl ||
                            bag.imageUrl ||
                            (Array.isArray(bag.photos) ? bag.photos[0] : '') ||
                            FALLBACK_BAG_IMAGE;
                          const cardImgProps = getResponsiveImageProps(rawCardImg, {
                            width: 800,
                            height: 1000,
                            sizes: '(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw'
                          });
                          return (
                            <picture className="block w-full h-full">
                              {cardImgProps.webpSrcSet && (
                                <source
                                  type="image/webp"
                                  srcSet={cardImgProps.webpSrcSet}
                                  sizes={cardImgProps.sizes}
                                />
                              )}
                              <img
                                src={cardImgProps.src || optimizeCloudinaryUrl(rawCardImg, 'f_auto,q_auto,w_800')}
                                srcSet={cardImgProps.srcSet}
                                sizes={cardImgProps.sizes}
                                width={cardImgProps.width}
                                height={cardImgProps.height}
                                alt={bag.name}
                                className={`w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-102 ${
                                  isSoldOut ? 'filter grayscale-25 opacity-80' : ''
                                }`}
                                loading="lazy"
                                decoding="async"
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

                        {/* Minimalist Stock Tag for In-Stock Items */}
                        {!isSoldOut && (
                          <div className="absolute top-4 left-4 flex flex-col gap-1.5 z-10">
                            <span className="bg-[#1C1917]/95 text-[#FAF8F5] text-xs font-mono uppercase tracking-[0.2em] px-3.5 py-1.5 rounded-full backdrop-blur-xs border border-white/20 shadow-2xs font-semibold">
                              1-of-1 Atelier
                            </span>
                          </div>
                        )}

                        {/* Refined Sold Out / Phased Out Dark Overlay & Banner */}
                        {isSoldOut && (
                          <div className="absolute inset-0 bg-[#1C1917]/50 backdrop-blur-[2px] flex items-center justify-center p-4 z-20 transition-opacity duration-300">
                            <div className="bg-[#1C1917]/95 border border-[#FAF8F5]/30 text-[#FAF8F5] px-6 py-2.5 rounded-full shadow-lg">
                              <span className="font-sans font-bold text-xs uppercase tracking-[0.25em] text-[#FAF8F5]">
                                {isBagOnHold(bag) ? 'On hold' : bag.phasedOut || bag.status === 'Phased Out' ? 'Phased Out Edition' : 'Vault Archived \u2022 Sold'}
                              </span>
                            </div>
                          </div>
                        )}
                      </Link>

                      {/* Card Details Body (Editorial Serif & Space Grotesk Hierarchy) */}
                      <div className="flex-1 flex flex-col justify-between p-6 sm:p-7 bg-white">
                        <div>
                          {/* Category or Spec Tag */}
                          <div className="flex items-center justify-between mb-2.5">
                            <span className="text-xs uppercase tracking-[0.2em] text-[#1C1917]/75 font-semibold">
                              {bag.category || 'Handcrafted Heirloom'}
                            </span>
                            <span className="text-[11px] font-mono text-[#008080] font-semibold">
                              {availabilityLabel(bag)}
                            </span>
                          </div>

                          {/* Bag Name in Editorial Serif (Cormorant Garamond / Playfair Display feel) */}
                          <h2 className="font-serif text-2xl font-normal text-[#1C1917] tracking-tight group-hover:text-[#008080] transition-colors duration-200 line-clamp-2 break-words">
                            <Link
                              to={`/boutique/${bagSlug}`}
                              onClick={(e) => e.stopPropagation()}
                              className="hover:underline"
                            >
                              {bag.name}
                            </Link>
                          </h2>

                          {/* Short Description or Materials Spec */}
                          <p className="mt-2.5 text-xs sm:text-sm text-[#1C1917]/85 line-clamp-2 leading-relaxed font-normal">
                            {bag.description ||
                              (bag.specs
                                ? bag.specs
                                : 'Sculpted with dense crochet ribbing, durable hardware, and slow-crafted structural tension.')}
                          </p>
                        </div>

                        {/* Pricing & Purchase Action Section */}
                        <div className="mt-7 pt-5 border-t border-[#1C1917]/15 flex items-center justify-between gap-4">
                          <div>
                            <span className="block text-xs uppercase tracking-[0.2em] text-[#1C1917]/75 font-bold font-mono">
                              Artisan Price
                            </span>
                            {price > 0 ? (
                              <span className="text-2xl font-mono font-bold text-[#1C1917] tracking-tight">
                                ${price.toFixed(2)}
                              </span>
                            ) : (
                              <span className="text-base font-serif italic font-normal text-[#1C1917]/70 tracking-tight">
                                Price coming soon
                              </span>
                            )}
                          </div>

                          {/* Primary Action Button */}
                          {price <= 0 ? (
                            <span className="text-xs font-mono uppercase tracking-wider text-stone-500 py-3.5 px-3">
                              Price coming soon
                            </span>
                          ) : isSoldOut ? (
                            <button
                              type="button"
                              disabled
                              onClick={(e) => e.stopPropagation()}
                              className="px-6 py-3.5 rounded-xl bg-stone-200 text-stone-600 text-xs font-bold uppercase tracking-[0.2em] cursor-not-allowed min-h-[44px]"
                            >
                              {isBagOnHold(bag) ? 'On hold' : bag.phasedOut || bag.status === 'Phased Out' ? 'Phased Out' : 'Sold Out'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              id={`purchase-btn-${bag.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleInitiateSquareCheckout(bag);
                              }}
                              className="px-6 py-3.5 rounded-xl bg-[#1C1917] hover:bg-[#008080] active:scale-[0.98] text-[#FAF8F5] text-xs font-semibold uppercase tracking-[0.2em] transition-all duration-300 shadow-2xs cursor-pointer min-h-[44px] flex items-center gap-2"
                            >
                              <span>Acquire</span>
                              <ArrowRight size={14} />
                            </button>
                          )}
                        </div>

                        <div className="mt-3.5 pt-2.5 border-t border-[#1C1917]/10 flex items-center gap-1.5 text-[11px] font-mono text-[#1C1917]/70">
                          <Truck size={12} className="text-[#008080] shrink-0" />
                          <span>Free shipping or Dallas studio pickup · Ships in 3–5 business days</span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Studio Commission Callout Section */}
        <section className="mt-16 sm:mt-24 p-8 sm:p-12 bg-white border border-[#1C1917]/10 rounded-2xl shadow-2xs">
          <div className="max-w-3xl">
            <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#008080] mb-2 block">
              Made-To-Order Atelier
            </span>
            <h2 className="text-2xl sm:text-3xl font-serif font-light text-[#1C1917]">
              Seeking a Custom Palette or Specific Silhouette?
            </h2>
            <p className="mt-3 text-xs sm:text-sm text-[#1C1917]/90 font-normal leading-relaxed">
              If your desired hue is currently archived or you wish to choose specific hardware finishes, our Dallas studio accepts bespoke commissions with a turnaround of 5–7 business days, depending on when our T-shirt yarn is delivered.
            </p>
            <div className="mt-6 flex flex-wrap gap-4">
              <Link
                to="/commission?model=Sam%20Clutch"
                className="bg-[#1C1917] hover:bg-[#1C1917]/90 text-white px-6 py-3 text-xs uppercase tracking-[0.2em] transition-all shadow-xs"
              >
                Open Commission Builder &rarr;
              </Link>
              <Link
                to="/archive"
                className="border border-[#1C1917]/20 hover:border-[#1C1917] px-6 py-3 text-xs uppercase tracking-[0.2em] transition-all cursor-pointer inline-flex items-center justify-center min-h-[44px]"
              >
                Explore Namesake Archive
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Live Square Checkout Drawer / Modal (Zero Simulation) */}
      {selectedBag && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-stone-950/70 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedBag(null);
          }}
        >
          <div className="bg-[#FAF8F5] text-[#1C1917] w-full max-w-lg h-[92dvh] sm:h-[85dvh] max-h-[720px] rounded-t-2xl sm:rounded-2xl shadow-2xl border border-stone-200 overflow-hidden animate-in fade-in slide-in-from-bottom-6 sm:slide-in-from-bottom-0 sm:zoom-in-95 duration-200 flex flex-col">
            {/* Modal Header - Pinned */}
            <div className="p-4 sm:p-5 border-b border-[#1C1917]/10 bg-white flex items-center justify-between shrink-0">
              <div>
                <span className="text-xs uppercase tracking-[0.2em] text-[#008080] font-semibold block">
                  Square Secure Checkout
                </span>
                <h3 className="font-serif text-lg sm:text-xl font-normal text-[#1C1917]">
                  Acquire {selectedBag.name}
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
              <div className="p-6 sm:p-8 flex-1 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-14 h-14 rounded-full bg-[#008080]/10 text-[#008080] flex items-center justify-center">
                  <CheckCircle2 size={32} />
                </div>
                {orderCompletedReceipt.isReservation ? (
                  <div>
                    <span className="text-xs uppercase tracking-[0.25em] text-[#008080] font-bold block">
                      Dallas Studio Reservation Confirmed
                    </span>
                    <h3 className="font-serif text-2xl font-light text-[#1C1917] mt-1">
                      Reserved for Atelier Pickup
                    </h3>
                    <p className="text-xs sm:text-sm text-[#1C1917]/85 mt-2 max-w-sm mx-auto leading-relaxed">
                      We have secured <span className="font-semibold text-[#1C1917]">{orderCompletedReceipt.bagName || selectedBag?.name}</span> for you under reservation <span className="font-mono font-bold">#{orderCompletedReceipt.orderId}</span>.
                    </p>
                    <div className="mt-4 p-4 bg-stone-50 border border-stone-200 rounded-xl text-left max-w-sm mx-auto space-y-2 text-xs">
                      <div className="flex items-center justify-between text-[#1C1917]/80 border-b border-stone-200/80 pb-2">
                        <span className="text-xs uppercase tracking-wider font-bold text-[#1C1917]/80">Atelier Location</span>
                        <span className="font-semibold text-[#1C1917]">Dallas, TX 75219</span>
                      </div>
                      <div className="flex items-center justify-between text-[#1C1917]/80 border-b border-stone-200/80 pb-2">
                        <span className="text-xs uppercase tracking-wider font-bold text-[#1C1917]/80">Pickup Window</span>
                        <span className="font-semibold text-[#1C1917]">Ready in 1–2 Business Days</span>
                      </div>
                      <div className="flex items-center justify-between text-[#1C1917]/80 pt-0.5">
                        <span className="text-xs uppercase tracking-wider font-bold text-[#1C1917]/80">Hold Policy</span>
                        <span className="font-bold text-[#008080]">
                          Held for {orderCompletedReceipt.holdDurationDays || holdDurationDays} days
                          {orderCompletedReceipt.expiresAt && ` (until ${new Date(orderCompletedReceipt.expiresAt).toLocaleDateString()})`}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-[#1C1917]/75 mt-3 max-w-xs mx-auto font-medium">
                      Pay in-studio via Square contactless terminal upon inspection &amp; collection.
                    </p>
                  </div>
                ) : (
                  <div>
                    <span className="text-xs uppercase tracking-[0.25em] text-[#008080] font-bold block">
                      Square Payment Authorized
                    </span>
                    <h3 className="font-serif text-2xl font-light text-[#1C1917] mt-1">
                      Heirloom Acquired
                    </h3>
                    <p className="text-xs sm:text-sm text-[#1C1917]/85 mt-2 max-w-sm mx-auto leading-relaxed">
                      Thank you for supporting slow fashion. Your order <span className="font-mono font-bold">#{orderCompletedReceipt.orderId}</span> has been confirmed.
                    </p>
                  </div>
                )}

                {orderCompletedReceipt.orderId && (
                  <Link
                    to={`/orders/${encodeURIComponent(orderCompletedReceipt.orderId)}`}
                    className="inline-flex items-center gap-1.5 text-xs text-[#008080] hover:underline font-bold"
                  >
                    View Order Status &amp; Tracking <ExternalLink size={13} />
                  </Link>
                )}

                {orderCompletedReceipt.receiptUrl && (
                  <a
                    href={orderCompletedReceipt.receiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-[#008080] hover:underline font-bold"
                  >
                    View Official Square Receipt <ExternalLink size={13} />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSelectedBag(null);
                    setOrderCompletedReceipt(null);
                  }}
                  className="mt-4 px-8 py-3.5 bg-[#1C1917] text-[#FAF8F5] text-xs font-semibold uppercase tracking-[0.25em] rounded-xl hover:bg-[#008080] transition-colors cursor-pointer min-h-[44px]"
                >
                  Return to Boutique
                </button>
              </div>
            ) : (
              <form onSubmit={handleExecuteSquareCheckout} className="flex flex-col flex-1 min-h-0 overflow-hidden">
                {/* Scrollable Form Body */}
                <div className="p-4 sm:p-6 space-y-5 overflow-y-auto flex-1 min-h-0">
                  {/* Selected Bag Preview */}
                  <div className="flex gap-4 p-3.5 bg-white border border-[#1C1917]/10 rounded-xl">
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
                        <h4 className="font-serif text-sm font-medium text-[#1C1917] line-clamp-1">
                          {selectedBag.name}
                        </h4>
                        <p className="text-xs text-[#1C1917]/80 line-clamp-1 mt-0.5 font-medium">
                          1-of-1 Ready-Made Heirloom
                        </p>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-[#1C1917]/80 font-mono font-medium">Unit Total</span>
                        <span className="text-base font-mono font-bold text-[#1C1917]">
                          ${getBagPrice(selectedBag).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Delivery Selection */}
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold tracking-wider uppercase text-[#1C1917]/70">
                      Fulfillment Method
                    </label>
                    <p className="text-xs text-[#1C1917]/75">Free shipping or Dallas studio pickup</p>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setDeliveryMethod('shipping')}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          deliveryMethod === 'shipping'
                            ? 'border-[#008080] bg-[#008080]/5 ring-1 ring-[#008080]'
                            : 'border-stone-200 bg-white hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium">Free shipping</span>
                          <span className="text-xs font-mono font-bold">$0.00</span>
                        </div>
                        <p className="text-xs text-[#1C1917]/80">Ships in 3–5 business days</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryMethod('pickup')}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          deliveryMethod === 'pickup'
                            ? 'border-[#008080] bg-[#008080]/5 ring-1 ring-[#008080]'
                            : 'border-stone-200 bg-white hover:bg-stone-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium">Dallas Studio Pickup</span>
                        </div>
                        <p className="text-xs text-[#1C1917]/80">Dallas Atelier (75219)</p>
                      </button>
                    </div>
                  </div>

                  {/* Customer Info (Pre-populates Square checkout) */}
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#1C1917]/85 mb-1">
                        Your Name (Optional)
                      </label>
                      <input
                        type="text"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g., Jordan Miller"
                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#008080] focus:ring-1 focus:ring-[#008080]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#1C1917]/85 mb-1">
                          Email for Receipt
                        </label>
                        <input
                          id="customer-email-input"
                          type="email"
                          required
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="jordan@example.com"
                          className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#008080] focus:ring-1 focus:ring-[#008080]"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#1C1917]/85 mb-1">
                          Mobile Number
                        </label>
                        <input
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="(214) 555-0199"
                          className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#008080] focus:ring-1 focus:ring-[#008080]"
                        />
                      </div>
                    </div>

                    {deliveryMethod === 'shipping' && (
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-[#1C1917]/85 mb-1">
                          Destination Shipping Address
                        </label>
                        <input
                          id="shipping-address-input"
                          type="text"
                          required
                          value={shippingAddress}
                          onChange={(e) => setShippingAddress(e.target.value)}
                          placeholder="Street address, City, State, ZIP"
                          className="w-full px-3.5 py-2.5 text-xs bg-white border border-stone-200 rounded-lg focus:outline-none focus:border-[#008080] focus:ring-1 focus:ring-[#008080]"
                        />
                      </div>
                    )}
                  </div>

                  {/* 1-Click Digital Wallets (Square Apple Pay & Google Pay) */}
                  {(isApplePayAvailable || googlePayInstance) && (
                    <div className="pt-1">
                      {isApplePayAvailable && (
                        <div id="apple-pay-button" className="w-full mb-3">
                          <button
                            type="button"
                            id="btn-apple-pay-boutique"
                            onClick={handleApplePayDirect}
                            disabled={isProcessingCheckout}
                            className="w-full h-12 rounded-xl bg-black text-white flex items-center justify-center gap-2 hover:bg-black/90 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer shadow-xs"
                            title="Pay with Apple Pay"
                          >
                            <span className="text-xs font-light">Pay with</span>
                            <svg className="h-4 w-4 fill-current mb-0.5" viewBox="0 0 170 170" aria-label="Apple">
                              <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.7-3.04-7.58-7.7-11.64-13.99-5.99-9.35-10.74-20.17-14.25-32.48-3.51-12.31-5.27-23.75-5.27-34.33 0-14.46 3.65-26.47 10.96-36.03 7.31-9.57 16.59-14.42 27.84-14.56 5.86 0 12.01 1.63 18.45 4.89 6.44 3.26 10.74 4.96 12.91 5.12 1.63-.16 6.16-1.93 13.59-5.31 7.43-3.38 13.78-4.89 19.06-4.53 14.56 1.09 25.86 6.78 33.91 17.07-12.18 7.39-18.17 17.39-17.96 30 0 9.78 3.73 17.93 11.19 24.45 7.46 6.52 16.3 10.32 26.52 11.41-2.17 6.74-4.78 13.48-7.83 20.21zm-28.81-118.82c0 7.83-2.93 15.32-8.8 22.49-6.95 8.37-15.32 13.15-25.1 14.34-.33-1.09-.49-2.18-.49-3.26 0-7.39 3.04-14.99 9.13-22.82 3.26-4.13 7.28-7.49 12.06-10.1 4.78-2.61 9.13-4.02 13.04-4.24.11 1.2.16 2.4.16 3.59z"/>
                            </svg>
                            <span className="font-semibold text-xs">Pay</span>
                          </button>
                        </div>
                      )}
                      <div id="google-pay-button" className="w-full mb-3"></div>
                      <div className="text-xs text-center text-[#1C1917]/75 my-4 uppercase tracking-widest font-semibold">
                        — Or Pay With Card —
                      </div>
                    </div>
                  )}

                  {/* Square Web Payments Card Authorization */}
                  <div className="space-y-2.5 pt-1">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#1C1917]/85">
                      Encrypted Card Authorization (Square Web SDK)
                    </label>
                    <div className={`p-3.5 bg-white border rounded-xl transition-colors ${
                      checkoutError ? 'border-red-300 ring-1 ring-red-200' : 'border-stone-200'
                    }`}>
                      {isSquareInitializing && (
                        <div className="py-3 flex items-center justify-center gap-2 text-xs text-[#1C1917]/60">
                          <div className="w-3.5 h-3.5 border-2 border-[#1C1917]/20 border-t-[#008080] rounded-full animate-spin" />
                          <span>Initializing Square secure card field...</span>
                        </div>
                      )}
                      <div id="card-container" className="min-h-[85px]" />
                    </div>

                    {/* Inline Error Notice in Scroll Area */}
                    {checkoutError && (
                      <div className="p-3 bg-red-50/90 border border-red-200 rounded-xl text-xs text-red-900 leading-relaxed flex items-start gap-2 animate-in fade-in duration-200">
                        <Info size={14} className="text-red-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold block text-xs uppercase tracking-wider text-red-800 font-semibold mb-0.5">
                            Card Verification Notice
                          </span>
                          <span>{checkoutError}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Order Total Breakdown */}
                  <div className="p-3.5 bg-stone-100 rounded-xl space-y-1.5 text-xs">
                    <div className="flex justify-between text-[#1C1917]/85 font-medium">
                      <span>Subtotal</span>
                      <span className="font-mono">${getBagPrice(selectedBag).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-[#1C1917]/85 font-medium">
                      <span>Shipping</span>
                      <span className="font-mono">$0.00</span>
                    </div>
                    <div className="pt-2 border-t border-stone-200 flex justify-between font-bold text-sm text-[#1C1917]">
                      <span>Estimated Total</span>
                      <span className="font-mono text-[#008080] text-base">
                        ${getBagPrice(selectedBag).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Pinned Sticky Footer - ALWAYS 100% VISIBLE ON SCREEN */}
                <div className="p-3.5 sm:p-4 border-t border-[#1C1917]/10 bg-white/98 backdrop-blur-md shrink-0 space-y-2.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
                  {/* Real-time Inline Error in Footer */}
                  {checkoutError && (
                    <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 leading-snug flex items-center gap-2 animate-in fade-in duration-200">
                      <Info size={14} className="text-red-600 shrink-0" />
                      <span className="font-medium text-xs line-clamp-2">{checkoutError}</span>
                    </div>
                  )}

                  {/* Due Summary Line */}
                  <div className="flex items-center justify-between text-xs px-1">
                    <div className="flex items-center gap-1.5 text-[#1C1917]/85 font-medium">
                      <span className="font-bold text-[#1C1917]">Total Due</span>
                      <span className="text-xs text-[#1C1917]/50">•</span>
                      <span className="text-xs text-[#008080] font-bold">
                        {deliveryMethod === 'shipping' ? 'Free Shipping' : 'Dallas Studio Pickup'}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-base text-[#1C1917]">
                      ${getBagPrice(selectedBag).toFixed(2)}
                    </span>
                  </div>

                  {/* Primary Payment Action Button */}
                  <button
                    type="submit"
                    id="authorize-card-payment-btn"
                    disabled={isProcessingCheckout || isSquareInitializing || isReserving}
                    className="w-full bg-[#1C1917] text-[#FAF8F5] py-4 text-xs uppercase tracking-[0.25em] font-semibold hover:bg-[#008080] active:scale-[0.99] transition-all duration-200 disabled:opacity-50 cursor-pointer rounded-xl flex items-center justify-center gap-2 shadow-sm"
                  >
                    {isProcessingCheckout ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                        <span>Processing Authorization...</span>
                      </>
                    ) : isSquareInitializing ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                        <span>Mounting Secure Checkout...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={15} className="shrink-0 text-emerald-400" />
                        <span>
                          Authorize Payment ($
                          {getBagPrice(selectedBag).toFixed(2)}
                          )
                        </span>
                      </>
                    )}
                  </button>

                  {/* Secondary Action: Reserve for Studio Pickup & Security Disclaimer */}
                  <div className="flex items-center justify-between pt-1 px-1 text-xs">
                    <button
                      type="button"
                      onClick={handleReserveBag}
                      disabled={isProcessingCheckout || isSquareInitializing || isReserving}
                      className="uppercase tracking-widest text-[#1C1917]/80 hover:text-[#008080] underline underline-offset-2 transition-colors cursor-pointer disabled:opacity-40 font-semibold"
                    >
                      {isReserving ? 'Reserving Heirloom...' : 'Reserve for Studio Pickup'}
                    </button>
                    <div className="flex items-center gap-1.5 text-[#1C1917]/70 uppercase tracking-widest text-xs font-semibold">
                      <ShieldCheck size={13} className="text-[#008080]" />
                      <span>Square 256-Bit SSL</span>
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

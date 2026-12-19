import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, Camera } from 'lucide-react';
import { optimizeCloudinaryUrl, getResponsiveImageProps } from '../utils/cloudinary';
import StudioHeader from '../components/StudioHeader';
import StudioFooter from '../components/StudioFooter';
import { FALLBACK_BAG_IMAGE } from '../constants/images';
import { isItemPublished } from '../lib/publishedFilter';
import CatalogStatusPanel from '../components/CatalogStatusPanel';
import { fetchPublicCatalog, type CatalogLoadState } from '../lib/publicCatalogFetch';
import { PAGE_META } from '../lib/pageMeta';
import { useMaisonReveal } from '../lib/useMaisonReveal';

// The cover photo: Sam Clutch in black, braided handle and gold hardware (chosen as the strongest photo).
const COVER_BASE = 'https://res.cloudinary.com/k8ue88kp/image/upload';
const COVER_ID = 'v1789697571/IMG_2396.jpg';
const COVER_WIDE = `${COVER_BASE}/c_fill,g_auto,w_2200,h_1300,q_auto,f_auto/${COVER_ID}`;
const COVER_WIDE_SM = `${COVER_BASE}/c_fill,g_auto,w_1400,h_830,q_auto,f_auto/${COVER_ID}`;
const COVER_TALL = `${COVER_BASE}/c_fill,g_auto,w_1000,h_1500,q_auto,f_auto/${COVER_ID}`;

// Lookbook: editorial photos from the studio's Cloudinary library
const LOOKBOOK = [
  { id: 'v1789265005/IMG_2341', title: 'Sam Clutch', note: 'Noir, with fringe' },
  { id: 'v1789265003/IMG_2361', title: 'Sam Clutch', note: 'Rouge, braided handle' },
  { id: 'v1789265101/IMG_2305_1', title: 'Sam Clutch', note: 'Chocolate, with fringe' },
];
const lookbookSrc = (id: string, w: number, h: number) =>
  `${COVER_BASE}/c_fill,g_auto,w_${w},h_${h},q_auto,f_auto/${id}.jpg`;

interface HomeReadyBag {
  id: string;
  name: string;
  slug: string;
  price: number;
  image: string;
  style: string;
  onHold?: boolean;
}

export interface SilhouetteVariationItem {
  name: string;
  price: number;
  key: string;
}

export interface NamesakeSilhouette {
  id: string;
  modelName: string;
  category: string;
  badge: string;
  startingPrice: number;
  specs: string;
  description: string;
  image: string;
  fallbackImage: string;
  optionsList?: string[];
  variations?: SilhouetteVariationItem[];
}

export default function Home() {
  const navigate = useNavigate();

// Helper to strictly evaluate whether a recipe is an active LIVE bag in the studio catalog
function isLiveBagRecipe(r: any): boolean {
  if (!isItemPublished(r)) return false;
  if (!r.name && !r.modelName) return false;
  if (r.category && r.category !== "Bags" && !r.modelName) return false;

  const n = String(r.name || r.modelName).toLowerCase().trim();
  if (n === "top handle" || n === "braided handle" || n.includes("strap only") || n.includes("handle only")) return false;
  if (n.includes("- test") || n.includes("old") || n.includes("test item")) return false;
  if (r.retailPrice !== undefined && Number(r.retailPrice) <= 5) return false;

  return true;
}

function convertRecipeToArchival(r: any): NamesakeSilhouette {
  const rName = String(r.name || r.modelName || '').trim().replace(/^The\s+/i, '');
  const rawPhoto = r.imageUrl || r.photoUrl || r.image || r.coverImageOverride || (r.variationPhotos && typeof r.variationPhotos === 'object' ? Object.values(r.variationPhotos).find((p: any) => typeof p === 'string' && p.trim().length > 0) : '') || FALLBACK_BAG_IMAGE;

  return {
    id: r.id || `silhouette-${rName.toLowerCase().replace(/\s+/g, '-')}`,
    modelName: rName,
    category: r.modelType || r.category || 'Artisan Studio Silhouette',
    badge: r.collection || r.badge || (rName.toLowerCase().includes('clutch') ? 'Foundational Heirloom' : (rName.toLowerCase().includes('chelsea') ? 'Patron Favorite' : 'Master Silhouette')),
    startingPrice: Number(r.startingPrice || r.retailPrice) || 80,
    specs: r.specs || r.dimensions || 'Handcrafted • Tension-calibrated cord weave',
    description: r.description || 'Sculpted by hand from premium T-shirt yarn in our Dallas studio.',
    image: String(rawPhoto),
    fallbackImage: FALLBACK_BAG_IMAGE
  };
}

function buildArchivalFromLiveRecipes(recipes: any[]): NamesakeSilhouette[] {
  const live = recipes.filter(isLiveBagRecipe);
  return live.map(convertRecipeToArchival);
}

  // Dynamic Archival Silhouettes loaded strictly from /api/public/catalog
  const [archivalSilhouettes, setArchivalSilhouettes] = useState<NamesakeSilhouette[]>([]);
  const [catalogState, setCatalogState] = useState<CatalogLoadState>("loading");
  const reloadCatalogRef = useRef<() => void>(() => {});
  const [shippingPrice, setShippingPrice] = useState<number>(0);
  const [readyBags, setReadyBags] = useState<HomeReadyBag[]>([]);

  useEffect(() => {
    const loadCatalogSilhouettes = () => {
      setCatalogState(prev => (prev === "ready" ? prev : "loading"));
      fetchPublicCatalog()
        .then(json => {
          if (json?.data?.shippingFee !== undefined || json?.data?.shippingPrice !== undefined) {
            const fee = Number(json?.data?.shippingFee ?? json?.data?.shippingPrice);
            if (!isNaN(fee) && fee >= 0) setShippingPrice(fee);
          }
          const bags = json?.data?.readyMadeBags;
          if (Array.isArray(bags)) {
            setReadyBags(
              bags
                .filter((b: any) => b && b.name && (b.photoUrl || b.imageUrl || (Array.isArray(b.photos) && b.photos[0])))
                .sort((a: any, b: any) => Number(Boolean(a.onHold)) - Number(Boolean(b.onHold)))
                .slice(0, 4)
                .map((b: any) => ({
                  id: String(b.id || b.slug),
                  name: String(b.name),
                  slug: String(b.slug || ''),
                  price: Number(b.price || b.retailPrice) || 0,
                  image: String(b.photoUrl || b.imageUrl || b.photos[0]),
                  style: String(b.style || ''),
                  onHold: Boolean(b.onHold),
                }))
            );
          }
          const catalogSilhouettes = json?.data?.silhouettes;
          if (Array.isArray(catalogSilhouettes)) {
            const publishedList = buildArchivalFromLiveRecipes(catalogSilhouettes);
            setArchivalSilhouettes(publishedList);
            setCatalogState(publishedList.length > 0 ? "ready" : "empty");
          } else {
            setCatalogState("empty");
          }
        })
        .catch(err => {
          console.warn("Could not load the public catalog on the home page:", err);
          setCatalogState(prev => (prev === "ready" ? prev : "error"));
        });
    };
    reloadCatalogRef.current = loadCatalogSilhouettes;

    loadCatalogSilhouettes();

    const onRecipesUpdated = () => {
      loadCatalogSilhouettes();
    };

    const handleSettingsUpdated = (e: any) => {
      if (e?.detail?.standardShippingFee !== undefined) {
        const fee = Number(e.detail.standardShippingFee);
        if (!isNaN(fee) && fee >= 0) setShippingPrice(fee);
      }
    };

    window.addEventListener("hc_recipes_updated", onRecipesUpdated);
    window.addEventListener("hc_settings_updated", handleSettingsUpdated);
    return () => {
      window.removeEventListener("hc_recipes_updated", onRecipesUpdated);
      window.removeEventListener("hc_settings_updated", handleSettingsUpdated);
    };
  }, []);

  // Dynamic Social Media Profiles Config (From Studio Admin Settings)
  const [socials, setSocials] = useState<{
    instagram: string;
    tiktok?: string;
    etsy?: string;
    pinterest?: string;
    facebook?: string;
    handle?: string;
  }>(() => {
    try {
      const cached = localStorage.getItem("hc_studio_socials");
      if (cached) return JSON.parse(cached);
    } catch (_) {}
    return {
      instagram: "https://www.instagram.com/hook_an_chain",
      tiktok: "https://www.tiktok.com/@hookandchain2",
      etsy: "https://www.etsy.com/shop/HookandChainStudio",
      handle: "@hook_an_chain"
    };
  });

  useEffect(() => {
    // 1. Fetch live social profiles from studio backend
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

    // 2. Listen for live updates dispatched from StudioSettingsHub
    const handleSocialsUpdated = (e: any) => {
      if (e.detail) {
        setSocials(e.detail);
      }
    };
    window.addEventListener("hc_socials_updated", handleSocialsUpdated);
    return () => window.removeEventListener("hc_socials_updated", handleSocialsUpdated);
  }, []);

  // Dynamic Storefront First Photo / Hero Showcase (From Studio Settings)
  const [heroShowcase, setHeroShowcase] = useState<{
    imageUrl: string;
    title: string;
    badge: string;
    fallbackImage?: string;
  }>(() => {
    try {
      const cached = localStorage.getItem("hc_hero_showcase");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && parsed.imageUrl) {
          return {
            ...parsed,
            title: String(parsed.title || "Sam Clutch in Natural Linen").replace(/^The\s+/i, "")
          };
        }
      }
    } catch (_) {}
    return {
      imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg",
      title: "Sam Clutch in Natural Linen",
      badge: "Heirloom #01",
      fallbackImage: FALLBACK_BAG_IMAGE
    };
  });

  useEffect(() => {
    // 1. Fetch live hero photo config from studio backend
    fetch("/api/config/hero")
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data && data.data.imageUrl) {
          const cleanHero = {
            ...data.data,
            title: String(data.data.title || "Sam Clutch in Natural Linen").replace(/^The\s+/i, "")
          };
          setHeroShowcase(cleanHero);
          try {
            localStorage.setItem("hc_hero_showcase", JSON.stringify(cleanHero));
          } catch (_) {}
        }
      })
      .catch(console.warn);

    // 2. Listen for live updates dispatched from StudioSettingsHub or other windows
    const handleHeroUpdated = (e: any) => {
      if (e.detail && e.detail.imageUrl) {
        setHeroShowcase({
          ...e.detail,
          title: String(e.detail.title || "Sam Clutch in Natural Linen").replace(/^The\s+/i, "")
        });
      }
    };
    const handleStorageUpdate = (e: StorageEvent) => {
      if (e.key === "hc_hero_showcase" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && parsed.imageUrl) {
            setHeroShowcase({
              ...parsed,
              title: String(parsed.title || "Sam Clutch in Natural Linen").replace(/^The\s+/i, "")
            });
          }
        } catch (_) {}
      }
    };

    window.addEventListener("hc_hero_updated", handleHeroUpdated);
    window.addEventListener("storage", handleStorageUpdate);
    return () => {
      window.removeEventListener("hc_hero_updated", handleHeroUpdated);
      window.removeEventListener("storage", handleStorageUpdate);
    };
  }, []);

  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isAuth = sessionStorage.getItem('hc_admin_auth') === 'true' || Boolean(sessionStorage.getItem('hc_admin_token'));
      setIsAdmin(isAuth);
    }
  }, []);

  useEffect(() => {
    document.title = PAGE_META.home.title;
  }, []);

  const localBusinessSchema = React.useMemo(() => JSON.stringify({
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": "https://hookandchain.co/#localbusiness",
    "name": "Hook and Chain",
    "alternateName": [
      "Hook & Chain",
      "Hook & Chain Atelier",
      "Hook and Chain Dallas",
      "Hook and Chain Co"
    ],
    "description": "Dallas studio (75219) selling one-of-a-kind, ready-to-ship crochet bags. Custom commissions are available separately. Free shipping or Dallas studio pickup.",
    "url": "https://hookandchain.co",
    "priceRange": "$50 - $200",
    "currenciesAccepted": "USD",
    "paymentAccepted": "Credit Card, Square, Stripe, Apple Pay, Google Pay, Cash",
    "areaServed": {
      "@type": "AdministrativeArea",
      "name": "Dallas, TX 75219"
    },
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Dallas",
      "addressRegion": "TX",
      "postalCode": "75219",
      "addressCountry": "US"
    },
    "geo": {
      "@type": "GeoCoordinates",
      "latitude": 32.8125,
      "longitude": -96.8087
    },
    "sameAs": [
      "https://www.instagram.com/hook_an_chain",
      "https://www.tiktok.com/@hookandchain2",
      "https://www.etsy.com/shop/HookandChainStudio"
    ]
  }), []);

  const handleCommissionClick = (modelName?: string) => {
    if (modelName) {
      navigate(`/commission?model=${encodeURIComponent(modelName)}`);
    } else {
      navigate('/commission');
    }
  };

  useMaisonReveal([readyBags.length, archivalSilhouettes.length]);

  // Cover: a full-screen photo that zooms out into a framed picture as the visitor scrolls,
  // while the rest of the page rises into view. Progress 0 → 1 over the first screen of scroll.
  const coverRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = coverRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.style.setProperty('--p', '0');
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const travel = el.offsetHeight - window.innerHeight;
      const p = travel > 0 ? Math.min(1, Math.max(0, -el.getBoundingClientRect().top / travel)) : 0;
      el.style.setProperty('--p', p.toFixed(4));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const scrollPastCover = () => {
    const el = coverRef.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: el.offsetTop + el.offsetHeight - window.innerHeight, behavior: reduce ? 'auto' : 'smooth' });
  };

  const heroResponsive = getResponsiveImageProps(heroShowcase.imageUrl, {
    widths: [600, 900, 1200],
    defaultWidth: 1200,
    width: 1200,
    height: 1500,
    sizes: '(max-width: 1024px) 100vw, 50vw',
  });

  const fallbackImg = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (!img.dataset.fallback) {
      img.dataset.fallback = 'true';
      img.src = FALLBACK_BAG_IMAGE;
      img.className = 'w-full h-full object-contain p-12 opacity-40 bg-[#EAE3D6]';
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F0E8] text-[#1C1814] flex flex-col">
      {/* Schema.org LocalBusiness Structured Data for Search Engine Indexing */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: localBusinessSchema }}
      />
      <StudioHeader overlay />

      <main className="flex-grow">
        {/* ── 1. THE COVER ─────────────────────────────────────────── */}
        <section ref={coverRef} aria-label="Hook & Chain" className="mx-cover relative">
          <div className="mx-cover__stage sticky top-0 h-[100svh] overflow-hidden">
            {/* Words that appear around the framed photo once it has zoomed out */}
            <div className="mx-cover__after absolute inset-x-0 bottom-[3.5vh] sm:bottom-[4vh] flex items-end justify-between px-6 sm:px-10 max-w-[1440px] mx-auto text-[#1C1814]">
              <span className="mx-label text-[#7A5D33]">The house of one-of-one</span>
              <span className="mx-label hidden sm:inline">Sam Clutch · Noir</span>
            </div>

            <div className="mx-cover__frame absolute inset-0 overflow-hidden bg-[#1C1814]">
              <picture className="mx-cover__img block w-full h-full">
                <source media="(max-width: 767px)" srcSet={COVER_TALL} />
                <source media="(max-width: 1440px)" srcSet={COVER_WIDE_SM} />
                <img
                  src={COVER_WIDE}
                  alt="Sam Clutch in black: hand-crocheted body, braided handle and gold hardware"
                  width={2200}
                  height={1300}
                  loading="eager"
                  {...({ fetchpriority: 'high' } as Record<string, string>)}
                  decoding="async"
                  className="w-full h-full object-cover"
                  onError={fallbackImg}
                />
              </picture>
              <div className="absolute inset-0 bg-gradient-to-b from-[#1C1814]/55 via-[#1C1814]/15 to-[#1C1814]/70 pointer-events-none" />

              <div className="mx-cover__copy absolute inset-0 flex flex-col items-center justify-end text-center text-[#F5F0E8] px-6 pb-[14svh] sm:pb-[16svh]">
                <p className="mx-label text-[#E8DCC4] mb-6">Atelier · Dallas · Made by hand</p>
                <h1 className="mx-display !text-[#F5F0E8] text-[52px] sm:text-[84px] lg:text-[112px] tracking-[-0.01em]">
                  Made by hand.<br />
                  <em className="font-normal">Made once.</em>
                </h1>
                <div className="mt-10 flex flex-col sm:flex-row gap-3 sm:gap-4 w-full max-w-[560px] justify-center">
                  <Link to="/boutique" className="mx-btn mx-btn--light flex-1">Ready-made</Link>
                  <Link to="/commission" className="mx-btn mx-btn--light flex-1">Custom order</Link>
                </div>
              </div>

              <button
                type="button"
                onClick={scrollPastCover}
                className="mx-cover__cue absolute bottom-5 left-1/2 -translate-x-1/2 min-h-[44px] min-w-[44px] flex flex-col items-center gap-2 text-[#F5F0E8]/85 hover:text-[#F5F0E8]"
                aria-label="Scroll to see the collection"
              >
                <span className="mx-label !text-[10px]">Discover</span>
                <span className="block w-px h-8 bg-current origin-top animate-[mx-cue_2.2s_ease-in-out_infinite]" />
              </button>
            </div>
          </div>
        </section>

        {/* ── 2. SERVICES RIBBON ──────────────────────────────────── */}
        <section aria-label="Studio services" className="border-y border-[#1C1814]/10">
          <ul className="max-w-[1440px] mx-auto px-6 sm:px-10 py-5 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-6 text-center">
            <li className="mx-label !text-[10px] text-[#4A4037]">Free shipping or Dallas studio pickup</li>
            <li className="mx-label !text-[10px] text-[#4A4037]">Ready-made ships in 3–5 business days</li>
            <li className="mx-label !text-[10px] text-[#4A4037]">Custom orders: 5–7 days · 50% deposit</li>
          </ul>
        </section>

        {/* ── 3. READY-MADE ───────────────────────────────────────── */}
        <section id="ready" aria-label="Ready-made" className="max-w-[1440px] mx-auto px-6 sm:px-10 pt-24 sm:pt-32 pb-24">
          <div className="mx-reveal flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div>
              <p className="mx-label text-[#7A5D33] mb-4">I · Ready-made</p>
              <h2 className="mx-display text-[44px] sm:text-[64px]">One of one, <em>ready to wear.</em></h2>
            </div>
            <p className="max-w-sm text-[15px] leading-relaxed text-[#4A4037]">
              Each piece is crocheted once and never repeated. When it finds its owner, it is gone.
            </p>
          </div>

          {readyBags.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-12">
              {readyBags.map((bag, idx) => {
                const r = getResponsiveImageProps(bag.image, {
                  widths: [400, 600, 800],
                  defaultWidth: 800,
                  width: 800,
                  height: 1000,
                  sizes: '(max-width: 1024px) 50vw, 25vw',
                });
                return (
                  <Link
                    key={bag.id}
                    to={bag.slug ? `/boutique/${bag.slug}` : '/boutique'}
                    className="mx-reveal group block"
                    style={{ transitionDelay: `${idx * 90}ms` }}
                  >
                    <div className="relative aspect-[4/5] overflow-hidden bg-[#EAE3D6]">
                      <img
                        src={r.src || optimizeCloudinaryUrl(bag.image, 'f_auto,q_auto,w_800')}
                        srcSet={r.srcSet}
                        sizes={r.sizes}
                        width={800}
                        height={1000}
                        alt={bag.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(.2,.7,.2,1)] group-hover:scale-[1.04]"
                        onError={fallbackImg}
                      />
                      <span className="absolute top-3 left-3 mx-label !text-[9px] bg-[#F5F0E8]/90 px-2.5 py-1.5">
                        {bag.onHold ? 'On hold' : 'One of one'}
                      </span>
                      <span className="absolute inset-x-0 bottom-0 py-4 text-center mx-label !text-[10px] text-[#F5F0E8] bg-[#1C1814]/70 translate-y-full group-hover:translate-y-0 transition-transform duration-500">
                        View the piece
                      </span>
                    </div>
                    <div className="pt-5 text-center">
                      <h3 className="mx-display text-[22px] sm:text-[24px]">{bag.name}</h3>
                      {bag.price > 0 && <p className="mt-1.5 text-[13px] tracking-[0.08em] text-[#6B5D4F]">${bag.price.toFixed(0)}</p>}
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="mx-reveal text-center text-[15px] text-[#6B5D4F] py-10">
              {catalogState === 'loading' ? 'Gathering the pieces…' : 'New pieces are on the hook. Visit the shop for the latest.'}
            </p>
          )}

          <div className="mx-reveal mt-16 text-center">
            <Link to="/boutique" className="mx-btn">Discover all pieces <ArrowRight size={14} strokeWidth={1.25} /></Link>
          </div>
        </section>

        {/* ── LOOKBOOK ───────────────────────────────────────────── */}
        <section aria-label="Lookbook" className="pb-28 sm:pb-36">
          <div className="max-w-[1440px] mx-auto px-6 sm:px-10 mb-10 mx-reveal flex items-end justify-between gap-6">
            <h2 className="mx-display text-[36px] sm:text-[48px]">From the <em>atelier</em></h2>
            <Link to="/archive" className="mx-label mx-link min-h-[44px] inline-flex items-center gap-2 shrink-0">
              The archive <ArrowRight size={13} strokeWidth={1.25} />
            </Link>
          </div>
          <div className="flex gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory px-6 sm:px-10 max-w-[1440px] mx-auto [scrollbar-width:none]">
            {LOOKBOOK.map((look, idx) => (
              <figure
                key={look.id}
                className="mx-reveal snap-start shrink-0 w-[78vw] sm:w-[46vw] lg:w-auto lg:flex-1"
                style={{ transitionDelay: `${idx * 120}ms` }}
              >
                <div className={`overflow-hidden bg-[#EAE3D6] ${idx === 1 ? 'aspect-[4/5] lg:mt-16' : 'aspect-[4/5]'}`}>
                  <img
                    src={lookbookSrc(look.id, 900, 1125)}
                    srcSet={`${lookbookSrc(look.id, 600, 750)} 600w, ${lookbookSrc(look.id, 900, 1125)} 900w, ${lookbookSrc(look.id, 1200, 1500)} 1200w`}
                    sizes="(max-width: 640px) 78vw, (max-width: 1024px) 46vw, 30vw"
                    width={900}
                    height={1125}
                    alt={`${look.title}, ${look.note}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-[1600ms] ease-[cubic-bezier(.2,.7,.2,1)] hover:scale-[1.03]"
                    onError={fallbackImg}
                  />
                </div>
                <figcaption className="pt-4 flex items-baseline justify-between gap-4">
                  <span className="mx-display text-[20px]">{look.title}</span>
                  <span className="mx-label !text-[9px] text-[#6B5D4F]">{look.note}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* ── 4. SAVOIR-FAIRE (photo chosen in Studio Settings) ─────── */}
        <section aria-label="Savoir-faire" className="max-w-[1440px] mx-auto px-6 sm:px-10 pb-28 sm:pb-36">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
            <div className="mx-reveal relative aspect-[4/5] overflow-hidden bg-[#EAE3D6] group">
              <picture className="block w-full h-full">
                {heroResponsive.webpSrcSet && <source type="image/webp" srcSet={heroResponsive.webpSrcSet} sizes={heroResponsive.sizes} />}
                <img
                  src={heroResponsive.src || optimizeCloudinaryUrl(heroShowcase.imageUrl, 'f_auto,q_auto,w_1200')}
                  srcSet={heroResponsive.srcSet}
                  sizes={heroResponsive.sizes}
                  alt={`Hook & Chain handcrafted ${heroShowcase.title}`}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                  onError={fallbackImg}
                />
              </picture>
              <span className="absolute bottom-4 left-4 right-4 flex items-end justify-between text-[#F5F0E8] drop-shadow">
                <em className="mx-display text-[22px]">{heroShowcase.title}</em>
                <span className="mx-label !text-[9px]">{heroShowcase.badge}</span>
              </span>
              {isAdmin && (
                <Link
                  to="/settings"
                  title="Choose / Change Storefront Photo in Studio Settings"
                  className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 min-h-[36px] bg-[#F5F0E8]/90 text-[#1C1814] mx-label !text-[9px] opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Camera size={13} /> Change photo
                </Link>
              )}
            </div>
            <div className="mx-reveal max-w-xl">
              <p className="mx-label text-[#7A5D33] mb-5">II · Savoir-faire</p>
              <h2 className="mx-display text-[40px] sm:text-[56px] mb-8">Stitch by stitch, <em>in Dallas.</em></h2>
              <div className="space-y-5 text-[16px] leading-[1.8] text-[#4A4037]">
                <p>
                  Every bag is crocheted by hand from premium T-shirt yarn and finished with metal hardware. The weave is
                  tension-calibrated so the shape holds for years of carrying.
                </p>
                <p className="mx-display italic text-[24px] leading-snug text-[#1C1814]">
                  &ldquo;Every new silhouette is named after the first patron who commissions it.&rdquo;
                </p>
                <p>That is the namesake tradition: commission something new, and it enters the archive bearing your name.</p>
              </div>
              <Link to="/about#namesake" className="mt-10 inline-flex items-center gap-3 min-h-[44px] mx-label mx-link">
                Our story <ArrowRight size={13} strokeWidth={1.25} />
              </Link>
            </div>
          </div>
        </section>

        {/* ── 5. CUSTOM ORDER ─────────────────────────────────────── */}
        <section id="custom" aria-label="Custom order" className="bg-[#1C1814] text-[#F5F0E8]">
          <div className="max-w-[1440px] mx-auto px-6 sm:px-10 py-24 sm:py-32 grid lg:grid-cols-[1fr_1.2fr] gap-16">
            <div className="mx-reveal">
              <p className="mx-label text-[#C9B38C] mb-5">III · Custom order</p>
              <h2 className="mx-display !text-[#F5F0E8] text-[44px] sm:text-[64px] mb-8">Made to <em>your</em> measure.</h2>
              <p className="max-w-md text-[16px] leading-[1.8] text-[#F5F0E8]/75">
                Choose a silhouette, the colour of the yarn, the handle and the hardware. We crochet it for you in
                5–7 business days, depending on when the yarn arrives. A 50% deposit starts the work.
              </p>
              <Link to="/commission" className="mt-10 mx-btn mx-btn--light">Begin a custom order <ArrowRight size={14} strokeWidth={1.25} /></Link>
            </div>

            <div className="mx-reveal">
              {archivalSilhouettes.length === 0 ? (
                <div className="text-[#1C1814]">
                  <CatalogStatusPanel
                    state={catalogState === 'ready' ? 'empty' : catalogState}
                    onRetry={() => reloadCatalogRef.current()}
                  />
                </div>
              ) : (
                <ul className="border-t border-[#F5F0E8]/15">
                  {archivalSilhouettes.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => handleCommissionClick(s.id || s.modelName)}
                        className="group w-full flex items-center gap-5 py-5 border-b border-[#F5F0E8]/15 text-left min-h-[44px]"
                      >
                        <span className="w-16 h-20 shrink-0 overflow-hidden bg-[#2A241E]">
                          <img
                            src={optimizeCloudinaryUrl(s.image, 'f_auto,q_auto,c_fill,w_160,h_200')}
                            alt=""
                            loading="lazy"
                            className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                            onError={fallbackImg}
                          />
                        </span>
                        <span className="flex-1">
                          <span className="block mx-display !text-[#F5F0E8] text-[28px] leading-none">{s.modelName}</span>
                          <span className="block mt-2 mx-label !text-[9px] text-[#F5F0E8]/55">{s.badge}</span>
                        </span>
                        <span className="text-[14px] text-[#C9B38C] whitespace-nowrap">
                          {s.startingPrice > 0 ? `from $${s.startingPrice.toFixed(0)}` : 'Price soon'}
                        </span>
                        <ArrowRight size={16} strokeWidth={1.25} className="text-[#F5F0E8]/50 group-hover:text-[#F5F0E8] group-hover:translate-x-1 transition" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </main>

      <StudioFooter />
    </div>
  );
}

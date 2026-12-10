import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, Sparkles, Compass, ShieldCheck, Heart, Camera, Settings as SettingsIcon } from 'lucide-react';
import { optimizeCloudinaryUrl, getResponsiveImageProps } from '../utils/cloudinary';
import StudioHeader from '../components/StudioHeader';
import StudioFooter from '../components/StudioFooter';
import { FALLBACK_BAG_IMAGE } from '../constants/images';
import { isItemPublished } from '../lib/publishedFilter';
import CatalogStatusPanel from '../components/CatalogStatusPanel';
import { fetchPublicCatalog, type CatalogLoadState } from '../lib/publicCatalogFetch';
import { PAGE_META } from '../lib/pageMeta';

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

  useEffect(() => {
    const loadCatalogSilhouettes = () => {
      setCatalogState(prev => (prev === "ready" ? prev : "loading"));
      fetchPublicCatalog()
        .then(json => {
          if (json?.data?.shippingFee !== undefined || json?.data?.shippingPrice !== undefined) {
            const fee = Number(json?.data?.shippingFee ?? json?.data?.shippingPrice);
            if (!isNaN(fee) && fee >= 0) setShippingPrice(fee);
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

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] font-sans antialiased selection:bg-[#008080] selection:text-white flex flex-col">
      {/* Schema.org LocalBusiness Structured Data for Search Engine Indexing */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: localBusinessSchema }}
      />
      {/* Studio Global Navigation */}
      <StudioHeader />

      {/* Main Atelier & Lookbook Content */}
      <main className="max-w-[1400px] 2xl:max-w-[1680px] 3xl:max-w-[1840px] mx-auto px-4 sm:px-8 md:px-12 2xl:px-16 py-12 sm:py-20 lg:py-24 2xl:py-28 space-y-24 sm:space-y-36 2xl:space-y-44 flex-grow">
        
        {/* 1. HERO LOOKBOOK SHOWCASE */}
        <section aria-label="Dallas Studio Hero" className="relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 lg:gap-16 2xl:gap-24 items-center">
            
            {/* Editorial Copy Block */}
            <div className="lg:col-span-6 2xl:col-span-5 space-y-8 2xl:space-y-10">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white border border-[#1C1917]/15 shadow-2xs">
                <span className="w-2 h-2 shrink-0 rounded-full bg-[#008080]" />
                <span className="whitespace-nowrap text-[11px] sm:text-xs font-mono tracking-[0.1em] sm:tracking-[0.2em] uppercase text-[#1C1917] font-semibold">
                  Dallas Studio &bull; 75219 &bull; Est. 2026
                </span>
              </div>

              <div className="space-y-4 2xl:space-y-6">
                <h1 className="text-4xl sm:text-6xl lg:text-7xl 2xl:text-8xl font-serif font-light leading-[1.05] tracking-tight text-[#1C1917]">
                  Slow-Fashion <br />
                  <span className="italic font-normal">Sculpted</span> By Hand.
                </h1>
                <p className="text-sm sm:text-base 2xl:text-lg text-[#1C1917]/90 max-w-lg 2xl:max-w-xl leading-relaxed font-normal">
                  A Dallas artisan studio devoted to deliberate architectural fiberwork. Each bespoke piece is hand-crocheted from premium T-shirt yarn, with a production turnaround of 5–7 business days, depending on when our T-shirt yarn is delivered.
                </p>
              </div>

              {/* High-End Two-Way Call to Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-4 2xl:gap-6">
                <button
                  type="button"
                  onClick={() => handleCommissionClick()}
                  className="inline-flex items-center justify-center border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-8 py-4 2xl:px-10 2xl:py-5 text-xs font-semibold uppercase tracking-[0.25em] hover:bg-[#008080] hover:border-[#008080] transition-all duration-300 shadow-xs cursor-pointer min-h-[48px] 2xl:min-h-[54px] gap-2 group"
                >
                  <span>Commission a Bespoke Piece</span>
                  <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
                </button>
                <Link
                  to="/boutique"
                  className="inline-flex items-center justify-center border border-[#1C1917]/30 bg-white text-[#1C1917] font-semibold px-8 py-4 2xl:px-10 2xl:py-5 text-xs uppercase tracking-[0.25em] hover:border-[#1C1917] hover:bg-[#FAF8F5] transition-all duration-300 min-h-[48px] 2xl:min-h-[54px] text-center"
                >
                  Shop Bags Ready to Ship &rarr;
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:flex sm:items-center sm:gap-8 2xl:gap-12 pt-4 border-t border-[#1C1917]/15 font-mono text-[11px] sm:text-xs leading-snug text-[#1C1917]/80 font-medium">
                <div>
                  <span className="text-[#1C1917] font-bold block text-sm 2xl:text-base">5–7 Days</span>
                  <span>Turnaround Window</span>
                </div>
                <div className="hidden sm:block w-[1px] h-6 bg-[#1C1917]/20" aria-hidden="true" />
                <div>
                  <span className="text-[#1C1917] font-bold block text-sm 2xl:text-base">T-Shirt Yarn</span>
                  <span>Premium Quality</span>
                </div>
                <div className="hidden sm:block w-[1px] h-6 bg-[#1C1917]/20" aria-hidden="true" />
                <div>
                  <span className="text-[#1C1917] font-bold block text-sm 2xl:text-base">50% Deposit</span>
                  <span>Made-To-Order</span>
                </div>
              </div>
              <p className="text-xs font-mono text-[#1C1917]/75">
                Free shipping or Dallas studio pickup · Ships in 3–5 business days
              </p>
            </div>

            {/* Editorial Image Asset Showcase: shown first on phones so a bag is the first thing a shopper sees */}
            <div className="order-first lg:order-none lg:col-span-6 2xl:col-span-7">
              <div className="relative p-3 sm:p-5 2xl:p-7 bg-white border border-[#1C1917]/10 rounded-3xl 2xl:rounded-4xl shadow-sm overflow-hidden group">
                <div className="relative aspect-[16/10] sm:aspect-[4/3] 2xl:aspect-[16/11] rounded-2xl 2xl:rounded-3xl overflow-hidden bg-[#FAF8F5]">
                  {(() => {
                    const heroResponsive = getResponsiveImageProps(heroShowcase.imageUrl, {
                      widths: [600, 900, 1200],
                      defaultWidth: 1200,
                      width: 1200,
                      height: 900,
                      sizes: '(max-width: 1024px) 100vw, 55vw',
                    });
                    return (
                      <picture className="block w-full h-full">
                        {heroResponsive.webpSrcSet && (
                          <source
                            type="image/webp"
                            srcSet={heroResponsive.webpSrcSet}
                            sizes={heroResponsive.sizes}
                          />
                        )}
                        <img
                          src={heroResponsive.src || optimizeCloudinaryUrl(heroShowcase.imageUrl, "f_auto,q_auto,w_1200")}
                          srcSet={heroResponsive.srcSet}
                          sizes={heroResponsive.sizes}
                          width={heroResponsive.width}
                          height={heroResponsive.height}
                          alt={`Hook & Chain Handcrafted ${heroShowcase.title}`}
                          loading="eager"
                          {...({ fetchpriority: "high" } as Record<string, string>)}
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-1000"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.fallback) {
                              img.dataset.fallback = 'true';
                              img.src = FALLBACK_BAG_IMAGE;
                              img.className = 'w-full h-full object-contain p-12 opacity-40 bg-stone-100';
                            }
                          }}
                        />
                      </picture>
                    );
                  })()}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/50 via-transparent to-transparent pointer-events-none" />
                  
                  {/* Subtle Studio Atelier Shortcut Button (When authenticated admin) */}
                  {isAdmin && (
                    <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                      <Link
                        to="/settings"
                        title="Choose / Change Storefront Photo in Studio Settings"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 hover:bg-white text-[#1C1917] text-xs font-semibold backdrop-blur-md shadow-md border border-[#1C1917]/15 transition-all hover:scale-105 cursor-pointer"
                      >
                        <Camera size={13} className="text-[#008080]" />
                        <span>Change Photo</span>
                      </Link>
                    </div>
                  )}

                  <div className="absolute bottom-4 left-4 right-4 2xl:bottom-6 2xl:left-6 2xl:right-6 flex items-center justify-between text-white drop-shadow-md">
                    <span className="font-serif italic text-lg sm:text-xl 2xl:text-2xl font-light">
                      {heroShowcase.title}
                    </span>
                    <span className="font-mono text-xs 2xl:text-sm tracking-widest uppercase bg-black/40 backdrop-blur-md px-3 py-1 2xl:px-4 2xl:py-1.5 rounded-full border border-white/40 font-semibold">
                      {heroShowcase.badge}
                    </span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* 2. THE ATELIER & NAMESAKE TRADITION STORY */}
        <section aria-label="Our Studio and Namesake Story" className="py-8">
          <div className="border-t border-b border-[#1C1917]/10 py-16 sm:py-24 2xl:py-32 space-y-12 2xl:space-y-16">
            
            <div className="max-w-3xl 2xl:max-w-4xl mx-auto text-center space-y-6 2xl:space-y-8">
              <p className="text-xs 2xl:text-sm font-mono font-semibold tracking-[0.3em] uppercase text-[#008080]">
                Our Studio &bull; Philosophy
              </p>
              <h2 className="text-3xl sm:text-5xl lg:text-6xl 2xl:text-7xl font-serif font-light text-[#1C1917] tracking-tight leading-[1.12]">
                The Namesake Tradition
              </h2>
              <p className="font-serif text-lg sm:text-2xl 2xl:text-3xl text-[#1C1917]/85 font-light italic leading-relaxed pt-2">
                &ldquo;Every bespoke silhouette in our catalog is named after the first patron who commissions it. You aren&rsquo;t just buying a bag; you are writing studio history.&rdquo;
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 2xl:gap-12 max-w-5xl 2xl:max-w-7xl mx-auto pt-6">
              <div className="space-y-3 2xl:space-y-4 p-6 2xl:p-10 bg-white rounded-2xl 2xl:rounded-3xl border border-[#1C1917]/10 shadow-2xs">
                <div className="w-9 h-9 2xl:w-12 2xl:h-12 rounded-xl 2xl:rounded-2xl bg-[#FAF8F5] border border-[#1C1917]/10 flex items-center justify-center text-[#008080]">
                  <Sparkles size={18} className="2xl:w-6 2xl:h-6" />
                </div>
                <h3 className="font-serif text-xl 2xl:text-2xl font-light text-[#1C1917]">Patron Co-Authorship</h3>
                <p className="text-xs 2xl:text-sm text-[#1C1917]/90 font-normal leading-relaxed">
                  When a new architectural proportion or custom strap configuration is commissioned, the resulting pattern enters our permanent archive bearing your chosen namesake.
                </p>
              </div>

              <div className="space-y-3 2xl:space-y-4 p-6 2xl:p-10 bg-white rounded-2xl 2xl:rounded-3xl border border-[#1C1917]/10 shadow-2xs">
                <div className="w-9 h-9 2xl:w-12 2xl:h-12 rounded-xl 2xl:rounded-2xl bg-[#FAF8F5] border border-[#1C1917]/10 flex items-center justify-center text-[#008080]">
                  <Compass size={18} className="2xl:w-6 2xl:h-6" />
                </div>
                <h3 className="font-serif text-xl 2xl:text-2xl font-light text-[#1C1917]">Slow Craftsmanship</h3>
                <p className="text-xs 2xl:text-sm text-[#1C1917]/90 font-normal leading-relaxed">
                  We reject fast-fashion mass manufacturing. Rib by rib, stitch by stitch, your piece is shaped with unwavering patience in Dallas, Texas.
                </p>
              </div>

              <div className="space-y-3 2xl:space-y-4 p-6 2xl:p-10 bg-white rounded-2xl 2xl:rounded-3xl border border-[#1C1917]/10 shadow-2xs">
                <div className="w-9 h-9 2xl:w-12 2xl:h-12 rounded-xl 2xl:rounded-2xl bg-[#FAF8F5] border border-[#1C1917]/10 flex items-center justify-center text-[#008080]">
                  <ShieldCheck size={18} className="2xl:w-6 2xl:h-6" />
                </div>
                <h3 className="font-serif text-xl 2xl:text-2xl font-light text-[#1C1917]">Heirloom Integrity</h3>
                <p className="text-xs 2xl:text-sm text-[#1C1917]/90 font-normal leading-relaxed">
                  Our premium T-shirt yarn provides rigid tactile structure, soft elasticity, and clean architectural lines designed to hold shape across decades of carriage.
                </p>
              </div>
            </div>

            <div className="text-center pt-4">
              <Link
                to="/about#namesake"
                className="inline-flex items-center gap-2 min-h-[44px] text-xs 2xl:text-sm font-mono uppercase tracking-[0.2em] font-medium text-[#1C1917] hover:text-[#008080] transition-colors group"
              >
                <span>Read more about creating your namesake silhouette</span>
                <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>

          </div>
        </section>

        {/* 3. PERMANENT SILHOUETTE GALLERY (LOOKBOOK PREVIEW) */}
        <section aria-label="Archive Silhouettes" className="space-y-12 2xl:space-y-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#1C1917]/10">
            <div>
              <p className="text-xs font-mono tracking-[0.25em] uppercase text-[#1C1917]/85 font-semibold mb-1">
                Permanent Archive
              </p>
              <h2 className="text-3xl sm:text-4xl md:text-5xl 2xl:text-6xl font-serif font-light text-[#1C1917]">
                Archival Silhouettes
              </h2>
            </div>
            <Link
              to="/boutique"
              className="inline-flex items-center min-h-[44px] text-xs 2xl:text-sm font-mono uppercase tracking-[0.2em] text-[#1C1917]/85 hover:text-[#008080] font-semibold transition-colors"
            >
              View Finished Pieces In Ready-Made Vault &rarr;
            </Link>
          </div>

          {archivalSilhouettes.length === 0 ? (
            <CatalogStatusPanel
              state={catalogState === "ready" ? "empty" : catalogState}
              onRetry={() => reloadCatalogRef.current()}
            />
          ) : (
          <div
            className={
              archivalSilhouettes.length === 1
                ? "grid grid-cols-1 max-w-xl mx-auto gap-8"
                : archivalSilhouettes.length === 2
                  ? "grid grid-cols-1 md:grid-cols-2 max-w-5xl 2xl:max-w-6xl mx-auto gap-8 2xl:gap-14"
                  : archivalSilhouettes.length === 3
                    ? "grid grid-cols-1 md:grid-cols-3 max-w-6xl 2xl:max-w-7xl mx-auto gap-8 2xl:gap-10"
                    : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-4 gap-6 2xl:gap-8"
            }
          >
            {archivalSilhouettes.map((silhouette) => (
              <article
                key={silhouette.id}
                className={`bg-white border border-[#1C1917]/15 rounded-2xl 2xl:rounded-3xl p-5 2xl:p-7 flex flex-col justify-between group hover:border-[#1C1917]/40 transition-all duration-300 shadow-2xs ${
                  archivalSilhouettes.length <= 2 ? 'min-h-[460px] 2xl:min-h-[540px]' : ''
                }`}
              >
                <div>
                  <div className="relative aspect-square w-full rounded-xl 2xl:rounded-2xl overflow-hidden bg-[#FAF8F5] border border-[#1C1917]/10 mb-4 2xl:mb-6">
                    {(() => {
                      const silResponsive = getResponsiveImageProps(silhouette.image, {
                        widths: [400, 600, 800],
                        defaultWidth: 800,
                        width: 800,
                        height: 800,
                        sizes: '(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw',
                      });
                      return (
                        <picture className="block w-full h-full">
                          {silResponsive.webpSrcSet && (
                            <source
                              type="image/webp"
                              srcSet={silResponsive.webpSrcSet}
                              sizes={silResponsive.sizes}
                            />
                          )}
                          <img
                            src={silResponsive.src || optimizeCloudinaryUrl(silhouette.image, "f_auto,q_auto,w_800")}
                            srcSet={silResponsive.srcSet}
                            sizes={silResponsive.sizes}
                            width={silResponsive.width}
                            height={silResponsive.height}
                            alt={silhouette.modelName}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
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
                    <span className="absolute top-2.5 left-2.5 2xl:top-3.5 2xl:left-3.5 bg-[#FAF8F5]/95 backdrop-blur-md px-3 py-1 rounded-full border border-[#1C1917]/15 text-xs font-mono uppercase tracking-widest text-[#1C1917] font-bold">
                      {silhouette.badge}
                    </span>
                  </div>

                  <div className="space-y-1.5 2xl:space-y-2.5">
                    <p className="text-xs font-mono tracking-widest uppercase text-[#1C1917]/85 font-semibold">
                      {silhouette.category}
                    </p>
                    <h3 className="text-xl sm:text-2xl 2xl:text-3xl font-serif font-light text-[#1C1917]">
                      {silhouette.modelName}
                    </h3>
                    <p className="text-xs 2xl:text-sm text-[#1C1917]/85 font-normal line-clamp-2 leading-relaxed">
                      {silhouette.description}
                    </p>
                    <p className="text-xs 2xl:text-sm font-mono font-bold text-[#1C1917] pt-2">
                      {silhouette.startingPrice > 0
                        ? `Starting at $${silhouette.startingPrice.toFixed(0)}`
                        : 'Price coming soon'}
                    </p>
                  </div>
                </div>

                <div className="pt-4 2xl:pt-6 mt-4 border-t border-[#1C1917]/15">
                  <button
                    type="button"
                    onClick={() => handleCommissionClick(silhouette.id || silhouette.modelName)}
                    className="w-full py-3 px-3 rounded-xl 2xl:rounded-2xl border border-[#1C1917]/20 bg-[#FAF8F5] hover:bg-[#1C1917] hover:text-[#FAF8F5] text-xs font-mono uppercase tracking-widest font-semibold transition-colors cursor-pointer text-center min-h-[44px] flex items-center justify-center shadow-2xs"
                  >
                    Custom Build &rarr;
                  </button>
                </div>
              </article>
            ))}
          </div>
          )}
        </section>

        {/* 4. DEDICATED CALL TO ACTION FOOTER BANNER */}
        <section className="bg-white rounded-3xl 2xl:rounded-4xl p-8 sm:p-14 2xl:p-20 border border-[#1C1917]/15 shadow-xs max-w-5xl 2xl:max-w-6xl mx-auto w-full">
          <div className="text-center space-y-6 2xl:space-y-8">
            <p className="text-xs font-mono uppercase tracking-[0.25em] text-[#008080] font-bold">
              Bespoke Slow-Fashion Commissions
            </p>
            <h2 className="text-3xl sm:text-5xl 2xl:text-6xl font-serif font-light text-[#1C1917] max-w-2xl 2xl:max-w-3xl mx-auto leading-tight">
              Ready to commission your heirloom piece?
            </h2>
            <p className="text-sm 2xl:text-base text-[#1C1917]/85 font-normal max-w-md 2xl:max-w-xl mx-auto leading-relaxed">
              Select your silhouette, fiber hue, and strap architecture in our interactive commission builder.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4 2xl:gap-6">
              <Link
                to="/commission"
                className="w-full sm:w-auto inline-flex items-center justify-center border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-8 py-3.5 2xl:px-10 2xl:py-4 text-xs font-semibold uppercase tracking-[0.25em] hover:bg-[#008080] hover:border-[#008080] transition-colors shadow-xs"
              >
                Enter The Commission Builder &rarr;
              </Link>
              <Link
                to="/boutique"
                className="w-full sm:w-auto inline-flex items-center justify-center border border-[#1C1917]/30 bg-white text-[#1C1917] font-semibold px-8 py-3.5 2xl:px-10 2xl:py-4 text-xs uppercase tracking-[0.25em] hover:border-[#1C1917] transition-colors"
              >
                Browse Ready-To-Ship Inventory
              </Link>
            </div>
          </div>
        </section>

      </main>

      {/* Global Studio Footer */}
      <StudioFooter />
    </div>
  );
}

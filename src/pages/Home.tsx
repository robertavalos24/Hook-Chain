import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, Sparkles, Compass, ShieldCheck, Heart, Camera, Settings as SettingsIcon } from 'lucide-react';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';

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

const NAMESAKE_SILHOUETTES: NamesakeSilhouette[] = [
  {
    id: 'sam-clutch',
    modelName: 'The Sam Clutch',
    category: 'Signature Evening Envelope',
    badge: 'Foundational Heirloom',
    startingPrice: 80,
    specs: 'Approx. 9.5" × 5.5" • Inlaid Closure • Rigid Structural Weave',
    description:
      'The cornerstone of our atelier. Sculpted with a crisp envelope fold, hidden magnetic closure, and dense ribbing designed for effortless formal carriage.',
    image: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265220/IMG_2287_1.jpg',
    fallbackImage: '/Sam Clutch_beige.jpg',
    optionsList: ['Inlaid Handle', 'No Handle (Pouch)', 'Top Handles']
  },
  {
    id: 'chelsea',
    modelName: 'The Chelsea',
    category: 'Flagship Structured Tote',
    badge: 'Patron Favorite',
    startingPrice: 80,
    specs: 'Approx. 12" × 10" • Seamless Gusset • Daily Essential Carry',
    description:
      'The quintessential slow-fashion everyday companion. Handcrafted with an ergonomic shoulder drape, balanced ribbing tension, and configurable proportion variations.',
    image: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789295753/IMG_2274_1.jpg',
    fallbackImage: '/chelsea_leopard_bag.jpg',
    variations: [
      { name: 'Chelsea Regular', price: 80, key: 'regular' },
      { name: 'Chelsea Mini', price: 60, key: 'mini' },
      { name: 'Chelsea Double', price: 180, key: 'double' }
    ]
  },
  {
    id: 'recipe-custom-1789791904605',
    modelName: 'The Ella Bag',
    category: 'Artisan Studio Shoulder Carry',
    badge: 'Artisan Studio',
    startingPrice: 80,
    specs: 'Approx. 11" × 9" • Structured Base • Everyday Shoulder Carry',
    description:
      'Handcrafted bespoke crochet shoulder bag featuring artisanal cord structure, seamless base gusset, and customizable handle configurations.',
    image: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg',
    fallbackImage: '/chelsea_leopard_bag.jpg',
    optionsList: ['Inlayed Handle', 'Inlayed Handle with Fringe']
  }
];

export default function Home() {
  const navigate = useNavigate();

// Helper to strictly evaluate whether a recipe is an active LIVE bag in the studio catalog
function isLiveBagRecipe(r: any): boolean {
  if (!r || !r.name || r.isHidden) return false;
  // Exclude drafts - only live bags appear on customer storefront
  if (r.isProductionReady === false || r.status === "draft" || r.isDraft) return false;
  if (r.category && r.category !== "Bags") return false;

  const n = String(r.name).toLowerCase().trim();
  if (n === "top handle" || n === "braided handle" || n.includes("strap only") || n.includes("handle only")) return false;
  if (n.includes("- test") || n.includes("old") || n.includes("test item")) return false;
  if (r.retailPrice !== undefined && Number(r.retailPrice) <= 5) return false;

  return true;
}

function convertRecipeToArchival(r: any): NamesakeSilhouette {
  const rName = String(r.name || r.modelName || '').trim();
  const rawPhoto = (r.image && typeof r.image === 'string' && !r.image.includes('logo.svg') && r.image.trim().length > 0)
    ? r.image
    : ((r.imageUrl && typeof r.imageUrl === 'string' && !r.imageUrl.includes('logo.svg') && r.imageUrl.trim().length > 0)
      ? r.imageUrl
      : (r.coverImageOverride || (r.variationPhotos && typeof r.variationPhotos === 'object' ? Object.values(r.variationPhotos).find((p: any) => typeof p === 'string' && p.startsWith('http') && !p.includes('logo.svg')) : '') || (rName.toLowerCase().includes('chelsea') ? 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789295593/Chelsea_Beige.jpg' : 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789077944/Clutch_nohandle_beige.jpg')));

  const fallback = rName.toLowerCase().includes('chelsea') ? '/chelsea_leopard_bag.jpg' : '/Sam Clutch_beige.jpg';

  return {
    id: r.id || `silhouette-${rName.toLowerCase().replace(/\s+/g, '-')}`,
    modelName: rName,
    category: r.modelType || r.category || 'Artisan Studio Silhouette',
    badge: r.collection || r.badge || (rName.toLowerCase().includes('clutch') ? 'Foundational Heirloom' : (rName.toLowerCase().includes('chelsea') ? 'Patron Favorite' : 'Master Silhouette')),
    startingPrice: Number(r.startingPrice || r.retailPrice) || 80,
    specs: r.specs || r.dimensions || 'Handcrafted • Tension-calibrated cord weave',
    description: r.description || 'Sculpted by hand from premium T-shirt yarn in our Dallas atelier.',
    image: String(rawPhoto),
    fallbackImage: fallback
  };
}

function buildArchivalFromLiveRecipes(recipes: any[]): NamesakeSilhouette[] {
  const live = recipes.filter(isLiveBagRecipe);
  return live.map(convertRecipeToArchival);
}

  // Dynamic Archival Silhouettes synced with Atelier Recipes
  const [archivalSilhouettes, setArchivalSilhouettes] = useState<NamesakeSilhouette[]>(() => {
    try {
      const cached = localStorage.getItem("hc_recipes");
      if (cached) {
        const raw = JSON.parse(cached);
        if (Array.isArray(raw)) {
          const live = buildArchivalFromLiveRecipes(raw);
          if (live.length > 0) return live;
        }
      }
    } catch (_) {}
    return NAMESAKE_SILHOUETTES;
  });

  useEffect(() => {
    const handleRecipeList = (recipesList: any[]) => {
      if (!Array.isArray(recipesList)) return;
      const live = buildArchivalFromLiveRecipes(recipesList);
      if (live.length > 0) {
        setArchivalSilhouettes(live);
        try {
          localStorage.setItem("hc_recipes", JSON.stringify(recipesList));
        } catch (_) {}
      }
    };

    fetch(`/api/public/catalog?_t=${Date.now()}`)
      .then(res => res.json())
      .then(json => {
        const catalogSilhouettes = json?.data?.silhouettes;
        if (Array.isArray(catalogSilhouettes) && catalogSilhouettes.length > 0) {
          const normalized = catalogSilhouettes.map(convertRecipeToArchival);
          setArchivalSilhouettes(normalized);
          try {
            localStorage.setItem("hc_recipes", JSON.stringify(catalogSilhouettes));
          } catch (_) {}
          return;
        }
        const raw = Array.isArray(json) ? json : (json?.data || []);
        if (Array.isArray(raw) && raw.length > 0) {
          handleRecipeList(raw);
        }
      })
      .catch(console.warn);

    const onStorageOrCustomEvent = (e: any) => {
      if (e?.detail && Array.isArray(e.detail)) {
        handleRecipeList(e.detail);
      } else {
        try {
          const raw = localStorage.getItem("hc_recipes");
          if (raw) handleRecipeList(JSON.parse(raw));
        } catch (_) {}
      }
    };

    window.addEventListener("hc_recipes_updated", onStorageOrCustomEvent);
    window.addEventListener("storage", onStorageOrCustomEvent);
    return () => {
      window.removeEventListener("hc_recipes_updated", onStorageOrCustomEvent);
      window.removeEventListener("storage", onStorageOrCustomEvent);
    };
  }, []);

  // Dynamic Social Media Profiles Config (From Studio Admin Settings)
  const [socials, setSocials] = useState<{
    instagram: string;
    tiktok?: string;
    pinterest?: string;
    facebook?: string;
    handle?: string;
  }>(() => {
    try {
      const cached = localStorage.getItem("hc_studio_socials");
      if (cached) return JSON.parse(cached);
    } catch (_) {}
    return {
      instagram: "https://instagram.com/hookandchain",
      handle: "@hookandchain"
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
        if (parsed && parsed.imageUrl) return parsed;
      }
    } catch (_) {}
    return {
      imageUrl: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg",
      title: "The Sam Clutch in Natural Linen",
      badge: "Heirloom #01",
      fallbackImage: "/Sam Clutch_beige.jpg"
    };
  });

  useEffect(() => {
    // 1. Fetch live hero photo config from studio backend
    fetch("/api/config/hero")
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data && data.data.imageUrl) {
          setHeroShowcase(data.data);
          try {
            localStorage.setItem("hc_hero_showcase", JSON.stringify(data.data));
          } catch (_) {}
        }
      })
      .catch(console.warn);

    // 2. Listen for live updates dispatched from StudioSettingsHub or other windows
    const handleHeroUpdated = (e: any) => {
      if (e.detail && e.detail.imageUrl) {
        setHeroShowcase(e.detail);
      }
    };
    const handleStorageUpdate = (e: StorageEvent) => {
      if (e.key === "hc_hero_showcase" && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed && parsed.imageUrl) setHeroShowcase(parsed);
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

  useEffect(() => {
    document.title = 'Hook & Chain | Custom Crochet Bags, Bespoke Clutches & Slow Fashion • Dallas 75219';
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
    "description": "Slow-fashion artisan studio based in Dallas, TX 75219 handcrafting custom crochet bags, bespoke clutches, and heirloom totes from recycled t-shirt yarn.",
    "url": "https://hookandchain.co",
    "telephone": "+1-214-555-0199",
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
      "https://instagram.com/hook_an_chain"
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
      <header className="sticky top-0 z-50 bg-[#FAF8F5]/90 backdrop-blur-md border-b border-[#1C1917]/10">
        <nav className="max-w-[1400px] 2xl:max-w-[1680px] 3xl:max-w-[1840px] mx-auto px-4 sm:px-8 md:px-12 2xl:px-16 py-4 sm:py-5 flex items-center justify-between">
          <Link
            to="/home"
            data-studio-logo="true"
            title="Hook & Chain Studio"
            className="flex items-center gap-3.5 group cursor-pointer"
          >
            <img
              src="/icon.svg"
              alt="Hook & Chain Monogram"
              className="w-8 h-8 rounded-full border border-[#1C1917]/15 object-contain bg-white shadow-2xs transition-transform duration-300 group-hover:scale-105"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallback) {
                  img.dataset.fallback = 'true';
                  img.src = '/ICON.jpg';
                }
              }}
            />
            <span className="font-serif text-xl tracking-[0.18em] font-light text-[#1C1917]">
              HOOK <span className="italic font-normal">&amp;</span> CHAIN
            </span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-6 text-xs uppercase tracking-[0.2em] font-semibold">
            <Link
              to="/boutique"
              className="text-[#1C1917]/80 hover:text-[#1C1917] transition-colors py-2 px-1 hidden sm:inline-block"
            >
              The Ready-Made Vault
            </Link>
            <Link
              to="/commission"
              className="border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-4 sm:px-5 py-2.5 hover:bg-[#008080] hover:border-[#008080] transition-all duration-300 shadow-2xs font-semibold"
            >
              Commission Bespoke
            </Link>
          </div>
        </nav>
      </header>

      {/* Main Atelier & Lookbook Content */}
      <main className="max-w-[1400px] 2xl:max-w-[1680px] 3xl:max-w-[1840px] mx-auto px-4 sm:px-8 md:px-12 2xl:px-16 py-12 sm:py-20 lg:py-24 2xl:py-28 space-y-24 sm:space-y-36 2xl:space-y-44 flex-grow">
        
        {/* 1. HERO LOOKBOOK SHOWCASE */}
        <section aria-label="Dallas Atelier Hero" className="relative">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 2xl:gap-24 items-center">
            
            {/* Editorial Copy Block */}
            <div className="lg:col-span-6 2xl:col-span-5 space-y-8 2xl:space-y-10">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white border border-[#1C1917]/15 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-[#008080]" />
                <span className="text-xs font-mono tracking-[0.2em] uppercase text-[#1C1917] font-semibold">
                  Dallas Atelier &bull; 75219 &bull; Est. 2026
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
                  Explore the Collection
                </Link>
              </div>

              <div className="flex items-center gap-8 2xl:gap-12 pt-4 border-t border-[#1C1917]/15 font-mono text-xs text-[#1C1917]/80 font-medium">
                <div>
                  <span className="text-[#1C1917] font-bold block text-sm 2xl:text-base">5–7 Days</span>
                  <span>Turnaround Window</span>
                </div>
                <div className="w-[1px] h-6 bg-[#1C1917]/20" />
                <div>
                  <span className="text-[#1C1917] font-bold block text-sm 2xl:text-base">T-Shirt Yarn</span>
                  <span>Premium Quality</span>
                </div>
                <div className="w-[1px] h-6 bg-[#1C1917]/20" />
                <div>
                  <span className="text-[#1C1917] font-bold block text-sm 2xl:text-base">50% Deposit</span>
                  <span>Made-To-Order</span>
                </div>
              </div>
            </div>

            {/* Editorial Image Asset Showcase */}
            <div className="lg:col-span-6 2xl:col-span-7">
              <div className="relative p-3 sm:p-5 2xl:p-7 bg-white border border-[#1C1917]/10 rounded-3xl 2xl:rounded-4xl shadow-sm overflow-hidden group">
                <div className="relative aspect-[4/3] 2xl:aspect-[16/11] rounded-2xl 2xl:rounded-3xl overflow-hidden bg-[#FAF8F5]">
                  <img
                    src={optimizeCloudinaryUrl(heroShowcase.imageUrl, "f_auto,q_auto,w_1200")}
                    alt={`Hook & Chain Handcrafted ${heroShowcase.title}`}
                    loading="eager"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-1000"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallback) {
                        img.dataset.fallback = 'true';
                        img.src = heroShowcase.fallbackImage || '/Sam Clutch_beige.jpg';
                      }
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/50 via-transparent to-transparent pointer-events-none" />
                  
                  {/* Subtle Studio Atelier Shortcut Button (When authenticated) */}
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
        <section aria-label="Our Atelier and Namesake Story" className="py-8">
          <div className="border-t border-b border-[#1C1917]/10 py-16 sm:py-24 2xl:py-32 space-y-12 2xl:space-y-16">
            
            <div className="max-w-3xl 2xl:max-w-4xl mx-auto text-center space-y-6 2xl:space-y-8">
              <p className="text-xs 2xl:text-sm font-mono font-semibold tracking-[0.3em] uppercase text-[#008080]">
                Our Atelier &bull; Studio Philosophy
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
                to="/commission"
                className="inline-flex items-center gap-2 text-xs 2xl:text-sm font-mono uppercase tracking-[0.2em] font-medium text-[#1C1917] hover:text-[#008080] transition-colors group"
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
              className="text-xs 2xl:text-sm font-mono uppercase tracking-[0.2em] text-[#1C1917]/85 hover:text-[#008080] font-semibold transition-colors"
            >
              View Finished Pieces In Ready-Made Vault &rarr;
            </Link>
          </div>

          {/* Adaptive grid: When 2 silhouettes exist, show an expansive balanced 2-column spread instead of leaving 2 empty columns */}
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
                    <img
                      src={optimizeCloudinaryUrl(silhouette.image, "f_auto,q_auto,w_800")}
                      alt={silhouette.modelName}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.fallback) {
                          img.dataset.fallback = 'true';
                          img.src = silhouette.fallbackImage;
                        }
                      }}
                    />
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
                      Starting at ${silhouette.startingPrice}.00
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

      {/* 5. REFINED MINIMALIST STUDIO FOOTER (Socials and Studio Metadata moved here) */}
      <footer className="bg-[#FAF8F5] border-t border-[#1C1917]/15 py-12 2xl:py-16 text-xs">
        <div className="max-w-[1400px] 2xl:max-w-[1680px] 3xl:max-w-[1840px] mx-auto px-4 sm:px-8 md:px-12 2xl:px-16 space-y-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-8 border-b border-[#1C1917]/15">
            <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
              <img
                src="/logo.svg"
                alt="Hook & Chain Atelier Dallas"
                className="h-8 sm:h-9 w-auto object-contain"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallback) {
                    img.dataset.fallback = 'true';
                    img.src = '/LOGO.jpg';
                  }
                }}
              />
              <span className="text-xs tracking-[0.2em] uppercase text-[#1C1917]/80 font-mono font-medium">
                Dallas, TX 75219 &bull; Handcrafted Slow-Fashion
              </span>
            </div>
            
            {/* Clean Studio Links & Social Links */}
            <div className="flex flex-wrap items-center justify-center gap-6 text-xs tracking-[0.2em] uppercase font-semibold text-[#1C1917]/85">
              <Link to="/commission" className="hover:text-[#008080] transition-colors">
                Bespoke Commissions
              </Link>
              <Link to="/boutique" className="hover:text-[#008080] transition-colors">
                Ready-Made Vault
              </Link>
              {socials?.instagram && (
                <a
                  href={socials.instagram.startsWith("http") ? socials.instagram : `https://instagram.com/${socials.instagram.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#008080] transition-colors flex items-center gap-1.5"
                  title={`Follow ${socials.handle || 'Hook & Chain'} on Instagram`}
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                  </svg>
                  <span>Instagram</span>
                </a>
              )}
              {socials?.tiktok && (
                <a
                  href={socials.tiktok.startsWith("http") ? socials.tiktok : `https://tiktok.com/@${socials.tiktok.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#008080] transition-colors"
                  title="Follow Hook & Chain on TikTok"
                >
                  TikTok
                </a>
              )}
              {socials?.pinterest && (
                <a
                  href={socials.pinterest.startsWith("http") ? socials.pinterest : `https://pinterest.com/${socials.pinterest.replace(/^@/, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#008080] transition-colors"
                  title="Follow Hook & Chain on Pinterest"
                >
                  Pinterest
                </a>
              )}
              <Link to="/policies" className="hover:text-[#008080] transition-colors">
                Studio Policies &amp; Legal
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-between items-center text-xs tracking-[0.2em] uppercase text-[#1C1917]/85 font-medium gap-4 text-center sm:text-left">
            <p>&copy; {new Date().getFullYear()} Hook &amp; Chain Atelier &bull; All Rights Reserved</p>
            <p className="normal-case tracking-normal text-xs text-[#1C1917]/85 font-medium flex items-center gap-1.5">
              <Heart size={13} className="text-[#008080]" />
              <span>Independent Slow-Fashion Studio &bull; LGBTQ+ &amp; Latinx Owned &bull; Transgender-Safe Space</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

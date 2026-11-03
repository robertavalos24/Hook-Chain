import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { 
  Archive as ArchiveIcon, 
  Sparkles, 
  ShoppingBag, 
  ArrowRight, 
  Clock, 
  Layers, 
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import { ReadyMadeBag } from '../lib/firebase';
import { optimizeCloudinaryUrl, getResponsiveImageProps } from '../utils/cloudinary';
import StudioHeader from '../components/StudioHeader';
import StudioFooter from '../components/StudioFooter';
import { FALLBACK_BAG_IMAGE } from '../constants/images';
import { isItemPublished } from '../lib/publishedFilter';

export default function Archive() {
  const [bags, setBags] = useState<ReadyMadeBag[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<boolean>(false);

  // Helper to identify donated bags (strictly hidden from public displays)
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

  // Helper to determine if a bag is available (for sale)
  const isBagAvailable = (bag: ReadyMadeBag): boolean => {
    if (!bag) return false;
    if (!isItemPublished(bag)) return false;
    if (isBagDonated(bag)) return false;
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

  // Fetch catalog from secure public endpoint
  const loadArchiveCatalog = useCallback(() => {
    setIsLoading(true);
    setLoadError(false);

    fetch(`/api/public/catalog?_t=${Date.now()}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        const publicBags = json?.data?.allReadyMadeBags || json?.data?.readyMadeBags;
        if (Array.isArray(publicBags)) {
          setBags(
            publicBags
              .filter((b: any) => isItemPublished(b) && !isBagDonated(b))
              .map((b: any) => ({
                ...b,
                name: String(b.name || 'Handcrafted Crochet Bag').replace(/^The\s+/i, '')
              }))
          );
        }
      })
      .catch((err) => {
        console.error('Failed to load archive catalog:', err);
        setLoadError(true);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  useEffect(() => {
    loadArchiveCatalog();
  }, [loadArchiveCatalog]);

  // Filter ONLY published sold / archived pieces (excluding donated or draft pieces)
  const archivedBags = useMemo(() => {
    return bags.filter((b) => isItemPublished(b) && !isBagAvailable(b));
  }, [bags]);

  // SEO metadata for /archive
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Studio Vault Archive | Past Heirloom Crochet Bags • Hook & Chain Dallas 75219';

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

    const archiveDescription =
      'Explore the Hook & Chain studio archive. A curated Dallas atelier retrospective of past 1-of-1 slow-crafted heirloom crochet clutches, totes, and bags.';
    setMetaTag('name', 'description', archiveDescription);
    setMetaTag(
      'name',
      'keywords',
      'crochet bag archive, past bespoke bags Dallas, Hook and Chain archive, slow fashion atelier Dallas TX 75219, heirloom crochet retrospective'
    );
    setMetaTag('property', 'og:title', 'Studio Vault Archive | Hook & Chain • Dallas, TX');
    setMetaTag('property', 'og:description', archiveDescription);
    setMetaTag('property', 'og:url', 'https://hookandchain.co/archive');
    setMetaTag('name', 'twitter:title', 'Studio Vault Archive | Hook & Chain • Dallas, TX');
    setMetaTag('name', 'twitter:description', archiveDescription);

    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    let originalCanonical: string | null = null;
    if (canonicalEl) {
      originalCanonical = canonicalEl.getAttribute('href');
      canonicalEl.setAttribute('href', 'https://hookandchain.co/archive');
    } else {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      canonicalEl.setAttribute('href', 'https://hookandchain.co/archive');
      document.head.appendChild(canonicalEl);
      createdElements.push(canonicalEl);
    }

    return () => {
      document.title = prevTitle;
      createdElements.forEach((el) => el.remove());
      Object.entries(originalMetaValues).forEach(([compoundKey, originalValue]) => {
        const [attr, key] = compoundKey.split(':');
        const element = document.querySelector(`meta[${attr}="${key}"]`);
        if (element && originalValue !== null) {
          element.setAttribute('content', originalValue);
        }
      });
      if (canonicalEl && originalCanonical !== null) {
        canonicalEl.setAttribute('href', originalCanonical);
      }
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] flex flex-col font-sans selection:bg-[#008080] selection:text-white">
      <StudioHeader />

      <main className="flex-1 max-w-[1400px] 2xl:max-w-[1680px] 3xl:max-w-[1840px] w-full mx-auto px-4 sm:px-8 md:px-12 2xl:px-16 py-8 sm:py-12 lg:py-16">
        
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs font-mono tracking-wider uppercase text-[#1C1917]/60">
          <Link to="/" className="hover:text-[#008080] transition-colors">Home</Link>
          <span>/</span>
          <Link to="/boutique" className="hover:text-[#008080] transition-colors">Boutique</Link>
          <span>/</span>
          <span className="text-[#1C1917] font-bold">Studio Archive</span>
        </nav>

        {/* Hero Section */}
        <section className="mb-12 sm:mb-16 border-b border-[#1C1917]/10 pb-8 sm:pb-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 sm:gap-8">
            <div className="max-w-3xl">
              <div className="flex items-center gap-2 mb-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono uppercase tracking-[0.2em] bg-stone-200/70 text-[#1C1917] border border-[#1C1917]/10 font-bold">
                  <ArchiveIcon size={12} className="text-[#008080]" />
                  <span>Permanent Retrospective</span>
                </span>
                <span className="text-xs uppercase tracking-[0.2em] text-[#008080] font-semibold">
                  Dallas 75219 Atelier
                </span>
              </div>
              <h1 className="font-serif text-3xl sm:text-5xl lg:text-6xl font-light tracking-tight text-[#1C1917] leading-[1.1]">
                Studio <span className="italic font-normal">Archive</span>
              </h1>
              <p className="mt-4 text-sm sm:text-base text-[#1C1917]/85 font-normal leading-relaxed max-w-2xl">
                A photographic record of past 1-of-1 slow-fashion heirloom pieces handcrafted in our Dallas workshop. Each archived creation reflects our signature dense ribbing, tension-calibrated cord weave, and bespoke artisan finishes.
              </p>
            </div>

            {/* Quick Actions & Navigation Link to Live Boutique */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <Link
                to="/boutique"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#1C1917] text-[#FAF8F5] text-xs font-semibold uppercase tracking-[0.2em] hover:bg-[#008080] transition-all duration-300 shadow-2xs min-h-[44px]"
              >
                <ShoppingBag size={14} />
                <span>Shop Available Pieces</span>
                <ArrowRight size={13} />
              </Link>
              <Link
                to="/commission?model=The%20Sam%20Clutch"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full border border-[#1C1917]/25 bg-white text-[#1C1917] text-xs font-semibold uppercase tracking-[0.15em] hover:border-[#1C1917] transition-all duration-300 shadow-2xs min-h-[44px]"
              >
                <span>Commission Bespoke</span>
              </Link>
            </div>
          </div>

          {/* Counts & Archive Notice */}
          <div className="mt-8 pt-4 border-t border-[#1C1917]/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs font-medium text-[#1C1917]/80">
            <div className="flex items-center gap-3">
              <span>
                <strong className="font-bold text-[#1C1917]">{archivedBags.length}</strong>{' '}
                {archivedBags.length === 1 ? 'heirloom piece' : 'heirloom pieces'} archived in studio vault
              </span>
              <span className="text-[#1C1917]/30">&bull;</span>
              <span className="text-stone-500">
                1-of-1 editions claimed by patrons
              </span>
            </div>

            <div className="flex items-center gap-2 text-stone-500 font-mono text-[11px]">
              <Sparkles size={13} className="text-amber-800" />
              <span>All archived designs can be reimagined via custom commission</span>
            </div>
          </div>
        </section>

        {/* Loading State */}
        {isLoading && (
          <div className="py-24 text-center">
            <div className="inline-block w-8 h-8 border-2 border-[#1C1917]/20 border-t-[#008080] rounded-full animate-spin mb-4" />
            <p className="text-xs uppercase tracking-[0.25em] text-[#1C1917]/60">
              Loading archive collection...
            </p>
          </div>
        )}

        {/* Error State */}
        {!isLoading && loadError && (
          <div className="py-16 text-center bg-white border border-[#1C1917]/15 rounded-2xl p-8 max-w-md mx-auto shadow-2xs space-y-3">
            <p className="font-serif text-lg text-[#1C1917]">Couldn't load archive, tap to retry</p>
            <button
              onClick={loadArchiveCatalog}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] text-xs font-semibold uppercase tracking-wider hover:bg-[#008080] hover:border-[#008080] transition-all cursor-pointer min-h-[44px]"
            >
              Retry Archive
            </button>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && !loadError && archivedBags.length === 0 && (
          <div className="py-20 text-center bg-white border border-[#1C1917]/10 rounded-2xl p-8 max-w-lg mx-auto shadow-2xs">
            <ArchiveIcon className="w-10 h-10 text-[#1C1917]/30 mx-auto mb-4" />
            <h3 className="font-serif text-xl text-[#1C1917] mb-2 font-normal">
              No Archived Pieces Currently Cataloged
            </h3>
            <p className="text-xs sm:text-sm text-[#1C1917]/85 leading-relaxed mb-6 font-normal">
              Our studio retrospective is updated as handcrafted editions are claimed by patrons. Visit our live boutique to explore ready-to-ship pieces.
            </p>
            <Link
              to="/boutique"
              className="inline-flex items-center gap-2 bg-[#1C1917] text-white px-6 py-3 text-xs uppercase tracking-widest hover:bg-[#008080] transition-all shadow-2xs rounded-xl"
            >
              <span>Visit Boutique</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        )}

        {/* Product Grid: Same cards as Boutique (no Acquire button), images lazy-loaded with Cloudinary f_auto,q_auto,w_600,c_limit */}
        {!isLoading && archivedBags.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-8">
            {archivedBags.map((bag) => {
              const price = getBagPrice(bag);
              const modelParam = bag.name.toLowerCase().includes('chelsea') ? 'Chelsea' : 'Sam Clutch';

              return (
                <article
                  key={bag.id}
                  id={`archive-card-${bag.id}`}
                  className="group relative flex flex-col bg-white border border-[#1C1917]/10 hover:border-[#1C1917]/30 rounded-2xl overflow-hidden transition-all duration-300 shadow-xs hover:shadow-md"
                >
                  {/* Bag Image Presentation Container */}
                  <div className="relative aspect-[4/5] w-full bg-[#F5F2EC] overflow-hidden">
                    {(() => {
                      const rawBagUrl =
                        (bag as any).photoUrl ||
                        bag.imageUrl ||
                        (Array.isArray(bag.photos) ? bag.photos[0] : '') ||
                        FALLBACK_BAG_IMAGE;
                      const archResponsive = getResponsiveImageProps(rawBagUrl, {
                        widths: [400, 600, 900],
                        defaultWidth: 600,
                        width: 600,
                        height: 750,
                        sizes: '(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw',
                      });
                      return (
                        <picture className="block w-full h-full">
                          {archResponsive.webpSrcSet && (
                            <source
                              type="image/webp"
                              srcSet={archResponsive.webpSrcSet}
                              sizes={archResponsive.sizes}
                            />
                          )}
                          <img
                            src={
                              archResponsive.src ||
                              optimizeCloudinaryUrl(rawBagUrl, 'f_auto,q_auto,w_600,c_limit')
                            }
                            srcSet={archResponsive.srcSet}
                            sizes={archResponsive.sizes}
                            width={archResponsive.width}
                            height={archResponsive.height}
                            alt={bag.name}
                            className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-102"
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

                    {/* Archived Status Tag */}
                    <div className="absolute top-4 left-4 flex flex-col gap-1.5 z-10">
                      <span className="bg-[#1C1917]/90 text-[#FAF8F5] text-xs font-mono uppercase tracking-[0.2em] px-3.5 py-1.5 rounded-full backdrop-blur-xs border border-white/20 shadow-2xs font-semibold">
                        {bag.phasedOut || bag.status === 'Phased Out' ? 'Phased Out Edition' : 'Vault Archived • Sold'}
                      </span>
                    </div>

                    {/* Dark subtle overlay for sold pieces */}
                    <div className="absolute inset-0 bg-[#1C1917]/30 pointer-events-none transition-opacity duration-300 group-hover:opacity-20" />
                  </div>

                  {/* Card Details Body */}
                  <div className="flex-1 flex flex-col justify-between p-6 sm:p-7 bg-white">
                    <div>
                      {/* Category and Heirloom Label */}
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-xs uppercase tracking-[0.2em] text-[#1C1917]/75 font-semibold">
                          {bag.category || 'Handcrafted Heirloom'}
                        </span>
                        <span className="text-[11px] font-mono text-stone-500 font-bold bg-stone-100 px-2 py-0.5 rounded border border-stone-200 uppercase tracking-wider">
                          1-of-1 Edition
                        </span>
                      </div>

                      {/* Bag Name */}
                      <h2 className="font-serif text-2xl font-normal text-[#1C1917] tracking-tight group-hover:text-[#008080] transition-colors duration-200 line-clamp-2 break-words">
                        {bag.name}
                      </h2>

                      {/* Short Description */}
                      <p className="mt-2.5 text-xs sm:text-sm text-[#1C1917]/85 line-clamp-2 leading-relaxed font-normal">
                        {bag.description ||
                          (bag.specs
                            ? bag.specs
                            : 'Sculpted with dense crochet ribbing, durable hardware, and slow-crafted structural tension.')}
                      </p>
                    </div>

                    {/* Pricing & Re-Commission Action Section (NO Acquire button) */}
                    <div className="mt-7 pt-5 border-t border-[#1C1917]/15 flex items-center justify-between gap-4">
                      <div>
                        <span className="block text-xs uppercase tracking-[0.2em] text-[#1C1917]/75 font-bold font-mono">
                          Archived Price
                        </span>
                        {price > 0 ? (
                          <span className="text-2xl font-mono font-bold text-[#1C1917] tracking-tight">
                            ${price.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-base font-serif italic font-normal text-[#1C1917]/70 tracking-tight">
                            Vault Piece
                          </span>
                        )}
                      </div>

                      {/* Commission Similar Piece Button (Replaces Acquire Button) */}
                      <Link
                        to={`/commission?model=${encodeURIComponent(modelParam)}`}
                        className="px-5 py-3 rounded-xl border border-[#1C1917]/25 hover:border-[#1C1917] hover:bg-[#1C1917] hover:text-white text-[#1C1917] text-xs font-semibold uppercase tracking-[0.15em] transition-all duration-300 min-h-[44px] flex items-center gap-1.5 shadow-2xs"
                        title={`Commission a bespoke piece inspired by ${bag.name}`}
                      >
                        <span>Commission Similar</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>

                    {/* Micro-Spec Footer */}
                    <div className="mt-3.5 pt-2.5 border-t border-[#1C1917]/10 flex items-center gap-1.5 text-[11px] font-mono text-[#1C1917]/70">
                      <Clock size={12} className="text-amber-800 shrink-0" />
                      <span>Claimed archive piece · Made-to-order turnaround is 5–7 business days.</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Atelier Commission Callout Banner */}
        <section className="mt-16 sm:mt-24 p-8 sm:p-12 bg-white border border-[#1C1917]/10 rounded-2xl shadow-2xs">
          <div className="max-w-3xl">
            <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#008080] mb-2 block">
              Bespoke Reimagination
            </span>
            <h2 className="text-2xl sm:text-3xl font-serif font-light text-[#1C1917]">
              Adored an Archived Silhouette?
            </h2>
            <p className="mt-3 text-xs sm:text-sm text-[#1C1917]/90 font-normal leading-relaxed">
              Every bag in our archive began as a bespoke vision. If an archived colorway or silhouette catches your eye, our Dallas artisan studio accepts custom commissions with custom handle drops, signature yarn cord hues, and premium hardware options.
            </p>
            <div className="mt-6 flex flex-wrap gap-4">
              <Link
                to="/commission?model=The%20Sam%20Clutch"
                className="bg-[#1C1917] hover:bg-[#008080] text-white px-6 py-3.5 rounded-xl text-xs uppercase tracking-[0.2em] transition-all shadow-xs inline-flex items-center gap-2 min-h-[44px]"
              >
                <span>Launch Commission Builder</span>
                <ArrowRight size={14} />
              </Link>
              <Link
                to="/boutique"
                className="border border-[#1C1917]/25 hover:border-[#1C1917] bg-white hover:bg-stone-50 px-6 py-3.5 rounded-xl text-xs uppercase tracking-[0.2em] transition-all min-h-[44px] inline-flex items-center gap-2"
              >
                <ShoppingBag size={14} />
                <span>Shop Available Ready-to-Ship Bags</span>
              </Link>
            </div>
          </div>
        </section>

      </main>

      <StudioFooter />
    </div>
  );
}

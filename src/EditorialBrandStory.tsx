import React from "react";
import * as ReactDOM from "react-dom/client";
import { DEFAULT_SAM_CLUTCH_IMAGE } from "./lib/constants";

export interface EditorialBrandStoryProps {
  onCommissionSilhouette?: (silhouetteName: string) => void;
  onExploreBoutique?: () => void;
  onTrackOrder?: () => void;
  onOpenVipDrop?: () => void;
}

export const EditorialBrandStory: React.FC<EditorialBrandStoryProps> = ({
  onCommissionSilhouette,
  onExploreBoutique,
  onTrackOrder,
  onOpenVipDrop,
}) => {
  const namesakeSilhouettes = [
    {
      id: "clutch",
      modelName: "The Sam Clutch",
      title: "The Sam Clutch",
      category: "Signature Evening Envelope",
      badge: "Foundational Heirloom",
      startingPrice: 80,
      specs: 'Approx. 9.5" × 5.5" • Inlaid Closure • Rigid Structural Weave',
      description:
        "The cornerstone of our atelier. Sculpted with a crisp envelope fold, hidden magnetic closure, and dense ribbing designed for effortless formal carriage.",
      image: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789265220/IMG_2287_1.jpg",
      fallbackImage: DEFAULT_SAM_CLUTCH_IMAGE,
    },
    {
      id: "chelsea",
      modelName: "The Chelsea",
      title: "The Chelsea",
      category: "Flagship Structured Tote",
      badge: "Patron Favorite",
      startingPrice: 80,
      specs: 'Approx. 12" × 10" • Seamless Gusset • Daily Essential Carry',
      description:
        "The quintessential slow-fashion everyday companion. Handcrafted with an ergonomic shoulder drape, balanced ribbing tension, and configurable proportion variations.",
      image: "https://res.cloudinary.com/k8ue88kp/image/upload/v1789295753/IMG_2274_1.jpg",
      fallbackImage: "/chelsea_leopard_bag.jpg",
    },
  ];

  const handleCommissionClick = (modelId: string, modelTitle: string) => {
    window.location.href = `/commission?model=${encodeURIComponent(modelTitle)}`;
  };

  const handleBoutiqueClick = () => {
    if (onExploreBoutique) {
      onExploreBoutique();
    } else {
      window.location.hash = "#ready-made";
    }
  };

  const handleTrackClick = () => {
    if (onTrackOrder) {
      onTrackOrder();
    } else {
      window.location.hash = "#track";
    }
  };

  return (
    <div className="space-y-16 md:space-y-24 animate-fadeIn pb-16 font-sans text-[#1C1917]">
      {/* 1. EDITORIAL HERO SECTION */}
      <section
        aria-label="Dallas Atelier Hero"
        className="relative overflow-hidden rounded-3xl bg-[#FAF8F5] border border-[#1C1917]/10 p-6 sm:p-10 lg:p-14"
      >
        <div 
          className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center w-full"
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "2.5rem", alignItems: "center" }}
        >
          <div className="relative z-10 space-y-6 w-full">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#1C1917]/80">
              Dallas, Texas &mdash; Est. 2026 &bull; Atelier 75219
            </p>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-serif leading-[1.08] font-light tracking-tight text-[#1C1917]">
              Write <br />
              <i className="text-[#1C1917]/70 font-normal">Studio</i> History.
            </h1>
            <p className="text-sm sm:text-base text-[#1C1917]/90 max-w-lg leading-relaxed font-normal">
              An exercise in quiet architectural structure. Every piece is sculpted by hand from premium T-shirt yarn,
              requiring 5–7 business days, depending on when our T-shirt yarn is delivered.
            </p>
            <div className="pt-2 flex flex-wrap gap-3.5">
              <button
                type="button"
                onClick={() => handleCommissionClick("clutch", "The Sam Clutch")}
                className="inline-flex items-center justify-center border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] hover:bg-[#1C1917]/90 transition-all duration-500 cursor-pointer shadow-sm"
              >
                Begin Your Commission &rarr;
              </button>
              <button
                type="button"
                onClick={handleBoutiqueClick}
                className="inline-flex items-center justify-center border border-[#1C1917]/20 bg-white/80 text-[#1C1917] px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] hover:border-[#1C1917] hover:bg-white transition-all duration-500 cursor-pointer"
              >
                Ready-To-Ship Boutique
              </button>
              <button
                type="button"
                onClick={handleTrackClick}
                className="inline-flex items-center justify-center px-4 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#1C1917]/60 hover:text-[#1C1917] transition-all duration-300 cursor-pointer"
              >
                Concierge Tracking &rarr;
              </button>
            </div>
          </div>

          <div 
            className="relative w-full bg-white border border-[#1C1917]/10 p-3 sm:p-5 flex items-center justify-center overflow-hidden rounded-2xl group shadow-sm"
            style={{ minHeight: "380px", height: "100%", width: "100%", aspectRatio: "4/3" }}
          >
            <div className="absolute inset-3 border border-[#1C1917]/10 z-10 pointer-events-none rounded-xl" />
            <img
              src="https://res.cloudinary.com/k8ue88kp/image/upload/v1789265220/IMG_2287_1.jpg"
              alt="Bespoke Handcrafted Clutches"
              className="w-full h-full object-cover opacity-95 transition-transform duration-[2000ms] group-hover:scale-105 rounded-lg"
              style={{ minHeight: "340px", width: "100%", height: "100%", objectFit: "cover" }}
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallback) {
                  img.dataset.fallback = "true";
                  img.src = DEFAULT_SAM_CLUTCH_IMAGE;
                }
              }}
            />
            <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none bg-gradient-to-t from-[#1C1917]/50 via-transparent to-transparent rounded-xl">
              <span className="text-white font-serif italic text-xl sm:text-2xl tracking-wide font-light drop-shadow-md">
                The Dallas Atelier Lookbook
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. THE NAMESAKE TRADITION SHOWCASE */}
      <section
        aria-label="The Namesake Tradition"
        className="bg-white rounded-3xl border border-[#1C1917]/10 p-8 sm:p-12 lg:p-16 space-y-12 shadow-sm"
      >
        <div className="max-w-2xl space-y-4">
          <span className="block text-xs font-semibold tracking-[0.2em] uppercase text-[#1C1917]/80">
            Studio Lore &amp; Tradition
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif font-light text-[#1C1917] tracking-tight">
            The Namesake Tradition
          </h2>
          <p className="text-xs sm:text-sm text-[#1C1917]/60 leading-[2.2] font-light">
            True luxury is not bought off a shelf; it is co-authored. Every bespoke silhouette in our catalog is named
            in honor of the first patron who commissioned it into existence. When you calibrate new proportions, stitch
            geometry, or handles, your piece becomes an indelible chapter in our studio archives.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {namesakeSilhouettes.map((item) => (
            <div
              key={item.id}
              className="border border-[#1C1917]/10 bg-[#FAF8F5] rounded-2xl p-6 sm:p-7 flex flex-col justify-between group hover:border-[#1C1917]/40 transition-all duration-700 shadow-xs hover:shadow-md"
            >
              <div>
                <div className="flex justify-between items-baseline mb-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#1C1917]/80">
                    {item.badge}
                  </span>
                  {item.startingPrice > 0 ? (
                    <span className="font-mono text-xs font-medium text-[#1C1917]/80">
                      ${item.startingPrice.toFixed(2)}
                    </span>
                  ) : (
                    <span className="font-serif italic text-xs text-stone-500">
                      Price coming soon
                    </span>
                  )}
                </div>
                <h3 className="font-serif text-2xl font-light text-[#1C1917] mb-2 group-hover:italic transition-all duration-500">
                  {item.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#1C1917]/85 leading-relaxed font-normal mb-5">
                  {item.description}
                </p>
                <p className="text-xs font-mono text-[#1C1917]/80 font-medium border-t border-[#1C1917]/15 pt-4 mb-6">
                  {item.specs}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleCommissionClick(item.id, item.modelName)}
                className="w-full border border-[#1C1917]/20 bg-white py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#1C1917] group-hover:bg-[#1C1917] group-hover:text-[#FAF8F5] transition-all duration-500 cursor-pointer shadow-xs"
              >
                Commission This Piece &rarr;
              </button>
            </div>
          ))}
        </div>

        {/* Propose a Novel Custom Silhouette */}
        <div className="bg-[#FAF8F5] border border-[#1C1917]/10 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h4 className="font-serif font-light text-[#1C1917] text-lg sm:text-xl">
              Have a Novel Silhouette in Mind?
            </h4>
            <p className="text-xs sm:text-sm text-[#1C1917]/85 max-w-xl leading-relaxed font-normal">
              Work with our slow-fashion artisans to build a bespoke one-off pattern. If adopted into our permanent catalog,
              the silhouette will be christened permanently in your namesake honor.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCommissionClick("custom", "Custom Silhouette")}
            className="border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] hover:bg-[#1C1917]/90 transition-all duration-500 shrink-0 cursor-pointer"
          >
            Start Custom Commission &rarr;
          </button>
        </div>
      </section>

      {/* 3. STUDIO CRAFTSMANSHIP ATTRIBUTES */}
      <section
        aria-label="Studio Standards & Fiber Care"
        className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 text-center"
      >
        <div className="border border-[#1C1917]/10 p-8 bg-white rounded-2xl shadow-xs">
          <span className="font-serif text-3xl font-light block mb-3 text-[#1C1917]">5–7 Days</span>
          <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#1C1917]/80 block mb-2">
            Turnaround
          </span>
          <p className="text-xs sm:text-sm text-[#1C1917]/85 font-normal leading-relaxed">
            5–7 business days, depending on when our T-shirt yarn is delivered.
          </p>
        </div>
        <div className="border border-[#1C1917]/10 p-8 bg-white rounded-2xl shadow-xs">
          <span className="font-serif text-3xl font-light block mb-3 text-[#1C1917]">50% Deposit</span>
          <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#1C1917]/80 block mb-2">
            Bespoke Hold
          </span>
          <p className="text-xs sm:text-sm text-[#1C1917]/85 font-normal leading-relaxed">
            Reserves artisan bench time and dedicated premium yarn lots. Balance fulfilled prior to dispatch.
          </p>
        </div>
        <div className="border border-[#1C1917]/10 p-8 bg-white rounded-2xl shadow-xs">
          <span className="font-serif text-3xl font-light block mb-3 text-[#1C1917]">Heirloom Fiber</span>
          <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#1C1917]/80 block mb-2">
            Care Standard
          </span>
          <p className="text-xs sm:text-sm text-[#1C1917]/85 font-normal leading-relaxed">
            Artisan T-shirt yarn (polyester blend). Spot-clean with lukewarm water; lay flat to air-dry.
          </p>
        </div>
      </section>
    </div>
  );
};

// Global mounting helper for vanilla JS / window integrations
if (typeof window !== "undefined") {
  (window as any).renderEditorialBrandStory = function(containerId: string, props: EditorialBrandStoryProps = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    try {
      let root = (container as any)._reactRoot;
      if (!root) {
        root = ReactDOM.createRoot(container);
        (container as any)._reactRoot = root;
      }
      root.render(
        <React.StrictMode>
          <EditorialBrandStory {...props} />
        </React.StrictMode>
      );
      return root;
    } catch (e) {
      console.error("Failed to render EditorialBrandStory:", e);
    }
  };
}


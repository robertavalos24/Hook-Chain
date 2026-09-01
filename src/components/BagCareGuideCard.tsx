import React, { useState } from 'react';
import { Sparkles, ShieldCheck, Droplets, Heart, ChevronDown, ChevronUp, PackageCheck, Leaf } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface BagCareGuideCardProps {
  bagName?: string;
  yarnType?: string;
  yarnColor?: string;
  isReadyMade?: boolean;
  className?: string;
  defaultExpanded?: boolean;
}

export function BagCareGuideCard({
  bagName = 'Handcrafted Bag',
  yarnType,
  yarnColor,
  isReadyMade = false,
  className = '',
  defaultExpanded = false
}: BagCareGuideCardProps) {
  const { mode } = useTheme();
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const isVelvet = yarnType?.toLowerCase().includes('velvet') || yarnType?.toLowerCase().includes('chenille');
  const isMetallic = yarnType?.toLowerCase().includes('sequin') || yarnType?.toLowerCase().includes('shimmer') || yarnType?.toLowerCase().includes('metallic');

  const fiberContent = isVelvet
    ? 'Plush Velvet Chenille & Recycled Textile Core (Ultra-soft, velvet touch, non-shedding)'
    : isMetallic
    ? 'Recycled T-Shirt Yarn blended with woven shimmering metallic micro-fibers'
    : '100% Recycled T-Shirt Yarn (Upcycled cotton & fabric textile blend — sustainable, durable, soft-touch chunky knit)';

  return (
    <div className={`rounded-2xl border transition-all overflow-hidden ${
      mode === 'dark'
        ? 'bg-stone-900/80 border-stone-800 text-stone-200'
        : 'bg-white border-stone-200 text-stone-800'
    } ${className}`}>
      {/* Header Toggle */}
      <button
        type="button"
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-4 flex items-center justify-between gap-3 text-left transition-colors hover:bg-stone-50/50 dark:hover:bg-stone-800/50 cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <Leaf size={18} />
          </div>
          <div>
            <h4 className="text-sm font-serif font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <span>Fiber & Care Guide</span>
              <span className="text-[10px] uppercase font-sans tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800/60">
                Recycled T-Shirt Yarn
              </span>
            </h4>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {isExpanded ? 'Click to collapse care instructions' : 'View fiber composition & washing care'}
            </p>
          </div>
        </div>

        <div className="text-stone-400 dark:text-stone-500 shrink-0">
          {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </div>
      </button>

      {/* Expandable Body */}
      {isExpanded && (
        <div className="px-5 pb-5 pt-1 space-y-4 border-t border-stone-100 dark:border-stone-800/80 text-xs text-stone-600 dark:text-stone-300">
          
          {/* Fiber Specs Card */}
          <div className="pt-2">
            <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/60 dark:border-stone-700/60 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-stone-900 dark:text-stone-100">
                <Heart size={14} className="text-rose-500" />
                <span>Fiber Composition & Sustainability</span>
              </div>
              <p className="text-[11px] leading-relaxed text-stone-600 dark:text-stone-300">
                {fiberContent}
              </p>
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-700 dark:text-emerald-300 font-medium pt-1">
                <Leaf size={12} className="shrink-0" />
                <span>Eco-friendly upcycled material: Gives reclaimed cotton fabrics a beautiful second life.</span>
              </div>
            </div>
          </div>

          {/* Care Guidelines for Recycled T-Shirt Yarn */}
          <div className="space-y-2">
            <h5 className="font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5 text-xs">
              <Droplets size={14} className="text-sky-500" />
              <span>Care & Washing Guidelines</span>
            </h5>

            <ul className="space-y-2 text-[11px] leading-relaxed pl-1">
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 font-bold shrink-0">•</span>
                <span><strong>Spot Clean or Gentle Hand Wash:</strong> Spot clean marks using a damp cloth and mild soap with cold water. If needed, gently hand wash in cool water without vigorous scrubbing.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 font-bold shrink-0">•</span>
                <span><strong>Reshape While Damp:</strong> Gently stretch and pat the crochet stitches back into shape while the bag is still damp to preserve its tight silhouette.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 font-bold shrink-0">•</span>
                <span><strong>Lay Flat to Air Dry:</strong> Lay flat on a dry towel in a well-ventilated, shaded area. Avoid hanging while wet (water weight can stretch the stitches) and do not machine tumble dry or use heat.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 font-bold shrink-0">•</span>
                <span><strong>No Bleach or Harsh Chemicals:</strong> Avoid harsh detergents to keep the upcycled cotton colors vibrant and protect fiber elasticity.</span>
              </li>
            </ul>
          </div>

          {/* Turnaround Badge */}
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-200 flex items-center gap-2.5">
            <PackageCheck size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="text-[11px] font-medium">
              {isReadyMade 
                ? '⚡ Ready-Made piece: In-stock and dispatches within 24 hours.' 
                : '🧶 Custom Commission: Handcrafted to order. Estimated turnaround: 5–7 business days.'}
            </span>
          </div>

        </div>
      )}
    </div>
  );
}

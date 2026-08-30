import React from 'react';
import { Sparkles, Bell, ArrowRight, Star, Clock } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface VipDropBannerProps {
  onOpenModal: () => void;
  compact?: boolean;
  context?: 'ready_made' | 'yarn' | 'general';
}

export function VipDropBanner({ onOpenModal, compact = false, context = 'general' }: VipDropBannerProps) {
  const { mode } = useTheme();

  if (compact) {
    return (
      <div 
        onClick={onOpenModal}
        className={`group p-3 sm:p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 shadow-2xs ${
          mode === 'dark'
            ? 'bg-amber-950/30 hover:bg-amber-950/50 border-amber-800/50 text-amber-200'
            : 'bg-gradient-to-r from-amber-50/90 to-orange-50/90 hover:from-amber-100/90 hover:to-orange-100/90 border-amber-200/80 text-amber-950'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-600">
            <Bell size={16} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold font-serif truncate">
              <span>Mailing List Club</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-700 font-sans font-bold">15-Min Early Access</span>
            </div>
            <p className="text-[11px] opacity-80 truncate mt-0.5">
              {context === 'ready_made' ? 'Get notified the second one-of-a-kind ready-made bags drop' : 'Get exclusive drop alerts for rare yarns & limited editions'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenModal}
          className="shrink-0 px-3 py-1.5 rounded-xl bg-stone-900 text-white hover:bg-stone-800 text-xs font-bold transition-all shadow-xs flex items-center gap-1 group-hover:translate-x-0.5 cursor-pointer"
        >
          <span>Join</span>
          <ArrowRight size={13} />
        </button>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-3xl p-6 sm:p-8 border shadow-sm transition-all ${
      mode === 'dark'
        ? 'bg-gradient-to-br from-stone-900 via-amber-950/40 to-stone-900 border-amber-800/40 text-stone-100'
        : 'bg-gradient-to-br from-amber-50/80 via-white to-orange-50/60 border-amber-200/90 text-stone-900'
    }`}>
      <div className="absolute top-0 right-0 -mt-8 -mr-8 w-48 h-48 rounded-full bg-amber-500/10 blur-2xl pointer-events-none" />
      
      <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-3 max-w-xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold uppercase tracking-wider">
              <Sparkles size={13} className="text-amber-500" />
              Join Our Mailing List
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-stone-500 font-medium">
              <Clock size={13} /> Next Drop Soon
            </span>
          </div>

          <h3 className="text-xl sm:text-2xl font-serif font-bold tracking-tight">
            Never Miss a Limited Drop or Restock
          </h3>

          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 leading-relaxed">
            Our one-of-a-kind ready-made bags and rare yarn colorways sell out quickly. Join our free mailing list for inventory updates, behind-the-scenes previews, and secret commission slots.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium text-stone-600 dark:text-stone-300">
            <div className="flex items-center gap-1.5">
              <Star size={14} className="text-amber-500 fill-amber-500" /> Priority Drop Link
            </div>
            <div className="flex items-center gap-1.5">
              <Star size={14} className="text-amber-500 fill-amber-500" /> Rare Skein Colorways
            </div>
            <div className="flex items-center gap-1.5">
              <Star size={14} className="text-amber-500 fill-amber-500" /> 100% Free & No Spam
            </div>
          </div>
        </div>

        <div className="shrink-0 flex flex-col sm:flex-row md:flex-col gap-3">
          <button
            type="button"
            onClick={onOpenModal}
            className="px-6 py-3.5 rounded-2xl bg-stone-900 text-white font-bold text-sm hover:bg-stone-800 transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-95"
          >
            <Bell size={16} />
            <span>Join Mailing List Club</span>
            <ArrowRight size={15} />
          </button>
          <p className="text-[11px] text-center text-stone-400">
            Over 100+ patrons registered
          </p>
        </div>
      </div>
    </div>
  );
}

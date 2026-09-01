import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ChevronLeft, 
  ChevronRight, 
  Maximize2, 
  X, 
  Camera, 
  Layers, 
  Sparkles, 
  Eye, 
  ZoomIn, 
  RotateCw,
  Tag
} from 'lucide-react';
import { handleImageErrorFallback } from '../utils/bagPhotoRegistry';
import { BagGalleryItem } from '../utils/bagPhotoRegistry';

interface BagPhotoGalleryProps {
  photos: BagGalleryItem[];
  fallbackUrl?: string;
  bagTitle: string;
  colorwayName?: string;
  aspectRatio?: 'square' | 'wide' | 'portrait' | 'auto';
  className?: string;
  showAngleBadges?: boolean;
  showThumbnails?: boolean;
  showZoomModal?: boolean;
  onAngleChange?: (angle: string) => void;
  onUploadAngleClick?: () => void;
}

export function BagPhotoGallery({
  photos = [],
  fallbackUrl = '',
  bagTitle,
  colorwayName,
  aspectRatio = 'square',
  className = '',
  showAngleBadges = true,
  showThumbnails = true,
  showZoomModal = true,
  onAngleChange,
  onUploadAngleClick
}: BagPhotoGalleryProps) {
  // Normalize photo list
  const effectivePhotos: BagGalleryItem[] = React.useMemo(() => {
    if (photos && photos.length > 0) {
      return photos;
    }
    if (fallbackUrl) {
      return [{
        id: 'fallback-0',
        url: fallbackUrl,
        label: 'Front View',
        angle: 'front'
      }];
    }
    return [];
  }, [photos, fallbackUrl]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isZoomOpen, setIsZoomOpen] = useState(false);

  // Reset index if photos change and activeIndex is out of range
  useEffect(() => {
    if (activeIndex >= effectivePhotos.length) {
      setActiveIndex(0);
    }
  }, [effectivePhotos.length, activeIndex]);

  const currentPhoto = effectivePhotos[activeIndex] || effectivePhotos[0];

  const handleSelectIndex = (idx: number) => {
    setActiveIndex(idx);
    const photo = effectivePhotos[idx];
    if (photo && onAngleChange) {
      onAngleChange(photo.angle || 'front');
    }
  };

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextIdx = (activeIndex - 1 + effectivePhotos.length) % effectivePhotos.length;
    handleSelectIndex(nextIdx);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextIdx = (activeIndex + 1) % effectivePhotos.length;
    handleSelectIndex(nextIdx);
  };

  // Keyboard navigation when zoom modal is open
  useEffect(() => {
    if (!isZoomOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setActiveIndex(i => (i - 1 + effectivePhotos.length) % effectivePhotos.length);
      } else if (e.key === 'ArrowRight') {
        setActiveIndex(i => (i + 1) % effectivePhotos.length);
      } else if (e.key === 'Escape') {
        setIsZoomOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isZoomOpen, effectivePhotos.length]);

  const getAngleIcon = (angle?: string) => {
    switch (angle?.toLowerCase()) {
      case 'open':
      case 'interior':
        return <Layers size={11} className="text-amber-500" />;
      case 'side':
        return <RotateCw size={11} className="text-blue-500" />;
      case 'detail':
      case 'macro':
        return <Sparkles size={11} className="text-emerald-500" />;
      default:
        return <Eye size={11} className="text-stone-500" />;
    }
  };

  const getAngleFriendlyLabel = (angle?: string, fallback: string = 'Angle') => {
    switch (angle?.toLowerCase()) {
      case 'front':
        return 'Front View';
      case 'side':
        return 'Side Profile';
      case 'open':
      case 'interior':
        return 'Open / Interior';
      case 'detail':
      case 'macro':
        return 'Craft Detail';
      case 'back':
        return 'Back View';
      default:
        return fallback;
    }
  };

  const ratioClass = 
    aspectRatio === 'wide' ? 'aspect-[4/3] sm:aspect-[16/10]' :
    aspectRatio === 'portrait' ? 'aspect-[3/4]' :
    aspectRatio === 'auto' ? 'min-h-[220px] max-h-[360px]' :
    'aspect-square';

  if (effectivePhotos.length === 0) {
    return (
      <div className={`w-full ${ratioClass} rounded-2xl bg-stone-100 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/80 flex flex-col items-center justify-center p-6 text-center ${className}`}>
        <Camera size={32} className="text-stone-400 mb-2" />
        <span className="text-xs font-medium text-stone-500 dark:text-stone-400">Photo Coming Soon</span>
      </div>
    );
  }

  return (
    <div className={`flex flex-col w-full select-none ${className}`}>
      {/* Main Image Container */}
      <div className="relative w-full rounded-2xl overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs group">
        
        {/* Aspect Ratio Box */}
        <div className={`relative w-full ${ratioClass} flex items-center justify-center overflow-hidden cursor-zoom-in`}
             onClick={() => showZoomModal && setIsZoomOpen(true)}>
          
          {/* Subtle Ambient Background Gradient */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.8),rgba(245,245,244,0.4)_75%)] dark:bg-[radial-gradient(circle_at_50%_40%,rgba(35,35,35,0.7),rgba(15,15,15,0.9)_80%)] pointer-events-none" />

          {/* Active Photo with Fade Animation */}
          <AnimatePresence mode="wait">
            <motion.img
              key={currentPhoto?.url || activeIndex}
              src={currentPhoto?.url}
              alt={`${bagTitle} - ${currentPhoto?.label || 'Angle View'}`}
              onError={handleImageErrorFallback}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="w-full h-full object-cover object-center relative z-10 transition-transform duration-300 group-hover:scale-[1.02]"
              referrerPolicy="no-referrer"
            />
          </AnimatePresence>

          {/* Top Left: Angle Badge */}
          {showAngleBadges && currentPhoto && (
            <div className="absolute top-3 left-3 z-20 flex items-center gap-1.5 bg-stone-900/80 dark:bg-stone-950/80 backdrop-blur-md text-white px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-xs border border-white/10">
              {getAngleIcon(currentPhoto.angle)}
              <span>{getAngleFriendlyLabel(currentPhoto.angle, currentPhoto.label)}</span>
            </div>
          )}

          {/* Top Right: Fullscreen Zoom Trigger */}
          {showZoomModal && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setIsZoomOpen(true); }}
              title="Full screen inspect"
              className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-white/80 dark:bg-stone-900/80 backdrop-blur-md border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200 hover:bg-white dark:hover:bg-stone-800 shadow-2xs cursor-pointer"
            >
              <Maximize2 size={14} />
            </button>
          )}

          {/* Previous / Next Arrow Controls (When 2+ Photos) */}
          {effectivePhotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous angle photo"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/85 dark:bg-stone-900/85 backdrop-blur-md border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-100 flex items-center justify-center shadow-md opacity-80 group-hover:opacity-100 hover:bg-white dark:hover:bg-stone-800 transition-all cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>

              <button
                type="button"
                onClick={handleNext}
                aria-label="Next angle photo"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/85 dark:bg-stone-900/85 backdrop-blur-md border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-100 flex items-center justify-center shadow-md opacity-80 group-hover:opacity-100 hover:bg-white dark:hover:bg-stone-800 transition-all cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </>
          )}

          {/* Bottom Center: Dot indicators on mobile */}
          {effectivePhotos.length > 1 && (
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/40 backdrop-blur-xs px-2 py-1 rounded-full sm:hidden">
              {effectivePhotos.map((_, i) => (
                <div
                  key={i}
                  className={`w-1.5 h-1.5 rounded-full transition-all ${
                    i === activeIndex ? 'bg-white scale-125' : 'bg-white/50'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Thumbnail Strip with Angle Chips */}
      {showThumbnails && effectivePhotos.length > 1 && (
        <div className="flex items-center gap-2 mt-2.5 overflow-x-auto no-scrollbar py-1">
          {effectivePhotos.map((item, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={item.id || idx}
                type="button"
                onClick={() => handleSelectIndex(idx)}
                className={`relative shrink-0 flex items-center gap-1.5 p-1 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'border-stone-900 dark:border-stone-100 bg-stone-900/5 dark:bg-stone-100/10 shadow-2xs'
                    : 'border-stone-200 dark:border-stone-700/80 bg-white dark:bg-stone-800/80 hover:border-stone-300 dark:hover:border-stone-600 opacity-75 hover:opacity-100'
                }`}
              >
                <div className="w-10 h-10 rounded-lg overflow-hidden bg-stone-100 dark:bg-stone-900 shrink-0">
                  <img
                    src={item.url}
                    alt={item.label}
                    onError={handleImageErrorFallback}
                    className="w-full h-full object-cover object-center"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="text-left pr-2 hidden sm:block">
                  <span className={`text-[11px] font-semibold block leading-tight ${
                    isSelected ? 'text-stone-900 dark:text-stone-100' : 'text-stone-600 dark:text-stone-400'
                  }`}>
                    {getAngleFriendlyLabel(item.angle, item.label)}
                  </span>
                  {colorwayName && idx === 0 && (
                    <span className="text-[10px] text-stone-400 dark:text-stone-500 block leading-tight">
                      {colorwayName}
                    </span>
                  )}
                </div>
              </button>
            );
          })}

          {/* Quick upload trigger if provided */}
          {onUploadAngleClick && (
            <button
              type="button"
              onClick={onUploadAngleClick}
              title="Add another photo angle"
              className="shrink-0 flex items-center justify-center w-12 h-12 rounded-xl border border-dashed border-stone-300 dark:border-stone-700 text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:border-stone-400 transition-all cursor-pointer text-xs"
            >
              <Camera size={14} />
            </button>
          )}
        </div>
      )}

      {/* Lightbox / Zoom Modal */}
      <AnimatePresence>
        {isZoomOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-6"
            onClick={() => setIsZoomOpen(false)}
          >
            {/* Top Toolbar */}
            <div className="w-full max-w-5xl flex items-center justify-between text-white mb-3" onClick={e => e.stopPropagation()}>
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-bold">{bagTitle}</span>
                {currentPhoto && (
                  <span className="bg-white/20 px-2 py-0.5 rounded-full text-xs font-medium">
                    {getAngleFriendlyLabel(currentPhoto.angle, currentPhoto.label)}
                  </span>
                )}
                {colorwayName && (
                  <span className="text-xs text-stone-300 hidden sm:inline">
                    • {colorwayName}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-stone-400">
                  {activeIndex + 1} / {effectivePhotos.length}
                </span>
                <button
                  type="button"
                  onClick={() => setIsZoomOpen(false)}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Image Box */}
            <div 
              className="relative w-full max-w-5xl max-h-[75vh] flex items-center justify-center overflow-hidden rounded-2xl bg-stone-950"
              onClick={e => e.stopPropagation()}
            >
              <img
                src={currentPhoto?.url}
                alt={`${bagTitle} - Full inspection`}
                onError={handleImageErrorFallback}
                className="max-w-full max-h-[75vh] object-contain rounded-xl shadow-2xl"
                referrerPolicy="no-referrer"
              />

              {/* Navigation in Modal */}
              {effectivePhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="absolute left-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 transition-all cursor-pointer"
                  >
                    <ChevronLeft size={22} />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="absolute right-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/20 transition-all cursor-pointer"
                  >
                    <ChevronRight size={22} />
                  </button>
                </>
              )}
            </div>

            {/* Bottom Modal Thumbnails */}
            {effectivePhotos.length > 1 && (
              <div 
                className="flex items-center gap-2 mt-4 max-w-full overflow-x-auto no-scrollbar py-1"
                onClick={e => e.stopPropagation()}
              >
                {effectivePhotos.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectIndex(idx)}
                    className={`w-12 h-12 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                      idx === activeIndex ? 'border-white scale-105 shadow-lg' : 'border-white/30 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={item.url}
                      alt={item.label}
                      onError={handleImageErrorFallback}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

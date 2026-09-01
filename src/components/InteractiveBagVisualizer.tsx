import React, { useState, useRef } from 'react';
import { 
  Sparkles, 
  Eye, 
  Maximize2, 
  X, 
  RotateCw, 
  Layers, 
  Clock, 
  ShieldCheck, 
  Check, 
  Sliders, 
  Sun,
  Palette,
  Leaf
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { getYarnColorSwatch } from '../utils/imageUtils';
import { getBagGalleryPhotos, BagGalleryItem, handleImageErrorFallback } from '../utils/bagPhotoRegistry';

interface InteractiveBagVisualizerProps {
  photoUrl: string;
  galleryPhotos?: BagGalleryItem[];
  bagTitle: string;
  baseFamilyName?: string;
  colorwayName: string;
  colorHex?: string;
  yarnType?: string;
  handleStyle?: string;
  hasSequins?: boolean;
  hasFringe?: boolean;
  hasLining?: boolean;
  totalPrice: number;
  isCustomBuild?: boolean;
  estimatedDays?: string;
  onImageError?: (e?: any) => void;
}

export function InteractiveBagVisualizer({
  photoUrl,
  galleryPhotos,
  bagTitle,
  baseFamilyName = 'Atelier Model',
  colorwayName,
  colorHex,
  yarnType,
  handleStyle = 'top-handle',
  hasSequins = false,
  hasFringe = false,
  hasLining = true,
  totalPrice,
  isCustomBuild = true,
  estimatedDays = '5–7 business days',
  onImageError
}: InteractiveBagVisualizerProps) {
  const { mode } = useTheme();
  
  // Interactive View Modes: 'front' | 'side' | 'open' | 'interior' | 'macro'
  const [viewAngle, setViewAngle] = useState<'front' | 'side' | 'open' | 'macro'>('front');
  const [isZoomModalOpen, setIsZoomModalOpen] = useState(false);

  // Compute available gallery photos
  const effectiveGallery = React.useMemo(() => {
    if (galleryPhotos && galleryPhotos.length > 0) return galleryPhotos;
    const isTopHandle = handleStyle !== 'no-handle';
    return getBagGalleryPhotos(baseFamilyName || bagTitle, colorwayName, {
      handle: isTopHandle,
      sequins: hasSequins,
      fringe: hasFringe
    });
  }, [galleryPhotos, baseFamilyName, bagTitle, colorwayName, handleStyle, hasSequins, hasFringe]);

  const sidePhoto = effectiveGallery.find(p => p.angle === 'side');
  const openPhoto = effectiveGallery.find(p => p.angle === 'open' || p.angle === 'interior');
  const frontPhoto = effectiveGallery.find(p => p.angle === 'front') || { url: photoUrl };

  // Current displayed image url based on angle
  const activeImageUrl = 
    viewAngle === 'side' && sidePhoto?.url ? sidePhoto.url :
    viewAngle === 'open' && openPhoto?.url ? openPhoto.url :
    (frontPhoto?.url || photoUrl);

  const isRealPhotoForAngle = 
    (viewAngle === 'side' && Boolean(sidePhoto?.url)) ||
    (viewAngle === 'open' && Boolean(openPhoto?.url)) ||
    viewAngle === 'front';

  // 3D Tilt interaction state
  const containerRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const swatch = getYarnColorSwatch(colorwayName);
  const effectiveBg = colorHex || swatch.bg;

  // Determine yarn texture classification
  const isVelvet = yarnType?.toLowerCase().includes('velvet') || yarnType?.toLowerCase().includes('chenille');
  const isMetallic = hasSequins || yarnType?.toLowerCase().includes('sequin') || yarnType?.toLowerCase().includes('shimmer') || yarnType?.toLowerCase().includes('metallic');

  const textureLabel = isVelvet 
    ? 'Plush Velvet Chenille' 
    : isMetallic 
    ? 'Lurex Sparkle & Sequin Blend' 
    : 'Recycled T-Shirt Yarn';

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const rotateX = ((y - centerY) / centerY) * -7;
    const rotateY = ((x - centerX) / centerX) * 7;
    setTilt({ x: rotateX, y: rotateY });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
    setIsHovered(false);
  };

  return (
    <div className="flex flex-col w-full rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-sm overflow-hidden transition-all group">
      
      {/* Visualizer Top Toolbar */}
      <div className="px-4 py-3 bg-stone-50/90 dark:bg-stone-800/80 border-b border-stone-200/80 dark:border-stone-700/80 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setViewAngle('front')}
            className={`px-2.5 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              viewAngle === 'front'
                ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 shadow-2xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-700'
            }`}
          >
            <span>Front View</span>
          </button>

          <button
            type="button"
            onClick={() => setViewAngle('side')}
            className={`px-2.5 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              viewAngle === 'side'
                ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 shadow-2xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-700'
            }`}
          >
            <RotateCw size={12} />
            <span>Side Profile</span>
          </button>

          <button
            type="button"
            onClick={() => setViewAngle('open')}
            className={`px-2.5 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              viewAngle === 'open'
                ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 shadow-2xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-700'
            }`}
          >
            <Layers size={13} />
            <span>Open / Interior</span>
          </button>

          <button
            type="button"
            onClick={() => setViewAngle('macro')}
            className={`px-2.5 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              viewAngle === 'macro'
                ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 shadow-2xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-700'
            }`}
          >
            <Sparkles size={13} className="text-amber-500" />
            <span>Stitch Macro</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsZoomModalOpen(true)}
            title="Full Screen Inspection"
            className="p-1.5 rounded-lg bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700 transition-all cursor-pointer flex items-center gap-1 text-[11px] font-medium"
          >
            <Maximize2 size={14} />
            <span className="hidden sm:inline">Inspect</span>
          </button>
        </div>
      </div>

      {/* Main Interactive Stage Container */}
      <div 
        ref={containerRef}
        onMouseMove={handleMouseMove}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={handleMouseLeave}
        className="relative w-full h-64 sm:h-72 lg:h-64 bg-stone-100 dark:bg-stone-950 flex items-center justify-center overflow-hidden cursor-crosshair select-none"
        style={{ perspective: '1000px' }}
      >
        {/* Dynamic Studio Ambient Lighting & Subtle Grid */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.7),rgba(245,245,244,0.3)_70%)] dark:bg-[radial-gradient(circle_at_50%_40%,rgba(40,40,40,0.8),rgba(15,15,15,0.9)_80%)] pointer-events-none" />

        {/* 3D Bag Rendering Canvas with Dynamic Angle */}
        <div 
          className="relative w-full h-full flex items-center justify-center transition-transform duration-200 ease-out"
          style={{
            transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(${isHovered ? 1.05 : 1})`,
            transformStyle: 'preserve-3d'
          }}
        >
          {viewAngle !== 'macro' && (viewAngle !== 'open' || openPhoto?.url) && (viewAngle !== 'side' || sidePhoto?.url) ? (
            <div className="relative w-full h-full flex items-center justify-center">
              {activeImageUrl ? (
                <img 
                  src={activeImageUrl} 
                  alt={`${bagTitle} - ${viewAngle}`} 
                  className="w-full h-full object-contain object-center scale-[1.12] transition-all duration-300 drop-shadow-xl"
                  referrerPolicy="no-referrer"
                  onError={onImageError || handleImageErrorFallback}
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-stone-400">
                  <Palette size={48} className="animate-pulse mb-2 text-stone-300" />
                  <span className="text-xs font-semibold">Generating Preview...</span>
                </div>
              )}

              {/* Dynamic Color Swatch Filter Overlays if fallback image */}
              {effectiveBg && !swatch.isPattern && viewAngle === 'front' && (
                <>
                  <div 
                    className="absolute inset-0 mix-blend-color opacity-60 pointer-events-none transition-colors duration-500"
                    style={{ backgroundColor: effectiveBg }}
                  />
                  <div 
                    className="absolute inset-0 mix-blend-multiply opacity-20 pointer-events-none transition-colors duration-500"
                    style={{ backgroundColor: effectiveBg }}
                  />
                </>
              )}

              {swatch.isPattern && viewAngle === 'front' && (
                <div 
                  className="absolute inset-0 mix-blend-overlay opacity-90 pointer-events-none transition-colors duration-500 bg-repeat"
                  style={{ backgroundImage: swatch.bg, backgroundSize: '150px' }}
                />
              )}

              {/* Specular lighting simulation for Velvet or Sequins */}
              {isVelvet && (
                <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/15 to-transparent pointer-events-none mix-blend-soft-light" />
              )}
              {isMetallic && (
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(253,224,71,0.25),transparent_70%)] pointer-events-none mix-blend-color-dodge" />
              )}
            </div>
          ) : viewAngle === 'open' && !openPhoto?.url ? (
            /* Fallback Interior Silk Lining Diagram if no photo uploaded */
            <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center">
              <div className="w-48 h-48 rounded-2xl bg-gradient-to-br from-amber-900/40 via-stone-800 to-stone-950 p-4 border border-amber-500/30 shadow-2xl flex flex-col items-center justify-between text-white relative overflow-hidden">
                <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.15)_0%,transparent_50%,rgba(255,255,255,0.1)_100%)] pointer-events-none" />
                <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center border border-amber-400/40 mt-3">
                  <Layers size={20} />
                </div>
                <div className="space-y-1 relative z-10">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                    Interior Lining View
                  </span>
                  <p className="text-xs font-serif text-stone-200">
                    Hand-stitched Champagne Silk/Satin Lining
                  </p>
                  <p className="text-[10px] text-stone-400">
                    Protects inner essentials & reinforces bag shape
                  </p>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-amber-200/90 bg-black/40 px-2.5 py-1 rounded-full border border-amber-500/20">
                  <ShieldCheck size={12} className="text-amber-400" />
                  <span>Smooth & Snag-free Interior</span>
                </div>
              </div>
            </div>
          ) : viewAngle === 'side' && !sidePhoto?.url ? (
            /* Fallback Side Profile Diagram */
            <div className="relative w-full h-full flex flex-col items-center justify-center p-6 text-center">
              <div className="w-48 h-48 rounded-2xl bg-stone-900 p-4 border border-stone-700 shadow-2xl flex flex-col items-center justify-between text-white relative overflow-hidden">
                <div className="w-10 h-10 rounded-full bg-blue-500/20 text-blue-300 flex items-center justify-center border border-blue-400/40 mt-3">
                  <RotateCw size={20} />
                </div>
                <div className="space-y-1 relative z-10">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-blue-300">
                    Side Silhouette
                  </span>
                  <p className="text-xs font-serif text-stone-200">
                    Structured 3.5" Base Gusset
                  </p>
                  <p className="text-[10px] text-stone-400">
                    Engineered to sit upright when set down
                  </p>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-blue-200/90 bg-black/40 px-2.5 py-1 rounded-full border border-blue-500/20">
                  <ShieldCheck size={12} className="text-blue-400" />
                  <span>Reinforced Gusset Stitch</span>
                </div>
              </div>
            </div>
          ) : (
            /* Stitch Macro Zoom View */
            <div className="relative w-full h-full flex items-center justify-center">
              <div 
                className="w-full h-full flex items-center justify-center transition-all duration-300 relative overflow-hidden"
                style={{
                  backgroundColor: effectiveBg || '#e7e5e4',
                  backgroundImage: swatch.isPattern ? swatch.bg : undefined,
                  backgroundSize: '100px'
                }}
              >
                <div className="absolute inset-0 bg-[radial-gradient(#000_1px,transparent_1px)] dark:bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:12px_12px] opacity-25" />
                <div className="bg-stone-900/85 backdrop-blur-md text-white p-4 rounded-2xl border border-white/20 text-center max-w-xs shadow-2xl space-y-1.5 relative z-10">
                  <div className="w-8 h-8 rounded-full bg-emerald-500 text-stone-950 flex items-center justify-center mx-auto font-bold shadow-sm">
                    <Leaf size={16} />
                  </div>
                  <h4 className="text-sm font-bold font-serif text-white">{colorwayName}</h4>
                  <p className="text-[11px] text-emerald-300 font-medium">{textureLabel}</p>
                  <p className="text-[10px] text-stone-300 leading-tight">
                    Continuous single crochet tension using recycled textile yarn for superior durability and silhouette retention.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Live Finish Badge Tag */}
        <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-1.5 z-20">
          <div className="bg-stone-900/85 dark:bg-stone-900/90 backdrop-blur-md text-white text-[10px] font-medium px-2.5 py-1 rounded-full border border-white/20 flex items-center gap-1.5 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{textureLabel}</span>
          </div>

          {hasSequins && (
            <div className="bg-amber-500 text-stone-950 text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs flex items-center gap-1">
              <Sparkles size={10} />
              <span>Sequins</span>
            </div>
          )}
        </div>

        {/* Floating Price Tag in Visualizer */}
        <div className="absolute top-3 right-3 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md px-3 py-1.5 rounded-xl shadow-md border border-stone-200/80 dark:border-stone-700 z-20 flex flex-col items-end">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Total Price</span>
          <span className="text-base font-bold text-stone-900 dark:text-stone-100 leading-none">
            ${totalPrice.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Turnaround Time Estimation Banner */}
      <div className="px-4 py-2.5 bg-amber-500/10 dark:bg-amber-500/15 border-t border-b border-amber-500/20 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
          <Clock size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="font-semibold text-[11px] sm:text-xs">
            {isCustomBuild ? '🧶 Handcrafted to Order:' : '⚡ Ready to Ship:'}
          </span>
          <span className="font-bold text-amber-950 dark:text-amber-100 text-[11px] sm:text-xs">
            {isCustomBuild ? `Turnaround ~${estimatedDays}` : 'Dispatches in 24 Hours'}
          </span>
        </div>

        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 bg-white/80 dark:bg-stone-900/80 px-2 py-0.5 rounded-md border border-emerald-500/30 shrink-0">
          {isCustomBuild ? 'Slow Fashion' : 'In Stock'}
        </span>
      </div>

      {/* Full-Screen Zoom / Inspection Modal */}
      {isZoomModalOpen && (
        <div className="fixed inset-0 bg-stone-950/80 backdrop-blur-md z-50 flex items-center justify-center p-4 sm:p-6 animate-fadeIn">
          <div className="bg-white dark:bg-stone-900 rounded-3xl max-w-2xl w-full p-6 border border-stone-200 dark:border-stone-800 shadow-2xl relative flex flex-col max-h-[90vh] overflow-hidden">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100 dark:border-stone-800">
              <div>
                <h3 className="text-xl font-serif font-bold text-stone-900 dark:text-stone-100">{bagTitle}</h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {colorwayName} • {textureLabel}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsZoomModalOpen(false)}
                className="p-2 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 bg-stone-50 dark:bg-stone-950 rounded-2xl overflow-hidden relative flex items-center justify-center min-h-[320px]">
              {photoUrl ? (
                <img 
                  src={photoUrl} 
                  alt={bagTitle} 
                  className="w-full h-full max-h-[400px] object-contain drop-shadow-2xl"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <Palette size={64} className="text-stone-300" />
              )}

              {effectiveBg && !swatch.isPattern && (
                <>
                  <div 
                    className="absolute inset-0 mix-blend-color opacity-70 pointer-events-none"
                    style={{ backgroundColor: effectiveBg }}
                  />
                  <div 
                    className="absolute inset-0 mix-blend-multiply opacity-25 pointer-events-none"
                    style={{ backgroundColor: effectiveBg }}
                  />
                </>
              )}
            </div>

            <div className="mt-4 pt-3 flex items-center justify-between text-xs text-stone-500 border-t border-stone-100 dark:border-stone-800">
              <span className="flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-500" />
                <span>Handcrafted individually with recycled t-shirt yarn</span>
              </span>
              <button
                type="button"
                onClick={() => setIsZoomModalOpen(false)}
                className="px-4 py-2 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-xl font-bold transition-transform active:scale-95 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

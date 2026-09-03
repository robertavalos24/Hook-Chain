import sys

with open("src/components/BagPhotoGallery.tsx", "r") as f:
    content = f.read()

# Add layout to props interface
if "layout?: 'carousel' | 'collage';" not in content:
    content = content.replace(
        "aspectRatio?: 'square' | 'wide' | 'portrait' | 'auto';",
        "aspectRatio?: 'square' | 'wide' | 'portrait' | 'auto';\n  layout?: 'carousel' | 'collage';"
    )

# Add layout to destructured props
content = content.replace(
    "aspectRatio = 'square',\n  className = '',",
    "aspectRatio = 'square',\n  layout = 'collage',\n  className = '',"
)

# Render badge helper inside component
badge_code = """
  const renderBadge = (photo: BagGalleryItem, showColorway = true) => {
    if (!showAngleBadges) return null;
    return (
      <div className="absolute top-2 left-2 z-20 flex flex-col items-start gap-1 pointer-events-none">
        <span className="bg-white/90 dark:bg-stone-900/90 backdrop-blur-md px-2 py-0.5 rounded-md text-[10px] font-bold shadow-sm border border-black/5 text-stone-800 dark:text-stone-200">
          {getAngleFriendlyLabel(photo.angle, photo.label)}
        </span>
        {showColorway && colorwayName && (
          <span className="bg-black/60 backdrop-blur-md px-2 py-0.5 rounded-md text-[9px] font-medium text-white shadow-sm">
            {colorwayName}
          </span>
        )}
      </div>
    );
  };

  const renderCollageGrid = () => {
    const len = effectivePhotos.length;
    
    if (len === 1) {
      return (
        <div className={`relative w-full rounded-2xl overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs group cursor-zoom-in ${ratioClass}`} onClick={() => { handleSelectIndex(0); showZoomModal && setIsZoomOpen(true); }}>
           <img src={effectivePhotos[0].url} alt={effectivePhotos[0].label} className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.02]" loading="lazy" referrerPolicy="no-referrer" />
           {renderBadge(effectivePhotos[0])}
        </div>
      );
    }
    
    if (len === 2) {
      return (
        <div className={`relative w-full rounded-2xl overflow-hidden bg-stone-200 dark:bg-stone-800 border border-stone-200/90 dark:border-stone-700/80 shadow-2xs grid grid-cols-2 gap-[2px] ${ratioClass}`}>
          {effectivePhotos.slice(0, 2).map((photo, i) => (
            <div key={i} className="relative group cursor-zoom-in overflow-hidden bg-stone-100 dark:bg-stone-900" onClick={() => { handleSelectIndex(i); showZoomModal && setIsZoomOpen(true); }}>
              <img src={photo.url} alt={photo.label} className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105" loading="lazy" referrerPolicy="no-referrer" />
              {renderBadge(photo, i === 0)}
            </div>
          ))}
        </div>
      );
    }
    
    if (len === 3) {
      return (
        <div className={`relative w-full rounded-2xl overflow-hidden bg-stone-200 dark:bg-stone-800 border border-stone-200/90 dark:border-stone-700/80 shadow-2xs grid grid-cols-3 gap-[2px] ${ratioClass}`}>
          <div className="col-span-2 relative group cursor-zoom-in overflow-hidden bg-stone-100 dark:bg-stone-900" onClick={() => { handleSelectIndex(0); showZoomModal && setIsZoomOpen(true); }}>
            <img src={effectivePhotos[0].url} alt={effectivePhotos[0].label} className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.02]" loading="lazy" referrerPolicy="no-referrer" />
            {renderBadge(effectivePhotos[0])}
          </div>
          <div className="col-span-1 grid grid-rows-2 gap-[2px]">
            {effectivePhotos.slice(1, 3).map((photo, i) => (
              <div key={i + 1} className="relative group cursor-zoom-in overflow-hidden bg-stone-100 dark:bg-stone-900" onClick={() => { handleSelectIndex(i + 1); showZoomModal && setIsZoomOpen(true); }}>
                <img src={photo.url} alt={photo.label} className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105" loading="lazy" referrerPolicy="no-referrer" />
              </div>
            ))}
          </div>
        </div>
      );
    }
    
    // 4 or more
    return (
      <div className={`relative w-full rounded-2xl overflow-hidden bg-stone-200 dark:bg-stone-800 border border-stone-200/90 dark:border-stone-700/80 shadow-2xs grid grid-cols-4 grid-rows-2 gap-[2px] ${ratioClass}`}>
        <div className="col-span-2 row-span-2 relative group cursor-zoom-in overflow-hidden bg-stone-100 dark:bg-stone-900" onClick={() => { handleSelectIndex(0); showZoomModal && setIsZoomOpen(true); }}>
          <img src={effectivePhotos[0].url} alt={effectivePhotos[0].label} className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.02]" loading="lazy" referrerPolicy="no-referrer" />
          {renderBadge(effectivePhotos[0])}
        </div>
        <div className="col-span-2 row-span-1 relative group cursor-zoom-in overflow-hidden bg-stone-100 dark:bg-stone-900" onClick={() => { handleSelectIndex(1); showZoomModal && setIsZoomOpen(true); }}>
          <img src={effectivePhotos[1].url} alt={effectivePhotos[1].label} className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105" loading="lazy" referrerPolicy="no-referrer" />
        </div>
        <div className="col-span-1 row-span-1 relative group cursor-zoom-in overflow-hidden bg-stone-100 dark:bg-stone-900" onClick={() => { handleSelectIndex(2); showZoomModal && setIsZoomOpen(true); }}>
          <img src={effectivePhotos[2].url} alt={effectivePhotos[2].label} className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105" loading="lazy" referrerPolicy="no-referrer" />
        </div>
        <div className="col-span-1 row-span-1 relative group cursor-zoom-in overflow-hidden bg-stone-100 dark:bg-stone-900" onClick={() => { handleSelectIndex(3); showZoomModal && setIsZoomOpen(true); }}>
          <img src={effectivePhotos[3].url} alt={effectivePhotos[3].label} className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105" loading="lazy" referrerPolicy="no-referrer" />
          {len > 4 && (
            <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-[2px] flex flex-col items-center justify-center transition-colors group-hover:bg-stone-900/50">
              <span className="text-white font-bold text-lg sm:text-xl drop-shadow-md">+{len - 4}</span>
            </div>
          )}
        </div>
      </div>
    );
  };
"""

# Insert renderBadge and renderCollageGrid before `return (`
idx = content.find("  return (\n    <div className={`flex flex-col w-full select-none ${className}`}>")
if idx == -1:
    print("Could not find return statement")
    sys.exit(1)

content = content[:idx] + badge_code + "\n" + content[idx:]

# Now replace the main return statement
main_return = """  return (
    <div className={`flex flex-col w-full select-none ${className}`}>
      {layout === 'collage' ? (
        renderCollageGrid()
      ) : (
        <>
          {/* Main Image Container */}
          <div className="relative w-full rounded-2xl overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs group">
"""

content = content.replace("""  return (
    <div className={`flex flex-col w-full select-none ${className}`}>
      {/* Main Image Container */}
      <div className="relative w-full rounded-2xl overflow-hidden bg-stone-100 dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs group">""", main_return)

# Now we need to close the ternary around thumbnail strip
idx_thumb = content.find("{/* Thumbnail Strip with Angle Chips */}")
if idx_thumb == -1:
    print("Could not find thumbnail strip")
    sys.exit(1)

content = content[:idx_thumb] + "        </>\n      )}\n\n      " + content[idx_thumb:]

with open("src/components/BagPhotoGallery.tsx", "w") as f:
    f.write(content)

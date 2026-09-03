import re

with open("src/components/BagPhotoGallery.tsx", "r") as f:
    content = f.read()

# 1. Remove all loading="lazy" to ensure instant load
content = content.replace('loading="lazy"', '')

# 2. Hide thumbnail strip if layout is collage
content = content.replace(
    "{showThumbnails && effectivePhotos.length > 1 && (",
    "{layout !== 'collage' && showThumbnails && effectivePhotos.length > 1 && ("
)

# 3. Add hidden image preload block inside the lightbox modal to prevent lag on next/prev
preload_block = """
            {/* Hidden preloader for instant next/prev switching */}
            <div className="hidden">
              {effectivePhotos.map(p => (
                <img key={p.url} src={p.url} referrerPolicy="no-referrer" />
              ))}
            </div>
            
            {/* Modal Image Box */}"""
content = content.replace("{/* Modal Image Box */}", preload_block)

with open("src/components/BagPhotoGallery.tsx", "w") as f:
    f.write(content)

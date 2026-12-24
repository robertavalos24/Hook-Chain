import React, { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { getResponsiveImageProps, optimizeCloudinaryUrl } from '../../utils/cloudinary';
import type { ProductReviewItem } from '../../lib/shopBag';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';

const clampRating = (value: unknown) => Math.min(5, Math.max(1, Number(value) || 5));

const Stars: React.FC<{ value: number; size: number }> = ({ value, size }) => (
  <span className="flex items-center gap-0.5" aria-label={`${value} out of 5 stars`} role="img">
    {[1, 2, 3, 4, 5].map((i) => (
      <Star
        key={i}
        size={size}
        aria-hidden
        className={i <= value ? 'fill-[#7A5D33] text-[#7A5D33]' : 'text-[#1C1814]/20'}
      />
    ))}
  </span>
);

/** Approved buyer reviews: for one bag, or with `namesBags` for several, each saying which. Renders nothing when there are none. */
export default function ProductReviews({ reviews, namesBags = false }: { reviews: ProductReviewItem[]; namesBags?: boolean }) {
  // Tapping a review photo opens it full size
  const [openPhoto, setOpenPhoto] = useState<{ url: string; name: string } | null>(null);
  useBodyScrollLock(Boolean(openPhoto));
  useEffect(() => {
    if (!openPhoto) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenPhoto(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openPhoto]);
  if (reviews.length === 0) return null;
  const average = reviews.reduce((sum, r) => sum + clampRating(r.rating), 0) / reviews.length;

  return (
    <div data-testid="product-reviews-section" className="mt-20 pt-12 border-t border-[#1C1814]/10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#1C1814]/10">
        <h2 className="mx-display text-[32px] sm:text-[40px] text-[#1C1814]">What owners say</h2>
        <div className="flex items-center gap-3">
          <Stars value={Math.round(average)} size={15} />
          <span className="text-[15px] font-medium text-[#1C1814] tabular-nums">{average.toFixed(1)}</span>
          <span className="text-[13px] text-[#6B5D4F]">
            from {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
          </span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        {reviews.map((rev) => {
          const stars = Math.round(clampRating(rev.rating));
          const img = rev.photoUrl ? getResponsiveImageProps(rev.photoUrl, { width: 320, height: 320, sizes: '120px' }) : null;
          return (
            <article
              key={rev.id}
              data-testid={`product-review-card-${rev.id}`}
              className="p-6 bg-[#F5F0E8] border border-[#1C1814]/10 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Stars value={stars} size={14} />
                  <span className="text-[13px] font-medium text-[#1C1814]">{rev.customerFirstName}</span>
                </div>
                {namesBags && rev.bagName && <p className="text-[13px] text-[#6B5D4F]">{rev.bagName}</p>}
                <p className="text-[15px] text-[#4A4037] leading-relaxed">{rev.text}</p>
              </div>
              {rev.photoUrl && img && (
                <button
                  type="button"
                  onClick={() => setOpenPhoto({ url: rev.photoUrl, name: rev.customerFirstName })}
                  className="self-start pt-2 cursor-zoom-in"
                  aria-label={`See ${rev.customerFirstName}'s photo bigger`}
                >
                <picture className="inline-block">
                  {img.webpSrcSet && <source type="image/webp" srcSet={img.webpSrcSet} sizes={img.sizes} />}
                  <img
                    src={img.src}
                    srcSet={img.srcSet}
                    sizes={img.sizes}
                    width={96}
                    height={96}
                    loading="lazy"
                    decoding="async"
                    alt={`Photo from ${rev.customerFirstName}'s review`}
                    className="w-24 h-24 object-cover border border-[#1C1814]/15"
                  />
                </picture>
                </button>
              )}
            </article>
          );
        })}
      </div>
      {openPhoto && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Photo from ${openPhoto.name}'s review`}
          onClick={() => setOpenPhoto(null)}
        >
          <img
            src={optimizeCloudinaryUrl(openPhoto.url, 'f_auto,q_auto,c_limit,w_1600,h_1600')}
            alt={`Photo from ${openPhoto.name}'s review`}
            className="max-w-full max-h-[90vh] object-contain"
          />
          <button type="button" onClick={() => setOpenPhoto(null)} className="absolute top-4 right-4 min-h-[44px] px-4 bg-white/90 text-[#1C1814] text-[13px]">
            Close
          </button>
        </div>
      )}
    </div>
  );
}

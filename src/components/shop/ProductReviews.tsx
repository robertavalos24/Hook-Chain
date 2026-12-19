import React from 'react';
import { Star } from 'lucide-react';
import { getResponsiveImageProps } from '../../utils/cloudinary';
import type { ProductReviewItem } from '../../lib/shopBag';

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

/** Approved buyer reviews for one bag. Renders nothing when there are none. */
export default function ProductReviews({ reviews }: { reviews: ProductReviewItem[] }) {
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
                <p className="text-[15px] text-[#4A4037] leading-relaxed">{rev.text}</p>
              </div>
              {rev.photoUrl && img && (
                <picture className="inline-block pt-2">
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
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

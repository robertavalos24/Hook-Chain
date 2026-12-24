import { photoAtWidth } from '../utils/cloudinary';
import React, { useCallback, useEffect, useState } from 'react';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import LeatherReviewAsk from './LeatherReviewAsk';
import MaterialSwitch from './MaterialSwitch';
import ReviewRequestList from './ReviewRequestList';
import { StudioReviewsManager, type StudioReviewItem } from './StudioReviewsManager';
import { leatherBagName, retouchedPhoto, type LeatherPiece } from '../lib/leatherPieces';
import type { MaterialFilter } from '../lib/saleMaterial';
import { readReply } from '../lib/studioSave';

interface StudioReviewsPageProps {
  orders: any[];
  onOpenOrder: (order: any) => void;
  onOrderUpdated: (order: any) => void;
  readyMadeBags: any[];
  recipes: any[];
  reviews: StudioReviewItem[];
  onReviewsChange: (reviews: StudioReviewItem[]) => void;
  showToast: (message: string, tone?: 'success' | 'error') => void;
}

/** Admin → Reviews: who to ask, and what buyers wrote. One switch shows crochet, leather or both. */
export default function StudioReviewsPage({ orders, onOpenOrder, onOrderUpdated, readyMadeBags, recipes, reviews, onReviewsChange, showToast }: StudioReviewsPageProps) {
  const [material, setMaterial] = useState<MaterialFilter>('all');
  const [pieces, setPieces] = useState<LeatherPiece[]>([]);
  const [piecesFailed, setPiecesFailed] = useState(false);

  const loadPieces = useCallback(async () => {
    const answer = await readReply(fetch('/api/leather-pieces', { headers: getAdminAuthHeaders() }));
    const found = answer.ok && Array.isArray(answer.body?.data);
    setPiecesFailed(!found);
    if (found) setPieces(answer.body.data);
  }, []);
  useEffect(() => {
    void loadPieces();
  }, [loadPieces]);

  // The list of requests has the bags whose order was shipped, picked up or taken home. These are the other sold ones.
  const otherSold = pieces.filter(({ status, review }) => status === 'sold-out' && review && !(review.hasOrder && (review.arrived || review.state !== 'not-asked')));

  return (
    <div className="p-6 sm:p-8 max-w-7xl space-y-6">
      <MaterialSwitch value={material} onChange={setMaterial} testId="reviews-material" label="Show reviews for" />
      <ReviewRequestList orders={orders} material={material} onOpenOrder={onOpenOrder} onOrderUpdated={onOrderUpdated} showToast={showToast} />
      {material !== 'crochet' && piecesFailed && (
        <div role="alert" className="bg-white rounded-2xl border border-stone-200/70 px-6 py-4 flex flex-wrap items-center gap-3 text-xs text-[#8F1D38]">
          <span>The leather bags you marked sold couldn’t be loaded.</span>
          <button type="button" onClick={loadPieces} className="min-h-[44px] underline cursor-pointer">Try again</button>
        </div>
      )}
      {material !== 'crochet' && otherSold.length > 0 && (
        <section aria-labelledby="more-sold-heading" className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden" data-testid="more-sold-leather">
          <div className="p-6 border-b border-stone-100">
            <h3 id="more-sold-heading" className="font-serif font-bold text-xl text-[#1C1917]">More sold leather bags</h3>
            <p className="text-xs text-stone-500 mt-1">Bags you marked sold by hand, and orders that haven’t shipped or been picked up yet.</p>
          </div>
          <ul className="divide-y divide-stone-100">
            {otherSold.map((piece) => (
              <li key={piece.id} className="px-6 py-4 flex flex-wrap items-center gap-x-4 gap-y-2" data-testid={`more-sold-${piece.id}`}>
                <div className="w-16 h-20 rounded-md bg-stone-100 overflow-hidden shrink-0">
                  {piece.photos?.[0] && <img src={photoAtWidth(retouchedPhoto(piece.photos[0]), 400)} alt="" className="w-full h-full object-contain bg-white" />}
                </div>
                <p className="flex-1 min-w-0 text-[15px] font-medium text-stone-900">{leatherBagName(piece)}</p>
                <LeatherReviewAsk piece={piece} onSent={async (order) => {
                    if (order) onOrderUpdated(order);
                    await loadPieces();
                  }} showToast={showToast} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <StudioReviewsManager
        readyMadeBags={readyMadeBags}
        recipes={recipes}
        leatherPieces={pieces}
        material={material}
        initialReviews={reviews}
        onReviewsChange={onReviewsChange}
        showToast={showToast}
      />
    </div>
  );
}

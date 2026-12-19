import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Star,
  Plus,
  Edit3,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Search,
  Image as ImageIcon,
} from 'lucide-react';
import { getAdminAuthHeaders } from './OrderPaymentActions';
import { getBagSlug, slugifyBagName } from '../lib/shopBag';
import { auth, collection, db, onAuthStateChanged, onSnapshot } from '../lib/firebase';
import { normalizeStudioReview, normalizeStudioReviewList } from '../lib/studioReviews';
import { optimizeCloudinaryUrl, validateDirectImageUrl } from '../utils/cloudinary';

export interface StudioReviewItem {
  id: string;
  bagId: string;
  bagSlug: string;
  bagName: string;
  customerFirstName: string;
  rating: number;
  text: string;
  photoUrl?: string;
  approved: boolean;
  createdAt?: string;
  updatedAt?: string;
}

interface StudioReviewsManagerProps {
  readyMadeBags: any[];
  recipes: any[];
  initialReviews?: StudioReviewItem[];
  onReviewsChange?: (reviews: StudioReviewItem[]) => void;
  showToast: (msg: string) => void;
}

export const StudioReviewsManager: React.FC<StudioReviewsManagerProps> = ({
  readyMadeBags,
  recipes,
  initialReviews = [],
  onReviewsChange,
  showToast,
}) => {
  const [reviews, setReviews] = useState<StudioReviewItem[]>(() =>
    normalizeStudioReviewList(initialReviews)
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [bagFilter, setBagFilter] = useState<string>('all');

  // Add / Edit Modal State
  const [isFormModalOpen, setIsFormModalOpen] = useState<boolean>(false);
  const [editingReview, setEditingReview] = useState<StudioReviewItem | null>(null);
  const [selectedBagKey, setSelectedBagKey] = useState<string>('');
  const [bagNameInput, setBagNameInput] = useState<string>('');
  const [bagIdInput, setBagIdInput] = useState<string>('');
  const [bagSlugInput, setBagSlugInput] = useState<string>('');
  const [customerFirstName, setCustomerFirstName] = useState<string>('');
  const [rating, setRating] = useState<number>(5);
  const [text, setText] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [approved, setApproved] = useState<boolean>(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Delete Confirmation Modal State
  const [reviewToDelete, setReviewToDelete] = useState<StudioReviewItem | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  useEffect(() => {
    const incoming = normalizeStudioReviewList(initialReviews);
    if (incoming.length > 0 && reviews.length === 0) {
      setReviews(incoming);
    }
  }, [initialReviews, reviews.length]);

  const applyReviewList = useCallback((raw: unknown) => {
    const incoming = normalizeStudioReviewList(raw);
    setReviews(incoming);
    setIsLoading(false);
    setLoadError(null);
    if (onReviewsChange) onReviewsChange(incoming);
  }, [onReviewsChange]);

  const fetchReviews = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch('/api/reviews', {
        headers: getAdminAuthHeaders(),
        signal: controller.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLoadError(data?.error || `The reviews list was refused (${res.status}).`);
        setIsLoading(false);
        return;
      }
      applyReviewList(data?.reviews ?? data?.data ?? []);
    } catch (err: any) {
      const aborted = err?.name === 'AbortError';
      setLoadError(aborted
        ? 'The reviews list took too long to answer.'
        : 'The reviews list could not be loaded.');
      setIsLoading(false);
      console.warn('Failed to fetch studio reviews:', err);
    } finally {
      window.clearTimeout(timer);
    }
  }, [applyReviewList]);

  useEffect(() => {
    let received = false;
    const deliver = (raw: unknown) => {
      received = true;
      applyReviewList(raw);
    };
    fetchReviews().then(() => {
      received = true;
    });
    let unsubSnap: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (unsubSnap) {
        unsubSnap();
        unsubSnap = null;
      }
      if (!user || !db) return;
      unsubSnap = onSnapshot(
        collection(db, 'reviews'),
        (snap) => {
          deliver(snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() })));
        },
        (err) => {
          console.warn('Reviews listener notice:', err);
          if (received) return;
          setIsLoading(false);
          setLoadError('The reviews list could not be read from the studio desk.');
        }
      );
    });
    return () => {
      unsubAuth();
      if (unsubSnap) unsubSnap();
    };
  }, [fetchReviews, applyReviewList]);

  // Build selectable bag catalog options from ready-made bags + master silhouettes
  const selectableBags = useMemo(() => {
    const map = new Map<string, { key: string; bagId: string; bagName: string; bagSlug: string; group: string }>();

    (readyMadeBags || []).forEach((b) => {
      if (!b || !b.name) return;
      const cleanName = String(b.name).replace(/^The\s+/i, '').trim();
      const slug = b.slug ? String(b.slug).trim() : getBagSlug(b);
      const id = String(b.id || slug);
      const key = `rm:${id}`;
      map.set(key, {
        key,
        bagId: id,
        bagName: cleanName,
        bagSlug: slug,
        group: 'Ready-Made Boutique Bags',
      });
    });

    (recipes || []).forEach((r) => {
      if (!r || !r.name) return;
      const cleanName = String(r.name).replace(/^The\s+/i, '').trim();
      const slug = getBagSlug(r);
      const id = String(r.id || slug);
      // Avoid duplicating if a ready-made bag with the exact same slug is already listed
      const existingBySlug = Array.from(map.values()).find((item) => item.bagSlug === slug);
      if (!existingBySlug) {
        const key = `rec:${id}`;
        map.set(key, {
          key,
          bagId: id,
          bagName: cleanName,
          bagSlug: slug,
          group: 'Studio Silhouettes',
        });
      }
    });

    // Ensure foundational silhouettes are always selectable
    const defaults = ['Sam Clutch', 'Chelsea', 'Ella B'];
    defaults.forEach((dName) => {
      const slug = slugifyBagName(dName);
      const existingBySlug = Array.from(map.values()).find((item) => item.bagSlug === slug);
      if (!existingBySlug) {
        const key = `def:${slug}`;
        map.set(key, {
          key,
          bagId: slug,
          bagName: dName,
          bagSlug: slug,
          group: 'Studio Silhouettes',
        });
      }
    });

    return Array.from(map.values());
  }, [readyMadeBags, recipes]);

  const handleOpenAddModal = () => {
    setEditingReview(null);
    const firstBag = selectableBags[0];
    setSelectedBagKey(firstBag ? firstBag.key : 'custom');
    setBagIdInput(firstBag ? firstBag.bagId : '');
    setBagNameInput(firstBag ? firstBag.bagName : '');
    setBagSlugInput(firstBag ? firstBag.bagSlug : '');
    setCustomerFirstName('');
    setRating(5);
    setText('');
    setPhotoUrl('');
    setApproved(true);
    setFormError(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (rev: StudioReviewItem) => {
    setEditingReview(rev);
    const matched = selectableBags.find(
      (b) =>
        b.bagId === rev.bagId ||
        b.bagSlug === rev.bagSlug ||
        b.bagName.toLowerCase() === (rev.bagName || '').toLowerCase()
    );
    setSelectedBagKey(matched ? matched.key : 'custom');
    setBagIdInput(rev.bagId || '');
    setBagNameInput(rev.bagName || '');
    setBagSlugInput(rev.bagSlug || slugifyBagName(rev.bagName || ''));
    setCustomerFirstName(rev.customerFirstName || '');
    setRating(Number(rev.rating) || 5);
    setText(rev.text || '');
    setPhotoUrl(rev.photoUrl || '');
    setApproved(rev.approved !== false);
    setFormError(null);
    setIsFormModalOpen(true);
  };

  const handleSelectBagChange = (key: string) => {
    setSelectedBagKey(key);
    if (key === 'custom') {
      return;
    }
    const found = selectableBags.find((b) => b.key === key);
    if (found) {
      setBagIdInput(found.bagId);
      setBagNameInput(found.bagName);
      setBagSlugInput(found.bagSlug);
    }
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanFirstName = customerFirstName.trim();
    const cleanText = text.trim();
    const cleanBagName = bagNameInput.trim();
    const cleanSlug = (bagSlugInput.trim() || slugifyBagName(cleanBagName)).toLowerCase();
    const cleanBagId = bagIdInput.trim() || cleanSlug;
    const cleanPhoto = photoUrl.trim();

    if (!cleanBagName || !cleanSlug) {
      setFormError('Please select or enter a bag for this review.');
      return;
    }
    if (!cleanFirstName) {
      setFormError('Customer first name is required.');
      return;
    }
    if (!cleanText) {
      setFormError('Review text is required.');
      return;
    }
    if (cleanPhoto) {
      const urlCheck = validateDirectImageUrl(cleanPhoto);
      if (!urlCheck.isValid) {
        setFormError(urlCheck.errorMessage || 'Please provide a valid direct https:// photo URL.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload = {
        bagId: cleanBagId,
        bagName: cleanBagName,
        bagSlug: cleanSlug,
        customerFirstName: cleanFirstName,
        rating: Math.min(5, Math.max(1, Math.round(Number(rating) || 5))),
        text: cleanText,
        photoUrl: cleanPhoto,
        approved,
      };

      const url = editingReview
        ? `/api/reviews/${encodeURIComponent(editingReview.id)}`
        : '/api/reviews';
      const method = editingReview ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: getAdminAuthHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Failed to save review (${res.status})`);
      }

      const savedReview: StudioReviewItem = data.review;
      const nextReviews = editingReview
        ? reviews.map((r) => (r.id === savedReview.id ? savedReview : r))
        : [savedReview, ...reviews];
      setReviews(nextReviews);
      if (onReviewsChange) onReviewsChange(nextReviews);

      setIsFormModalOpen(false);
      setEditingReview(null);
      showToast(editingReview ? 'Review updated' : 'Review added to bag page');
    } catch (err: any) {
      setFormError(err?.message || 'Unable to save review.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickApprove = async (rev: StudioReviewItem) => {
    try {
      const res = await fetch(`/api/reviews/${encodeURIComponent(rev.id)}`, {
        method: 'PUT',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({ approved: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || `Failed to approve (${res.status})`);
      const saved: StudioReviewItem = { ...rev, ...(data.review || {}), approved: true };
      const next = reviews.map((r) => (r.id === rev.id ? saved : r));
      setReviews(next);
      if (onReviewsChange) onReviewsChange(next);
      showToast('Review approved and shown on the bag page');
    } catch (err: any) {
      showToast(err?.message || 'Unable to approve review.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!reviewToDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/reviews/${encodeURIComponent(reviewToDelete.id)}`, {
        method: 'DELETE',
        headers: getAdminAuthHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Failed to delete review (${res.status})`);
      }
      const nextReviews = reviews.filter((r) => r.id !== reviewToDelete.id);
      setReviews(nextReviews);
      if (onReviewsChange) onReviewsChange(nextReviews);
      setReviewToDelete(null);
      showToast('Review deleted');
    } catch (err: any) {
      showToast(`Error: ${err?.message || 'Could not delete review'}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredReviews = useMemo(() => {
    return normalizeStudioReviewList(reviews).filter((r) => {
      if (bagFilter !== 'all' && r.bagSlug !== bagFilter && r.bagId !== bagFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const hay = `${r.customerFirstName || ''} ${r.bagName || ''} ${r.text || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reviews, bagFilter, searchQuery]);

  const uniqueBagFilters = useMemo(() => {
    const map = new Map<string, string>();
    normalizeStudioReviewList(reviews).forEach((r) => {
      if (r.bagSlug && r.bagName) {
        map.set(r.bagSlug, r.bagName);
      }
    });
    return Array.from(map.entries());
  }, [reviews]);

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-stone-200/70 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-serif font-bold text-xl text-[#1C1917]">
              Product Reviews
            </h3>
            <p className="text-xs text-stone-500 mt-1">
              Curate verified patron reviews displayed on individual <span className="font-mono">/boutique/&lt;slug&gt;</span> product pages and included in Google Product structured data.
            </p>
          </div>
          <button
            type="button"
            data-testid="add-review-btn"
            onClick={handleOpenAddModal}
            className="px-4 py-2.5 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-xl text-xs font-mono uppercase tracking-wider flex items-center gap-2 self-start sm:self-auto transition-colors cursor-pointer"
          >
            <Plus size={15} />
            <span>Add Review</span>
          </button>
        </div>

        {/* Search & Bag Filter Bar */}
        <div className="mt-5 pt-5 border-t border-stone-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by patron name, bag name, or review text..."
              className="w-full pl-9 pr-3 py-2 bg-[#FAF8F5] border border-stone-200/80 rounded-xl text-xs text-[#1C1917] focus:outline-none focus:border-[#7A5D33]"
            />
          </div>
          <select
            value={bagFilter}
            onChange={(e) => setBagFilter(e.target.value)}
            className="px-3.5 py-2 bg-[#FAF8F5] border border-stone-200/80 rounded-xl text-xs font-medium text-[#1C1917] focus:outline-none focus:border-[#7A5D33]"
          >
            <option value="all">All Bags ({reviews.length})</option>
            {uniqueBagFilters.map(([slug, name]) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={fetchReviews}
            title="Refresh reviews"
            className="px-3 py-2 rounded-xl border border-stone-200/80 bg-white hover:bg-stone-50 text-stone-600 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
            <span className="sm:hidden">Refresh</span>
          </button>
        </div>
      </div>

      {/* Reviews List */}
      <div className="bg-white rounded-2xl border border-stone-200/70 overflow-hidden">
        {isLoading && reviews.length === 0 ? (
          <div className="py-16 text-center text-xs text-stone-500">
            Loading reviews...
          </div>
        ) : loadError && reviews.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-[#FAF8F5] border border-stone-200/70 flex items-center justify-center mx-auto text-rose-700">
              <AlertCircle size={18} />
            </div>
            <div className="font-serif text-base text-[#1C1917]">Reviews didn’t load</div>
            <p className="text-xs text-stone-500 max-w-md mx-auto">{loadError}</p>
            <button
              type="button"
              onClick={fetchReviews}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1C1917] text-white text-xs font-mono uppercase tracking-wider min-h-[44px]"
            >
              <RefreshCw size={13} />
              <span>Try again</span>
            </button>
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-[#FAF8F5] border border-stone-200/70 flex items-center justify-center mx-auto text-amber-600">
              <Star size={18} />
            </div>
            <div className="font-serif text-base text-[#1C1917]">
              {reviews.length === 0
                ? 'No product reviews added yet'
                : 'No reviews match your current filter'}
            </div>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Add a patron review and assign it to any bag. Bags without reviews automatically hide the reviews section on their public page.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {filteredReviews.map((rev) => {
              const slug = rev.bagSlug || slugifyBagName(rev.bagName || '');
              const photo = typeof rev.photoUrl === 'string' ? rev.photoUrl : '';
              return (
                <div
                  key={rev.id}
                  data-testid={`admin-review-row-${rev.id}`}
                  className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-[#FAF8F5]/50 transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    {photo && (
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#F5F2EC] border border-stone-200/80 shrink-0">
                        <img
                          src={optimizeCloudinaryUrl(photo, 'f_auto,q_auto,w_200')}
                          alt={`Review by ${rev.customerFirstName}`}
                          width={64}
                          height={64}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-serif font-bold text-base text-[#1C1917]">
                          {rev.customerFirstName}
                        </span>
                        <div className="flex items-center gap-0.5 text-amber-500" aria-label={`${rev.rating} out of 5 stars`}>
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              size={13}
                              className={
                                idx < Number(rev.rating || 5)
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'text-stone-300'
                              }
                            />
                          ))}
                        </div>
                        <a
                          href={`/boutique/${slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-stone-100 hover:bg-teal-50 text-stone-700 hover:text-[#7A5D33] border border-stone-200/80 transition-colors"
                        >
                          <span>{rev.bagName}</span>
                          <ExternalLink size={10} />
                        </a>
                        {rev.approved ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 size={10} />
                            <span>Published</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-stone-100 text-stone-600 border border-stone-200">
                            <span>Waiting for approval</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-stone-700 leading-relaxed break-words">
                        &ldquo;{rev.text}&rdquo;
                      </p>
                      {rev.createdAt && (
                        <div className="text-[11px] font-mono text-stone-400">
                          Added {String(rev.createdAt).slice(0, 10)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                    {!rev.approved && (
                      <button
                        type="button"
                        data-testid={`approve-review-btn-${rev.id}`}
                        onClick={() => handleQuickApprove(rev)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-medium text-emerald-800 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 size={13} />
                        <span>Approve</span>
                      </button>
                    )}
                    <button
                      type="button"
                      data-testid={`edit-review-btn-${rev.id}`}
                      onClick={() => handleOpenEditModal(rev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200/90 bg-white hover:bg-stone-50 text-xs font-medium text-stone-700 transition-colors cursor-pointer"
                    >
                      <Edit3 size={13} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`delete-review-btn-${rev.id}`}
                      onClick={() => setReviewToDelete(rev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200/90 bg-white hover:bg-rose-50 hover:border-rose-200 text-xs font-medium text-rose-700 transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Review Modal */}
      {isFormModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsFormModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn font-sans max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2 text-[#1C1917]">
                <Star size={18} className="text-amber-500 fill-amber-400" />
                <h3 className="font-serif font-bold text-lg">
                  {editingReview ? 'Edit Review' : 'Add Product Review'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="text-stone-400 hover:text-stone-600 p-1 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveReview} className="pt-4 space-y-4 text-xs">
              {/* Assign to Bag */}
              <div>
                <label className="block text-stone-800 font-semibold mb-1">
                  Assign to Bag *
                </label>
                <select
                  value={selectedBagKey}
                  onChange={(e) => handleSelectBagChange(e.target.value)}
                  data-testid="review-bag-select"
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-stone-200 rounded-xl font-medium text-[#1C1917] focus:outline-none focus:border-[#7A5D33]"
                >
                  {selectableBags.map((b) => (
                    <option key={b.key} value={b.key}>
                      {b.bagName} (/boutique/{b.bagSlug})
                    </option>
                  ))}
                  <option value="custom">Custom / Other Bag Name...</option>
                </select>
              </div>

              {selectedBagKey === 'custom' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-stone-200">
                  <div>
                    <label className="block text-stone-700 font-semibold mb-1">
                      Bag Name *
                    </label>
                    <input
                      type="text"
                      value={bagNameInput}
                      onChange={(e) => {
                        setBagNameInput(e.target.value);
                        setBagSlugInput(slugifyBagName(e.target.value));
                      }}
                      placeholder="e.g. Sam Clutch"
                      className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-[#1C1917]"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-700 font-semibold mb-1">
                      URL Slug
                    </label>
                    <input
                      type="text"
                      value={bagSlugInput}
                      onChange={(e) => setBagSlugInput(e.target.value)}
                      placeholder="e.g. sam-clutch"
                      className="w-full px-3 py-1.5 bg-white border border-stone-200 rounded-lg font-mono text-[#1C1917]"
                    />
                  </div>
                </div>
              )}

              {/* Customer First Name & Star Rating */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-800 font-semibold mb-1">
                    Customer First Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerFirstName}
                    onChange={(e) => setCustomerFirstName(e.target.value)}
                    placeholder="e.g. Elena"
                    data-testid="review-customer-name-input"
                    className="w-full px-3 py-2 bg-[#FAF8F5] border border-stone-200 rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>

                <div>
                  <label className="block text-stone-800 font-semibold mb-1">
                    Star Rating *
                  </label>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#FAF8F5] border border-stone-200 rounded-xl">
                    {[1, 2, 3, 4, 5].map((starVal) => (
                      <button
                        key={starVal}
                        type="button"
                        onClick={() => setRating(starVal)}
                        data-testid={`review-star-${starVal}`}
                        className="p-1 rounded hover:bg-stone-200/60 transition-colors cursor-pointer"
                        title={`${starVal} star${starVal === 1 ? '' : 's'}`}
                      >
                        <Star
                          size={18}
                          className={
                            starVal <= rating
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-stone-300'
                          }
                        />
                      </button>
                    ))}
                    <span className="ml-auto font-mono font-bold text-stone-700">
                      {rating}/5
                    </span>
                  </div>
                </div>
              </div>

              {/* Short Review Text */}
              <div>
                <label className="block text-stone-800 font-semibold mb-1">
                  Review Text *
                </label>
                <textarea
                  rows={3}
                  required
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Short customer review describing the craftsmanship, structure, or color..."
                  data-testid="review-text-input"
                  className="w-full px-3 py-2 bg-[#FAF8F5] border border-stone-200 rounded-xl text-[#1C1917] focus:outline-none focus:border-[#7A5D33]"
                />
              </div>

              {/* Optional Photo URL */}
              <div>
                <label className="block text-stone-800 font-semibold mb-1">
                  Optional Photo URL (Direct HTTPS / Cloudinary Link)
                </label>
                <div className="relative">
                  <ImageIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="url"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="https://res.cloudinary.com/..."
                    data-testid="review-photo-input"
                    className="w-full pl-9 pr-3 py-2 bg-[#FAF8F5] border border-stone-200 rounded-xl font-mono text-[#1C1917] focus:outline-none focus:border-[#7A5D33]"
                  />
                </div>
              </div>

              {/* Published Toggle */}
              <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={approved}
                  onChange={(e) => setApproved(e.target.checked)}
                  className="w-4 h-4 accent-[#7A5D33] rounded"
                />
                <span className="text-stone-700 font-medium">
                  Approved &amp; visible on <span className="font-mono">/boutique/{bagSlugInput || 'slug'}</span>
                </span>
              </label>

              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {formError}
                </div>
              )}

              <div className="pt-3 border-t border-stone-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  data-testid="save-review-btn"
                  className="px-5 py-2 bg-[#1C1917] hover:bg-[#7A5D33] text-white rounded-xl font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting
                    ? 'Saving...'
                    : editingReview
                    ? 'Save Changes'
                    : 'Add Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Review Confirmation Modal */}
      {reviewToDelete && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReviewToDelete(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-fadeIn font-sans"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertCircle size={20} />
                <h3 className="font-serif font-bold text-lg text-[#1C1917]">
                  Delete Review
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReviewToDelete(null)}
                className="text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="py-4 space-y-2 text-xs text-stone-600">
              <p className="font-medium text-sm text-[#1C1917]">
                Delete this review permanently? This can&apos;t be undone.
              </p>
              <p>
                Review by <strong>{reviewToDelete.customerFirstName}</strong> for{' '}
                <strong>{reviewToDelete.bagName}</strong>.
              </p>
            </div>

            <div className="pt-3 border-t border-stone-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setReviewToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2 border border-stone-200 rounded-xl text-stone-600 font-medium hover:bg-stone-50 transition-colors cursor-pointer text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="confirm-delete-review-btn"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="px-5 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl font-medium transition-colors cursor-pointer text-xs"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

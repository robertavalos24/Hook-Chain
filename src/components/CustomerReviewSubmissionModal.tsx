import React, { useState, useRef } from 'react';
import { 
  Star, 
  Upload, 
  Sparkles, 
  Camera, 
  Check, 
  X, 
  Heart, 
  ShieldCheck, 
  AlertCircle,
  Image as ImageIcon
} from 'lucide-react';
import { useAppContext } from '../store';
import { useTheme } from '../context/ThemeContext';

interface CustomerReviewSubmissionModalProps {
  orderId: string;
  customerName?: string;
  bagName?: string;
  yarnColor?: string;
  isOpen: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
}

export function CustomerReviewSubmissionModal({
  orderId,
  customerName = 'Valued Patron',
  bagName = 'Handcrafted Bag',
  yarnColor = '',
  isOpen,
  onClose,
  onSubmitted
}: CustomerReviewSubmissionModalProps) {
  const { addSocialPost } = useAppContext();
  const { mode } = useTheme();

  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [socialHandle, setSocialHandle] = useState('');
  const [authorName, setAuthorName] = useState(customerName);
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, WebP).');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg('Image size is too large (max 8MB).');
      return;
    }

    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === 'string') {
        setPhotoDataUrl(event.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewText.trim()) {
      setErrorMsg('Please write a short review or styling comment.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const cleanHandle = socialHandle.trim()
        ? (socialHandle.startsWith('@') ? socialHandle.trim() : `@${socialHandle.trim()}`)
        : (authorName ? `@${authorName.toLowerCase().replace(/\s+/g, '')}` : '@patron');

      // Add to socialPosts store & Firebase
      addSocialPost({
        platform: 'customer_review',
        caption: reviewText.trim(),
        handle: cleanHandle,
        imageUrl: photoDataUrl || 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800&auto=format&fit=crop&q=80',
        postUrl: window.location.href,
        bagName: bagName,
        yarnColor: yarnColor,
        likesCount: 1,
        rating: rating,
        verifiedCustomer: true,
        customerName: authorName.trim() || customerName,
        reviewDate: new Date().toISOString(),
        orderId: orderId,
        tags: ['#HookAndChain', '#SlowFashion', '#CrochetBags', '#HandmadeLuxury']
      });

      setIsSuccess(true);
      if (onSubmitted) onSubmitted();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to submit review. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto animate-fadeIn">
      <div className={`w-full max-w-lg rounded-3xl p-6 sm:p-8 border shadow-2xl relative transition-all my-8 ${
        mode === 'dark'
          ? 'bg-stone-900 border-stone-800 text-stone-100'
          : 'bg-white border-stone-200/90 text-stone-900'
      }`}>
        
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 transition-colors cursor-pointer"
        >
          <X size={20} />
        </button>

        {isSuccess ? (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center mx-auto shadow-sm animate-bounce">
              <Check size={32} />
            </div>

            <h3 className="text-2xl font-serif font-bold">Thank You for Sharing!</h3>
            <p className="text-sm text-stone-500 dark:text-stone-400 max-w-sm mx-auto leading-relaxed">
              Your review and bag photo have been submitted! Your photo is now featured in our <strong>Community Lookbook & Social Gallery</strong>.
            </p>

            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-200 text-xs flex items-center gap-2 max-w-xs mx-auto">
              <Sparkles size={16} className="text-amber-500 shrink-0" />
              <span>We love seeing slow-fashion pieces in the wild! 🧶✨</span>
            </div>

            <div className="pt-4">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3.5 bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 text-white dark:text-stone-900 rounded-xl font-bold text-sm shadow-md transition-all cursor-pointer"
              >
                Back to Order Tracker
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Header */}
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold uppercase tracking-wider mb-2">
                <Sparkles size={13} className="text-amber-600" />
                Community Spotlight
              </div>
              <h3 className="text-2xl font-serif font-bold tracking-tight">
                Share Your Bag in the Wild
              </h3>
              <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
                Show off how you style your <strong>{bagName}</strong> {yarnColor ? `in ${yarnColor}` : ''}.
              </p>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs flex items-start gap-2">
                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* 5-Star Rating */}
            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700 text-center space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                Your Rating
              </label>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => {
                  const isFilled = (hoverRating || rating) >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(star)}
                      className="p-1 text-amber-400 hover:scale-125 transition-transform cursor-pointer"
                    >
                      <Star
                        size={28}
                        className={isFilled ? 'fill-amber-400 text-amber-400' : 'text-stone-300 dark:text-stone-600'}
                      />
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                {rating === 5 ? '⭐⭐⭐⭐⭐ Exceptional Artisanship' : rating === 4 ? '⭐⭐⭐⭐ Great Quality' : `${rating} Stars`}
              </span>
            </div>

            {/* Photo Upload Area */}
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                Upload Bag Photo (Styled / In the Wild)
              </label>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handlePhotoUpload}
                accept="image/*"
                className="hidden"
              />

              {photoDataUrl ? (
                <div className="relative rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-700 aspect-video group">
                  <img
                    src={photoDataUrl}
                    alt="Uploaded bag"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-white text-stone-900 text-xs font-bold shadow-md cursor-pointer"
                    >
                      Change Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoDataUrl('')}
                      className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold shadow-md cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-stone-300 dark:border-stone-700 rounded-2xl p-6 text-center hover:border-amber-500 hover:bg-stone-50 dark:hover:bg-stone-800/50 transition-all cursor-pointer space-y-2"
                >
                  <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto border border-amber-500/20">
                    <Camera size={24} />
                  </div>
                  <div className="text-xs font-bold text-stone-800 dark:text-stone-200">
                    Click or Drag & Drop to Upload Photo
                  </div>
                  <p className="text-[11px] text-stone-400">
                    JPG, PNG, or WebP up to 8MB
                  </p>
                </div>
              )}
            </div>

            {/* Review Text */}
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                Your Review & Styling Tips *
              </label>
              <textarea
                required
                rows={3}
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="How does your bag feel? What outfits do you style it with?"
                className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 rounded-xl p-3 text-xs sm:text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {/* Name and Handle Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="e.g. Jane D."
                  className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2.5 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1">
                  Social Handle (Optional)
                </label>
                <input
                  type="text"
                  value={socialHandle}
                  onChange={(e) => setSocialHandle(e.target.value)}
                  placeholder="@your_instagram"
                  className="w-full bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700 rounded-xl px-3 py-2.5 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            {/* Verified Patron Badge Notice */}
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
              <ShieldCheck size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Includes <strong>Verified Atelier Patron</strong> badge with Order #{orderId.slice(-6).toUpperCase()}</span>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 rounded-xl font-bold text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-3 bg-stone-900 dark:bg-stone-100 hover:bg-stone-800 text-white dark:text-stone-900 rounded-xl font-bold text-xs shadow-md transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                {isSubmitting ? (
                  <span>Submitting...</span>
                ) : (
                  <>
                    <Sparkles size={14} className="text-amber-400 dark:text-amber-600" />
                    <span>Submit & Post to Gallery</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

      </div>
    </div>
  );
}

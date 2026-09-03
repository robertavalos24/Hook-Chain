import React, { useState, useEffect, useRef } from 'react';
import { useAppContext } from '../store';
import { SocialFeedPost } from '../types';

const WidgetEmbed = ({ html }: { html: string }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.innerHTML = '';
      try {
        const fragment = document.createRange().createContextualFragment(html);
        ref.current.appendChild(fragment);
      } catch (err) {
        console.error('Failed to parse widget HTML', err);
      }
    }
  }, [html]);
  return <div ref={ref} className="w-full social-widget-container" />;
};

import { 
  Instagram, 
  ExternalLink, 
  Heart, 
  Play, 
  Sparkles, 
  ShoppingBag, 
  Share2, 
  Check, 
  ArrowUpRight, 
  X,
  MessageCircle,
  Video,
  Star,
  ShieldCheck,
  Camera
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface SocialFeedGalleryProps {
  onCustomizeBag?: (recipeNameOrId?: string, yarnColor?: string) => void;
  onOpenVipModal?: () => void;
}

export function SocialFeedGallery({ onCustomizeBag, onOpenVipModal }: SocialFeedGalleryProps) {
  const { socialPosts, socialBrandConfig } = useAppContext();
  const { mode } = useTheme();

  const [activePlatformFilter, setActivePlatformFilter] = useState<'all' | 'instagram' | 'tiktok' | 'customer_review'>('all');
  const [selectedPost, setSelectedPost] = useState<SocialFeedPost | null>(null);
  const [copiedPostId, setCopiedPostId] = useState<string | null>(null);

  const customerReviewsCount = socialPosts.filter(p => p.platform === 'customer_review').length;

  const filteredPosts = socialPosts.filter(post => {
    if (activePlatformFilter === 'all') return true;
    return post.platform === activePlatformFilter;
  });

  const handleShare = (post: SocialFeedPost, e: React.MouseEvent) => {
    e.stopPropagation();
    const shareUrl = post.postUrl || window.location.href;
    navigator.clipboard?.writeText(shareUrl);
    setCopiedPostId(post.id);
    setTimeout(() => setCopiedPostId(null), 2000);
  };

  return (
    <div className="space-y-8">
      {/* Brand Social Banner & Connect Bar */}
      <div className={`p-6 sm:p-8 rounded-3xl border shadow-sm transition-all ${
        mode === 'dark' 
          ? 'bg-stone-900/90 border-stone-800 text-stone-100' 
          : 'bg-white border-stone-200/90 text-stone-900'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/20 text-pink-700 dark:text-pink-300 text-xs font-bold uppercase tracking-wider">
                <Instagram size={13} className="text-pink-600" />
                Community & Lookbook
              </span>
              <span className="text-xs text-stone-400 font-mono">
                {socialBrandConfig.brandHashtag}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-serif font-bold tracking-tight">
              Studio Reels & Community Styling
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 max-w-xl leading-relaxed">
              Step inside our crochet atelier. Watch unboxings, slow-fashion making reels, and see how our patrons style their bespoke bags around the world.
            </p>
          </div>

          {/* Social Links & Follow Buttons */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={socialBrandConfig.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 text-white font-bold text-xs shadow-sm hover:opacity-95 transition-all hover:scale-105"
            >
              <Instagram size={16} />
              <span>Follow {socialBrandConfig.instagramHandle}</span>
              <ArrowUpRight size={14} />
            </a>

            <a
              href={socialBrandConfig.tiktokUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 text-white font-bold text-xs shadow-sm hover:bg-stone-800 transition-all hover:scale-105 border border-stone-700"
            >
              <Video size={16} className="text-cyan-400" />
              <span>TikTok {socialBrandConfig.tiktokHandle}</span>
              <ArrowUpRight size={14} />
            </a>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-6 mt-6 border-t border-stone-100 dark:border-stone-800">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-400 mr-2">
            Filter Feeds:
          </span>

          <button
            type="button"
            onClick={() => setActivePlatformFilter('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activePlatformFilter === 'all'
                ? 'bg-stone-900 text-white shadow-xs'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
            }`}
          >
            All Feeds ({socialPosts.length})
          </button>

          <button
            type="button"
            onClick={() => setActivePlatformFilter('customer_review')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activePlatformFilter === 'customer_review'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
            }`}
          >
            <Star size={13} className="fill-current text-amber-300" />
            <span>Patron Reviews ({customerReviewsCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setActivePlatformFilter('instagram')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activePlatformFilter === 'instagram'
                ? 'bg-pink-600 text-white shadow-xs'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
            }`}
          >
            <Instagram size={13} />
            Instagram Feed
          </button>

          <button
            type="button"
            onClick={() => setActivePlatformFilter('tiktok')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activePlatformFilter === 'tiktok'
                ? 'bg-stone-950 text-cyan-300 border border-cyan-500/30 shadow-xs'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
            }`}
          >
            <Video size={13} className="text-cyan-400" />
            TikTok Reels
          </button>
        </div>
      </div>

      {/* Live Instagram Embed Widget */}
      {(socialBrandConfig.instagramWidgetCode || socialBrandConfig.fallbackInstagramWidgetCode) && (activePlatformFilter === 'all' || activePlatformFilter === 'instagram') && (
        <div className="mb-10 w-full overflow-hidden rounded-3xl border border-stone-200 dark:border-stone-800 shadow-sm bg-white dark:bg-stone-900">
          {socialBrandConfig.activeWidget === 'fallback' && socialBrandConfig.fallbackInstagramWidgetCode ? (
            <WidgetEmbed html={socialBrandConfig.fallbackInstagramWidgetCode} />
          ) : (
            <WidgetEmbed html={socialBrandConfig.instagramWidgetCode || socialBrandConfig.fallbackInstagramWidgetCode || ''} />
          )}
        </div>
      )}

      {/* Native Custom Instagram Post Embeds (Option 2) */}
      {socialBrandConfig.customInstagramLinks && socialBrandConfig.customInstagramLinks.length > 0 && (activePlatformFilter === 'all' || activePlatformFilter === 'instagram') && (
        <div className="mb-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {socialBrandConfig.customInstagramLinks.map((link, idx) => {
            // Convert standard link to embed link safely
            const embedUrl = link.endsWith('/') ? `${link}embed` : `${link}/embed`;
            return (
              <div key={idx} className="w-full bg-white dark:bg-stone-900 rounded-3xl overflow-hidden shadow-sm border border-stone-200 dark:border-stone-800 flex items-center justify-center min-h-[400px]">
                <iframe
                  src={embedUrl}
                  width="100%"
                  height="480"
                  frameBorder="0"
                  scrolling="no"
                  allowTransparency={true}
                  className="w-full h-full max-w-sm mx-auto"
                ></iframe>
              </div>
            );
          })}
        </div>
      )}

      {/* Grid of Social Reels & Posts */}
      {filteredPosts.length === 0 ? (
        <div className={`text-center py-16 px-6 rounded-3xl border ${
          mode === 'dark' ? 'bg-stone-900/60 border-stone-800 text-stone-300' : 'bg-stone-50 border-stone-200 text-stone-600'
        }`}>
          <div className="w-14 h-14 rounded-2xl bg-stone-200 dark:bg-stone-800 flex items-center justify-center mx-auto mb-4 text-stone-500">
            <Sparkles size={28} />
          </div>
          <h3 className="text-lg font-serif font-bold text-stone-800 dark:text-stone-100">
            {activePlatformFilter === 'customer_review' ? 'No Patron Reviews Yet' : 'No Lookbook Posts Yet'}
          </h3>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1 max-w-sm mx-auto">
            {activePlatformFilter === 'customer_review' 
              ? 'Be the first to share a photo of your bag in the wild from your completed order page!' 
              : 'Connect your social channels above or publish your studio photos in the Atelier manager.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPosts.map(post => {
            return (
              <div
                key={post.id}
                onClick={() => setSelectedPost(post)}
                className={`group rounded-3xl overflow-hidden border transition-all duration-300 flex flex-col cursor-pointer shadow-xs hover:shadow-xl hover:-translate-y-1 ${
                  mode === 'dark'
                    ? 'bg-stone-900 border-stone-800 hover:border-stone-700'
                    : 'bg-white border-stone-200/90 hover:border-stone-300'
                }`}
              >
                {/* Media Container with 4:5 Aspect Ratio */}
                <div className="relative aspect-4/5 w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
                  <img
                    src={post.imageUrl}
                    alt={post.caption}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                  />

                  {/* Platform Badge Overlay */}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    {post.platform === 'customer_review' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-950/85 backdrop-blur-md text-amber-300 text-[11px] font-bold shadow-sm border border-amber-500/30">
                        <Star size={11} className="fill-amber-400 text-amber-400" />
                        Patron Review
                      </span>
                    ) : post.platform === 'instagram' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-bold shadow-sm">
                        <Instagram size={12} className="text-pink-400" />
                        Reel
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[11px] font-bold shadow-sm">
                        <Video size={12} className="text-cyan-400" />
                        TikTok
                      </span>
                    )}
                  </div>

                  {/* Play Icon / Video Indicator */}
                  {post.platform !== 'customer_review' && (
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/25 backdrop-blur-2xs">
                      <div className="w-14 h-14 rounded-full bg-white/90 text-stone-900 flex items-center justify-center shadow-lg transform group-hover:scale-110 transition-transform">
                        <Play size={22} className="fill-stone-900 ml-1" />
                      </div>
                    </div>
                  )}

                  {/* Bottom Engagement stats / Star Rating */}
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs font-semibold drop-shadow-md">
                    {post.platform === 'customer_review' ? (
                      <div className="flex items-center gap-1 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-full text-amber-300">
                        <div className="flex items-center">
                          {[...Array(post.rating || 5)].map((_, i) => (
                            <Star key={i} size={11} className="fill-amber-400 text-amber-400" />
                          ))}
                        </div>
                        <span className="text-[10px] font-bold ml-1 text-white">5.0</span>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-full">
                        <Heart size={13} className="text-rose-400 fill-rose-400" />
                        {post.likesCount ? post.likesCount.toLocaleString() : '1.2k'}
                      </span>
                    )}

                    {post.bagName && (
                      <span className="inline-flex items-center gap-1 bg-amber-900/80 backdrop-blur-md text-amber-200 border border-amber-500/30 px-2.5 py-1 rounded-full text-[11px]">
                        <Sparkles size={11} />
                        {post.bagName}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Footer Details */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-stone-700 dark:text-stone-200">
                          {post.customerName || post.handle}
                        </span>
                        {post.verifiedCustomer && (
                          <span title="Verified Patron" className="text-emerald-600 dark:text-emerald-400">
                            <ShieldCheck size={14} />
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleShare(post, e)}
                        className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 p-1 rounded-lg transition-colors cursor-pointer"
                        title="Share post"
                      >
                        {copiedPostId === post.id ? <Check size={15} className="text-emerald-500" /> : <Share2 size={15} />}
                      </button>
                    </div>

                    <p className="text-xs sm:text-sm line-clamp-3 leading-relaxed text-stone-700 dark:text-stone-300">
                      {post.caption}
                    </p>

                    {post.tags && post.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {post.tags.slice(0, 3).map(tag => (
                          <span key={tag} className="text-[10px] font-mono text-stone-400 hover:text-amber-600 transition-colors">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Quick Customize / Shop Action Button */}
                  <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center gap-2">
                    {onCustomizeBag && post.bagName && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCustomizeBag(post.bagName, post.yarnColor);
                        }}
                        className="flex-1 py-2 px-3 rounded-xl bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 text-xs font-bold hover:opacity-90 transition-all flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                      >
                        <ShoppingBag size={13} />
                        <span>Customize This Look</span>
                      </button>
                    )}

                    {post.platform !== 'customer_review' && (
                      <a
                        href={post.postUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="p-2 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                        title={`Open in ${post.platform === 'instagram' ? 'Instagram' : 'TikTok'}`}
                      >
                        <ExternalLink size={15} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Expanded Post Viewer Modal */}
      {selectedPost && (
        <div 
          className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setSelectedPost(null)}
        >
          <div 
            className={`relative w-full max-w-3xl rounded-3xl overflow-hidden shadow-2xl border transition-all grid grid-cols-1 md:grid-cols-2 ${
              mode === 'dark' ? 'bg-stone-900 border-stone-800 text-stone-100' : 'bg-white border-stone-200 text-stone-900'
            }`}
            onClick={e => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedPost(null)}
              className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X size={18} />
            </button>

            {/* Media side */}
            <div className="relative aspect-square md:aspect-auto bg-stone-950 flex items-center justify-center overflow-hidden">
              <img
                src={selectedPost.imageUrl}
                alt={selectedPost.caption}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute top-4 left-4">
                {selectedPost.platform === 'instagram' ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-pink-600 text-white text-xs font-bold shadow-md">
                    <Instagram size={14} /> Instagram Reel
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-stone-900 text-cyan-300 border border-cyan-400/40 text-xs font-bold shadow-md">
                    <Video size={14} /> TikTok Studio Clip
                  </span>
                )}
              </div>
            </div>

            {/* Info side */}
            <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-stone-200 dark:bg-stone-700 flex items-center justify-center font-bold text-sm">
                    🧶
                  </div>
                  <div>
                    <h4 className="font-bold text-sm leading-tight">{selectedPost.handle}</h4>
                    <span className="text-[11px] text-stone-400">Official Hook & Chain Atelier</span>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-stone-700 dark:text-stone-300">
                  {selectedPost.caption}
                </p>

                {selectedPost.bagName && (
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Featured Bag Model</div>
                      <div className="font-serif font-bold text-sm text-stone-900 dark:text-stone-100">{selectedPost.bagName}</div>
                      {selectedPost.yarnColor && <div className="text-xs text-stone-500">Colorway: {selectedPost.yarnColor}</div>}
                    </div>
                    <Sparkles size={18} className="text-amber-500" />
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 pt-2">
                  {selectedPost.tags?.map(tag => (
                    <span key={tag} className="text-xs font-mono text-stone-400">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-4 border-t border-stone-100 dark:border-stone-800">
                {onCustomizeBag && selectedPost.bagName && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPost(null);
                      onCustomizeBag(selectedPost.bagName, selectedPost.yarnColor);
                    }}
                    className="w-full py-3 px-4 rounded-xl bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 font-bold text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md"
                  >
                    <ShoppingBag size={16} />
                    <span>Customize This Bag Model</span>
                  </button>
                )}

                <a
                  href={selectedPost.postUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-bold text-center flex items-center justify-center gap-2 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
                >
                  <span>Open on {selectedPost.platform === 'instagram' ? 'Instagram' : 'TikTok'}</span>
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

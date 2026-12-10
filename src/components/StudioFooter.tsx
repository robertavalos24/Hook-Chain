import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import {
  normalizeInstagramHandle,
  normalizeInstagramUrl,
  STUDIO_ETSY_URL,
  STUDIO_INSTAGRAM_HANDLE,
  STUDIO_INSTAGRAM_URL,
  STUDIO_TIKTOK_HANDLE,
  STUDIO_TIKTOK_URL
} from '../lib/socialLinks';

const InstagramIcon: React.FC<{ size?: number; className?: string }> = ({ size = 17, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const FacebookIcon: React.FC<{ size?: number; className?: string }> = ({ size = 17, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
  </svg>
);

export interface SocialLinks {
  instagram?: string;
  tiktok?: string;
  tiktokHandle?: string;
  etsy?: string;
  pinterest?: string;
  facebook?: string;
  handle?: string;
}

export const StudioFooter: React.FC = () => {
  const [socials, setSocials] = useState<SocialLinks>(() => {
    try {
      const cached = localStorage.getItem('hc_studio_socials');
      return cached ? JSON.parse(cached) : {
        instagram: STUDIO_INSTAGRAM_URL,
        tiktok: STUDIO_TIKTOK_URL,
        tiktokHandle: STUDIO_TIKTOK_HANDLE,
        etsy: STUDIO_ETSY_URL,
        pinterest: '',
        facebook: '',
        handle: STUDIO_INSTAGRAM_HANDLE
      };
    } catch {
      return {
        instagram: STUDIO_INSTAGRAM_URL,
        tiktok: STUDIO_TIKTOK_URL,
        tiktokHandle: STUDIO_TIKTOK_HANDLE,
        etsy: STUDIO_ETSY_URL,
        handle: STUDIO_INSTAGRAM_HANDLE
      };
    }
  });

  useEffect(() => {
    fetch('/api/config/socials')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setSocials(data.data);
          try {
            localStorage.setItem('hc_studio_socials', JSON.stringify(data.data));
          } catch (_) {}
        }
      })
      .catch(() => {});

    const handleSocialsUpdated = (e: any) => {
      if (e.detail) setSocials(e.detail);
    };
    window.addEventListener('hc_socials_updated', handleSocialsUpdated);
    return () => window.removeEventListener('hc_socials_updated', handleSocialsUpdated);
  }, []);

  // Normalize Instagram, TikTok, and Etsy URLs & handles
  const instagramUrl = normalizeInstagramUrl(socials.instagram);
  const instagramHandle = normalizeInstagramHandle(socials.handle);
  const hasInstagram = Boolean(instagramUrl);

  const tiktokUrl = (
    socials.tiktok &&
    socials.tiktok.trim().length > 0 &&
    socials.tiktok.trim() !== 'https://www.tiktok.com/@hookandchain' &&
    socials.tiktok.trim() !== 'https://tiktok.com/hookandchain2'
  )
    ? socials.tiktok.trim()
    : 'https://www.tiktok.com/@hookandchain2';
  const tiktokHandle = (socials.tiktokHandle && socials.tiktokHandle.trim().length > 0)
    ? socials.tiktokHandle.trim()
    : '@hookandchain2';
  const hasTiktok = Boolean(tiktokUrl);

  const etsyUrl = (socials.etsy && socials.etsy.trim().length > 0) ? socials.etsy.trim() : 'https://www.etsy.com/shop/HookandChainStudio';
  const hasEtsy = Boolean(etsyUrl);
  const hasPinterest = Boolean(socials.pinterest && socials.pinterest.trim().length > 0);
  const hasFacebook = Boolean(socials.facebook && socials.facebook.trim().length > 0);

  return (
    <footer className="bg-[#FAF8F5] border-t border-[#1C1917]/15 py-12 2xl:py-16 text-xs text-[#1C1917]">
      <div className="max-w-[1400px] 2xl:max-w-[1680px] 3xl:max-w-[1840px] mx-auto px-4 sm:px-8 md:px-12 2xl:px-16 space-y-8">
        
        {/* Top Tier: Monogram & Brand Statement */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 pb-8 border-b border-[#1C1917]/15">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <Link to="/" data-studio-logo="true" className="flex items-center min-h-[44px]">
              <picture>
                <source srcSet="/brand/wordmark.webp" type="image/webp" />
                <img
                  src="/brand/wordmark.png"
                  alt="Hook & Chain"
                  width={840}
                  height={341}
                  className="h-14 sm:h-16 w-auto max-w-[240px] object-contain"
                />
              </picture>
            </Link>
            <div className="h-6 w-[1px] bg-[#1C1917]/20 hidden sm:block" />
            <p className="text-xs text-[#1C1917]/80 max-w-md font-normal leading-relaxed">
              Independent slow-fashion artisan studio in Dallas, TX 75219. Handcrafted bespoke bags and signature silhouettes.
            </p>
          </div>

          {/* Social Media Link Icons - Hiding any with a blank URL */}
          <div className="flex items-center gap-4">
            {hasInstagram && (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={`Follow ${instagramHandle} on Instagram`}
                className="w-11 h-11 rounded-full border border-[#1C1917]/20 flex items-center justify-center text-[#1C1917] hover:text-[#008080] hover:border-[#008080] hover:bg-white transition-all shadow-2xs"
                aria-label={`Instagram ${instagramHandle}`}
              >
                <InstagramIcon size={17} />
              </a>
            )}

            {hasTiktok && (
              <a
                href={tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                title={`Follow ${tiktokHandle} on TikTok`}
                className="w-11 h-11 rounded-full border border-[#1C1917]/20 flex items-center justify-center text-[#1C1917] hover:text-[#008080] hover:border-[#008080] hover:bg-white transition-all shadow-2xs"
                aria-label={`TikTok ${tiktokHandle}`}
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.97v7.54c-.03 2.58-1.14 5.1-3.08 6.78-2.22 1.95-5.36 2.7-8.24 2.05-3.04-.67-5.63-2.84-6.68-5.75-1.17-3.23-.39-7.05 1.98-9.52 2.1-2.23 5.31-3.21 8.35-2.58.01 1.45.01 2.89.01 4.34-1.57-.45-3.32-.23-4.67.66-1.39.91-2.18 2.53-2.02 4.19.14 1.68 1.3 3.16 2.91 3.65 1.69.52 3.61.12 4.89-.99 1.05-.91 1.63-2.28 1.63-3.69V.02z" />
                </svg>
              </a>
            )}

            {hasEtsy && (
              <a
                href={etsyUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Etsy"
                className="w-11 h-11 rounded-full border border-[#1C1917]/20 flex items-center justify-center text-[#1C1917] hover:text-[#008080] hover:border-[#008080] hover:bg-white transition-all shadow-2xs"
                aria-label="Etsy"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M8.56 4.75c0-.32.04-.52.58-.56l5.42-.04c.96 0 1.5.81 1.88 2.35l.33 1.25h1.06l-.19-4.79s-1.08.06-1.81.06H5.19L3.5 3.04v1.02l1.29.15c.9.1 1.12.38 1.19 1.23 0 0 .08 2.62.08 6.94 0 4.31-.08 6.92-.08 6.92-.06.81-.29 1.1-1.19 1.21l-1.29.15v1.02l1.69-.02h10.29c.96 0 2.27.06 2.27.06.12-1.29.75-4.96.81-5.4h-1.06l-.65 1.88c-.69 1.83-1.56 2.19-3.23 2.19h-3.6c-1.19 0-1.46-.46-1.46-1.42v-5.73s2.15 0 2.85.06c.73.06 1.17.27 1.35 1.17l.29 1.31h1.08l-.06-3.35.12-3.38H14.1l-.33 1.44c-.19.85-.52 1.02-1.35 1.1-.88.08-2.85.08-2.85.08V4.75z" />
                </svg>
              </a>
            )}

            {hasPinterest && (
              <a
                href={socials.pinterest}
                target="_blank"
                rel="noopener noreferrer"
                title="View Hook & Chain on Pinterest"
                className="w-11 h-11 rounded-full border border-[#1C1917]/20 flex items-center justify-center text-[#1C1917] hover:text-[#008080] hover:border-[#008080] hover:bg-white transition-all shadow-2xs"
                aria-label="Pinterest"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 0a12 12 0 0 0-4.37 23.18c-.06-.99-.11-2.51.02-3.6.13-.98.88-6.09.88-6.09s-.22-.45-.22-1.12c0-1.05.61-1.83 1.37-1.83.65 0 .96.49.96 1.07 0 .65-.41 1.63-.63 2.53-.18.76.38 1.38 1.13 1.38 1.36 0 2.4-1.43 2.4-3.5 0-1.83-1.32-3.11-3.2-3.11-2.34 0-3.71 1.76-3.71 3.57 0 .71.27 1.47.61 1.88.07.08.08.15.06.24-.06.27-.21.88-.24 1-.04.17-.13.2-.3.12-1.14-.53-1.85-2.19-1.85-3.53 0-2.87 2.08-5.5 6.01-5.5 3.15 0 5.6 2.25 5.6 5.25 0 3.13-1.97 5.65-4.71 5.65-.92 0-1.78-.48-2.08-1.04l-.56 2.15c-.2 1.01-.75 2.28-1.12 3.11A12.003 12.003 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
                </svg>
              </a>
            )}

            {hasFacebook && (
              <a
                href={socials.facebook}
                target="_blank"
                rel="noopener noreferrer"
                title="Connect with Hook & Chain on Facebook"
                className="w-11 h-11 rounded-full border border-[#1C1917]/20 flex items-center justify-center text-[#1C1917] hover:text-[#008080] hover:border-[#008080] hover:bg-white transition-all shadow-2xs"
                aria-label="Facebook"
              >
                <FacebookIcon size={17} />
              </a>
            )}

            <a
              href="mailto:hookanchain@gmail.com"
              title="Email Hook & Chain Studio"
              className="w-11 h-11 rounded-full border border-[#1C1917]/20 flex items-center justify-center text-[#1C1917] hover:text-[#008080] hover:border-[#008080] hover:bg-white transition-all shadow-2xs"
              aria-label="Email"
            >
              <Mail size={17} />
            </a>
          </div>
        </div>

        {/* Middle Tier: Navigation Links */}
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-8 gap-y-0 sm:gap-y-3 font-semibold uppercase tracking-[0.2em] text-[11px] text-[#1C1917]/85">
          <Link to="/" className="inline-flex items-center min-h-[44px] hover:text-[#008080] transition-colors">Home</Link>
          <Link to="/boutique" className="inline-flex items-center min-h-[44px] hover:text-[#008080] transition-colors">Shop Ready-to-Ship</Link>
          <Link to="/archive" className="inline-flex items-center min-h-[44px] hover:text-[#008080] transition-colors">Studio Archive</Link>
          <Link to="/commission" className="inline-flex items-center min-h-[44px] hover:text-[#008080] transition-colors">Custom Commission</Link>
          <Link to="/about" className="inline-flex items-center min-h-[44px] hover:text-[#008080] transition-colors">Our Story</Link>
          <Link to="/contact" className="inline-flex items-center min-h-[44px] hover:text-[#008080] transition-colors">Contact</Link>
          <Link to="/policies" className="inline-flex items-center min-h-[44px] hover:text-[#008080] transition-colors">Studio Policies &amp; Legal</Link>
        </div>

        {/* Bottom Tier: LGBTQ+ & Latinx Owned + Copyright + Contact Email */}
        <div className="pt-6 border-t border-[#1C1917]/15 flex flex-col md:flex-row items-center justify-between gap-4 text-[#1C1917]/80 text-xs">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-1 text-center md:text-left">
            {/* REQUIRED LINE ON EVERY PAGE */}
            <span className="font-semibold text-[#1C1917]">LGBTQ+ &amp; Latinx Owned</span>
            <span className="hidden sm:inline text-[#1C1917]/30">&bull;</span>
            <span>Welcoming Transgender-Safe Space</span>
            <span className="hidden sm:inline text-[#1C1917]/30">&bull;</span>
            <span>Dallas, TX 75219</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 font-mono text-[11px]">
            <span>Inquiries: <a href="mailto:hookanchain@gmail.com" className="text-[#008080] hover:underline font-semibold">hookanchain@gmail.com</a></span>
            <span className="text-[#1C1917]/30">&bull;</span>
            <span>&copy; {new Date().getFullYear()} Hook &amp; Chain Studio</span>
          </div>
        </div>

      </div>
    </footer>
  );
};

export default StudioFooter;

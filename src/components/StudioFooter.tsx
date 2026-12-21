import { STUDIO_EMAIL } from './PickupContactNote';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { AddToHomeScreenButton } from './AddToHomeScreen';
import {
  normalizeInstagramHandle,
  normalizeInstagramUrl,
  STUDIO_ETSY_URL,
  STUDIO_INSTAGRAM_HANDLE,
  STUDIO_INSTAGRAM_URL,
  STUDIO_TIKTOK_HANDLE,
  STUDIO_TIKTOK_URL
} from '../lib/socialLinks';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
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

  const follow: { label: string; href: string }[] = [
    ...(hasInstagram ? [{ label: `Instagram ${instagramHandle}`, href: instagramUrl }] : []),
    ...(hasTiktok ? [{ label: `TikTok ${tiktokHandle}`, href: tiktokUrl }] : []),
    ...(hasEtsy ? [{ label: 'Etsy', href: etsyUrl }] : []),
    ...(hasPinterest ? [{ label: 'Pinterest', href: socials.pinterest as string }] : []),
    ...(hasFacebook ? [{ label: 'Facebook', href: socials.facebook as string }] : []),
  ];
  const col = 'flex flex-col';
  const item = 'inline-flex items-center min-h-[40px] text-[14px] text-[#F5F0E8]/75 hover:text-[#F5F0E8] transition-colors';

  return (
    <footer className="bg-[#1C1814] text-[#F5F0E8]">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10 pt-20 pb-10">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link to="/" data-studio-logo="true" className="inline-flex flex-col min-h-[44px]">
              <picture>
                <source type="image/webp" srcSet="/brand/monogram.webp" />
                <img src="/brand/monogram.png" alt="" width={900} height={466} loading="lazy" decoding="async" className="h-14 w-auto" />
              </picture>
              <span className="mt-5 font-['Cormorant_Garamond',serif] text-[28px] leading-none tracking-[0.22em] whitespace-nowrap">HOOK &amp; CHAIN</span>
              <span className="mx-label !text-[10px] !tracking-[0.42em] mt-2 text-[#C9B38C]">Atelier · Dallas</span>
            </Link>
            <p className="mt-6 max-w-sm text-[14px] leading-relaxed text-[#F5F0E8]/65">
              An independent crochet atelier. Every bag is made by hand, one at a time, in Dallas, Texas.
            </p>
            <a href={`mailto:${STUDIO_EMAIL}`} className="mt-6 inline-flex items-center gap-2 min-h-[44px] text-[14px] text-[#C9B38C] hover:text-[#F5F0E8] transition-colors">
              <Mail size={15} strokeWidth={1.25} /> {STUDIO_EMAIL}
            </a>
            <div className="mt-6">
              <AddToHomeScreenButton />
            </div>
          </div>

          <div className={col}>
            <p className="mx-label text-[#C9B38C] mb-4">The house</p>
            <Link to="/boutique" className={item}>Ready-made</Link>
            <Link to="/commission" className={item}>Custom order</Link>
            <Link to="/archive" className={item}>Archive</Link>
            <Link to="/find-us" className={item}>Find us at markets</Link>
            <Link to="/leather" className={item}>Hook &amp; Chain Leather</Link>
            <Link to="/about" className={item}>Our story</Link>
          </div>

          <div className={col}>
            <p className="mx-label text-[#C9B38C] mb-4">Client services</p>
            <Link to="/contact" className={item}>Contact</Link>
            <Link to="/policies" className={item}>Studio policies &amp; legal</Link>
            <a href={`mailto:${STUDIO_EMAIL}`} className={item}>Email the studio</a>
          </div>

          <div className={col}>
            <p className="mx-label text-[#C9B38C] mb-4">Follow</p>
            {follow.map((f) => (
              <a key={f.href} href={f.href} target="_blank" rel="noopener noreferrer" className={item}>{f.label}</a>
            ))}
          </div>
        </div>

        {/* REQUIRED LINE ON EVERY PAGE */}
        <div className="mt-16 pt-8 border-t border-[#F5F0E8]/15 flex flex-col md:flex-row md:items-center justify-between gap-4 text-[12px] text-[#F5F0E8]/60">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="mx-label !text-[11px] text-[#F5F0E8]">LGBTQ+ &amp; Latinx Owned</span>
            <span aria-hidden="true">·</span>
            <span>Welcoming Transgender-Safe Space</span>
            <span aria-hidden="true">·</span>
            <span>Dallas, TX 75219</span>
          </div>
          <span>&copy; {new Date().getFullYear()} Hook &amp; Chain Studio</span>
        </div>
      </div>
    </footer>
  );
};

export default StudioFooter;

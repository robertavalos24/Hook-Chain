import React, { useEffect, useState } from 'react';
import { Mail, MapPin, Clock, ArrowRight } from 'lucide-react';
import StudioHeader from '../components/StudioHeader';
import StudioFooter from '../components/StudioFooter';
import {
  normalizeInstagramHandle,
  normalizeInstagramUrl,
  STUDIO_ETSY_URL,
  STUDIO_INSTAGRAM_HANDLE,
  STUDIO_INSTAGRAM_URL,
  STUDIO_TIKTOK_HANDLE,
  STUDIO_TIKTOK_URL
} from '../lib/socialLinks';
import { PAGE_META } from '../lib/pageMeta';
import { STUDIO_EMAIL } from '../components/PickupContactNote';

const InstagramIcon: React.FC<{ size?: number; className?: string }> = ({ size = 16, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const FacebookIcon: React.FC<{ size?: number; className?: string }> = ({ size = 16, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
  </svg>
);

interface SocialLinks {
  instagram?: string;
  tiktok?: string;
  tiktokHandle?: string;
  etsy?: string;
  pinterest?: string;
  facebook?: string;
  handle?: string;
}

export const Contact: React.FC = () => {
  const [socials, setSocials] = useState<SocialLinks>({
    instagram: STUDIO_INSTAGRAM_URL,
    tiktok: STUDIO_TIKTOK_URL,
    tiktokHandle: STUDIO_TIKTOK_HANDLE,
    etsy: STUDIO_ETSY_URL,
    pinterest: '',
    facebook: '',
    handle: STUDIO_INSTAGRAM_HANDLE
  });

  const [shippingPrice, setShippingPrice] = useState<number>(0);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  // "Ask about this bag" links (leather page) start the message for the buyer.
  const [formMessage, setFormMessage] = useState(() => {
    if (typeof window === 'undefined') return '';
    const about = new URLSearchParams(window.location.search).get('about');
    const clean = String(about || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
    return clean ? `Hi! I’m interested in ${clean}. ` : '';
  });
  // Spam protection: a hidden field bots fill in, and when the form appeared
  const [formWebsite, setFormWebsite] = useState('');
  const [formShownAt] = useState(() => Date.now());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleCustomRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/custom-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName.trim(),
          email: formEmail.trim(),
          message: formMessage.trim(),
          website: formWebsite,
          elapsedMs: Date.now() - formShownAt
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to submit inquiry. Please try again.');
      }
      setSubmitSuccess(true);
      setFormName('');
      setFormEmail('');
      setFormMessage('');
    } catch (err: any) {
      setSubmitError(err.message || 'Could not send inquiry. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    const prevTitle = document.title;
    document.title = PAGE_META.contact.title;

    const createdElements: HTMLElement[] = [];
    const originalMetaValues: Record<string, string | null> = {};

    const setMetaTag = (attr: 'name' | 'property', key: string, content: string) => {
      let element = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attr, key);
        document.head.appendChild(element);
        createdElements.push(element);
      } else if (originalMetaValues[`${attr}:${key}`] === undefined) {
        originalMetaValues[`${attr}:${key}`] = element.getAttribute('content');
      }
      element.setAttribute('content', content);
    };

    const contactDesc = PAGE_META.contact.description;
    setMetaTag('name', 'description', contactDesc);

    // Geo tags
    setMetaTag('name', 'geo.region', 'US-TX');
    setMetaTag('name', 'geo.placename', 'Dallas');
    setMetaTag('name', 'geo.position', '32.8125;-96.8087');
    setMetaTag('name', 'ICBM', '32.8125, -96.8087');

    // OpenGraph
    setMetaTag('property', 'og:type', 'website');
    setMetaTag('property', 'og:site_name', 'Hook & Chain');
    setMetaTag('property', 'og:title', PAGE_META.contact.title);
    setMetaTag('property', 'og:description', contactDesc);
    setMetaTag('property', 'og:url', 'https://hookandchain.co/contact');

    // Twitter
    setMetaTag('name', 'twitter:card', 'summary_large_image');
    setMetaTag('name', 'twitter:title', PAGE_META.contact.title);
    setMetaTag('name', 'twitter:description', contactDesc);

    fetch('/api/config/socials')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setSocials(data.data);
        }
      })
      .catch(() => {});

    fetch('/api/config/shipping')
      .then(res => res.json())
      .then(resData => {
        if (resData?.success && typeof resData.data?.standardShippingFee === 'number') {
          setShippingPrice(resData.data.standardShippingFee);
        }
      })
      .catch(() => {});

    const handleSettingsUpdated = (e: any) => {
      if (e?.detail?.standardShippingFee !== undefined) {
        const fee = Number(e.detail.standardShippingFee);
        if (!isNaN(fee) && fee >= 0) setShippingPrice(fee);
      }
    };
    window.addEventListener('hc_settings_updated', handleSettingsUpdated);

    return () => {
      document.title = prevTitle;
      createdElements.forEach(el => {
        if (el && el.parentNode) el.parentNode.removeChild(el);
      });
      Object.entries(originalMetaValues).forEach(([key, val]) => {
        const [attr, attrKey] = key.split(':');
        const element = document.querySelector(`meta[${attr}="${attrKey}"]`);
        if (element && val !== null) {
          element.setAttribute('content', val);
        }
      });
      window.removeEventListener('hc_settings_updated', handleSettingsUpdated);
    };
  }, []);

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
    <div className="min-h-screen bg-[#F5F0E8] text-[#1C1814] font-sans antialiased flex flex-col selection:bg-[#7A5D33] selection:text-white">
      <StudioHeader />

      <main className="flex-grow max-w-[1000px] mx-auto px-4 sm:px-8 py-12 sm:py-20 space-y-12 w-full">
        <div className="text-center space-y-4 max-w-2xl mx-auto">
          <h1 className="mx-display mx-mask text-[48px] sm:text-[72px]">
            <span>Contact the studio</span>
          </h1>
          <p className="text-[16px] text-[#4A4037] leading-[1.8]">
            Have questions about a custom commission, shade matching, or studio pickup? We would love to hear from you.
          </p>
        </div>

        {/* Contact Section Card */}
        <section aria-labelledby="contact-details" className="bg-white border border-[#1C1814]/15 p-8 sm:p-12 rounded-3xl shadow-2xs space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pb-8 border-b border-[#1C1814]/10">
            
            {/* Direct Email */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-[#7A5D33] font-semibold">
                <Mail size={16} />
                <span>Direct Studio Email</span>
              </div>
              <a
                href={`mailto:${STUDIO_EMAIL}`}
                className="text-xl sm:text-2xl font-serif text-[#1C1814] hover:text-[#7A5D33] transition-colors block break-all font-normal"
              >
                {STUDIO_EMAIL}
              </a>
              <p className="text-xs text-[#1C1814]/75 font-normal leading-relaxed">
                We respond to bespoke inquiries and order questions promptly within 24 business hours.
              </p>
              <div className="pt-2">
                <a
                  href={`mailto:${STUDIO_EMAIL}`}
                  className="inline-flex items-center gap-2 border border-[#1C1814] bg-[#1C1814] text-[#F5F0E8] px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] hover:bg-[#7A5D33] hover:border-[#7A5D33] transition-all min-h-[44px]"
                >
                  <span>Compose Email</span>
                  <ArrowRight size={14} />
                </a>
              </div>
            </div>

            {/* Studio Location & Pickup */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-[#7A5D33] font-semibold">
                <MapPin size={16} />
                <span>Studio Location</span>
              </div>
              <p className="text-xl sm:text-2xl font-serif text-[#1C1814] font-normal">
                Dallas, Texas 75219
              </p>
              <p className="text-xs text-[#1C1814]/75 font-normal leading-relaxed">
                Free shipping or Dallas studio pickup · Ships in 3–5 business days
              </p>
              <div className="flex items-center gap-2 text-xs font-mono text-[#1C1814]/80 pt-2">
                <Clock size={14} className="text-[#7A5D33]" />
                <span>Turnaround: 5–7 business days</span>
              </div>
            </div>

          </div>

          {/* Custom Commission & Atelier Inquiry Form */}
          <div className="pt-6 pb-8 border-b border-[#1C1814]/10 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-[#7A5D33] font-semibold mb-2">
                <Mail size={16} />
                <span>Custom Request & Commission Inquiry</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-serif text-[#1C1814] font-normal">
                Direct Studio Inquiry Form
              </h2>
              <p className="text-xs sm:text-sm text-[#1C1814]/75 font-normal leading-relaxed mt-1">
                Have a bespoke silhouette, specific colorway, or custom sizing in mind? Send us a message and we'll reply within 24 hours.
              </p>
            </div>

            {submitSuccess ? (
              <div className="p-5 rounded-2xl bg-[#7A5D33]/10 border border-[#7A5D33]/30 space-y-2">
                <p className="text-sm font-semibold text-[#7A5D33]">
                  Thank you! Your custom request has been sent to our Dallas studio.
                </p>
                <p className="text-xs text-[#1C1814]/80 leading-relaxed">
                  We review custom inquiries daily and will contact you directly at your email address.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitSuccess(false)}
                  className="mt-2 text-xs font-mono uppercase tracking-wider text-[#7A5D33] underline font-semibold cursor-pointer"
                >
                  Send another inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleCustomRequestSubmit} className="space-y-4 max-w-2xl relative">
                {/* Hidden from people; bots fill it in and their message is dropped */}
                <div aria-hidden="true" className="absolute -left-[10000px] top-0 w-px h-px overflow-hidden">
                  <label>
                    Website
                    <input type="text" tabIndex={-1} autoComplete="off" value={formWebsite} onChange={(e) => setFormWebsite(e.target.value)} />
                  </label>
                </div>
                {submitError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                    {submitError}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-mono uppercase tracking-wider text-[#1C1814]/80 font-medium">
                      Your Name <span className="text-[#7A5D33]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="e.g. Alex Morgan"
                      className="w-full min-h-[44px] px-4 py-3 bg-[#F5F0E8] border border-[#1C1814]/20 rounded-xl text-xs sm:text-sm text-[#1C1814] placeholder:text-[#1C1814]/40 focus:outline-none focus:border-[#7A5D33] focus:bg-white transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-mono uppercase tracking-wider text-[#1C1814]/80 font-medium">
                      Email Address <span className="text-[#7A5D33]">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      placeholder="alex@domain.com"
                      className="w-full min-h-[44px] px-4 py-3 bg-[#F5F0E8] border border-[#1C1814]/20 rounded-xl text-xs sm:text-sm text-[#1C1814] placeholder:text-[#1C1814]/40 focus:outline-none focus:border-[#7A5D33] focus:bg-white transition-all"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-mono uppercase tracking-wider text-[#1C1814]/80 font-medium">
                    Message / Custom Request Details <span className="text-[#7A5D33]">*</span>
                  </label>
                  <textarea
                    required
                    maxLength={2000}
                    rows={4}
                    value={formMessage}
                    onChange={(e) => setFormMessage(e.target.value)}
                    placeholder="Describe your bespoke bag ideas, desired colors, dimensions, or questions..."
                    className="w-full min-h-[44px] px-4 py-3 bg-[#F5F0E8] border border-[#1C1814]/20 rounded-xl text-xs sm:text-sm text-[#1C1814] placeholder:text-[#1C1814]/40 focus:outline-none focus:border-[#7A5D33] focus:bg-white transition-all resize-y"
                  />
                  <div className="flex justify-between text-[11px] text-[#1C1814]/75 font-mono">
                    <span>Rate limited to 5 submissions per 10 minutes</span>
                    <span>{formMessage.length}/2000</span>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 border border-[#1C1814] bg-[#1C1814] text-[#F5F0E8] px-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] hover:bg-[#7A5D33] hover:border-[#7A5D33] disabled:opacity-50 transition-all min-h-[44px] cursor-pointer"
                >
                  <span>{isSubmitting ? 'Sending Request...' : 'Submit Custom Request'}</span>
                  <ArrowRight size={14} />
                </button>
              </form>
            )}
          </div>

          {/* Social Links in Contact Section (Hiding Any with Blank URL) */}
          <div className="space-y-4">
            <h2 className="text-xs font-mono uppercase tracking-[0.2em] text-[#1C1814]/80 font-semibold">
              Follow Our Craft On Social Media
            </h2>
            <div className="flex flex-wrap gap-4">
              {hasInstagram && (
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl border border-[#1C1814]/20 bg-[#F5F0E8] hover:bg-white hover:border-[#7A5D33] text-xs font-medium text-[#1C1814] transition-all min-h-[44px]"
                >
                  <InstagramIcon size={16} className="text-[#7A5D33]" />
                  <span>Instagram ({instagramHandle})</span>
                </a>
              )}

              {hasTiktok && (
                <a
                  href={tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl border border-[#1C1814]/20 bg-[#F5F0E8] hover:bg-white hover:border-[#7A5D33] text-xs font-medium text-[#1C1814] transition-all min-h-[44px]"
                >
                  <svg className="w-4 h-4 fill-current text-[#7A5D33]" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.97v7.54c-.03 2.58-1.14 5.1-3.08 6.78-2.22 1.95-5.36 2.7-8.24 2.05-3.04-.67-5.63-2.84-6.68-5.75-1.17-3.23-.39-7.05 1.98-9.52 2.1-2.23 5.31-3.21 8.35-2.58.01 1.45.01 2.89.01 4.34-1.57-.45-3.32-.23-4.67.66-1.39.91-2.18 2.53-2.02 4.19.14 1.68 1.3 3.16 2.91 3.65 1.69.52 3.61.12 4.89-.99 1.05-.91 1.63-2.28 1.63-3.69V.02z" />
                  </svg>
                  <span>TikTok ({tiktokHandle})</span>
                </a>
              )}

              {hasEtsy && (
                <a
                  href={etsyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl border border-[#1C1814]/20 bg-[#F5F0E8] hover:bg-white hover:border-[#7A5D33] text-xs font-medium text-[#1C1814] transition-all min-h-[44px]"
                >
                  <svg className="w-4 h-4 fill-current text-[#7A5D33]" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M8.56 4.75c0-.32.04-.52.58-.56l5.42-.04c.96 0 1.5.81 1.88 2.35l.33 1.25h1.06l-.19-4.79s-1.08.06-1.81.06H5.19L3.5 3.04v1.02l1.29.15c.9.1 1.12.38 1.19 1.23 0 0 .08 2.62.08 6.94 0 4.31-.08 6.92-.08 6.92-.06.81-.29 1.1-1.19 1.21l-1.29.15v1.02l1.69-.02h10.29c.96 0 2.27.06 2.27.06.12-1.29.75-4.96.81-5.4h-1.06l-.65 1.88c-.69 1.83-1.56 2.19-3.23 2.19h-3.6c-1.19 0-1.46-.46-1.46-1.42v-5.73s2.15 0 2.85.06c.73.06 1.17.27 1.35 1.17l.29 1.31h1.08l-.06-3.35.12-3.38H14.1l-.33 1.44c-.19.85-.52 1.02-1.35 1.1-.88.08-2.85.08-2.85.08V4.75z" />
                  </svg>
                  <span>Etsy</span>
                </a>
              )}

              {hasPinterest && (
                <a
                  href={socials.pinterest}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl border border-[#1C1814]/20 bg-[#F5F0E8] hover:bg-white hover:border-[#7A5D33] text-xs font-medium text-[#1C1814] transition-all min-h-[44px]"
                >
                  <svg className="w-4 h-4 fill-current text-[#7A5D33]" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 0a12 12 0 0 0-4.37 23.18c-.06-.99-.11-2.51.02-3.6.13-.98.88-6.09.88-6.09s-.22-.45-.22-1.12c0-1.05.61-1.83 1.37-1.83.65 0 .96.49.96 1.07 0 .65-.41 1.63-.63 2.53-.18.76.38 1.38 1.13 1.38 1.36 0 2.4-1.43 2.4-3.5 0-1.83-1.32-3.11-3.2-3.11-2.34 0-3.71 1.76-3.71 3.57 0 .71.27 1.47.61 1.88.07.08.08.15.06.24-.06.27-.21.88-.24 1-.04.17-.13.2-.3.12-1.14-.53-1.85-2.19-1.85-3.53 0-2.87 2.08-5.5 6.01-5.5 3.15 0 5.6 2.25 5.6 5.25 0 3.13-1.97 5.65-4.71 5.65-.92 0-1.78-.48-2.08-1.04l-.56 2.15c-.2 1.01-.75 2.28-1.12 3.11A12.003 12.003 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
                  </svg>
                  <span>Pinterest</span>
                </a>
              )}

              {hasFacebook && (
                <a
                  href={socials.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-5 py-3 rounded-xl border border-[#1C1814]/20 bg-[#F5F0E8] hover:bg-white hover:border-[#7A5D33] text-xs font-medium text-[#1C1814] transition-all min-h-[44px]"
                >
                  <FacebookIcon size={16} className="text-[#7A5D33]" />
                  <span>Facebook</span>
                </a>
              )}
            </div>
          </div>
        </section>
      </main>

      <StudioFooter />
    </div>
  );
};

export default Contact;

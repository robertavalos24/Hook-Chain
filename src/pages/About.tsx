import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Sparkles, Heart, Quote, User } from 'lucide-react';
import StudioHeader from '../components/StudioHeader';
import StudioFooter from '../components/StudioFooter';
import { FALLBACK_BAG_IMAGE } from '../constants/images';

interface Testimonial {
  id: string;
  name: string;
  quote: string;
  photoUrl?: string;
  silhouette?: string;
}

export const About: React.FC = () => {
  const location = useLocation();
  const [makerPhotoUrl, setMakerPhotoUrl] = useState<string>('');
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Load live maker photo and testimonials from the public catalog endpoint
  useEffect(() => {
    fetch(`/api/public/catalog?_t=${Date.now()}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          if (data.data.makerPhotoUrl) {
            setMakerPhotoUrl(data.data.makerPhotoUrl);
          }
          if (Array.isArray(data.data.testimonials)) {
            setTestimonials(data.data.testimonials);
          }
        }
      })
      .catch(err => {
        console.warn('Could not load story config from catalog:', err);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  // Handle smooth jump to #namesake anchor on load or hash change
  useEffect(() => {
    if (location.hash === '#namesake') {
      setTimeout(() => {
        const el = document.getElementById('namesake');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    }
  }, [location.hash]);

  // Dynamic SEO Head Injection & Schema.org AboutPage JSON-LD for Local Dallas Visibility
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Our Story & The Namesake Tradition | Hook & Chain • Dallas, TX';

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

    // Primary Meta Tags for Dallas Search Visibility
    const description = 'Discover Hook & Chain, a Dallas slow-fashion artisan studio (75219). Learn about The Namesake Tradition, custom crochet bags, and our LGBTQ+ & Latinx-owned story.';
    setMetaTag('name', 'description', description);
    setMetaTag(
      'name',
      'keywords',
      'Hook & Chain story, The Namesake Tradition, crochet bag atelier Dallas, Dallas slow fashion 75219, bespoke crochet bags Dallas TX, handmade purse maker Dallas, LGBTQ Latinx owned Dallas artisan, Robert Avalos'
    );

    // Geo-Targeting Tags for Dallas, TX Local SEO
    setMetaTag('name', 'geo.region', 'US-TX');
    setMetaTag('name', 'geo.placename', 'Dallas');
    setMetaTag('name', 'geo.position', '32.8125;-96.8087');
    setMetaTag('name', 'ICBM', '32.8125, -96.8087');

    // OpenGraph Social Cards
    const shareImage = makerPhotoUrl || 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789692017/IMG_2318.jpg';
    setMetaTag('property', 'og:type', 'website');
    setMetaTag('property', 'og:site_name', 'Hook & Chain');
    setMetaTag('property', 'og:title', 'Our Story & The Namesake Tradition | Hook & Chain • Dallas, TX');
    setMetaTag('property', 'og:description', description);
    setMetaTag('property', 'og:url', 'https://hookandchain.co/about');
    setMetaTag('property', 'og:image', shareImage);

    // Twitter / X Social Cards
    setMetaTag('name', 'twitter:card', 'summary_large_image');
    setMetaTag('name', 'twitter:title', 'Our Story & The Namesake Tradition | Hook & Chain • Dallas, TX');
    setMetaTag('name', 'twitter:description', description);
    setMetaTag('name', 'twitter:image', shareImage);

    // Canonical Link
    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    let prevCanonical: string | null = null;
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
      createdElements.push(canonicalEl);
    } else {
      prevCanonical = canonicalEl.getAttribute('href');
    }
    canonicalEl.setAttribute('href', 'https://hookandchain.co/about');

    // JSON-LD AboutPage & LocalBusiness Schema
    const aboutSchema = {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: 'Our Story & The Namesake Tradition | Hook & Chain',
      description: 'The origin story of Hook & Chain slow-fashion atelier in Dallas, TX, and the story behind The Namesake Tradition.',
      url: 'https://hookandchain.co/about',
      mainEntity: {
        '@type': 'LocalBusiness',
        name: 'Hook and Chain',
        alternateName: ['Hook & Chain', 'Hook & Chain Atelier', 'Hook and Chain Dallas'],
        url: 'https://hookandchain.co',
        image: shareImage,
        description: 'Slow-fashion artisan studio handcrafting bespoke crochet bags and clutches from recycled t-shirt yarn in Dallas, TX 75219.',
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Dallas',
          addressRegion: 'TX',
          postalCode: '75219',
          addressCountry: 'US'
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 32.8125,
          longitude: -96.8087
        },
        areaServed: {
          '@type': 'AdministrativeArea',
          name: 'Dallas, TX 75219'
        },
        knowsAbout: [
          'Handcrafted Crochet Purses',
          'Bespoke Clutches',
          'Slow Fashion Handbags',
          'Recycled T-Shirt Yarn',
          'The Namesake Tradition'
        ]
      }
    };

    let scriptEl = document.getElementById('hc-about-page-schema') as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'hc-about-page-schema';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(aboutSchema, null, 2);

    return () => {
      document.title = prevTitle;
      if (scriptEl && scriptEl.parentNode) {
        scriptEl.parentNode.removeChild(scriptEl);
      }
      createdElements.forEach((el) => {
        if (el && el.parentNode) {
          el.parentNode.removeChild(el);
        }
      });
      Object.entries(originalMetaValues).forEach(([key, val]) => {
        const [attr, attrKey] = key.split(':');
        const element = document.querySelector(`meta[${attr}="${attrKey}"]`);
        if (element && val !== null) {
          element.setAttribute('content', val);
        }
      });
      if (canonicalEl && prevCanonical) {
        canonicalEl.setAttribute('href', prevCanonical);
      }
    };
  }, [makerPhotoUrl]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] font-sans antialiased flex flex-col selection:bg-[#008080] selection:text-white">
      {/* Studio Global Navigation */}
      <StudioHeader />

      <main className="flex-grow max-w-[1400px] 2xl:max-w-[1680px] mx-auto px-4 sm:px-8 md:px-12 2xl:px-16 py-12 sm:py-20 space-y-20 sm:space-y-28">
        
        {/* ======================================================== */}
        {/* 1. OUR STORY SECTION */}
        {/* ======================================================== */}
        <section aria-labelledby="story-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* Text Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#1C1917]/15 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-[#008080]" />
              <span className="text-xs font-mono tracking-[0.2em] uppercase text-[#1C1917] font-semibold">
                Dallas Atelier &bull; 75219
              </span>
            </div>

            <h1 id="story-heading" className="text-4xl sm:text-6xl font-serif font-light tracking-tight text-[#1C1917] leading-tight">
              Our Story
            </h1>

            <div className="space-y-4 text-base sm:text-lg text-[#1C1917]/90 leading-relaxed font-normal">
              <p>
                Hook &amp; Chain started the way a lot of good things do, with a little boredom and a ball of yarn. I picked up crochet to fill the quiet hours at work, and before long I was making bags.
              </p>
              <p>
                One day a coworker spotted the purse I was working on and fell in love with it. She bought it on the spot, before I'd even thought about selling anything. That first sale turned a hobby into Hook &amp; Chain.
              </p>
            </div>
          </div>

          {/* Maker Photo Column (Placeholder or Admin Configured) */}
          <div className="lg:col-span-5">
            <div className="relative p-3 sm:p-5 bg-white border border-[#1C1917]/10 rounded-3xl shadow-sm overflow-hidden">
              <div className="relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#FAF9F6]">
                <img
                  src={makerPhotoUrl || 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789077932/Clutch_handle_beige.jpg'}
                  alt="Hook & Chain Maker and Artisan"
                  className="w-full h-full object-cover object-center"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallback) {
                      img.dataset.fallback = 'true';
                      img.src = FALLBACK_BAG_IMAGE;
                    }
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end p-6">
                  <div className="text-white space-y-1">
                    <p className="font-serif italic text-lg sm:text-xl font-light">
                      Handmade stitch by stitch
                    </p>
                    <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#FAF8F5]/80">
                      Dallas Studio Table
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* 2. THE NAMESAKE TRADITION SECTION (WITH #namesake ANCHOR) */}
        {/* ======================================================== */}
        <section 
          id="namesake" 
          aria-labelledby="namesake-heading" 
          className="scroll-mt-28 p-8 sm:p-14 lg:p-16 bg-white border border-[#1C1917]/15 rounded-3xl shadow-2xs space-y-8"
        >
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-[#008080] font-semibold">
              <Sparkles size={14} />
              <span>Studio Heritage</span>
            </div>

            <h2 id="namesake-heading" className="text-3xl sm:text-5xl font-serif font-light text-[#1C1917] tracking-tight">
              The Namesake Tradition
            </h2>

            <div className="space-y-4 text-base sm:text-lg text-[#1C1917]/90 leading-relaxed font-normal">
              <p>
                Every Hook &amp; Chain silhouette is named after the person who bought the very first one. When someone takes home the first version of a new base bag, that design carries their name from then on. The Sam Clutch and the Chelsea are named for real people who believed in this studio early on, many of them coworkers who became my first customers. Our newest silhouette, the Ella B, arrives this week.
              </p>
              <p>
                So when you carry one of these bags, you're carrying a little piece of that story, handmade stitch by stitch in Dallas.
              </p>
            </div>

            {/* Direct CTA button to /commission */}
            <div className="pt-4">
              <Link
                to="/commission"
                className="inline-flex items-center justify-center gap-2.5 border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-8 py-4 text-xs font-semibold uppercase tracking-[0.25em] hover:bg-[#008080] hover:border-[#008080] transition-all duration-300 shadow-xs cursor-pointer min-h-[48px] group"
              >
                <span>Start your commission</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* 3. REVIEWS & TESTIMONIALS (MANAGED FROM ADMIN; HIDDEN IF EMPTY) */}
        {/* ======================================================== */}
        {testimonials && testimonials.length > 0 && (
          <section aria-labelledby="testimonials-heading" className="space-y-8">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#008080] font-semibold">
                Patron Impressions
              </span>
              <h2 id="testimonials-heading" className="text-3xl sm:text-4xl font-serif font-light text-[#1C1917]">
                Words From Our Collectors
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
              {testimonials.map((t) => (
                <div
                  key={t.id}
                  className="bg-white border border-[#1C1917]/15 p-6 sm:p-8 rounded-2xl shadow-2xs flex flex-col justify-between space-y-6"
                >
                  <div className="space-y-4">
                    <Quote size={20} className="text-[#008080]/60" />
                    <p className="text-sm text-[#1C1917]/90 leading-relaxed italic font-normal">
                      &ldquo;{t.quote}&rdquo;
                    </p>
                  </div>

                  <div className="flex items-center gap-3 pt-4 border-t border-[#1C1917]/10">
                    {t.photoUrl ? (
                      <img
                        src={t.photoUrl}
                        alt={t.name}
                        className="w-10 h-10 rounded-full object-cover border border-[#1C1917]/20"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#FAF8F5] border border-[#1C1917]/20 flex items-center justify-center text-[#1C1917]/60">
                        <User size={18} />
                      </div>
                    )}
                    <div>
                      <p className="font-semibold text-xs text-[#1C1917]">{t.name}</p>
                      {t.silhouette && (
                        <p className="text-[11px] font-mono text-[#1C1917]/70 uppercase tracking-wider">{t.silhouette}</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

      </main>

      {/* Global Minimal Studio Footer */}
      <StudioFooter />
    </div>
  );
};

export default About;

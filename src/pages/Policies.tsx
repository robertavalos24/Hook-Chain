import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  ShieldCheck, 
  CreditCard, 
  FileText, 
  Lock, 
  ArrowLeft, 
  AlertCircle, 
  Mail, 
  Sparkles,
  Heart
} from 'lucide-react';

export default function Policies() {
  useEffect(() => {
    window.scrollTo(0, 0);
    const prevTitle = document.title;
    document.title = "Studio Policies, Turnaround & Fiber Care | Hook & Chain • Dallas 75219";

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

    setMetaTag('name', 'description', 'Hook & Chain atelier policies: 5–7 business days made-to-order production turnaround (depending on when our T-shirt yarn is delivered), bespoke commission terms, fiber care guidelines, and transgender-safe space pledge in Dallas, TX 75219.');
    setMetaTag('property', 'og:type', 'website');
    setMetaTag('property', 'og:title', 'Studio Policies, Turnaround & Fiber Care | Hook & Chain');
    setMetaTag('property', 'og:description', 'Explore Hook & Chain atelier policies: production timeline, made-to-order bespoke bag care, return guidelines, and studio commitments.');
    setMetaTag('property', 'og:url', 'https://hookandchain.co/policies');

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
    canonicalEl.setAttribute('href', 'https://hookandchain.co/policies');

    return () => {
      document.title = prevTitle;
      createdElements.forEach((el) => {
        if (el.parentNode) el.parentNode.removeChild(el);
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
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] font-sans antialiased selection:bg-[#008080] selection:text-white flex flex-col">
      {/* Studio Header */}
      <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#1C1917]/10">
        <nav className="max-w-[1400px] mx-auto px-4 sm:px-8 md:px-12 py-4 sm:py-5 flex items-center justify-between">
          <Link
            to="/home"
            data-studio-logo="true"
            title="Hook & Chain Studio"
            className="flex items-center gap-3 group cursor-pointer"
          >
            <img
              src="/icon.svg"
              alt="Hook & Chain Monogram"
              className="w-8 h-8 rounded-full border border-[#1C1917]/20 object-contain bg-white shadow-2xs transition-transform duration-300 group-hover:scale-105"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallback) {
                  img.dataset.fallback = 'true';
                  img.src = '/ICON.jpg';
                }
              }}
            />
            <span className="font-serif text-xl tracking-widest font-light text-[#1C1917]">
              HOOK <span className="italic font-normal">&amp;</span> CHAIN
            </span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-6 text-xs uppercase tracking-[0.2em] font-semibold">
            <Link
              to="/home"
              className="text-[#1C1917]/80 hover:text-[#1C1917] transition-colors py-2 hidden sm:inline-block"
            >
              Atelier Home
            </Link>
            <Link
              to="/boutique"
              className="text-[#1C1917]/80 hover:text-[#1C1917] transition-colors py-2 hidden sm:inline-block"
            >
              Ready-Made Boutique
            </Link>
            <Link
              to="/commission"
              className="border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-4 py-2 hover:bg-[#008080] transition-all duration-300 shadow-2xs font-semibold"
            >
              Custom Commission
            </Link>
          </div>
        </nav>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-8 py-10 sm:py-16">
        {/* Navigation Breadcrumb */}
        <div className="mb-8">
          <Link
            to="/boutique"
            className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-[#1C1917]/80 hover:text-[#008080] font-semibold transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Back to Shop</span>
          </Link>
        </div>

        {/* Hero Section */}
        <section className="mb-12 sm:mb-16 border-b border-[#1C1917]/15 pb-8 sm:pb-12">
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#008080]"></span>
            <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#1C1917]">
              Slow-Fashion Atelier Transparency &bull; Dallas, TX 75219
            </span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-serif font-light tracking-tight text-[#1C1917] leading-tight">
            Studio Policies &amp; Legal Disclaimers
          </h1>
          <p className="mt-4 text-xs sm:text-sm text-[#1C1917]/85 font-normal leading-relaxed max-w-2xl">
            As an independent slow-fashion artisan studio, our bespoke commissions and limited 1-of-1 pieces are crafted by hand with dedicated structural tension, time, and custom materials. Please review our studio policies, deposit terms, and statutory notices below.
          </p>

          {/* Quick-Nav Links */}
          <div className="mt-8 flex flex-wrap gap-2.5">
            <a
              href="#refund-deposit"
              className="text-xs uppercase tracking-[0.18em] font-semibold px-4 py-2 rounded-full border border-[#1C1917]/20 bg-white hover:border-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF8F5] transition-all duration-200"
            >
              Refund &amp; Deposit Terms
            </a>
            <a
              href="#terms-craftsmanship"
              className="text-xs uppercase tracking-[0.18em] font-semibold px-4 py-2 rounded-full border border-[#1C1917]/20 bg-white hover:border-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF8F5] transition-all duration-200"
            >
              Production &amp; Guarantee
            </a>
            <a
              href="#credit-card-fee"
              className="text-xs uppercase tracking-[0.18em] font-semibold px-4 py-2 rounded-full border border-[#1C1917]/20 bg-white hover:border-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF8F5] transition-all duration-200"
            >
              Credit Card Surcharge
            </a>
            <a
              href="#privacy-policy"
              className="text-xs uppercase tracking-[0.18em] font-semibold px-4 py-2 rounded-full border border-[#1C1917]/20 bg-white hover:border-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF8F5] transition-all duration-200"
            >
              Privacy &amp; Data Security
            </a>
          </div>
        </section>

        {/* POLICY SECTION 1: Refund & Deposit Policy */}
        <article id="refund-deposit" className="mb-12 p-6 sm:p-8 bg-white border border-[#1C1917]/15 rounded-2xl shadow-2xs scroll-mt-24">
          <div className="flex items-center justify-between gap-4 border-b border-[#1C1917]/15 pb-5 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1C1917]/5 flex items-center justify-center text-[#1C1917]">
                <FileText size={20} />
              </div>
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#1C1917]">
                  Refund &amp; Deposit Policy
                </h2>
                <span className="text-xs uppercase tracking-[0.2em] text-[#1C1917]/75 font-mono font-semibold">
                  All Sales Final &bull; Bespoke Commitment
                </span>
              </div>
            </div>
            <span className="text-xs uppercase tracking-[0.2em] font-mono px-3 py-1 bg-amber-100 border border-amber-300 text-amber-950 font-bold rounded-full">
              Strict Terms
            </span>
          </div>

          <div className="space-y-4 text-xs sm:text-sm text-[#1C1917]/90 font-normal leading-relaxed">
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-950 flex items-start gap-3">
              <AlertCircle size={18} className="text-red-700 shrink-0 mt-0.5" />
              <div>
                <strong className="font-medium block text-xs uppercase tracking-wider text-red-900 mb-1">
                  Strict No-Refunds Policy
                </strong>
                <p className="text-xs sm:text-sm text-red-950 leading-relaxed font-normal">
                  <strong>The studio refund policy is strictly no refunds upon purchase.</strong> Every Hook and Chain handbag, clutch, or tote is an individually handcrafted artisan creation, and custom commissions are made strictly to customer specifications. Because of the bespoke, labor-intensive nature of hand-crocheted goods, all sales are final upon placement.
                </p>
              </div>
            </div>

            <div className="p-4 bg-amber-50/60 border border-amber-200/60 rounded-xl text-amber-950 flex items-start gap-3">
              <Sparkles size={18} className="text-amber-700 shrink-0 mt-0.5" />
              <div>
                <strong className="font-medium block text-xs uppercase tracking-wider text-amber-900 mb-1">
                  Mandatory Non-Refundable Materials Deposit
                </strong>
                <p className="text-xs sm:text-sm text-amber-950 leading-relaxed font-normal">
                  <strong>A deposit is strictly required in order to source raw materials</strong> (including custom yarn skeins, macrame cord strands, solid metal hardware, chains, and notions) and reserve dedicated workshop production hours. Because materials are purchased and committed immediately upon order placement, <strong>all deposits are 100% non-refundable under all circumstances</strong>.
                </p>
              </div>
            </div>

            <h3 className="font-serif text-base font-normal text-[#1C1917] pt-2">
              Scope of Final Sale Policy
            </h3>
            <p>This policy applies universally across all studio offerings:</p>
            <ul className="list-disc list-inside space-y-1.5 pl-2 text-xs sm:text-sm text-[#1C1917]/90 font-normal">
              <li>Custom bespoke commission requests, custom dye selections, and yarn shade matching.</li>
              <li>Ready-to-ship and 1-of-1 heirloom boutique pieces.</li>
              <li>Workshop rush expediting fees, custom hardware add-ons, and carrier shipping costs.</li>
            </ul>
          </div>
        </article>

        {/* POLICY SECTION 2: Craftsmanship Guarantee & Terms of Service */}
        <article id="terms-craftsmanship" className="mb-12 p-6 sm:p-8 bg-white border border-[#1C1917]/15 rounded-2xl shadow-2xs scroll-mt-24">
          <div className="flex items-center justify-between gap-4 border-b border-[#1C1917]/15 pb-5 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1C1917]/5 flex items-center justify-center text-[#1C1917]">
                <ShieldCheck size={20} />
              </div>
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#1C1917]">
                  Production &amp; Craftsmanship Guarantee
                </h2>
                <span className="text-xs uppercase tracking-[0.2em] text-[#1C1917]/75 font-mono font-semibold">
                  48-Hour Review Window &bull; Structural Integrity
                </span>
              </div>
            </div>
            <span className="text-xs uppercase tracking-[0.2em] font-mono px-3 py-1 bg-emerald-100 border border-emerald-300 text-emerald-950 font-bold rounded-full">
              Artisan Backed
            </span>
          </div>

          <div className="space-y-4 text-xs sm:text-sm text-[#1C1917]/90 font-normal leading-relaxed">
            <h3 className="font-serif text-base font-normal text-[#1C1917]">
              1. Structural Craftsmanship Guarantee (48-Hour Review Window)
            </h3>
            <p>
              While all sales are final, we stand fully behind the structural integrity of our slow-fashion artisan work. If your handcrafted bag exhibits a verified structural defect in craftsmanship or assembly upon delivery, please contact our studio within <strong>48 hours of carrier receipt</strong> at <a href="mailto:hookanchain@gmail.com" className="text-[#008080] font-bold underline">hookanchain@gmail.com</a> with clear photographic documentation. We will promptly evaluate and arrange studio repair or adjustment.
            </p>

            <h3 className="font-serif text-base font-normal text-[#1C1917] pt-2">
              2. Production Queues &amp; Atelier Timelines
            </h3>
            <p>
              Production lead times begin once your non-refundable deposit or full checkout has cleared. Bespoke made-to-order commissions require <strong>5–7 business days, depending on when our T-shirt yarn is delivered</strong>. Ready-made boutique pieces dispatch within <strong>1&ndash;2 business days</strong>.
            </p>

            <h3 className="font-serif text-base font-normal text-[#1C1917] pt-2">
              3. Materials &amp; Fiber Care Guidelines
            </h3>
            <p>
              Each Hook &amp; Chain silhouette is individually hand-crocheted stitch by stitch. Made with premium T-shirt yarn (polyester blend). Slight variations in stitch gauge, cord tension, and dye lot depth are inherent characteristics of genuine slow-crafted textile art, reflecting the authentic human craftsmanship behind your heirloom.
            </p>
            <p>
              <strong>Care Instructions:</strong> To preserve tension and silhouette structure, spot-clean with lukewarm water and mild detergent. Do not machine wash or tumble dry; lay flat to air-dry away from direct heat.
            </p>

            <h3 className="font-serif text-base font-normal text-[#1C1917] pt-2">
              4. Dallas Studio Pickup Protocol
            </h3>
            <p>
              Patrons selecting free local studio pickup in Dallas, TX (75219) will receive an email confirmation when their order has been packaged. Items are held for a maximum of <strong>14 calendar days</strong> unless an extended courtesy hold is agreed upon in writing.
            </p>
          </div>
        </article>

        {/* POLICY SECTION 3: Credit Card Processing Fee Notice */}
        <article id="credit-card-fee" className="mb-12 p-6 sm:p-8 bg-white border border-[#1C1917]/15 rounded-2xl shadow-2xs scroll-mt-24">
          <div className="flex items-center justify-between gap-4 border-b border-[#1C1917]/15 pb-5 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1C1917]/5 flex items-center justify-center text-[#1C1917]">
                <CreditCard size={20} />
              </div>
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#1C1917]">
                  Credit Card Processing Fee Notice
                </h2>
                <span className="text-xs uppercase tracking-[0.2em] text-[#1C1917]/75 font-mono font-semibold">
                  Statutory Transparency &bull; Merchant Gateway Cost
                </span>
              </div>
            </div>
            <span className="text-xs uppercase tracking-[0.2em] font-mono px-3 py-1 bg-stone-100 border border-stone-300 text-stone-900 font-bold rounded-full">
              2% Surcharge
            </span>
          </div>

          <div className="space-y-4 text-xs sm:text-sm text-[#1C1917]/90 font-normal leading-relaxed">
            <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-amber-950">
              <strong className="font-bold block text-xs uppercase tracking-wider text-amber-950 mb-1">
                💳 Statutory Credit Card Surcharge Notice
              </strong>
              <p className="text-xs text-amber-950 leading-relaxed font-normal">
                <strong>If you use a credit card, we will charge an additional 2% fee and any applicable taxes to help offset merchant processing costs. This fee is not greater than our actual cost of acceptance.</strong>
              </p>
            </div>

            <h3 className="font-serif text-base font-normal text-[#1C1917] pt-2">
              Purpose &amp; Rate Transparency
            </h3>
            <p>
              As an independent, slow-fashion artisan studio, merchant payment gateways assess transaction interchange fees on every credit card swipe and online payment. The statutory 2% surcharge directly offsets these merchant processing costs and is never greater than the interchange fee incurred by our atelier.
            </p>
            <p>
              Debit cards, cash payments at physical market registers, and studio pickup payments without credit card rails are exempt from this surcharge.
            </p>
          </div>
        </article>

        {/* POLICY SECTION 4: Privacy Policy & Data Protection */}
        <article id="privacy-policy" className="mb-12 p-6 sm:p-8 bg-white border border-[#1C1917]/15 rounded-2xl shadow-2xs scroll-mt-24">
          <div className="flex items-center justify-between gap-4 border-b border-[#1C1917]/15 pb-5 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1C1917]/5 flex items-center justify-center text-[#1C1917]">
                <Lock size={20} />
              </div>
              <div>
                <h2 className="font-serif text-xl sm:text-2xl font-normal text-[#1C1917]">
                  Privacy Policy &amp; Data Security
                </h2>
                <span className="text-xs uppercase tracking-[0.2em] text-[#1C1917]/75 font-mono font-semibold">
                  Zero Data Selling &bull; PCI-DSS Payment Isolation
                </span>
              </div>
            </div>
            <span className="text-xs uppercase tracking-[0.2em] font-mono px-3 py-1 bg-teal-100 border border-teal-300 text-teal-950 font-bold rounded-full">
              Encrypted
            </span>
          </div>

          <div className="space-y-4 text-xs sm:text-sm text-[#1C1917]/90 font-normal leading-relaxed">
            <h3 className="font-serif text-base font-normal text-[#1C1917]">
              1. Information We Collect
            </h3>
            <p>
              We collect customer names, delivery addresses, email addresses, and phone numbers strictly for fulfilling bespoke commissions, communicating about production milestones, and providing digital receipts. We do not engage in unsolicited marketing campaigns.
            </p>

            <h3 className="font-serif text-base font-normal text-[#1C1917] pt-2">
              2. Payment Security (Square &amp; Stripe)
            </h3>
            <p>
              Payment card details are tokenized securely through Square Web Payments SDK or Stripe Elements. Hook &amp; Chain never handles, stores, or transmits raw credit card numbers on our servers. All transactions are protected via 256-bit SSL encryption.
            </p>

            <h3 className="font-serif text-base font-normal text-[#1C1917] pt-2">
              3. Data Retention &amp; Non-Disclosure
            </h3>
            <p>
              We never sell, rent, or trade patron data to third-party brokers. Data is stored solely to fulfill warranty requests, manage our studio ledger, and comply with state and federal tax accounting obligations.
            </p>
          </div>
        </article>

        {/* Contact Support Section */}
        <section className="p-8 bg-[#1C1917] text-[#FAF8F5] rounded-2xl text-center space-y-4 shadow-sm">
          <h2 className="font-serif text-2xl font-light text-[#FAF8F5]">
            Have Craftsmanship or Order Inquiries?
          </h2>
          <p className="text-xs sm:text-sm text-[#FAF8F5] max-w-md mx-auto leading-relaxed font-normal">
            Our atelier is readily available to assist with custom commissions, shade matching, or status inquiries.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
            <a
              href="mailto:hookanchain@gmail.com"
              className="inline-flex items-center gap-2 bg-[#FAF8F5] text-[#1C1917] px-6 py-3 rounded-xl text-xs font-semibold uppercase tracking-[0.18em] hover:bg-[#008080] hover:text-[#FAF8F5] transition-colors"
            >
              <Mail size={14} />
              <span>Email hookanchain@gmail.com</span>
            </a>
            <Link
              to="/boutique"
              className="inline-flex items-center gap-2 border border-[#FAF8F5]/30 text-[#FAF8F5] px-6 py-3 rounded-xl text-xs font-semibold uppercase tracking-[0.18em] hover:border-[#FAF8F5] transition-colors"
            >
              <span>Return to Studio Shop</span>
            </Link>
          </div>
        </section>
      </main>

      {/* Global Minimal Studio Footer */}
      <footer className="mt-auto border-t border-[#1C1917]/15 bg-white">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 md:px-12 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#1C1917]/80 font-medium">
          <div>
            &copy; {new Date().getFullYear()} Hook &amp; Chain Studio. Handcrafted in Dallas, TX 75219.
          </div>
          <div className="flex items-center gap-6 text-xs uppercase tracking-[0.2em] font-semibold">
            <Link to="/home" className="hover:text-[#1C1917] transition-colors">
              Atelier
            </Link>
            <Link to="/commission" className="hover:text-[#1C1917] transition-colors">
              Commissions
            </Link>
            <Link to="/boutique" className="hover:text-[#1C1917] transition-colors">
              Boutique
            </Link>
            <Link to="/policies" className="hover:text-[#1C1917] text-[#1C1917] transition-colors">
              Studio Policies &amp; Legal
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

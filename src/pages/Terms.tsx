import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import StudioHeader from '../components/StudioHeader';
import StudioFooter from '../components/StudioFooter';
import { PAGE_META } from '../lib/pageMeta';
import { INVITE_HOURS } from '../lib/preorders';

/** Change this whenever the wording below changes. */
const LAST_UPDATED = 'December 23, 2026';

function usePageMeta() {
  useEffect(() => {
    window.scrollTo(0, 0);
    const meta = PAGE_META.terms;
    const prevTitle = document.title;
    document.title = meta.title;
    const touched: Array<{ el: Element; prev: string | null; created: boolean }> = [];
    const set = (selector: string, make: () => HTMLElement, attr: string, value: string) => {
      let el = document.head.querySelector(selector);
      const created = !el;
      if (!el) {
        el = make();
        document.head.appendChild(el);
      }
      touched.push({ el, prev: el.getAttribute(attr), created });
      el.setAttribute(attr, value);
    };
    const metaTag = (attr: 'name' | 'property', key: string) => () => {
      const m = document.createElement('meta');
      m.setAttribute(attr, key);
      return m;
    };
    set('meta[name="description"]', metaTag('name', 'description'), 'content', meta.description);
    set('meta[property="og:title"]', metaTag('property', 'og:title'), 'content', meta.title);
    set('meta[property="og:description"]', metaTag('property', 'og:description'), 'content', meta.description);
    set('meta[property="og:url"]', metaTag('property', 'og:url'), 'content', meta.canonical);
    set('link[rel="canonical"]', () => {
      const l = document.createElement('link');
      l.setAttribute('rel', 'canonical');
      return l;
    }, 'href', meta.canonical);
    return () => {
      document.title = prevTitle;
      for (const t of touched.reverse()) {
        if (t.created) t.el.remove();
        else if (t.prev !== null) t.el.setAttribute(t.el.tagName === 'LINK' ? 'href' : 'content', t.prev);
      }
    };
  }, []);
}

const textLink = 'underline underline-offset-2 text-[#7A5D33] hover:text-[#1C1814] transition-colors';

function TermsSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="py-8 sm:py-10 border-t border-[#DDD3C4]">
      <h2 className="mx-display text-[26px] sm:text-[32px] leading-tight">{title}</h2>
      <div className="mt-4 space-y-4 text-[16px] leading-[1.8] text-[#4A4037]">{children}</div>
    </section>
  );
}

/** Terms of service. Robert approved this wording; keep it in step with checkout and the Policies page. */
export default function Terms() {
  usePageMeta();
  const contactLink = <Link to="/contact" className={textLink}>contact us</Link>;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F0E8] text-[#1C1814]">
      <StudioHeader />
      <main className="flex-1 w-full max-w-3xl mx-auto px-6 sm:px-10 pt-28 sm:pt-36 pb-24">
        <h1 className="mx-display text-[44px] sm:text-[72px] leading-[1.02]">Terms of service</h1>
        <p className="mt-5 text-[14px] text-[#6B5D4F]">Last updated {LAST_UPDATED}</p>
        <p className="mt-5 mb-12 text-[17px] leading-relaxed text-[#4A4037]">
          These terms cover shopping with Hook &amp; Chain at hookandchain.co. By placing an order or using the site, you agree to them. Our{' '}
          <Link to="/policies" className={textLink}>studio policies</Link> are part of these terms.
        </p>

        <TermsSection title="1. Who we are">
          <p>
            Hook &amp; Chain is an independent studio in Dallas, Texas 75219. We make crochet and leather bags by hand. To order, you need to be at least 18, or have a parent or guardian’s permission.
          </p>
        </TermsSection>
        <TermsSection title="2. Handmade bags">
          <p>
            Each bag is made by hand, so stitches, grain, size and colour can differ slightly from the photos. Screens also show colour differently. These small differences are not defects.
          </p>
        </TermsSection>
        <TermsSection title="3. Prices and payment">
          <p>
            Prices are in US dollars. The total you see at checkout is what you pay. Payments are handled by our payment providers, and we never see or store your full card number. If you choose a pay-over-time option, that provider’s own terms apply too.
          </p>
          <p>
            Orders on this site have no card fee. When you buy in person and tap to pay with a credit card, we add 2%. See the{' '}
            <Link to="/policies#credit-card-fee" className={textLink}>card fee policy</Link>.
          </p>
        </TermsSection>
        <TermsSection title="4. Your order">
          <p>
            Your order is accepted once your payment or deposit goes through. If we can’t fill an order, for example because a bag has already sold or was listed at the wrong price by mistake, we’ll tell you and refund what you paid for it.
          </p>
        </TermsSection>
        <TermsSection title="5. Custom orders">
          <p>
            Custom orders start with a deposit, shown at checkout, or you can pay in full. The rest is due when your bag is ready, before we ship it or hand it over. Because we buy materials for your bag as soon as you order, you can’t get a refund for changing your mind.
          </p>
          <p>
            Custom bags usually take 5 to 7 business days to make, depending on when our yarn arrives.
          </p>
        </TermsSection>
        <TermsSection title="6. Leather preorders, holds and the waitlist">
          <p>
            A leather preorder starts with half the price. The rest is due when your bag is ready. The deposit can’t be refunded if you change your mind. The ready date on the bag’s page is our best estimate.
          </p>
          <p>
            We can hold a finished leather bag for you when you pay half its price. The bag is yours once you pay the rest, before we ship it or hand it over. The deposit can’t be refunded if you change your mind.
          </p>
          <p>
            We take a limited number of preorders at a time. Joining the waitlist is free and doesn’t reserve a bag. If we invite you to order, we hold your place for {INVITE_HOURS} hours.
          </p>
        </TermsSection>
        <TermsSection title="7. Shipping, pickup and delays">
          <p>
            Choose free shipping within the United States or pickup in Dallas. Ready-made bags ship in 3 to 5 business days. We hold pickup orders for 14 days after we tell you they’re ready, unless we agree on longer in writing.
          </p>
          <p>
            If we can’t ship by the time we gave you, we’ll contact you with a new date. You can agree to wait, or cancel and get a full refund, including any deposit.
          </p>
        </TermsSection>
        <TermsSection title="8. Refunds and repairs">
          <p>
            All sales are final, except where these terms or the law say otherwise. If your bag arrives with a defect in how it was made, {contactLink} within 48 hours of delivery with clear photos, and we’ll arrange a repair or adjustment.
          </p>
        </TermsSection>
        <TermsSection title="9. Discount codes">
          <p>
            A code emailed to you is for you only and works with the email address we sent it to. It works once unless we say otherwise. Codes come off the price of the bag, not gift wrap, and can’t be used on leather bags or exchanged for cash. A code may have an end date or a minimum order.
          </p>
        </TermsSection>
        <TermsSection title="10. Emails and reviews">
          <p>
            We email you about your order. If you sign up for news about bags, you can ask us to stop at any time.
          </p>
          <p>
            If you send us a review or a photo, you allow us to show it on our site and social media. Please send only your own honest words and photos. We read reviews before they appear, and we may leave out any that are abusive, false or not about a bag we made.
          </p>
        </TermsSection>
        <TermsSection title="11. Our work and this site">
          <p>
            The photos, designs, words and logo on this site belong to Hook &amp; Chain or are used with permission. Please don’t copy or sell them without asking us. Please don’t misuse the site, for example by placing false orders or trying to break into it.
          </p>
        </TermsSection>
        <TermsSection title="12. Responsibility and disputes">
          <p>
            As far as the law allows, the most we would owe you for a problem with an order is what you paid for it. We aren’t responsible for delays or losses we couldn’t reasonably prevent. Nothing in these terms takes away rights the law gives you.
          </p>
          <p>
            If something goes wrong, please {contactLink} first so we can try to fix it. Texas law applies to these terms, and any court case would be in Dallas County, Texas.
          </p>
        </TermsSection>
        <TermsSection title="13. Changes">
          <p>
            We may update these terms. The date at the top shows the latest version, and the terms in place when you ordered apply to that order.
          </p>
        </TermsSection>
      </main>
      <StudioFooter />
    </div>
  );
}

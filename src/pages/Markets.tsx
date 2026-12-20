import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StudioHeader from '../components/StudioHeader';
import StudioFooter from '../components/StudioFooter';
import { PAGE_META } from '../lib/pageMeta';
import { formatMarketDates, formatMarketTimes, mapsLink, type PublicMarket } from '../lib/publicMarkets';
import { STUDIO_INSTAGRAM_HANDLE, STUDIO_INSTAGRAM_URL } from '../lib/socialLinks';

function usePageMeta() {
  useEffect(() => {
    const meta = PAGE_META.markets;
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

/** "Find us at markets": upcoming markets and pop-ups, managed in the studio's Markets tab. */
export default function Markets() {
  usePageMeta();
  const [markets, setMarkets] = useState<PublicMarket[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/public/markets')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json) => {
        if (active) setMarkets(Array.isArray(json?.data) ? json.data : []);
      })
      .catch(() => {
        if (active) {
          setFailed(true);
          setMarkets([]);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F0E8] text-[#1C1814]">
      <StudioHeader />
      <main className="flex-1 w-full max-w-5xl mx-auto px-6 sm:px-10 pt-28 sm:pt-36 pb-24">
        <h1 className="mx-display text-[44px] sm:text-[72px] leading-[1.02]">Find us at markets</h1>
        <p className="mt-5 text-[17px] leading-relaxed text-[#4A4037] max-w-xl">
          See the bags in person, try them on, and take one home. We take cards and phone tap at every market.
        </p>

        <section aria-label="Upcoming markets" className="mt-14 sm:mt-20">
          {markets === null ? (
            <p className="text-[15px] text-[#6B5D4F]" role="status">Loading the calendar…</p>
          ) : markets.length === 0 ? (
            <div className="max-w-xl border-t border-[#1C1814]/15 pt-10" data-testid="markets-empty">
              <p className="mx-display text-[28px] sm:text-[34px] leading-tight">
                {failed ? 'The calendar didn’t load' : 'No markets on the calendar right now'}
              </p>
              <p className="mt-4 text-[16px] leading-relaxed text-[#4A4037]">
                {failed ? 'Try again in a moment, or ' : 'New dates go up on '}
                <a href={STUDIO_INSTAGRAM_URL} className="underline underline-offset-2 text-[#7A5D33]">Instagram {STUDIO_INSTAGRAM_HANDLE}</a>
                {failed ? ' for the latest dates.' : ' first. Until then, every bag is in the shop.'}
              </p>
            </div>
          ) : (
            <ul className="border-t border-[#1C1814]/15" data-testid="markets-list">
              {markets.map((m) => {
                const times = formatMarketTimes(m);
                return (
                  <li key={m.id || `${m.name}-${m.startDate}`} className="grid grid-cols-1 sm:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-2 sm:gap-10 py-8 border-b border-[#1C1814]/15">
                    <p className="mx-display text-[26px] sm:text-[30px] leading-tight">{formatMarketDates(m)}</p>
                    <div>
                      <p className="text-[18px] text-[#1C1814]">{m.name}</p>
                      {times && <p className="mt-1 text-[15px] text-[#4A4037]">{times}</p>}
                      {m.location && (
                        <a
                          href={mapsLink(m.location)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-block text-[15px] text-[#7A5D33] underline underline-offset-2"
                        >
                          {m.location}
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="mt-20 flex flex-col sm:flex-row sm:items-center gap-4" aria-label="Shop online">
          <Link to="/boutique" className="mx-btn mx-btn--ink">Shop ready-made bags</Link>
          <Link to="/commission" className="mx-btn">Design your own</Link>
        </section>
      </main>
      <StudioFooter />
    </div>
  );
}

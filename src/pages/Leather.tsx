import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import StudioHeader from '../components/StudioHeader';
import StudioFooter from '../components/StudioFooter';
import { PAGE_META } from '../lib/pageMeta';
import { STUDIO_INSTAGRAM_HANDLE, STUDIO_INSTAGRAM_URL } from '../lib/socialLinks';
import { formatLeatherPrice, type LeatherPiece } from '../lib/leatherPieces';

/**
 * Hook & Chain Leather: the sister store for leather bags.
 * Bags added in the studio's Leather tab show here with their prices; the
 * sign-up stays for people who want to hear about new pieces.
 * Only real photos of the bags: no stand-ins or generated images.
 */

type PublicPiece = Pick<LeatherPiece, 'id' | 'name' | 'size' | 'colour' | 'details' | 'price' | 'photos' | 'status'>;

function useLeatherPieces() {
  const [pieces, setPieces] = useState<PublicPiece[]>([]);
  useEffect(() => {
    let live = true;
    fetch('/api/public/leather-pieces')
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((j) => live && setPieces(Array.isArray(j?.data) ? j.data : []))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return pieces;
}

function PieceCard({ piece }: { piece: PublicPiece }) {
  const [shown, setShown] = useState(0);
  const photos = piece.photos || [];
  const soldOut = piece.status === 'sold-out';
  const facts = [piece.size, piece.colour].filter(Boolean).join(', ');
  const about = [piece.name, facts && `(${facts})`].filter(Boolean).join(' ');
  return (
    <article className="flex flex-col" data-testid="leather-piece">
      <div className="leather-plate relative aspect-[4/5] overflow-hidden">
        {photos[shown] ? (
          <img
            src={photos[shown]}
            alt={`${piece.name}${facts ? `, ${facts}` : ''}, leather bag by Hook & Chain`}
            className={`w-full h-full object-contain ${soldOut ? 'opacity-70' : ''}`}
            loading="lazy"
            decoding="async"
          />
        ) : null}
        {soldOut && <span className="absolute top-4 left-4 bg-[#241812] text-[#F2EBE0] text-[12px] px-3 py-1.5">Sold out</span>}
      </div>
      {/* Side by side, a bag with one photo keeps the thumbnail row's space so the names line up */}
      {photos.length <= 1 && <div className="hidden sm:block mt-3 h-[70px]" aria-hidden="true" />}
      {photos.length > 1 && (
        <div className="mt-3 flex gap-2" role="group" aria-label={`More photos of ${piece.name}`}>
          {photos.map((url, i) => (
            <button
              key={url}
              type="button"
              onClick={() => setShown(i)}
              aria-label={`Photo ${i + 1} of ${photos.length}`}
              aria-pressed={i === shown}
              className={`w-14 h-[70px] bg-[#F2ECE0] overflow-hidden border ${i === shown ? 'border-[#8E663A]' : 'border-[#8E663A]/15 hover:border-[#8E663A]/50'}`}
            >
              <img src={url} alt="" className="w-full h-full object-contain" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      <div className="mt-6 pb-3 border-b border-[#8E663A]/30 flex items-baseline justify-between gap-4">
        <h3 className="mx-display text-[28px] leading-tight">{piece.name}</h3>
        <p className="text-[20px] tabular-nums text-[#241812] shrink-0">{formatLeatherPrice(piece.price)}</p>
      </div>
      {facts && <p className="mt-3 text-[15px] text-[#6B5646]">{facts}{piece.status === 'made-to-order' ? ', made to order' : ''}</p>}
      {!facts && piece.status === 'made-to-order' && <p className="mt-3 text-[15px] text-[#6B5646]">Made to order</p>}
      {piece.details && <p className="mt-3 text-[16px] leading-relaxed text-[#4A3A2E]">{piece.details}</p>}
      <Link
        to={`/contact?about=${encodeURIComponent(soldOut ? `a bag like ${about}` : about)}`}
        className="mt-5 self-start mx-btn mx-btn--ink"
      >
        {soldOut ? 'Ask about one like it' : 'Ask about this bag'}
      </Link>
    </article>
  );
}

function usePageMeta() {
  useEffect(() => {
    const meta = PAGE_META.leather;
    const prevTitle = document.title;
    document.title = meta.title;
    const restore: Array<() => void> = [];
    const setAttr = (selector: string, create: () => HTMLElement, attr: string, value: string) => {
      let el = document.head.querySelector(selector) as HTMLElement | null;
      if (!el) {
        el = create();
        document.head.appendChild(el);
        const made = el;
        restore.push(() => made.remove());
      } else {
        const prev = el.getAttribute(attr);
        const kept = el;
        restore.push(() => (prev === null ? kept.removeAttribute(attr) : kept.setAttribute(attr, prev)));
      }
      el.setAttribute(attr, value);
    };
    const metaEl = (a: 'name' | 'property', k: string) => () => {
      const m = document.createElement('meta');
      m.setAttribute(a, k);
      return m;
    };
    setAttr('meta[name="description"]', metaEl('name', 'description'), 'content', meta.description);
    setAttr('meta[property="og:title"]', metaEl('property', 'og:title'), 'content', meta.title);
    setAttr('meta[property="og:description"]', metaEl('property', 'og:description'), 'content', meta.description);
    setAttr('meta[property="og:url"]', metaEl('property', 'og:url'), 'content', meta.canonical);
    setAttr('link[rel="canonical"]', () => {
      const l = document.createElement('link');
      l.setAttribute('rel', 'canonical');
      return l;
    }, 'href', meta.canonical);
    return () => {
      document.title = prevTitle;
      restore.reverse().forEach((fn) => fn());
    };
  }, []);
}

function SignupForm({ hasPieces = false }: { hasPieces?: boolean }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const toggle = (v: string) => setInterests((prev) => (prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Add your email so we can tell you when it opens.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/public/leather-signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), name: name.trim(), interests, website })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Couldn’t save your sign-up. Please try again.');
      setDone(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div role="status" data-testid="leather-signup-done">
        <p className="mx-display text-[30px] leading-tight text-[#F2EBE0]">You’re on the list.</p>
        <p className="mt-3 text-[15px] leading-relaxed text-[#CDBCA8]">
          {hasPieces ? 'We’ll email you when new leather bags are ready, before anyone else hears about them.' : 'We’ll email you when the first leather bags are ready, before anyone else hears about them.'}
        </p>
      </div>
    );
  }

  const input =
    'w-full min-h-[48px] px-4 bg-[#1B120D] border border-[#6E5442] text-[#F2EBE0] placeholder:text-[#9C8B7C] text-[15px] focus:outline-none focus:border-[#E6D3B3]';

  return (
    <form onSubmit={submit} noValidate className="space-y-4" data-testid="leather-signup">
      <p className="mx-display text-[28px] sm:text-[32px] leading-tight text-[#F2EBE0]">{hasPieces ? 'Hear about new pieces' : 'Hear about it first'}</p>
      <p className="text-[15px] leading-relaxed text-[#CDBCA8]">{hasPieces ? 'An email when new leather bags are ready. Nothing else.' : 'One email when the first bags are ready. Nothing else.'}</p>
      <div>
        <label htmlFor="leather-email" className="block text-[13px] text-[#E6D3B3] mb-1.5">Email</label>
        <input id="leather-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={input} data-testid="leather-email" />
      </div>
      <div>
        <label htmlFor="leather-name" className="block text-[13px] text-[#E6D3B3] mb-1.5">First name (optional)</label>
        <input id="leather-name" autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} className={input} />
      </div>
      <fieldset>
        <legend className="text-[13px] text-[#E6D3B3] mb-2">I’m most interested in (optional)</legend>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-6">
          {[
            ['ready-made', 'Ready-made bags'],
            ['custom', 'A bag made for me']
          ].map(([v, l]) => (
            <label key={v} className="inline-flex items-center gap-2.5 min-h-[44px] text-[15px] text-[#F2EBE0] cursor-pointer">
              <input type="checkbox" checked={interests.includes(v)} onChange={() => toggle(v)} className="w-4 h-4 accent-[#B9773F]" />
              {l}
            </label>
          ))}
        </div>
      </fieldset>
      {/* Left empty by people; bots fill it in */}
      <div aria-hidden="true" className="absolute -left-[10000px] w-px h-px overflow-hidden">
        <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
      </div>
      {error && <p className="text-[14px] text-[#F1B8A0]" role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="w-full sm:w-auto min-h-[52px] px-8 bg-[#F2EBE0] text-[#241812] text-[12px] uppercase tracking-[0.2em] hover:bg-[#E6D3B3] transition-colors disabled:opacity-60" data-testid="leather-submit">
        {busy ? 'Saving…' : hasPieces ? 'Tell me about new bags' : 'Tell me when it opens'}
      </button>
      <p className="text-[12px] text-[#9C8B7C]">We only use your email for this. Unsubscribe any time by replying.</p>
    </form>
  );
}

export default function Leather() {
  usePageMeta();
  const pieces = useLeatherPieces();
  const hasPieces = pieces.length > 0;
  return (
    <div className="min-h-screen flex flex-col leather-hide text-[#241812]">
      <StudioHeader overlay />
      <main className="flex-1">
        <section className="leather-hide relative text-[#F2EBE0] overflow-hidden" aria-labelledby="leather-heading">
          <div className="max-w-[1440px] mx-auto px-6 sm:px-10 pt-36 sm:pt-44 pb-20 sm:pb-28 grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-14 lg:gap-20 items-end">
            <div>
              <p className="mx-display text-[20px] text-[#C9A97E]">{hasPieces ? 'The first pieces' : 'Coming soon'}</p>
              <h1 id="leather-heading" className="leather-deboss mx-display !text-[#F2EBE0] text-[56px] sm:text-[88px] lg:text-[112px] leading-[0.95] mt-5">
                Hook &amp; Chain Leather
              </h1>
              <p className="mt-8 max-w-xl text-[18px] sm:text-[20px] leading-relaxed text-[#E6D3B3]">
                Leather bags, cut, stitched and finished by hand in our Dallas studio. The same hands as our crochet bags, working in a new material.
              </p>
            </div>

            {/* The sign-up sits on a lighter leather patch, stitched on */}
            <div className="leather-seam leather-patch relative p-7 sm:p-10">
              <SignupForm hasPieces={hasPieces} />
            </div>
          </div>
          {/* The hero ends like the edge of a bag: a row of saddle stitches, then the painted edge */}
          <div className="leather-stitch mx-6 sm:mx-10 mb-4" aria-hidden="true" />
          <div className="leather-edge" aria-hidden="true" />
        </section>

        {hasPieces && (
          <div className="leather-vellum">
            <section className="max-w-[1440px] mx-auto px-6 sm:px-10 py-20 sm:py-28" aria-labelledby="leather-bags">
              <h2 id="leather-bags" className="mx-display text-[40px] sm:text-[56px] leading-tight max-w-3xl">The bags</h2>
              <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-[#4A3A2E]">
                Each one is cut and stitched by hand in Dallas. Ask about a bag and we’ll reply with how to buy it, shipping or pickup.
              </p>
              <div
                className={`mt-12 grid grid-cols-1 gap-x-10 gap-y-16 ${
                  pieces.length === 1 ? 'max-w-xl' : pieces.length === 2 ? 'sm:grid-cols-2 max-w-5xl' : 'sm:grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {pieces.map((p) => (
                  <PieceCard key={p.id} piece={p} />
                ))}
              </div>
            </section>
          </div>
        )}

        <section className="leather-hide--saddle text-[#F2EBE0]" aria-labelledby="leather-coming">
          <div className="leather-edge rotate-180" aria-hidden="true" />
          <div className="max-w-[1440px] mx-auto px-6 sm:px-10 py-20 sm:py-28">
            <h2 id="leather-coming" className="leather-deboss mx-display !text-[#F2EBE0] text-[40px] sm:text-[56px] leading-tight max-w-3xl">{hasPieces ? 'How it works' : 'What’s coming'}</h2>
            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-x-16 gap-y-12 max-w-5xl">
              <div>
                <div className="leather-stitch" aria-hidden="true" />
                <h3 className="mx-display !text-[#F2EBE0] text-[28px] mt-6">Ready-made bags</h3>
                <p className="mt-3 text-[16px] leading-relaxed text-[#D9C8B2]">
                  {hasPieces
                    ? 'Pick a bag above and tap Ask about this bag. We’ll reply with how to pay, and you can have it shipped free or pick it up in Dallas.'
                    : 'Finished pieces you can buy and have shipped free, or pick up in Dallas, the same way our crochet bags work.'}
                </p>
              </div>
              <div>
                <div className="leather-stitch" aria-hidden="true" />
                <h3 className="mx-display !text-[#F2EBE0] text-[28px] mt-6">Made for you</h3>
                <p className="mt-3 text-[16px] leading-relaxed text-[#D9C8B2]">
                  {hasPieces
                    ? 'Choose the leather colour, thread and hardware, and we’ll make it to order. Ask about a bag like one above and tell us what you’d change.'
                    : 'Choose the leather colour, thread and hardware, and we’ll make it to order. Details when the first pieces are ready.'}
                </p>
              </div>
            </div>

            <div className="mt-20 border-t border-[#C9A97E]/25 pt-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6 max-w-5xl">
              <p className="text-[16px] leading-relaxed text-[#D9C8B2] max-w-xl">
                {hasPieces ? 'Our crochet bags are ready to ship too, and new leather work goes up on Instagram' : 'Until then, our crochet bags are ready to ship, and new leather work goes up on Instagram'}{' '}
                <a href={STUDIO_INSTAGRAM_URL} className="underline underline-offset-2 text-[#E3C595]">{STUDIO_INSTAGRAM_HANDLE}</a> first.
              </p>
              <Link to="/boutique" className="shrink-0 inline-flex items-center justify-center min-h-[52px] px-8 border border-[#C9A97E]/70 text-[#F2EBE0] text-[12px] uppercase tracking-[0.2em] hover:bg-[#C9A97E] hover:text-[#241812] transition-colors">Shop crochet bags</Link>
            </div>
          </div>
        </section>
      </main>
      <StudioFooter />
    </div>
  );
}

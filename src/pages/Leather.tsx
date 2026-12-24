import { photoAtWidth } from '../utils/cloudinary';
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import StudioHeader from '../components/StudioHeader';
import StudioFooter from '../components/StudioFooter';
import LeatherCheckout from '../components/shop/LeatherCheckout';
import ProductReviews from '../components/shop/ProductReviews';
import PreorderWaitlistForm from '../components/shop/PreorderWaitlistForm';
import { PAGE_META } from '../lib/pageMeta';
import { STUDIO_INSTAGRAM_HANDLE, STUDIO_INSTAGRAM_URL } from '../lib/socialLinks';
import { PREORDER_DEPOSIT_PERCENT, formatReadyDate } from '../lib/preorders';
import type { ProductReviewItem } from '../lib/shopBag';
import { useScrollCover } from '../lib/useScrollCover';
import { LEATHER_STATUS_LABEL, formatLeatherPrice, retouchedPhoto, type LeatherPiece } from '../lib/leatherPieces';

/**
 * Hook & Chain Leather: the sister store for leather bags.
 * Bags added in the studio's Leather tab show here with their prices; the
 * sign-up stays for people who want to hear about new pieces.
 * Only real photos of the bags: no stand-ins or generated images.
 */

// The cover photo: a close-up of the Belgrave 31, cropped from the studio's own photo (IMG_2867).
// The only retouch is on the turn-lock ring, where the photographer's reflection was removed.
// Both crops stay inside the bag, so the screen is all leather, stitching and the turn-lock.
const coverPhoto = (shape: 'tall' | 'wide', w: number) => `/leather-photos/belgrave-31-cover-${shape}-${w}.webp`;
const COVER_TALL_SET = [480, 820].map((w) => `${coverPhoto('tall', w)} ${w}w`).join(', ');
const COVER_WIDE_SET = [1200, 1800, 2400, 2900].map((w) => `${coverPhoto('wide', w)} ${w}w`).join(', ');

type PublicPiece = Pick<LeatherPiece, 'id' | 'name' | 'size' | 'colour' | 'details' | 'price' | 'photos' | 'status' | 'preorder' | 'preorderReady'>;

interface PreorderPlaces {
  limit: number;
  open: number;
  /** Only for someone who came through their own waitlist invitation. */
  invite?: { bagId: string; name: string; email: string; expiresAt: string };
}

/** How many preorder places are open. Asked for only when a bag takes preorders, or someone was invited. */
function usePreorderPlaces(wanted: boolean, inviteToken: string) {
  const [places, setPlaces] = useState<PreorderPlaces | null>(null);
  const load = useCallback(async () => {
    const res = await fetch(`/api/public/leather-preorders${inviteToken ? `?invite=${encodeURIComponent(inviteToken)}` : ''}`).catch(() => null);
    const json = res?.ok ? await res.json().catch(() => null) : null;
    if (json?.data) setPlaces(json.data);
  }, [inviteToken]);
  useEffect(() => {
    if (wanted) void load();
  }, [wanted, load]);
  return [places, load] as const;
}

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
  return [pieces, setPieces] as const;
}

/** Approved reviews from people who bought a leather bag. None show when they can't be read. */
function useLeatherReviews() {
  const [reviews, setReviews] = useState<ProductReviewItem[]>([]);
  useEffect(() => {
    let live = true;
    fetch('/api/public/reviews?material=leather')
      .then((r) => (r.ok ? r.json() : { reviews: [] }))
      .then((j) => live && setReviews(Array.isArray(j?.reviews) ? j.reviews : []))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return reviews;
}

/** Under a bag that can be made to order: when it would be ready, and a button to preorder or wait for a place. */
function PreorderOffer({ piece, places, about, alsoForSale, onPreorder, onJoinWaitlist }: {
  piece: PublicPiece;
  places: PreorderPlaces;
  about: string;
  alsoForSale: boolean;
  onPreorder: (piece: PublicPiece) => void;
  onJoinWaitlist: (piece: PublicPiece) => void;
}) {
  const canPreorder = places.open > 0 || Boolean(places.invite);
  const spots = places.invite ? 'A place is saved for you' : places.open === 1 ? '1 place open' : `${places.open} places open`;
  return (
    <div className="mt-5 pt-5 border-t border-[#8E663A]/30" data-testid="leather-preorder-offer">
      <p className="text-[16px] leading-relaxed text-[#4A3A2E]">
        {alsoForSale ? 'Or have one made for you' : 'Have one made for you'}, ready around {formatReadyDate(piece.preorderReady)}.{' '}
        {canPreorder ? `Pay ${PREORDER_DEPOSIT_PERCENT}% now and the rest when it’s ready.` : 'All the preorder places are taken right now.'}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button
          type="button"
          onClick={() => (canPreorder ? onPreorder(piece) : onJoinWaitlist(piece))}
          className={`mx-btn cursor-pointer ${alsoForSale ? '' : 'mx-btn--ink'}`}
          data-testid={canPreorder ? 'leather-preorder' : 'leather-join-waitlist'}
          aria-label={canPreorder ? `Preorder ${about}` : `Join the waitlist for ${about}`}
        >
          {canPreorder ? 'Preorder' : 'Join the waitlist'}
        </button>
        {canPreorder && <span className="text-[14px] text-[#6B5646]" data-testid="preorder-places">{spots}</span>}
      </div>
    </div>
  );
}

function PieceCard({ piece, places, onBuy, onPreorder, onJoinWaitlist }: {
  piece: PublicPiece;
  places: PreorderPlaces | null;
  onBuy: (piece: PublicPiece) => void;
  onPreorder: (piece: PublicPiece) => void;
  onJoinWaitlist: (piece: PublicPiece) => void;
}) {
  const [shown, setShown] = useState(0);
  const photos = (piece.photos || []).map(retouchedPhoto);
  const soldOut = piece.status === 'sold-out';
  const onHold = piece.status === 'on-hold';
  const canBuy = piece.status === 'available' && piece.price > 0;
  const takesPreorders = Boolean(piece.preorder && places);
  const facts = [piece.size, piece.colour].filter(Boolean).join(', ');
  const about = [piece.name, facts && `(${facts})`].filter(Boolean).join(' ');
  return (
    <article className="flex flex-col" data-testid="leather-piece">
      <div className="leather-plate relative aspect-[4/5] overflow-hidden">
        {photos[shown] ? (
          <img
            src={photoAtWidth(photos[shown], 1200)}
            alt={`${piece.name}${facts ? `, ${facts}` : ''}, leather bag by Hook & Chain`}
            className={`w-full h-full object-contain ${soldOut ? 'opacity-70' : ''}`}
            loading="lazy"
            decoding="async"
          />
        ) : null}
        {(soldOut || onHold) && (
          <span className={`absolute top-4 left-4 text-[12px] px-3 py-1.5 ${soldOut ? 'bg-[#241812] text-[#F2EBE0]' : 'bg-[#F2EBE0] text-[#241812] border border-[#8E663A]'}`} data-testid="leather-tag">
            {LEATHER_STATUS_LABEL[piece.status]}
          </span>
        )}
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
              <img src={photoAtWidth(url, 400)} alt="" className="w-full h-full object-contain" loading="lazy" />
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
      {takesPreorders && !canBuy && (
        <PreorderOffer piece={piece} places={places!} about={about} alsoForSale={false} onPreorder={onPreorder} onJoinWaitlist={onJoinWaitlist} />
      )}
      <div className={`${takesPreorders && !canBuy ? 'mt-3' : 'mt-5'} flex flex-wrap items-center gap-x-6 gap-y-2`}>
        {canBuy && (
          <button type="button" onClick={() => onBuy(piece)} className="mx-btn mx-btn--ink cursor-pointer" data-testid="leather-buy" aria-label={`Buy ${about}`}>
            Buy this bag
          </button>
        )}
        <Link
          to={`/contact?about=${encodeURIComponent(soldOut ? `a bag like ${about}` : onHold ? `being next in line for ${about}` : about)}`}
          className={canBuy || takesPreorders ? 'inline-flex items-center min-h-[44px] text-[15px] underline underline-offset-4 decoration-[#8E663A]/60 hover:decoration-[#8E663A]' : 'mx-btn mx-btn--ink'}
        >
          {takesPreorders && !canBuy ? 'Ask a question' : soldOut ? 'Ask about one like it' : onHold ? 'Ask to be next in line' : canBuy ? 'Ask a question' : 'Ask about this bag'}
        </Link>
      </div>
      {takesPreorders && canBuy && (
        <PreorderOffer piece={piece} places={places!} about={about} alsoForSale onPreorder={onPreorder} onJoinWaitlist={onJoinWaitlist} />
      )}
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
  const [pieces, setPieces] = useLeatherPieces();
  const reviews = useLeatherReviews();
  const [buying, setBuying] = useState<PublicPiece | null>(null);
  const markSold = (id: string) => setPieces((list) => list.map((p) => (p.id === id ? { ...p, status: 'sold-out' as const } : p)));
  const hasPieces = pieces.length > 0;

  const [params, setParams] = useSearchParams();
  const inviteToken = params.get('invite') || '';
  const [places, reloadPlaces] = usePreorderPlaces(Boolean(inviteToken) || pieces.some((p) => p.preorder), inviteToken);
  const [preordering, setPreordering] = useState<PublicPiece | null>(null);
  const [joining, setJoining] = useState<{ piece: PublicPiece; justFilled: boolean } | null>(null);
  const invite = inviteToken ? places?.invite : undefined;

  // An invitation opens straight on the bag that person was waiting for.
  const invitedBag = invite && pieces.find((p) => p.id === invite.bagId && p.preorder);
  const [inviteOpened, setInviteOpened] = useState(false);
  useEffect(() => {
    if (!invitedBag || inviteOpened) return;
    setInviteOpened(true);
    setPreordering(invitedBag);
  }, [invitedBag, inviteOpened]);

  const preorderPlaced = () => {
    // The invitation is used up, so the address goes back to the plain page.
    if (inviteToken) setParams({}, { replace: true });
    else void reloadPlaces();
  };
  const { coverRef, scrollPastCover } = useScrollCover();
  return (
    <div className="min-h-screen flex flex-col leather-hide text-[#241812]">
      <StudioHeader overlay />
      <main className="flex-1">
        {/* The cover works like the home page's: full screen at first, then it zooms out and fades
            as you scroll, with the bags underneath. */}
        <section ref={coverRef} aria-labelledby="leather-heading" className="mx-cover relative">
          <div className="mx-cover__stage overflow-hidden leather-hide">
            <picture className="mx-cover__img block w-full h-full">
              <source media="(max-width: 767px)" srcSet={COVER_TALL_SET} sizes="100vw" />
              <img
                src={coverPhoto('wide', 1800)}
                srcSet={COVER_WIDE_SET}
                sizes="100vw"
                alt="Close-up of a brown leather bag by Hook & Chain: saddle stitching and a silver turn-lock"
                width={2900}
                height={1950}
                loading="eager"
                {...({ fetchpriority: 'high' } as Record<string, string>)}
                decoding="async"
                className="mx-cover__photo w-full h-full object-cover"
                onError={(e) => {
                  // Without the photo the cover is still the leather texture and the headline.
                  e.currentTarget.style.visibility = 'hidden';
                }}
              />
            </picture>
            <div className="mx-cover__scrim absolute inset-0 pointer-events-none" />
            <div className="mx-cover__copy absolute inset-0 text-[#F2EBE0] px-5 sm:px-12 lg:px-16 min-[1440px]:!pl-[calc((100%_-_1440px)/2_+_2.5rem)] pt-[148px] md:pt-[88px] pb-[5svh] md:pb-[9svh] flex flex-col justify-between md:justify-end">
              <div className="max-w-[560px]">
                <h1 id="leather-heading" className="mx-display !text-[#F2EBE0] text-[44px] sm:text-[72px] lg:text-[92px] tracking-[-0.01em]">
                  <span className="mx-cover__line"><span>Hook &amp; Chain</span></span>
                  <span className="mx-cover__line"><span>Leather</span></span>
                </h1>
              </div>
              <div className="mx-cover__actions mt-8 md:mt-6 w-full max-w-[560px]">
                <p className="mb-6 md:mb-9 max-w-[420px] text-[17px] sm:text-[18px] leading-relaxed text-[#F2EBE0]">
                  Cut, stitched and finished by hand in our Dallas studio.
                </p>
                <a href={hasPieces ? '#leather-bags' : '#leather-news'} className="mx-btn mx-btn--solid-light w-full sm:w-auto !px-10">
                  {hasPieces ? 'See the bags' : 'Hear about it first'}
                </a>
              </div>
            </div>
            <button
              type="button"
              onClick={scrollPastCover}
              className="mx-cover__cue absolute bottom-5 left-1/2 -translate-x-1/2 min-h-[44px] min-w-[44px] hidden md:flex flex-col items-center gap-2 text-[#F2EBE0]/85 hover:text-[#F2EBE0]"
              aria-label="Scroll to see the leather bags"
            >
              <span className="mx-label">Scroll</span>
              <span className="block w-px h-8 bg-current origin-top animate-[mx-cue_2.2s_ease-in-out_infinite]" />
            </button>
          </div>
        </section>

        {hasPieces && (
          <div className="leather-vellum">
            <section className="max-w-[1440px] mx-auto px-6 sm:px-10 py-14 sm:py-24" aria-labelledby="leather-bags">
              <h2 id="leather-bags" className="scroll-mt-40 lg:scroll-mt-28 mx-display text-[40px] sm:text-[56px] leading-tight max-w-3xl">The bags</h2>
              <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-[#4A3A2E]">
                Each one is cut and stitched by hand in Dallas. Shipping is free, or you can pick yours up at the studio.
              </p>
              {inviteToken && places && (
                <p className="mt-6 max-w-2xl p-4 border border-[#8E663A]/50 bg-[#F2EBE0] text-[16px] leading-relaxed" role="status" data-testid="invite-note">
                  {invite
                    ? `Hi ${invite.name.split(/\s+/)[0]}, your preorder place is saved until ${new Date(invite.expiresAt).toLocaleString('en-US', { weekday: 'long', hour: 'numeric', minute: '2-digit' })}. Choose Preorder under your bag.`
                    : <>This invitation has run out or was already used. <Link to="/contact?about=my%20preorder%20invitation" className="underline underline-offset-4">Message us</Link> and we’ll help.</>}
                </p>
              )}
              <div
                className={`mt-12 grid grid-cols-1 gap-x-10 gap-y-16 ${
                  pieces.length === 1 ? 'max-w-xl' : pieces.length === 2 ? 'sm:grid-cols-2 max-w-5xl' : 'sm:grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {pieces.map((p) => (
                  <PieceCard key={p.id} piece={p} places={places} onBuy={setBuying} onPreorder={setPreordering} onJoinWaitlist={(piece) => setJoining({ piece, justFilled: false })} />
                ))}
              </div>
              <ProductReviews reviews={reviews} namesBags />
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
                    ? 'Pick a bag above and pay by card. We’ll ship it free in 3–5 business days, or you can pick it up in Dallas.'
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

        <section id="leather-news" className="leather-hide text-[#F2EBE0] scroll-mt-32 lg:scroll-mt-20" aria-label="Email sign-up">
          <div className="leather-stitch mx-6 sm:mx-10" aria-hidden="true" />
          <div className="max-w-[1440px] mx-auto px-6 sm:px-10 py-20 sm:py-28">
            {/* The sign-up sits on a lighter leather patch, stitched on */}
            <div className="leather-seam leather-patch relative max-w-2xl mx-auto p-7 sm:p-10">
              <SignupForm hasPieces={hasPieces} />
            </div>
          </div>
        </section>
      </main>
      <StudioFooter />
      {buying && <LeatherCheckout bag={buying} onClose={() => setBuying(null)} onSold={markSold} />}
      {preordering && (
        <LeatherCheckout
          key={preordering.id}
          bag={preordering}
          preorder={{
            readyDate: preordering.preorderReady || '',
            invite: invite && { token: inviteToken, name: invite.name, email: invite.email },
            onFull: () => {
              setJoining({ piece: preordering, justFilled: true });
              setPreordering(null);
              void reloadPlaces();
            }
          }}
          onClose={() => setPreordering(null)}
          onSold={preorderPlaced}
        />
      )}
      {joining && (
        <PreorderWaitlistForm
          bag={joining.piece}
          justFilled={joining.justFilled}
          onClose={() => setJoining(null)}
          onPlaceOpen={() => {
            setPreordering(joining.piece);
            setJoining(null);
            void reloadPlaces();
          }}
        />
      )}
    </div>
  );
}

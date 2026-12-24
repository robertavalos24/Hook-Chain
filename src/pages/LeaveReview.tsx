import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Star } from 'lucide-react';
import { StudioHeader } from '../components/StudioHeader';
import { StudioFooter } from '../components/StudioFooter';
import { shrinkPhoto } from '../lib/shrinkPhoto';

type Eligibility = { eligible: boolean; alreadyReviewed: boolean; bagName: string; firstName: string; leather?: boolean };
/** "away": the order can't be looked up right now, which says nothing about the order. */
type Phase = 'loading' | 'form' | 'sent' | 'done-before' | 'not-yet' | 'missing' | 'away';

export default function LeaveReview() {
  const { orderId = '' } = useParams<{ orderId: string }>();
  const [phase, setPhase] = useState<Phase>('loading');
  const [tries, setTries] = useState(0);
  const [bagName, setBagName] = useState('');
  const [leather, setLeather] = useState(false);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [firstName, setFirstName] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // Optional photo: uploaded as soon as it's chosen, shown only after the studio approves the review
  const [photoEnabled, setPhotoEnabled] = useState(false);
  const [photoPreview, setPhotoPreview] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState('');

  useEffect(() => {
    fetch('/api/public/review-photo/status')
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then((d) => setPhotoEnabled(Boolean(d?.enabled)))
      .catch(() => setPhotoEnabled(false));
  }, []);

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    setPhotoError('');
    setPhotoUrl('');
    setPhotoBusy(true);
    try {
      const dataUrl = await shrinkPhoto(file);
      setPhotoPreview(dataUrl);
      const res = await fetch('/api/public/review-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, dataUrl })
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.url) throw new Error(body.error || 'The photo didn’t upload. Please try again.');
      setPhotoUrl(String(body.url));
    } catch (err: any) {
      setPhotoError(err.message);
      setPhotoPreview('');
    } finally {
      setPhotoBusy(false);
    }
  };

  useEffect(() => {
    document.title = 'Review your bag | Hook & Chain';
    let active = true;
    setPhase('loading');
    fetch(`/api/public/review-eligibility/${encodeURIComponent(orderId)}`)
      .then(async (res) => ({ ok: res.ok, status: res.status, body: await res.json().catch(() => ({})) }))
      .then(({ ok, status, body }) => {
        if (!active) return;
        if (!ok) return setPhase(status === 404 ? 'missing' : 'away');
        const e = body as Eligibility;
        setBagName(e.bagName || '');
        setFirstName(e.firstName || '');
        setLeather(e.leather === true);
        setPhase(e.alreadyReviewed ? 'done-before' : e.eligible ? 'form' : 'not-yet');
      })
      .catch(() => active && setPhase('away'));
    return () => { active = false; };
  }, [orderId, tries]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!rating) return setError('Choose a star rating.');
    if (!firstName.trim()) return setError('Add your first name.');
    if (text.trim().length < 10) return setError('Write at least a sentence about your bag.');
    if (photoBusy) return setError('Your photo is still uploading. One moment.');
    setSending(true);
    try {
      const res = await fetch('/api/public/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, rating, firstName: firstName.trim(), text: text.trim(), photoUrl })
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 409) return setPhase('done-before');
      if (!res.ok || !body.success) throw new Error(body.error || 'We couldn’t save your review. Please try again.');
      setPhase('sent');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const shown = hover || rating;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F0E8] text-[#1C1814]">
      <StudioHeader />
      <main className="flex-1 w-full max-w-xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
        {phase === 'loading' && <p className="text-center text-[15px] text-[#6B5D4F]" data-page-loading>Finding your order…</p>}

        {phase === 'form' && (
          <form noValidate onSubmit={submit} className="space-y-8">
            <div>
              <h1 className="mx-display mx-mask text-[44px] sm:text-[56px]"><span>How is your bag?</span></h1>
              <p className="mt-4 text-[15px] leading-relaxed text-[#4A4037]">
                {bagName ? <>Tell us about your <span className="text-[#1C1814]">{bagName}</span>. </> : null}
                Your review appears on the shop once we’ve read it.
              </p>
            </div>

            <fieldset>
              <legend className="text-[13px] font-medium mb-2">Your rating</legend>
              <div className="flex gap-1" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Star rating">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={rating === n}
                    aria-label={`${n} star${n > 1 ? 's' : ''}`}
                    onMouseEnter={() => setHover(n)}
                    onClick={() => setRating(n)}
                    className="p-1.5 min-h-[44px] min-w-[44px] flex items-center justify-center"
                  >
                    <Star size={28} strokeWidth={1.25} className={n <= shown ? 'fill-[#7A5D33] text-[#7A5D33]' : 'text-[#1C1814]/30'} />
                  </button>
                ))}
              </div>
            </fieldset>

            <label className="block">
              <span className="text-[13px] font-medium">First name</span>
              <input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                maxLength={40}
                className="mt-1 w-full px-3.5 py-3 text-[15px] bg-white border border-[#1C1814]/15 focus:outline-none focus:border-[#7A5D33]"
              />
              <span className="block mt-1 text-[12px] text-[#6B5D4F]">Only your first name is shown.</span>
            </label>

            <label className="block">
              <span className="text-[13px] font-medium">Your review</span>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={5}
                maxLength={1500}
                placeholder="How does it feel to carry? Where have you worn it?"
                className="mt-1 w-full px-3.5 py-3 text-[15px] leading-relaxed bg-white border border-[#1C1814]/15 focus:outline-none focus:border-[#7A5D33]"
              />
            </label>

            {photoEnabled && (
              <div data-testid="review-photo">
                <span className="text-[13px] font-medium">Add a photo of your bag (optional)</span>
                {photoPreview ? (
                  <div className="mt-2 flex items-center gap-4">
                    <img src={photoPreview} alt="Your photo" className="w-24 h-28 object-cover border border-[#1C1814]/15" />
                    <div className="text-[13px] text-[#4A4037] space-y-1">
                      <p>{photoBusy ? 'Uploading…' : photoUrl ? 'Added.' : ''}</p>
                      {!photoBusy && (
                        <button
                          type="button"
                          onClick={() => {
                            setPhotoPreview('');
                            setPhotoUrl('');
                          }}
                          className="underline underline-offset-2 min-h-[36px]"
                        >
                          Remove photo
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <label className="mt-2 flex items-center justify-center min-h-[64px] px-4 border border-dashed border-[#1C1814]/30 bg-white text-[14px] text-[#4A4037] cursor-pointer hover:border-[#7A5D33]">
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      data-testid="review-photo-input"
                      onChange={(e) => {
                        void pickPhoto(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                    Choose a photo
                  </label>
                )}
                {photoError && <p className="mt-1 text-[13px] text-red-800" role="alert">{photoError}</p>}
                <p className="mt-1 text-[12px] text-[#6B5D4F]">It shows with your review once we’ve read it.</p>
              </div>
            )}

            {error && <p role="alert" className="text-[14px] text-red-800 bg-red-50 border border-red-200 px-3 py-2">{error}</p>}

            <button type="submit" disabled={sending || photoBusy} className="mx-btn mx-btn--ink w-full disabled:opacity-60">
              {sending ? 'Sending…' : 'Send review'}
            </button>
          </form>
        )}

        {phase !== 'form' && phase !== 'loading' && (
          <div className="text-center">
            <h1 className="mx-display mx-mask text-[40px] sm:text-[52px]">
              <span>
                {phase === 'sent' && 'Thank you'}
                {phase === 'done-before' && 'Already reviewed'}
                {phase === 'not-yet' && 'Not quite yet'}
                {phase === 'missing' && 'Order not found'}
                {phase === 'away' && 'We can’t look up your order right now'}
              </span>
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed text-[#4A4037] max-w-md mx-auto">
              {phase === 'sent' && 'Your review is with us. It will appear on the shop once we’ve read it.'}
              {phase === 'done-before' && 'A review has already been left for this order. Thank you for taking the time.'}
              {phase === 'not-yet' && 'Reviews open once your order has been paid. Please try again after your bag arrives.'}
              {phase === 'missing' && 'Check the link in your email, or contact us and we’ll help.'}
              {phase === 'away' && 'Your order isn’t affected. Please try again in a moment.'}
            </p>
            <div className="mt-8 flex justify-center gap-3">
              {phase === 'away' ? (
                <button type="button" onClick={() => setTries((n) => n + 1)} className="mx-btn mx-btn--ink">Try again</button>
              ) : (
                <Link to={leather ? '/leather' : '/boutique'} className="mx-btn mx-btn--ink">{leather ? 'See the leather bags' : 'See the shop'}</Link>
              )}
              {phase === 'missing' && <Link to="/contact" className="mx-btn">Contact us</Link>}
            </div>
          </div>
        )}
      </main>
      <StudioFooter />
    </div>
  );
}

import React, { useState } from 'react';

const field =
  'w-full min-h-[48px] px-4 bg-transparent border border-[#1C1814]/30 text-[#1C1814] text-[16px] focus:outline-none focus:border-[#1C1814]';
const fieldLabel = 'block text-[13px] text-[#4A4037] mb-1.5 text-left';

/** Email sign-up for new crochet bags. The leather page has its own form and its own list. */
export default function CrochetSignup() {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [saving, setSaving] = useState(false);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState('');

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Add your email so we can tell you about new bags.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/public/crochet-signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), name: name.trim(), website })
      });
      const reply = await res.json().catch(() => ({}));
      if (res.ok && reply?.success) setJoined(true);
      else setError(reply?.error || 'Your email wasn’t saved. Please try again in a moment.');
    } catch {
      setError('Your email wasn’t saved. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby="crochet-news-title" className="relative border-y border-[#DDD3C4] px-6 py-16 sm:py-20" data-testid="crochet-signup">
      <div className="max-w-xl mx-auto text-center">
        {joined ? (
          <div role="status" data-testid="crochet-signup-done">
            <h2 id="crochet-news-title" className="mx-display text-[32px] sm:text-[40px] text-[#1C1814]">You’re on the list</h2>
            <p className="mt-3 text-[16px] leading-relaxed text-[#4A4037]">We’ll email you when new crochet bags are ready.</p>
          </div>
        ) : (
          <>
            <h2 id="crochet-news-title" className="mx-display text-[32px] sm:text-[40px] text-[#1C1814]">Hear about new bags</h2>
            <p className="mt-3 text-[16px] leading-relaxed text-[#4A4037]">An email when new crochet bags are ready. Nothing else.</p>
            <form noValidate onSubmit={join} className="mt-8 space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="crochet-news-email" className={fieldLabel}>Email</label>
                  <input
                    id="crochet-news-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'crochet-news-error' : undefined}
                    className={field}
                  />
                </div>
                <div>
                  <label htmlFor="crochet-news-name" className={fieldLabel}>First name (optional)</label>
                  <input id="crochet-news-name" autoComplete="given-name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={field} />
                </div>
              </div>
              {/* Left empty by people; bots fill it in */}
              <div aria-hidden="true" className="absolute -left-[10000px] w-px h-px overflow-hidden">
                <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
              </div>
              {error && <p id="crochet-news-error" role="alert" className="text-[14px] text-red-800">{error}</p>}
              <button type="submit" disabled={saving} className="w-full sm:w-auto mx-btn mx-btn--ink !min-h-[52px] disabled:opacity-60 cursor-pointer" data-testid="crochet-signup-submit">
                {saving ? 'Saving…' : 'Tell me about new bags'}
              </button>
              <p className="text-[13px] text-[#6B5D4F]">We only use your email for this. Unsubscribe any time by replying.</p>
            </form>
          </>
        )}
      </div>
    </section>
  );
}

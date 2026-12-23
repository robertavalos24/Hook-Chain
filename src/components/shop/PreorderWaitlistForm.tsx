import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { INVITE_HOURS } from '../../lib/preorders';
import { useBodyScrollLock } from '../../lib/useBodyScrollLock';

const field =
  'w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm bg-white border border-[#DDD3C4] focus:outline-none focus:border-[#7A5D33] focus:ring-1 focus:ring-[#7A5D33]';
const fieldLabel = 'block text-[13px] font-medium text-[#1C1814] mb-1';

interface Props {
  bag: { id: string; name: string };
  /** The last place went while they were paying. */
  justFilled: boolean;
  onClose: () => void;
  /** A place opened in the meantime, so they can preorder after all. */
  onPlaceOpen: () => void;
}

/** Name and email for the next preorder place. Nothing is charged. */
export default function PreorderWaitlistForm({ bag, justFilled, onClose, onPlaceOpen }: Props) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [error, setError] = useState('');
  const [placesOpen, setPlacesOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [joined, setJoined] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useBodyScrollLock(true);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, []);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) return setError('Add your name so we know who to write to.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError('Add your email so we can tell you when a place opens.');
    setSaving(true);
    try {
      const res = await fetch('/api/public/leather-waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bagId: bag.id, name: name.trim(), email: email.trim(), website })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) setJoined(true);
      else {
        setPlacesOpen(Boolean(data.placesOpen));
        setError(data.error || 'You weren’t added to the waitlist. Please try again.');
      }
    } catch {
      setError('You weren’t added to the waitlist. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="mx-drawer fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 overscroll-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="waitlist-title"
      data-testid="waitlist-form"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={panelRef} tabIndex={-1} className="bg-[#F5F0E8] text-[#1C1814] w-full max-w-lg max-h-[92dvh] overflow-y-auto shadow-2xl mx-drawer__panel outline-none">
        <div className="p-4 sm:p-5 border-b border-[#DDD3C4] bg-white flex items-center justify-between">
          <h2 id="waitlist-title" className="mx-display text-[26px] sm:text-[28px]">{joined ? 'You’re on the waitlist' : 'Join the waitlist'}</h2>
          <button type="button" onClick={onClose} className="w-11 h-11 -mr-2 flex items-center justify-center hover:bg-[#F5F0E8] transition-colors cursor-pointer" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {joined ? (
          <div className="p-5 sm:p-6" role="status" data-testid="waitlist-joined">
            <p className="text-[16px] leading-relaxed text-[#4A4037]">
              We’ll email {email.trim()} when a place opens for you. It’s saved for {INVITE_HOURS} hours, so keep an eye on your inbox.
            </p>
            <button type="button" onClick={onClose} className="mt-6 mx-btn mx-btn--ink cursor-pointer">Keep browsing</button>
          </div>
        ) : (
          <form noValidate onSubmit={join} className="relative p-5 sm:p-6 space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <p className="text-[16px] leading-relaxed text-[#4A4037]">
              {justFilled && 'The last preorder place was just taken, and your card wasn’t charged. '}
              We make a small number of leather bags at a time. Leave your details and we’ll email you when it’s your turn to preorder the {bag.name}. There’s nothing to pay now.
            </p>
            <div>
              <label htmlFor="waitlist-name" className={fieldLabel}>Name</label>
              <input id="waitlist-name" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="waitlist-email" className={fieldLabel}>Email</label>
              <input id="waitlist-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
            </div>
            {/* Left empty by people; bots fill it in */}
            <div aria-hidden="true" className="absolute -left-[10000px] w-px h-px overflow-hidden">
              <label>Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
            </div>
            {error && <p role="alert" className="text-[14px] text-red-800" data-testid="waitlist-error">{error}</p>}
            {placesOpen ? (
              <button type="button" onClick={onPlaceOpen} className="w-full mx-btn mx-btn--ink !min-h-[52px] cursor-pointer">Preorder now</button>
            ) : (
              <button type="submit" disabled={saving} className="w-full mx-btn mx-btn--ink !min-h-[52px] disabled:opacity-50 cursor-pointer" data-testid="waitlist-submit">
                {saving ? 'Saving…' : 'Join the waitlist'}
              </button>
            )}
            <p className="text-[12px] text-[#6B5D4F]">We only use your email for this.</p>
          </form>
        )}
      </div>
    </div>
  );
}

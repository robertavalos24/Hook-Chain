import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useBodyScrollLock } from '../lib/useBodyScrollLock';

/**
 * "Add to Home Screen" for customers.
 * - iPhone / iPad: Safari has no install prompt a site can open, so we show the steps.
 * - Android (and desktop Chrome / Edge): the browser's own install prompt, when it offers one;
 *   otherwise the menu steps.
 * Hidden once the site is already open from the home screen.
 */

type Platform = 'ios' | 'android' | 'desktop';

function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  // iPadOS reports itself as a Mac; a touch screen gives it away.
  const isIpadOs = /Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1;
  if (/iPhone|iPad|iPod/.test(ua) || isIpadOs) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

function isRunningFromHomeScreen(): boolean {
  if (typeof window === 'undefined') return false;
  const iosStandalone = Boolean((navigator as any).standalone);
  const displayStandalone = typeof window.matchMedia === 'function'
    && window.matchMedia('(display-mode: standalone)').matches;
  return iosStandalone || displayStandalone;
}

// Chrome fires this once per page load, sometimes before React has mounted, so keep it here.
let savedInstallPrompt: any = null;
const promptListeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    savedInstallPrompt = e;
    promptListeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    savedInstallPrompt = null;
    promptListeners.forEach((fn) => fn());
  });
}

const ShareIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="inline-block align-[-3px]">
    <path d="M12 3v12" />
    <path d="M8 7l4-4 4 4" />
    <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
  </svg>
);

const AddSquareIcon: React.FC = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="inline-block align-[-3px]">
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <path d="M12 8v8M8 12h8" />
  </svg>
);

export const AddToHomeScreenButton: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [platform] = useState<Platform>(detectPlatform);
  const [installed, setInstalled] = useState<boolean>(isRunningFromHomeScreen);
  const [canPrompt, setCanPrompt] = useState<boolean>(() => Boolean(savedInstallPrompt));
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useBodyScrollLock(open);

  useEffect(() => {
    const update = () => {
      setCanPrompt(Boolean(savedInstallPrompt));
      if (!savedInstallPrompt && isRunningFromHomeScreen()) setInstalled(true);
    };
    promptListeners.add(update);
    return () => { promptListeners.delete(update); };
  }, []);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Already on the home screen, or a computer whose browser can't install sites.
  if (installed || (platform === 'desktop' && !canPrompt)) return null;

  const handleClick = async () => {
    if (savedInstallPrompt) {
      const promptEvent = savedInstallPrompt;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === 'accepted') setInstalled(true);
      } catch (_) {
        setOpen(true);
        return;
      }
      savedInstallPrompt = null;
      setCanPrompt(false);
      return;
    }
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        data-testid="add-to-home-screen"
        className={`inline-flex items-center gap-3 min-h-[48px] pl-1.5 pr-4 rounded-xl border border-[#F5F0E8]/25 text-[14px] text-[#F5F0E8] hover:border-[#F5F0E8]/60 hover:bg-[#F5F0E8]/5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9B38C] ${className}`}
      >
        <img src="/apple-touch-icon.png?v=3" alt="" width={36} height={36} className="h-9 w-9 rounded-[9px]" loading="lazy" decoding="async" />
        Add Hook &amp; Chain to your Home Screen
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-[#1C1814]/55 px-3"
          onClick={() => setOpen(false)}
          data-testid="add-to-home-screen-sheet"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="a2hs-title"
            className="w-full max-w-[440px] max-h-full overflow-y-auto rounded-2xl bg-[#F5F0E8] text-[#1C1814] shadow-2xl p-6 pb-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-4">
              <img src="/apple-touch-icon.png?v=3" alt="" width={56} height={56} className="h-14 w-14 rounded-[14px] shadow-sm" />
              <div className="flex-1 min-w-0">
                <h2 id="a2hs-title" className="font-['Cormorant_Garamond',serif] text-[26px] leading-tight">Hook &amp; Chain on your Home Screen</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-[#4A4037]">Opens full screen, like an app. No download from the App Store.</p>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                className="-mt-1 -mr-1 h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-full hover:bg-[#1C1814]/5"
                aria-label="Close"
              >
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>

            {platform === 'ios' ? (
              <ol className="mt-6 space-y-4 text-[15px] leading-snug">
                <li className="flex gap-3">
                  <span className="h-6 w-6 shrink-0 rounded-full bg-[#1C1814] text-[#F5F0E8] text-[12px] inline-flex items-center justify-center">1</span>
                  <span>Tap the Share button <ShareIcon /> in Safari. On newer iPhones it’s under the <strong>•••</strong> button.</span>
                </li>
                <li className="flex gap-3">
                  <span className="h-6 w-6 shrink-0 rounded-full bg-[#1C1814] text-[#F5F0E8] text-[12px] inline-flex items-center justify-center">2</span>
                  <span>Scroll down and tap <strong>Add to Home Screen</strong> <AddSquareIcon />.</span>
                </li>
                <li className="flex gap-3">
                  <span className="h-6 w-6 shrink-0 rounded-full bg-[#1C1814] text-[#F5F0E8] text-[12px] inline-flex items-center justify-center">3</span>
                  <span>Tap <strong>Add</strong>. The Hook &amp; Chain icon appears with your apps.</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-6 space-y-4 text-[15px] leading-snug">
                <li className="flex gap-3">
                  <span className="h-6 w-6 shrink-0 rounded-full bg-[#1C1814] text-[#F5F0E8] text-[12px] inline-flex items-center justify-center">1</span>
                  <span>Open your browser’s menu <strong>⋮</strong>.</span>
                </li>
                <li className="flex gap-3">
                  <span className="h-6 w-6 shrink-0 rounded-full bg-[#1C1814] text-[#F5F0E8] text-[12px] inline-flex items-center justify-center">2</span>
                  <span>Tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.</span>
                </li>
                <li className="flex gap-3">
                  <span className="h-6 w-6 shrink-0 rounded-full bg-[#1C1814] text-[#F5F0E8] text-[12px] inline-flex items-center justify-center">3</span>
                  <span>Tap <strong>Add</strong> or <strong>Install</strong> to confirm.</span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-7 w-full h-12 rounded-xl bg-[#1C1814] text-[#F5F0E8] text-[14px] font-medium hover:bg-[#1C1814]/90"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default AddToHomeScreenButton;

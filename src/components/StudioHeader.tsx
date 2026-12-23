import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { canAnimatePageChange, playPageChange } from '../lib/pageChange';

const LOGO_TAP_WINDOW_MS = 1500;
let moduleLogoTapCount = 0;
let moduleLogoTapTimer: ReturnType<typeof setTimeout> | null = null;

function getLogoTapCount(): number {
  if (typeof window !== 'undefined' && typeof (window as any).__hcLogoTapCount === 'number') {
    return (window as any).__hcLogoTapCount;
  }
  return moduleLogoTapCount;
}

function setLogoTapCount(count: number): void {
  moduleLogoTapCount = count;
  if (typeof window !== 'undefined') {
    (window as any).__hcLogoTapCount = count;
  }
}

function clearLogoTapTimer(): void {
  if (moduleLogoTapTimer) {
    clearTimeout(moduleLogoTapTimer);
    moduleLogoTapTimer = null;
  }
  if (typeof window !== 'undefined' && (window as any).__hcLogoTapTimer) {
    clearTimeout((window as any).__hcLogoTapTimer);
    (window as any).__hcLogoTapTimer = null;
  }
}

export function handleStudioLogoPointerUp(
  navigate: (path: string) => void,
  nativeEvent?: PointerEvent | Event
): void {
  if (nativeEvent) {
    if ((nativeEvent as any).__hcLogoHandled) return;
    if (
      'button' in nativeEvent &&
      (nativeEvent as PointerEvent).pointerType === 'mouse' &&
      (nativeEvent as PointerEvent).button !== 0
    ) {
      return;
    }
    (nativeEvent as any).__hcLogoHandled = true;
  }

  const activeNavigate =
    (typeof window !== 'undefined' && (window as any).__hcNavigate) || navigate;

  const nextCount = getLogoTapCount() + 1;
  setLogoTapCount(nextCount);
  clearLogoTapTimer();

  if (nextCount >= 3) {
    setLogoTapCount(0);
    activeNavigate('/admin');
    return;
  }

  // The first tap goes home straight away (it used to wait out the whole tap window).
  // The count keeps going, so two more taps within the window still open the studio sign-in.
  if (nextCount === 1) {
    const onHome = typeof window !== 'undefined' && window.location.pathname === '/';
    if (onHome) {
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (canAnimatePageChange('/')) {
      playPageChange(activeNavigate, new URL('/', window.location.href));
    } else {
      activeNavigate('/');
      window.scrollTo(0, 0);
    }
  }

  const timer = setTimeout(() => {
    setLogoTapCount(0);
    moduleLogoTapTimer = null;
    if (typeof window !== 'undefined') {
      (window as any).__hcLogoTapTimer = null;
    }
  }, LOGO_TAP_WINDOW_MS);

  moduleLogoTapTimer = timer;
  if (typeof window !== 'undefined') {
    (window as any).__hcLogoTapTimer = timer;
  }
}

export interface StudioHeaderProps {
  currentPath?: string;
  cartCount?: number;
  /** Transparent over a full-bleed hero until the visitor scrolls. */
  overlay?: boolean;
}

const LEFT_NAV = [
  { label: 'Ready-made', path: '/boutique' },
  { label: 'Custom order', path: '/commission' },
];

export type StudioStore = 'crochet' | 'leather';
export const storeForPath = (path: string): StudioStore => (path.startsWith('/leather') ? 'leather' : 'crochet');

// Each store opens on its full-screen landing photo, not on its list of bags.
const STORES: Array<{ id: StudioStore; label: string; path: string }> = [
  { id: 'crochet', label: 'Crochet', path: '/' },
  { id: 'leather', label: 'Leather', path: '/leather' },
];

/** Start at the top of the landing page. The animated page change already does this (and prevents the click's default). */
const openAtTop = (e: React.MouseEvent) => {
  if (!e.defaultPrevented) window.scrollTo(0, 0);
};

/** Switch between the two Hook & Chain stores: crochet bags and Hook & Chain Leather. */
export function StoreSwitch({
  size = 'small',
  onPick,
  light = false,
  testId = 'store-switch',
}: {
  size?: 'small' | 'large' | 'bar';
  onPick?: () => void;
  /** Light text over a photo (the see-through header): the chosen store gets a cream fill. */
  light?: boolean;
  testId?: string;
}) {
  const location = useLocation();
  const current = storeForPath(location.pathname);
  if (size === 'bar') {
    return (
      <div role="group" aria-label="Choose a store" data-testid={testId} className="flex w-full items-stretch border border-current/30">
        {STORES.map((st, i) => {
          const on = st.id === current;
          return (
            <Link
              key={st.id}
              to={st.path}
              onClick={openAtTop}
              aria-current={on ? 'true' : undefined}
              data-store={st.id}
              className={`flex-1 min-h-[44px] inline-flex items-center justify-center mx-label !text-[11px] transition-colors ${
                i > 0 ? 'border-l border-current/30' : ''
              } ${
                on
                  ? light
                    ? 'bg-[#F5F0E8] text-[#1C1814]'
                    : 'bg-[#1C1814] text-[#F5F0E8]'
                  : 'opacity-75 active:opacity-100'
              }`}
            >
              {st.label}
            </Link>
          );
        })}
      </div>
    );
  }
  const large = size === 'large';
  return (
    <div
      role="group"
      aria-label="Choose a store"
      data-testid={testId}
      className={`inline-flex items-stretch ${large ? 'w-full border border-[#1C1814]/25' : 'border border-current/30'}`}
    >
      {STORES.map((st, i) => {
        const on = st.id === current;
        return (
          <Link
            key={st.id}
            to={st.path}
            onClick={(e) => {
              openAtTop(e);
              onPick?.();
            }}
            aria-current={on ? 'true' : undefined}
            data-store={st.id}
            className={`${large ? 'flex-1 min-h-[52px] text-[15px]' : 'min-h-[36px] px-3.5 mx-label !text-[11px]'} inline-flex items-center justify-center transition-colors ${
              i > 0 ? 'border-l border-current/30' : ''
            } ${
              on
                ? large
                  ? 'bg-[#1C1814] text-[#F5F0E8]'
                  : 'bg-current/[0.12] opacity-100'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            {st.label}
          </Link>
        );
      })}
    </div>
  );
}
const RIGHT_NAV = [
  { label: 'Our story', path: '/about' },
  { label: 'Archive', path: '/archive' },
  { label: 'Contact', path: '/contact' },
];

export const StudioHeader: React.FC<StudioHeaderProps> = ({ overlay = false }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Close the menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  // Every page: the elegant wordmark at the top, the Hook&Chain logo once you scroll.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > (overlay ? window.innerHeight * 0.12 : 48));
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [overlay]);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileMenuOpen]);

  const isActive = (path: string) => location.pathname.startsWith(path);
  // Phones and tablets: on both landing pages and the shop, keep the store choice in view under the header.
  const showStoreBar = location.pathname === '/' || location.pathname === '/home' || location.pathname.startsWith('/boutique') || location.pathname.startsWith('/leather');
  const clear = overlay && !scrolled && !mobileMenuOpen;
  const ink = clear ? 'text-[#F5F0E8]' : 'text-[#1C1814]';

  const navLink = (item: { label: string; path: string }) => (
    <Link
      key={item.path}
      to={item.path}
      aria-current={isActive(item.path) ? 'page' : undefined}
      className="mx-label mx-link inline-flex items-center min-h-[44px] opacity-90 hover:opacity-100"
    >
      {item.label}
    </Link>
  );

  return (
    <header
      className={`${overlay ? 'fixed' : 'sticky'} top-0 inset-x-0 z-50 transition-[background-color,color,border-color] duration-500 ${ink} ${
        clear ? 'bg-transparent border-b border-transparent' : 'bg-[#F5F0E8] border-b border-[#1C1814]/10'
      }`}
    >
      <nav
        className="max-w-[1440px] mx-auto px-5 sm:px-10 h-[72px] sm:h-[84px] grid grid-cols-[1fr_auto_1fr] items-center"
        aria-label="Studio Global Navigation"
      >
        <div className="hidden lg:flex items-center gap-9">
          <StoreSwitch />
          {storeForPath(location.pathname) === 'crochet' && LEFT_NAV.map(navLink)}
        </div>
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center"
            aria-label={mobileMenuOpen ? 'Close Menu' : 'Open Menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} strokeWidth={1.25} /> : <Menu size={22} strokeWidth={1.25} />}
          </button>
        </div>

        {/* Wordmark (single tap: home · three taps: studio sign-in) */}
        <Link
          to="/"
          data-studio-logo="true"
          title="Hook & Chain Studio"
          onClick={(e) => {
            e.preventDefault();
          }}
          onPointerUp={(e) => {
            handleStudioLogoPointerUp(navigate, e.nativeEvent);
          }}
          aria-label="Hook & Chain, Dallas, Texas: home"
          data-logo-shown={scrolled ? 'true' : undefined}
          className="mx-brand cursor-pointer select-none touch-manipulation min-h-[44px] min-w-[44px] text-center"
        >
          <span className="mx-brand__text flex flex-col items-center" aria-hidden={scrolled || undefined}>
            <span className="font-['Cormorant_Garamond',serif] text-[22px] sm:text-[28px] leading-none tracking-[0.22em] whitespace-nowrap pl-[0.22em]">
              HOOK &amp; CHAIN
            </span>
            <span className="mx-label !text-[9px] sm:!text-[10px] !tracking-[0.42em] mt-1.5 opacity-70 pl-[0.42em]">Dallas, Texas</span>
          </span>
          <picture className="mx-brand__logo" aria-hidden={!scrolled || undefined}>
            <source type="image/webp" srcSet="/brand/wordmark.webp" />
            <img
              src="/brand/wordmark.png"
              alt=""
              width={520}
              height={141}
              decoding="async"
              draggable={false}
              className="h-[36px] sm:h-[46px] w-auto select-none"
            />
          </picture>
        </Link>

        <div className="hidden lg:flex items-center justify-end gap-9">{RIGHT_NAV.map(navLink)}</div>
        <div className="lg:hidden flex justify-end">
          <Link to={storeForPath(location.pathname) === 'leather' ? '/leather' : '/boutique'} className="mx-label min-h-[44px] inline-flex items-center">Shop</Link>
        </div>
      </nav>

      {showStoreBar && !mobileMenuOpen && (
        <div className="lg:hidden max-w-[1440px] mx-auto px-5 sm:px-10 pb-3">
          <StoreSwitch size="bar" light={clear} testId="store-bar" />
        </div>
      )}

      {/* Full-screen menu (phones and tablets) */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[72px] sm:top-[84px] bottom-0 bg-[#F5F0E8] text-[#1C1814] px-8 pt-10 pb-12 flex flex-col overflow-y-auto">
          <p className="mx-label !text-[10px] text-[#6B5D4F] mb-3">Shop</p>
          <StoreSwitch size="large" onPick={() => setMobileMenuOpen(false)} />
          <ul className="flex flex-col gap-1 mt-8">
            {[{ label: 'Home', path: '/' }, ...LEFT_NAV, ...RIGHT_NAV, { label: 'Policies', path: '/policies' }].map((item) => (
              <li key={item.path}>
                <Link
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-baseline gap-4 py-3 min-h-[44px] border-b border-[#1C1814]/10"
                >
                  <span className="font-['Cormorant_Garamond',serif] text-[34px] leading-none">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-auto pt-10 flex items-center justify-between mx-label !text-[10px] text-[#6B5D4F]">
            <span>Dallas, TX 75219</span>
            <span>LGBTQ+ &amp; Latinx Owned</span>
          </div>
        </div>
      )}
    </header>
  );
};

export default StudioHeader;

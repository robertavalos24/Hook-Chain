import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Sparkles } from 'lucide-react';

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

  const timer = setTimeout(() => {
    const finalCount = getLogoTapCount();
    setLogoTapCount(0);
    moduleLogoTapTimer = null;
    if (typeof window !== 'undefined') {
      (window as any).__hcLogoTapTimer = null;
    }
    if (finalCount === 1) {
      const nav =
        (typeof window !== 'undefined' && (window as any).__hcNavigate) || activeNavigate;
      nav('/');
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
}

export const StudioHeader: React.FC<StudioHeaderProps> = ({ cartCount = 0 }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile drawer on route transition
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  const navItems = [
    { label: 'Home', path: '/' },
    { label: 'Shop Ready-to-Ship', path: '/boutique' },
    { label: 'Studio Archive', path: '/archive' },
    { label: 'Custom Commission', path: '/commission' },
    { label: 'Our Story', path: '/about' },
    { label: 'Contact', path: '/contact' }
  ];

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/' || location.pathname === '/home';
    return location.pathname.startsWith(path);
  };

  return (
    <header className="sticky top-0 z-50 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#1C1917]/10 transition-colors">
      <nav 
        className="max-w-[1400px] 2xl:max-w-[1680px] 3xl:max-w-[1840px] mx-auto px-4 sm:px-8 md:px-12 2xl:px-16 py-4 sm:py-5 flex items-center justify-between"
        aria-label="Studio Global Navigation"
      >
        {/* Logo and Atelier Monogram (with 3-click admin trigger) */}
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
          className="flex items-center gap-3 group cursor-pointer select-none touch-manipulation min-h-[44px] min-w-[44px] items-center"
        >
          <img
            src="/icon.svg"
            alt="Hook & Chain Monogram"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#1C1917]/20 object-contain bg-white shadow-2xs transition-transform duration-300 group-hover:scale-105"
            onError={(e) => {
              const img = e.currentTarget;
              if (!img.dataset.fallback) {
                img.dataset.fallback = 'true';
                img.src = '/ICON.jpg';
              }
            }}
          />
          <span className="font-serif text-xl sm:text-2xl tracking-widest font-light text-[#1C1917]">
            HOOK <span className="italic font-normal">&amp;</span> CHAIN
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        <div className="hidden lg:flex items-center gap-6 xl:gap-8 text-xs uppercase tracking-[0.2em] font-semibold">
          {navItems.map((item) => {
            const active = isActive(item.path);
            const isCommission = item.path === '/commission';
            
            if (isCommission) {
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className="border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-4 py-2.5 hover:bg-[#008080] hover:border-[#008080] transition-all duration-300 shadow-2xs min-h-[44px] inline-flex items-center justify-center cursor-pointer"
                >
                  {item.label}
                </Link>
              );
            }

            return (
              <Link
                key={item.path}
                to={item.path}
                className={`py-2 transition-colors min-h-[44px] inline-flex items-center cursor-pointer relative ${
                  active
                    ? 'text-[#008080] font-bold after:content-[""] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-[#008080]'
                    : 'text-[#1C1917]/80 hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Mobile Hamburger Toggle Button */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2.5 rounded-lg border border-[#1C1917]/15 bg-white text-[#1C1917] hover:bg-[#FAF8F5] transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close Menu' : 'Open Menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#1C1917]/10 bg-[#FAF8F5] px-6 py-6 shadow-xl animate-fadeIn">
          <div className="flex flex-col space-y-4">
            {navItems.map((item) => {
              const active = isActive(item.path);
              const isCommission = item.path === '/commission';

              if (isCommission) {
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className="border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-5 py-3.5 text-center text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#008080] transition-all min-h-[44px] flex items-center justify-center cursor-pointer"
                  >
                    {item.label}
                  </Link>
                );
              }

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`text-xs uppercase tracking-[0.2em] font-semibold py-3 border-b border-[#1C1917]/10 min-h-[44px] flex items-center cursor-pointer ${
                    active ? 'text-[#008080] font-bold' : 'text-[#1C1917]/85 hover:text-[#1C1917]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
          <div className="mt-6 pt-4 border-t border-[#1C1917]/15 flex items-center justify-between text-[11px] font-mono text-[#1C1917]/70">
            <span>Dallas, TX 75219</span>
            <span>LGBTQ+ &amp; Latinx Owned</span>
          </div>
        </div>
      )}
    </header>
  );
};

export default StudioHeader;

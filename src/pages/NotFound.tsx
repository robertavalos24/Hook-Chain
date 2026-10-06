import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShoppingBag, Sparkles } from 'lucide-react';

export default function NotFound() {
  useEffect(() => {
    document.title = 'Page Not Found | Hook & Chain Dallas';
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] font-sans antialiased selection:bg-[#008080] selection:text-white flex flex-col justify-between">
      {/* Studio Header Bar */}
      <header className="border-b border-[#1C1917]/10 bg-[#FAF8F5]/90 backdrop-blur-md px-6 py-4">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between">
          <Link
            to="/home"
            className="flex items-center gap-3 group"
            data-studio-logo="true"
          >
            <img
              src="/logo.svg"
              alt="Hook & Chain Atelier"
              className="h-8 w-auto object-contain"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallback) {
                  img.dataset.fallback = 'true';
                  img.src = '/LOGO.jpg';
                }
              }}
            />
          </Link>
          <div className="flex items-center gap-6 text-xs uppercase tracking-[0.2em] font-semibold text-[#1C1917]/80">
            <Link to="/home" className="hover:text-[#008080] transition-colors">
              Atelier
            </Link>
            <Link to="/boutique" className="hover:text-[#008080] transition-colors">
              Boutique
            </Link>
          </div>
        </div>
      </header>

      {/* Main 404 Hero Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-16 sm:py-24">
        <div className="max-w-xl w-full text-center space-y-8 bg-white border border-[#1C1917]/15 p-8 sm:p-12 rounded-3xl shadow-xs">
          <div className="space-y-3">
            <span className="text-xs uppercase tracking-[0.3em] font-mono text-[#008080] font-bold block">
              404 &bull; Studio Waypoint
            </span>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-serif font-light text-[#1C1917] leading-tight">
              Page Not Found
            </h1>
            <p className="text-sm sm:text-base text-[#1C1917]/75 font-normal leading-relaxed max-w-md mx-auto pt-2">
              The studio archive or atelier page you are looking for does not exist or has been relocated within our Dallas workshop.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/home"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-[#1C1917] text-[#FAF8F5] px-8 py-4 text-xs font-semibold uppercase tracking-[0.22em] hover:bg-[#1C1917]/90 active:scale-[0.99] transition-all min-h-[44px] rounded-xl shadow-xs"
            >
              <ArrowLeft size={14} />
              <span>Return Home</span>
            </Link>

            <Link
              to="/boutique"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 border border-[#1C1917]/25 text-[#1C1917] px-8 py-4 text-xs font-semibold uppercase tracking-[0.22em] hover:bg-[#FAF8F5] hover:border-[#1C1917] active:scale-[0.99] transition-all min-h-[44px] rounded-xl"
            >
              <ShoppingBag size={14} className="text-[#008080]" />
              <span>Visit Boutique</span>
            </Link>
          </div>

          <div className="pt-4 border-t border-[#1C1917]/10 flex items-center justify-center gap-2 text-xs text-[#1C1917]/60">
            <Sparkles size={12} className="text-[#008080]" />
            <span>Handcrafted Slow-Fashion &bull; Dallas, TX 75219</span>
          </div>
        </div>
      </main>

      {/* Atelier Footer */}
      <footer className="border-t border-[#1C1917]/10 bg-white/70 py-6 text-xs text-center text-[#1C1917]/70 font-medium">
        &copy; {new Date().getFullYear()} Hook &amp; Chain Studio. Handcrafted in Dallas, TX 75219.
      </footer>
    </div>
  );
}

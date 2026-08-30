import React, { useState } from 'react';
import { useTheme, THEMES, AppTheme } from '../context/ThemeContext';
import { Palette, Check, Sparkles, Sun, Moon, Feather, Compass } from 'lucide-react';

interface ModeToggleProps {
  className?: string;
  showText?: boolean;
}

export function ModeToggle({ className = '', showText = false }: ModeToggleProps) {
  const { mode, toggleMode } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleMode}
      className={`p-2 sm:px-3 sm:py-2 rounded-xl border transition-all duration-200 cursor-pointer min-h-[38px] flex items-center justify-center gap-2 shadow-2xs ${
        mode === 'dark'
          ? 'bg-stone-800/90 hover:bg-stone-800 border-stone-700 text-amber-300 hover:text-amber-200'
          : 'bg-white/90 hover:bg-white border-stone-200 text-stone-700 hover:text-stone-900'
      } ${className}`}
      title={`Switch to ${mode === 'light' ? 'Dark' : 'Light'} Mode`}
      aria-label={`Switch to ${mode === 'light' ? 'Dark' : 'Light'} Mode`}
    >
      {mode === 'light' ? (
        <Moon size={16} className="text-stone-700 shrink-0" />
      ) : (
        <Sun size={16} className="text-amber-300 shrink-0" />
      )}
      {showText && (
        <span className="text-xs font-semibold select-none hidden sm:inline">
          {mode === 'light' ? 'Dark Mode' : 'Light Mode'}
        </span>
      )}
    </button>
  );
}

interface ThemeSwitcherProps {
  compact?: boolean;
  showLabel?: boolean;
  modeOnly?: boolean;
  isAdmin?: boolean;
}

export function ThemeSwitcher({ compact = false, showLabel = true, modeOnly = false, isAdmin = true }: ThemeSwitcherProps) {
  const { theme, mode, setTheme, toggleMode, currentTheme, currentColors } = useTheme();
  const [isOpen, setIsOpen] = useState(false);

  // If modeOnly is requested or user is not an admin, ONLY render the Light/Dark mode toggle
  if (modeOnly || !isAdmin) {
    return <ModeToggle />;
  }

  const themeList = Object.values(THEMES);

  const getThemeIcon = (id: AppTheme) => {
    switch (id) {
      case 'artisan':
        return <Feather size={16} className={mode === 'dark' ? 'text-amber-400' : 'text-amber-700'} />;
      case 'parisian':
        return <Sparkles size={16} className={mode === 'dark' ? 'text-yellow-400' : 'text-amber-500'} />;
      case 'nordic':
        return <Compass size={16} className={mode === 'dark' ? 'text-emerald-400' : 'text-emerald-700'} />;
      case 'espresso':
        return <Moon size={16} className={mode === 'dark' ? 'text-rose-400' : 'text-rose-600'} />;
    }
  };

  const getFontPairingLabel = (id: AppTheme) => {
    switch (id) {
      case 'artisan':
        return 'Fraunces Serif + Plus Jakarta Sans';
      case 'parisian':
        return 'Cormorant Garamond + Outfit';
      case 'nordic':
        return 'Manrope + Manrope';
      case 'espresso':
        return 'Playfair Display + Outfit';
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        {/* Quick Dark / Light Toggle */}
        <ModeToggle />

        {/* Theme Picker Dropdown (Admin Only) */}
        <div className="relative inline-block text-left">
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border shadow-2xs transition-all duration-200 cursor-pointer min-h-[38px] ${
              mode === 'dark'
                ? 'bg-stone-800/90 hover:bg-stone-800 border-stone-700 text-stone-200'
                : 'bg-white/90 hover:bg-white border-stone-200 text-stone-800'
            }`}
            title="Admin: Switch Store Visual Theme & Typography"
          >
            <Palette size={14} className={mode === 'dark' ? 'text-stone-300' : 'text-stone-600'} />
            <span className="hidden sm:inline">{currentTheme.name.split(' ')[0]}</span>
            <span
              className="w-2.5 h-2.5 rounded-full border border-black/10 shadow-2xs shrink-0"
              style={{ backgroundColor: currentColors.primary }}
            />
          </button>

          {isOpen && (
            <>
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setIsOpen(false)} 
              />
              <div className={`absolute right-0 mt-2 w-80 rounded-2xl shadow-2xl border z-50 p-3 animate-scaleIn ${
                mode === 'dark'
                  ? 'bg-stone-900 border-stone-700 text-white'
                  : 'bg-white border-stone-200/90 text-stone-900'
              }`}>
                <div className={`flex items-center justify-between px-2 py-1.5 border-b mb-2 ${
                  mode === 'dark' ? 'border-stone-800' : 'border-stone-100'
                }`}>
                  <div>
                    <p className="text-xs font-bold font-serif">Store Visual Aesthetic</p>
                    <p className="text-[10px] text-stone-400">Admin-only global branding</p>
                  </div>
                  {/* Mode badge toggle inside dropdown */}
                  <button
                    type="button"
                    onClick={toggleMode}
                    className={`flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      mode === 'dark'
                        ? 'bg-stone-800 hover:bg-stone-700 text-amber-300'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                    }`}
                  >
                    {mode === 'light' ? (
                      <>
                        <Moon size={12} />
                        <span>Dark Mode</span>
                      </>
                    ) : (
                      <>
                        <Sun size={12} className="text-amber-400" />
                        <span>Light Mode</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-1.5">
                  {themeList.map((t) => {
                    const isSelected = theme === t.id;
                    const palette = mode === 'dark' ? t.dark : t.light;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setTheme(t.id);
                          setIsOpen(false);
                        }}
                        className={`w-full text-left p-2.5 rounded-xl text-xs flex items-center justify-between transition-all cursor-pointer ${
                          isSelected 
                            ? (mode === 'dark' ? 'bg-stone-800 font-bold text-white ring-1 ring-white/20 shadow-xs' : 'bg-stone-100 font-bold text-stone-900 ring-1 ring-stone-900/20 shadow-xs')
                            : (mode === 'dark' ? 'hover:bg-stone-800/60 text-stone-300 font-medium' : 'hover:bg-stone-50 text-stone-600 font-medium')
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex items-center gap-1 shrink-0">
                            <span
                              className="w-4 h-4 rounded-full border border-black/10 shadow-2xs"
                              style={{ backgroundColor: palette.primary }}
                            />
                            <span
                              className="w-4 h-4 rounded-full border border-black/10 shadow-2xs -ml-2.5"
                              style={{ backgroundColor: palette.accent }}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold leading-tight">{t.name}</p>
                            <p className="text-[10px] text-stone-400 truncate">{getFontPairingLabel(t.id)}</p>
                          </div>
                        </div>
                        {isSelected && <Check size={14} className="shrink-0 ml-1.5 stroke-[2.5]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {showLabel && (
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b ${
          mode === 'dark' ? 'border-stone-800' : 'border-stone-100'
        }`}>
          <div>
            <h4 className="text-lg font-serif font-bold flex items-center gap-2">
              <Palette size={20} className={mode === 'dark' ? 'text-stone-400' : 'text-stone-600'} />
              Store Visual Aesthetic & Typography Studio
            </h4>
            <p className="text-xs text-stone-400 mt-1 max-w-2xl leading-relaxed">
              As the administrator, you control the global visual theme and font pairing for your store. Customers will automatically see this theme, with their choice of Light or Dark mode.
            </p>
          </div>

          {/* Light / Dark Mode Toggle Button */}
          <div className={`flex items-center gap-1.5 p-1 rounded-xl border shrink-0 self-start sm:self-auto shadow-inner ${
            mode === 'dark' ? 'bg-stone-900 border-stone-800' : 'bg-stone-100 border-stone-200'
          }`}>
            <button
              type="button"
              onClick={() => mode !== 'light' && toggleMode()}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'light'
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Sun size={14} className="text-amber-500" />
              <span>Light Mode</span>
            </button>
            <button
              type="button"
              onClick={() => mode !== 'dark' && toggleMode()}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'dark'
                  ? 'bg-stone-800 text-white shadow-xs'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Moon size={14} className="text-amber-300" />
              <span>Dark Mode</span>
            </button>
          </div>
        </div>
      )}

      {/* Theme Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {themeList.map((t) => {
          const isSelected = theme === t.id;
          const palette = mode === 'dark' ? t.dark : t.light;

          return (
            <div
              key={t.id}
              onClick={() => setTheme(t.id)}
              className={`p-5 rounded-2xl border transition-all duration-300 cursor-pointer flex flex-col justify-between relative text-left group overflow-hidden ${
                isSelected
                  ? (mode === 'dark' 
                      ? 'border-white/40 ring-2 ring-white/20 bg-stone-900 shadow-xl scale-[1.01]' 
                      : 'border-stone-900 ring-2 ring-stone-900/20 bg-white shadow-lg scale-[1.01]')
                  : (mode === 'dark'
                      ? 'border-stone-800 bg-stone-900/70 hover:bg-stone-900 hover:border-stone-700 shadow-2xs'
                      : 'border-stone-200/90 bg-white/80 hover:bg-white hover:border-stone-300 shadow-2xs hover:shadow-sm')
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-xl shrink-0 ${
                      mode === 'dark' ? 'bg-stone-800 text-stone-200' : 'bg-stone-100 text-stone-700'
                    }`}>
                      {getThemeIcon(t.id)}
                    </div>
                    <div>
                      <h5 className="font-serif font-bold text-base">{t.name}</h5>
                      <p className="text-xs font-medium text-stone-400">{t.tagline}</p>
                    </div>
                  </div>

                  {isSelected ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 bg-emerald-950/80 border border-emerald-800/60 px-2.5 py-1 rounded-full shrink-0">
                      <Check size={12} className="stroke-[3]" /> Store Default
                    </span>
                  ) : (
                    <span className="text-[11px] font-medium text-stone-400 group-hover:text-stone-200 transition-colors shrink-0">
                      Apply Theme
                    </span>
                  )}
                </div>

                <p className="text-xs text-stone-400 mb-3.5 leading-relaxed">
                  {t.vibe}
                </p>

                {/* Typography Spec Box */}
                <div className={`mb-4 px-3 py-2 rounded-xl border flex items-center justify-between text-xs ${
                  mode === 'dark' ? 'bg-stone-800/60 border-stone-800 text-stone-300' : 'bg-stone-50 border-stone-200/60 text-stone-800'
                }`}>
                  <span className="text-[11px] text-stone-400 font-medium">Typography Pairing:</span>
                  <span className="font-semibold text-[11px]">{getFontPairingLabel(t.id)}</span>
                </div>
              </div>

              {/* Color Swatch Bar Preview */}
              <div className={`pt-3.5 border-t flex items-center justify-between ${
                mode === 'dark' ? 'border-stone-800' : 'border-stone-100'
              }`}>
                <div className="flex items-center gap-2">
                  <div
                    className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                    style={{ backgroundColor: palette.primary }}
                    title="Primary Accent Color"
                  />
                  <div
                    className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                    style={{ backgroundColor: palette.accent }}
                    title="Secondary Tone"
                  />
                  <div
                    className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                    style={{ backgroundColor: palette.bg }}
                    title="Canvas Backdrop"
                  />
                  <div
                    className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                    style={{ backgroundColor: palette.surface }}
                    title="Card Surface"
                  />
                </div>

                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-400">
                  {mode.toUpperCase()} PREVIEW
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

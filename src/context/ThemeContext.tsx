import React, { createContext, useContext, useState, useEffect } from 'react';

export type AppTheme = 'artisan' | 'parisian' | 'nordic' | 'espresso';
export type ThemeMode = 'light' | 'dark';

export interface ThemeConfig {
  id: AppTheme;
  name: string;
  tagline: string;
  vibe: string;
  fontSerif: string;
  fontSans: string;
  light: {
    primary: string;
    accent: string;
    bg: string;
    surface: string;
    surfaceElevated: string;
    textMain: string;
    textMuted: string;
    border: string;
    badgeBg: string;
    badgeText: string;
  };
  dark: {
    primary: string;
    accent: string;
    bg: string;
    surface: string;
    surfaceElevated: string;
    textMain: string;
    textMuted: string;
    border: string;
    badgeBg: string;
    badgeText: string;
  };
}

export const THEMES: Record<AppTheme, ThemeConfig> = {
  artisan: {
    id: 'artisan',
    name: 'Warm Artisan Atelier',
    tagline: 'Organic Linen & Terracotta Craft',
    vibe: 'Cozy, tactile maker workshop with natural linen tones and warm terracotta glow',
    fontSerif: "'Fraunces', Georgia, serif",
    fontSans: "'Plus Jakarta Sans', -apple-system, sans-serif",
    light: {
      primary: '#C86D51', // Terracotta Clay
      accent: '#4A6B53', // Forest Sage
      bg: '#FAF5EE', // Warm Oatmeal Linen
      surface: '#FFFDF9', // Ivory Cream Card
      surfaceElevated: '#FFFFFF',
      textMain: '#2D2522',
      textMuted: '#7D7068',
      border: '#E8DDD0',
      badgeBg: '#F5EBE6',
      badgeText: '#B85D43',
    },
    dark: {
      primary: '#E07A5F', // Glowing Terracotta
      accent: '#81B29A', // Soft Mint Sage
      bg: '#161311', // Deep Roasted Chestnut
      surface: '#221C18', // Warm Hearth Surface
      surfaceElevated: '#2C2420', // Elevated Wood Card
      textMain: '#F9F2EB', // Warm Ivory Text
      textMuted: '#A8988E', // Muted Hazelnut
      border: '#3D332D', // Warm Hearth Border
      badgeBg: '#36231E',
      badgeText: '#F4A261',
    },
  },
  parisian: {
    id: 'parisian',
    name: 'Modern Parisian Boutique',
    tagline: 'Haute Couture & Champagne Gold',
    vibe: 'Sleek editorial lookbook with crisp monochrome, champagne gold foil, and high-contrast Didone type',
    fontSerif: "'Cormorant Garamond', 'Cinzel', serif",
    fontSans: "'Outfit', -apple-system, sans-serif",
    light: {
      primary: '#0F0F12', // Obsidian Noir
      accent: '#C5A059', // Champagne Gold
      bg: '#F4F4F6', // Crisp Porcelain
      surface: '#FFFFFF', // Pure Lookbook Card
      surfaceElevated: '#FFFFFF',
      textMain: '#0F0F12',
      textMuted: '#717182',
      border: '#E2E2E8',
      badgeBg: '#FAF5EA',
      badgeText: '#A17D32',
    },
    dark: {
      primary: '#D4AF37', // Polished Champagne Gold
      accent: '#FFFFFF', // Pure Frost White
      bg: '#09090B', // Deep Obsidian Noir
      surface: '#121216', // Sleek Titanium Surface
      surfaceElevated: '#1A1A22', // Elevated Obsidian Card
      textMain: '#FFFFFF', // Pure Frost White Text
      textMuted: '#9E9EB2', // Cool Platinum
      border: '#282834', // Fine Gold-Tinged Border
      badgeBg: '#2A2312',
      badgeText: '#E5C368',
    },
  },
  nordic: {
    id: 'nordic',
    name: 'Nordic Botanical Studio',
    tagline: 'Calm Sage & Evergreen Pine',
    vibe: 'Serene Scandinavian functionalism with soft muted sage, deep evergreen pine, and clear geometric balance',
    fontSerif: "'Manrope', sans-serif",
    fontSans: "'Manrope', -apple-system, sans-serif",
    light: {
      primary: '#3F5E4E', // Deep Botanical Sage
      accent: '#64748B', // Dusty Slate
      bg: '#EEF2EE', // Soft Fog Sand
      surface: '#F8FAF8', // Crisp Fog Card
      surfaceElevated: '#FFFFFF',
      textMain: '#18261F',
      textMuted: '#687A70',
      border: '#D3DDD4',
      badgeBg: '#EAF0EB',
      badgeText: '#375747',
    },
    dark: {
      primary: '#689D84', // Mint Sage Glow
      accent: '#94A3B8', // Slate Mist
      bg: '#0B120E', // Deep Nordic Pine Forest
      surface: '#131E18', // Pine Moss Surface
      surfaceElevated: '#1A2921', // Elevated Evergreen Card
      textMain: '#F0F6F2', // Arctic Frost Snow Text
      textMuted: '#91A89B', // Muted Moss Grey
      border: '#22362C', // Deep Pine Border
      badgeBg: '#1A2E23',
      badgeText: '#86EFAC',
    },
  },
  espresso: {
    id: 'espresso',
    name: 'Moody Espresso & Velvet Rose',
    tagline: 'Warm Twilight & Antique Brass',
    vibe: 'Intimate evening atelier with rich espresso wood, warm candlelight glow, and velvet rose accents',
    fontSerif: "'Playfair Display', Georgia, serif",
    fontSans: "'Outfit', -apple-system, sans-serif",
    light: {
      primary: '#8A3D4D', // Velvet Rose
      accent: '#B88E28', // Antique Brass
      bg: '#F8F1EB', // Warm Hazelnut Crema
      surface: '#FFF9F5', // Hazelnut Velvet Card
      surfaceElevated: '#FFFFFF',
      textMain: '#281B18',
      textMuted: '#85726C',
      border: '#E4D4C9',
      badgeBg: '#F5E6E8',
      badgeText: '#8A3D4D',
    },
    dark: {
      primary: '#E07585', // Velvet Rose Glow
      accent: '#E5BC58', // Antique Brass Glow
      bg: '#100A09', // Midnight Espresso Roast
      surface: '#1A1210', // Dark Cocoa Surface
      surfaceElevated: '#241916', // Elevated Espresso Card
      textMain: '#FFF0EB', // Velvet Cream Text
      textMuted: '#AC938B', // Soft Cocoa Dust
      border: '#382620', // Warm Espresso Border
      badgeBg: '#381D23',
      badgeText: '#FCA5A5',
    },
  },
};

interface ThemeContextType {
  theme: AppTheme;
  mode: ThemeMode;
  setTheme: (theme: AppTheme) => void;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
  currentTheme: ThemeConfig;
  currentColors: ThemeConfig['light'];
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const THEME_STORAGE_KEY = 'chunky_crochet_app_theme_v3';
export const MODE_STORAGE_KEY = 'chunky_crochet_app_mode_v3';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>(() => {
    try {
      const saved = (localStorage.getItem(THEME_STORAGE_KEY) || localStorage.getItem('hc_store_theme')) as AppTheme;
      if (saved && THEMES[saved]) return saved;
    } catch {
      // Fallback
    }
    return 'artisan';
  });

  const [mode, setModeState] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(MODE_STORAGE_KEY) as ThemeMode;
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Fallback
    }
    return 'light';
  });

  const setTheme = (newTheme: AppTheme) => {
    if (THEMES[newTheme]) {
      setThemeState(newTheme);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, newTheme);
        localStorage.setItem('hc_store_theme', newTheme);
      } catch (e) {
        console.error('Failed to save theme to localStorage', e);
      }
    }
  };

  const setMode = (newMode: ThemeMode) => {
    setModeState(newMode);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, newMode);
    } catch (e) {
      console.error('Failed to save mode to localStorage', e);
    }
  };

  const toggleMode = () => {
    const nextMode = mode === 'light' ? 'dark' : 'light';
    setMode(nextMode);
  };

  // Sync theme changes across tabs/windows (e.g. when Admin changes theme in one tab, customer view in another tab receives it)
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY || e.key === 'hc_store_theme') {
        if (e.newValue && THEMES[e.newValue as AppTheme]) {
          setThemeState(e.newValue as AppTheme);
        }
      }
      if (e.key === MODE_STORAGE_KEY) {
        if (e.newValue === 'light' || e.newValue === 'dark') {
          setModeState(e.newValue);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  useEffect(() => {
    // Apply data-theme and data-mode attributes to <html> and <body>
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-mode', mode);
    document.body.setAttribute('data-theme', theme);
    document.body.setAttribute('data-mode', mode);

    if (mode === 'dark') {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
  }, [theme, mode]);

  const currentTheme = THEMES[theme] || THEMES.artisan;
  const currentColors = mode === 'dark' ? currentTheme.dark : currentTheme.light;

  return (
    <ThemeContext.Provider value={{ theme, mode, setTheme, setMode, toggleMode, currentTheme, currentColors }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

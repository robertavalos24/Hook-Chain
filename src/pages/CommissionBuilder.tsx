import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as ReactDOM from 'react-dom/client';
import { useLocation, Link, BrowserRouter } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Sliders, Sparkles, ShieldCheck } from 'lucide-react';
import { initializeSquarePayments } from '../utils/squarePayment';
import { addWaitlistEntry } from '../lib/firebase';
import { optimizeCloudinaryUrl } from '../utils/cloudinary';
import StudioHeader from '../components/StudioHeader';
import StudioFooter from '../components/StudioFooter';
import { FALLBACK_BAG_IMAGE } from '../constants/images';

declare global {
  interface Window {
    Square?: any;
  }
}

export interface SilhouetteVariant {
  id: string;
  name: string;
  retailPrice: number;
  imageUrl?: string;
  yarnQuantity?: number;
  description?: string;
  badge?: string;
  isDefault?: boolean;
}

export interface BaseSilhouette {
  id: string;
  name: string;
  badge: string;
  price: number;
  specs: string;
  description: string;
  image: string;
  fallbackImage: string;
  galleryImages?: string[];
  variants?: SilhouetteVariant[];
  variationPhotos?: Record<string, string>;
}

interface StepOption {
  id: string;
  name: string;
  surcharge: number;
  description?: string;
  isActive?: boolean;
  imageUrl?: string | null;
  badge?: string | null;
}

interface DynamicStep {
  id: string;
  title: string;
  subtitle: string;
  type: 'single' | 'multi';
  isRequired?: boolean;
  order?: number;
  targetBags: string[];
  options: StepOption[];
}

interface ColorSwatch {
  name: string;
  hex: string;
}

export const SAM_BEIGE_MASTER = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789077944/Clutch_nohandle_beige.jpg';
export const CHELSEA_BEIGE_MASTER = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789295593/Chelsea_Beige.jpg';

const BASE_SILHOUETTES: BaseSilhouette[] = [
  {
    id: 'sam-clutch',
    name: 'Sam Clutch',
    badge: 'Foundational Heirloom',
    price: 80,
    specs: 'Approx. 9.5" × 5.5" • Inlaid Closure • Rigid Structural Weave',
    description: 'The cornerstone of our atelier. Sculpted with a crisp envelope fold, hidden magnetic closure, and dense ribbing designed for effortless formal carriage.',
    image: SAM_BEIGE_MASTER,
    fallbackImage: FALLBACK_BAG_IMAGE,
    variants: [
      {
        id: 'var_top_handles',
        name: 'Top Handles',
        retailPrice: 90,
        imageUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789683571/IMG_2393.jpg',
        isDefault: false
      },
      {
        id: 'var_pouch_no_handle_',
        name: 'Pouch (No Handle)',
        retailPrice: 80,
        imageUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265220/IMG_2287_1.jpg',
        isDefault: false
      },
      {
        id: 'var_standard',
        name: 'Standard',
        retailPrice: 80,
        imageUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265013/IMG_2331.jpg',
        isDefault: true
      }
    ],
    variationPhotos: {
      'Top Handles': 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789683571/IMG_2393.jpg',
      'Pouch (No Handle)': 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265220/IMG_2287_1.jpg',
      'Standard': 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265013/IMG_2331.jpg'
    },
    galleryImages: [
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265013/IMG_2331.jpg',
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1789683571/IMG_2393.jpg',
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265220/IMG_2287_1.jpg',
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1789697571/IMG_2401.jpg',
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1789679597/IMG_2390.jpg',
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1789683571/IMG_2395.jpg',
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265103/IMG_2304.jpg',
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265097/IMG_2309.jpg',
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265007/IMG_2340.jpg'
    ]
  },
  {
    id: 'chelsea',
    name: 'Chelsea',
    badge: 'Patron Favorite',
    price: 80,
    specs: 'Approx. 12" × 10" • Seamless Gusset • Daily Essential Carry',
    description: 'The quintessential slow-fashion everyday companion. Handcrafted with an ergonomic shoulder drape, balanced ribbing tension, and reinforced bottom gusset.',
    image: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789295593/Chelsea_Beige.jpg',
    fallbackImage: FALLBACK_BAG_IMAGE,
    variants: [
      {
        id: 'var_chelsea_regular',
        name: 'Regular',
        retailPrice: 80,
        imageUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789295593/Chelsea_Beige.jpg',
        isDefault: true
      },
      {
        id: 'var_chelsea_mini',
        name: 'Mini',
        retailPrice: 60,
        imageUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg',
        isDefault: false
      },
      {
        id: 'var_chelsea_double',
        name: 'Double',
        retailPrice: 180,
        imageUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789692017/IMG_2318.jpg',
        isDefault: false
      }
    ],
    variationPhotos: {
      'Regular': 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789295593/Chelsea_Beige.jpg',
      'Chelsea': 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789295593/Chelsea_Beige.jpg',
      'Mini': 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg',
      'Chelsea Mini': 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg',
      'Double': 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789692017/IMG_2318.jpg',
      'Chelsea Double': 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789692017/IMG_2318.jpg'
    },
    galleryImages: [
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1789295593/Chelsea_Beige.jpg'
    ]
  },
  {
    id: 'ella-b',
    name: 'Ella B',
    badge: 'Artisan Studio',
    price: 80,
    specs: 'Approx. 11" × 9" • Structured Base • Everyday Shoulder Carry',
    description: 'Handcrafted bespoke crochet shoulder bag featuring artisanal cord structure, seamless base gusset, and customizable handle configurations.',
    image: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg',
    fallbackImage: FALLBACK_BAG_IMAGE,
    variants: [
      {
        id: 'var_inlayed_handle',
        name: 'Inlayed Handle',
        retailPrice: 80,
        imageUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg',
        isDefault: true
      },
      {
        id: 'var_inlayed_handle_with_fringe',
        name: 'Inlayed Handle with Fringe',
        retailPrice: 80,
        imageUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2428.jpg',
        isDefault: false
      }
    ],
    variationPhotos: {
      'Inlayed Handle': 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg',
      'Inlayed Handle with Fringe': 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2428.jpg'
    },
    galleryImages: [
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg',
      'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2428.jpg'
    ]
  }
];

export interface YarnMaterial {
  id: string;
  name: string;
  brand?: string;
  surcharge: number;
  isPremium: boolean;
  stock: number;
  hex: string;
  isAnimalPrint?: boolean;
  yarnType?: string;
  imageUrl?: string;
  unitCost?: number;
}

export const YARN_COLOR_MAP: Record<string, { hex: string; isAnimalPrint?: boolean }> = {
  'red': { hex: '#B91C1C' },
  'navy blue': { hex: '#1E293B' },
  'golden yellow': { hex: '#D97706' },
  'leopard': { hex: '#C29B38', isAnimalPrint: true },
  'chelsea - leopard': { hex: '#C29B38', isAnimalPrint: true },
  'burgundy': { hex: '#7F1D1D' },
  'coffee': { hex: '#4A2E18' },
  'black': { hex: '#1C1917' },
  'white': { hex: '#FAF9F6' },
  'blue': { hex: '#2563EB' },
  'denim blue': { hex: '#4B6B94' },
  'greenish-blue': { hex: '#2A6B70' },
  'sky blue': { hex: '#7BA7BC' },
  'dark green': { hex: '#1D3D2B' },
  'pore green': { hex: '#4D7C50' },
  'rose red': { hex: '#C02663' },
  'red (p)': { hex: '#DC2626' },
  'light pink': { hex: '#F3AEC6' },
  'purple': { hex: '#582C6D' },
  'yellow': { hex: '#FACC15' },
  'beige': { hex: '#D8C7B5' },
  'brown': { hex: '#5C4033' },
  'gray': { hex: '#6B7280' },
  'alabaster sand': { hex: '#EAE6DF' },
  'peacock teal': { hex: '#1B4B4B' },
  'burnished amber': { hex: '#9B6A38' },
  'studio charcoal': { hex: '#2A2826' },
  'soft sage': { hex: '#D2DDD4' },
  'bordeaux plum': { hex: '#582C35' },
  'sequin red': { hex: '#B91C1C' }
};

export const ATELIER_STYLE_COLOR_PHOTOS: Array<{
  modelMatch: (modelId: string, modelName: string, variantName?: string) => boolean;
  colorMatch: (colorName: string) => boolean;
  photoUrl: string;
}> = [
  // Sam Clutch
  {
    modelMatch: (id, name) => id === 'sam-clutch' || name.toLowerCase().includes('clutch') || name.toLowerCase().includes('sam'),
    colorMatch: (c) => c.includes('burgundy'),
    photoUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1788376568/IMG_2315.jpg'
  },
  {
    modelMatch: (id, name) => id === 'sam-clutch' || name.toLowerCase().includes('clutch') || name.toLowerCase().includes('sam'),
    colorMatch: (c) => c.includes('dark green'),
    photoUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1788376574/IMG_2288_1.jpg'
  },
  {
    modelMatch: (id, name) => id === 'sam-clutch' || name.toLowerCase().includes('clutch') || name.toLowerCase().includes('sam'),
    colorMatch: (c) => c.includes('purple'),
    photoUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1788986011/IMG_2350.jpg'
  },
  {
    modelMatch: (id, name) => id === 'sam-clutch' || name.toLowerCase().includes('clutch') || name.toLowerCase().includes('sam'),
    colorMatch: (c) => c === 'red' || c.includes('red sparkle'),
    photoUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265013/IMG_2331.jpg'
  },
  {
    modelMatch: (id, name) => id === 'sam-clutch' || name.toLowerCase().includes('clutch') || name.toLowerCase().includes('sam'),
    colorMatch: (c) => c.includes('red (p)'),
    photoUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789679597/IMG_2390.jpg'
  },
  {
    modelMatch: (id, name) => id === 'sam-clutch' || name.toLowerCase().includes('clutch') || name.toLowerCase().includes('sam'),
    colorMatch: (c) => c.includes('black'),
    photoUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265010/IMG_2336.jpg'
  },
  {
    modelMatch: (id, name) => id === 'sam-clutch' || name.toLowerCase().includes('clutch') || name.toLowerCase().includes('sam'),
    colorMatch: (c) => c.includes('light pink'),
    photoUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789683571/IMG_2393.jpg'
  },
  {
    modelMatch: (id, name) => id === 'sam-clutch' || name.toLowerCase().includes('clutch') || name.toLowerCase().includes('sam'),
    colorMatch: (c) => c.includes('gray') || c.includes('grey'),
    photoUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815272/IMG_2421.jpg'
  },
  // Chelsea Double
  {
    modelMatch: (id, name, vName) => (id === 'chelsea' || name.toLowerCase().includes('chelsea')) && Boolean(vName && vName.toLowerCase().includes('double')),
    colorMatch: (c) => c.includes('greenish-blue'),
    photoUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1788376568/IMG_2318.jpg'
  },
  // Chelsea / Chelsea Purse
  {
    modelMatch: (id, name) => id === 'chelsea' || name.toLowerCase().includes('chelsea'),
    colorMatch: (c) => c === 'blue' || c.includes('denim blue'),
    photoUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789264993/37F0E3E2-8858-4B8E-81E4-611BFCCE5FCA.jpg'
  }
];

export const STUDIO_YARN_CATALOG: YarnMaterial[] = [
  // Standard Included ($0.00 Surcharge)
  { id: 'm1787630454183', name: 'Beige', brand: 'Mooaske', surcharge: 0, isPremium: false, stock: 2, hex: '#D8C7B5', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1787630827712', name: 'Red', brand: 'YARFOFUN', surcharge: 0, isPremium: false, stock: 0, hex: '#B91C1C', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 10.82 },
  { id: 'm1788460325041', name: 'Navy Blue', brand: 'Batelo', surcharge: 0, isPremium: false, stock: 1, hex: '#1E293B', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 6.22 },
  { id: 'm1789897882943', name: 'Golden Yellow', brand: 'YARFOFUN', surcharge: 0, isPremium: false, stock: 2, hex: '#D97706', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 10.82 },
  { id: 'm1787632426572_0m5m', name: 'Leopard', brand: 'OMoiut', surcharge: 0, isPremium: false, stock: 1, hex: '#C29B38', isAnimalPrint: true, yarnType: 'T-Shirt Yarn (Polyester Blend)', imageUrl: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789691965/IMG_2313.jpg', unitCost: 21.64 },
  { id: 'm1787632554502', name: 'Burgundy', brand: 'YARFOFUN', surcharge: 0, isPremium: false, stock: 0, hex: '#7F1D1D', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 10.82 },
  { id: 'm1787662445012', name: 'Coffee', brand: 'BHUCUTU', surcharge: 0, isPremium: false, stock: 0, hex: '#4A2E18', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 9.99 },
  // Premium ($20.00 Surcharge)
  { id: 'm1788104770887', name: 'Black', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 4, hex: '#1C1917', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1788216672113', name: 'White', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 0, hex: '#FAF9F6', yarnType: 'Specialty / Novelty', unitCost: 7.00 },
  { id: 'm1788571009865', name: 'Blue', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 2, hex: '#2563EB', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1787632426572_e4ms', name: 'Denim Blue', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 2, hex: '#4B6B94', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1787630902481', name: 'Greenish-Blue', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 0, hex: '#2A6B70', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1787631350034', name: 'Sky Blue', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 0, hex: '#7BA7BC', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1789898141051', name: 'Dark Green', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 2, hex: '#1D3D2B', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1789898324898', name: 'Pore Green', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 1, hex: '#4D7C50', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1789898088437', name: 'Rose Red', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 2, hex: '#C02663', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1788549018518', name: 'Red (P)', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 4, hex: '#DC2626', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1788772465104', name: 'Light Pink', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 2, hex: '#F3AEC6', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1788570847991', name: 'Purple', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 4, hex: '#582C6D', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1789897839732', name: 'Yellow', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 0.2, hex: '#FACC15', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1789898278823', name: 'Brown', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 2, hex: '#5C4033', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 },
  { id: 'm1789815502351', name: 'Gray', brand: 'Mooaske', surcharge: 20, isPremium: true, stock: 2, hex: '#6B7280', yarnType: 'T-Shirt Yarn (Polyester Blend)', unitCost: 7.00 }
];

export interface ColorFilterConfig {
  type: 'filter' | 'image';
  src?: string;
  filterStyle?: React.CSSProperties;
  chromaticBlend?: {
    color: string;
    multiplyOpacity: number;
    colorOpacity: number;
  };
}

export interface BagModelContext {
  modelId?: string;
  modelName?: string;
  variantName?: string;
  variationPhotos?: Record<string, string>;
  modelImage?: string;
}

export function resolveBagColorConfig(
  colorName: string,
  yarnHex?: string,
  contextOrIsChelsea?: BagModelContext | boolean,
  legacyVariantName?: string
): ColorFilterConfig {
  const clean = (colorName || '').toLowerCase().trim();

  // Normalize model & variant context
  let isChelsea = false;
  let isSam = false;
  let isElla = false;
  let variantName = legacyVariantName || '';
  let variationPhotos: Record<string, string> | undefined = undefined;

  if (typeof contextOrIsChelsea === 'boolean') {
    isChelsea = contextOrIsChelsea;
  } else if (contextOrIsChelsea && typeof contextOrIsChelsea === 'object') {
    const mName = (contextOrIsChelsea.modelName || '').toLowerCase();
    const mId = (contextOrIsChelsea.modelId || '').toLowerCase();
    isChelsea = mId === 'chelsea' || mName.includes('chelsea');
    isSam = mId === 'sam-clutch' || mName.includes('clutch') || mName.includes('sam');
    isElla = mId.includes('ella') || mName.includes('ella');
    variantName = contextOrIsChelsea.variantName || '';
    variationPhotos = contextOrIsChelsea.variationPhotos;
  }

  // 1. Specialty Pattern Image Overrides (Leopard print artisan bags)
  if (clean.includes('leopard')) {
    const vLower = (variantName || '').toLowerCase();

    // Chelsea: defaults to specified leopard print bags
    if (isChelsea) {
      if (vLower.includes('double')) {
        return {
          type: 'image',
          src: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789692017/IMG_2318.jpg'
        };
      }
      if (vLower.includes('mini')) {
        return {
          type: 'image',
          src: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg'
        };
      }
      return {
        type: 'image',
        src: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789295753/IMG_2274_1.jpg'
      };
    }

    // Ella B: defaults to specified leopard print bags
    if (isElla) {
      if (vLower.includes('fringe')) {
        return {
          type: 'image',
          src: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2428.jpg'
        };
      }
      return {
        type: 'image',
        src: 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg'
      };
    }

    // Check if recipe has an explicit variation photo keyed to leopard
    if (variationPhotos) {
      for (const [k, url] of Object.entries(variationPhotos)) {
        if (!url || typeof url !== 'string' || url.includes('logo.svg')) continue;
        const kLow = k.toLowerCase();
        if (kLow.includes('leopard') || url.toLowerCase().includes('leopard')) {
          return { type: 'image', src: url };
        }
      }
    }

    // For Sam Clutch (and any silhouette without a dedicated leopard bag photo yet):
    // "I just dont have one for the clutch just yet."
    // Preserves authentic clutch bag photography rather than overriding with a yarn spool (IMG_2313.jpg).
    return {
      type: 'filter',
      filterStyle: {
        filter: 'grayscale(0.2) contrast(1.1) brightness(1.02)'
      },
      chromaticBlend: {
        color: '#C29B38',
        multiplyOpacity: 0.65,
        colorOpacity: 0.50
      }
    };
  }

  // 2. Identify target hex
  const mapped = YARN_COLOR_MAP[clean] || YARN_COLOR_MAP[clean.replace(/\s*\(p\)/i, '')];
  const targetHex = (yarnHex && yarnHex !== '#008080') ? yarnHex : (mapped?.hex || yarnHex || '#D8C7B5');

  // 3. Special cases:
  // Black: calibrated to preserve rich crochet stitch ridges, tension highlights, and tactile knit texture
  if (clean.includes('black')) {
    return {
      type: 'filter',
      filterStyle: { filter: 'brightness(0.55) contrast(1.55) grayscale(1)' },
      chromaticBlend: {
        color: '#141210',
        multiplyOpacity: 0.45,
        colorOpacity: 0
      }
    };
  }

  // White: clean, brilliant white
  if (clean.includes('white')) {
    return {
      type: 'filter',
      filterStyle: { filter: 'brightness(1.3) contrast(1.02) saturate(0.05)' },
      chromaticBlend: {
        color: '#FFFFFF',
        multiplyOpacity: 0,
        colorOpacity: 0
      }
    };
  }

  // Natural/Beige/Sand: natural photoshoot color without alteration
  if (clean === 'beige' || clean.includes('sand') || clean.includes('alabaster')) {
    return {
      type: 'filter',
      filterStyle: { filter: 'none' },
      chromaticBlend: undefined
    };
  }

  // Gray
  if (clean.includes('gray') || clean.includes('grey')) {
    return {
      type: 'filter',
      filterStyle: { filter: 'grayscale(1) contrast(1.1) brightness(0.85)' },
      chromaticBlend: undefined
    };
  }

  // Parse hex luminance
  const c = targetHex.replace('#', '');
  const r = parseInt(c.substring(0, 2), 16) || 0;
  const g = parseInt(c.substring(2, 4), 16) || 0;
  const b = parseInt(c.substring(4, 6), 16) || 0;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  // Calibrated image base: desaturate photo to neutral canvas so overlay color shines true
  let baseBrightness = 1.05;
  let multOp = 0.82;
  let colOp = 0.72;

  if (lum < 0.25) {
    // Deep dark colors like Navy Blue, Burgundy, Coffee, Dark Green
    baseBrightness = 0.85;
    multOp = 0.88;
    colOp = 0.65;
  } else if (lum > 0.65) {
    // Bright light colors like Yellow, Sky Blue, Light Pink
    baseBrightness = 1.18;
    multOp = 0.65;
    colOp = 0.85;
  }

  return {
    type: 'filter',
    filterStyle: {
      filter: `grayscale(0.85) contrast(1.18) brightness(${baseBrightness})`
    },
    chromaticBlend: {
      color: targetHex,
      multiplyOpacity: multOp,
      colorOpacity: colOp
    }
  };
}

/**
 * Resolves a transparent background-removed, server-tinted cutout URL from Cloudinary.
 * Because Cloudinary dyes the bag on the transparent cutout on the server before serving it,
 * no color overlay, blend-mode, or mask can leak onto the studio table, shadows, or background.
 */
export function getBagTintedCutoutUrl(baseImageUrl?: string, hexColor?: string, colorName?: string): string | null {
  if (!baseImageUrl || typeof baseImageUrl !== 'string') return null;
  const clean = (colorName || '').toLowerCase().trim();

  // 1. Natural / Beige / Sand master photos: no tint needed, Layer 1 displays master photography
  if (clean === 'beige' || clean.includes('sand') || clean.includes('alabaster') || clean.includes('natural')) {
    return null;
  }

  // 2. Specialty patterns (e.g. Leopard) are handled via dedicated photo swap in activeDisplayImage
  if (clean.includes('leopard')) {
    return null;
  }

  // 3. Resolve target hex without leading '#'
  let hex = (hexColor || '').replace('#', '').trim();
  const mapped = YARN_COLOR_MAP[clean] || YARN_COLOR_MAP[clean.replace(/\s*\(p\)/i, '')];
  if (!hex || (hex.toUpperCase() === '008080' && !clean.includes('teal'))) {
    hex = (mapped?.hex || hexColor || 'D8C7B5').replace('#', '');
  }

  // 4. Fiber-calibrated tint strength to keep natural crochet stitch ridges and cord texture
  let tintStrength = 82;
  if (clean.includes('black')) {
    hex = '141210';
    tintStrength = 95;
  } else if (clean.includes('white')) {
    hex = 'FFFFFF';
    tintStrength = 65;
  } else {
    const r = parseInt(hex.substring(0, 2), 16) || 0;
    const g = parseInt(hex.substring(2, 4), 16) || 0;
    const b = parseInt(hex.substring(4, 6), 16) || 0;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (lum < 0.25) {
      tintStrength = 88;
    } else if (lum > 0.65) {
      tintStrength = 75;
    }
  }

  if (baseImageUrl.includes('cloudinary.com') && baseImageUrl.includes('/upload/')) {
    const uploadIndex = baseImageUrl.indexOf('/image/upload/');
    if (uploadIndex === -1) return null;
    const prefix = baseImageUrl.substring(0, uploadIndex + '/image/upload/'.length);
    let suffix = baseImageUrl.substring(uploadIndex + '/image/upload/'.length);
    // Strip existing Cloudinary transformations if present
    suffix = suffix.replace(/^(?:[a-zA-Z0-9_-]+:[^/]+|[a-zA-Z0-9_-]+)(?:,(?:[a-zA-Z0-9_-]+:[^/]+|[a-zA-Z0-9_-]+))*\//, '');
    suffix = suffix.replace(/\.[a-zA-Z0-9]+$/, '.png');
    return `${prefix}e_background_removal,w_1000,f_webp,e_tint:${tintStrength}:${hex}/${suffix}`;
  }

  return null;
}

export function getBagCutoutUrl(imageUrl?: string): string | null {
  return getBagTintedCutoutUrl(imageUrl);
}

interface CommissionBuilderProps {
  initialModelName?: string;
}

// Helper to strictly evaluate whether a recipe is an active LIVE bag in the studio catalog
function isLiveBagRecipe(r: any): boolean {
  if (!r || !r.name || r.isHidden) return false;
  // Exclude drafts - only live bags appear on customer storefront
  if (r.isProductionReady === false || r.status === "draft" || r.isDraft) return false;
  if (r.category && r.category !== "Bags") return false;

  const n = String(r.name).toLowerCase().trim();
  if (n === "top handle" || n === "braided handle" || n.includes("strap only") || n.includes("handle only")) return false;
  if (n.includes("- test") || n.includes("old") || n.includes("test item")) return false;
  // Standalone Chelsea Mini and Chelsea Double are selected in Step 2 (Chelsea Variation) after picking Chelsea
  if (n === "chelsea mini" || n === "the chelsea mini" || n === "chelsea double" || n === "the chelsea double") return false;
  if (r.retailPrice !== undefined && Number(r.retailPrice) <= 5) return false;

  return true;
}

// Convert a live studio recipe into a BaseSilhouette matching exact recipe list names and specs
function convertRecipeToSilhouette(r: any): BaseSilhouette {
  const rName = String(r.name || r.modelName || '').trim().replace(/^The\s+/i, '');
  const lower = rName.toLowerCase();
  const isSam = lower.includes('clutch') || lower.includes('sam');
  const isChelsea = lower.includes('chelsea');

  const photo = r.imageUrl || r.photoUrl || r.coverImageOverride || (r.variationPhotos && typeof r.variationPhotos === 'object' ? Object.values(r.variationPhotos)[0] : '') || FALLBACK_BAG_IMAGE;

  let variants: SilhouetteVariant[] | undefined = undefined;
  const rawVariants = Array.isArray(r.yarnVariants) && r.yarnVariants.length > 0
    ? r.yarnVariants
    : (Array.isArray(r.variants) && r.variants.length > 0 ? r.variants : []);

  if (isChelsea) {
    const regVar = rawVariants.find((v: any) => {
      const vn = String(v.name || '').toLowerCase().trim();
      return vn === 'regular' || vn === 'chelsea' || vn === 'the chelsea' || vn.includes('regular');
    });
    const miniVar = rawVariants.find((v: any) => String(v.name || '').toLowerCase().includes('mini'));
    const doubleVar = rawVariants.find((v: any) => String(v.name || '').toLowerCase().includes('double'));

    variants = [
      {
        id: regVar?.id || 'var_chelsea_regular',
        name: 'Regular',
        retailPrice: 80,
        imageUrl: regVar?.imageUrl || String(photo),
        yarnQuantity: regVar?.yarnQuantity,
        description: regVar?.description ? String(regVar.description).trim() : undefined,
        badge: regVar?.badge ? String(regVar.badge).trim() : undefined,
        isDefault: true
      },
      {
        id: miniVar?.id || 'var_chelsea_mini',
        name: 'Mini',
        retailPrice: 60,
        imageUrl: miniVar?.imageUrl || 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg',
        yarnQuantity: miniVar?.yarnQuantity,
        description: miniVar?.description ? String(miniVar.description).trim() : undefined,
        badge: miniVar?.badge ? String(miniVar.badge).trim() : undefined,
        isDefault: false
      },
      {
        id: doubleVar?.id || 'var_chelsea_double',
        name: 'Double',
        retailPrice: 180,
        imageUrl: doubleVar?.imageUrl || 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789692017/IMG_2318.jpg',
        yarnQuantity: doubleVar?.yarnQuantity,
        description: doubleVar?.description ? String(doubleVar.description).trim() : undefined,
        badge: doubleVar?.badge ? String(doubleVar.badge).trim() : undefined,
        isDefault: false
      }
    ];
  } else if (rawVariants.length > 0) {
    variants = rawVariants.map((v: any) => {
      const vName = String(v.name || '').trim().replace(/^The\s+/i, '');
      const vImg = v.imageUrl || String(photo);
      return {
        id: v.id || `var_${vName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
        name: vName,
        retailPrice: Number(v.retailPrice) || Number(r.retailPrice) || 80,
        imageUrl: vImg,
        yarnQuantity: v.yarnQuantity,
        description: v.description ? String(v.description).trim() : undefined,
        badge: v.badge ? String(v.badge).trim() : undefined,
        isDefault: Boolean(v.isDefault)
      };
    });
  }

  // Fallback to BASE_SILHOUETTES variants if recipe variants were not defined
  if (!variants || variants.length === 0) {
    const baseMatch = BASE_SILHOUETTES.find(b =>
      b.id === r.id ||
      b.name.toLowerCase() === lower ||
      (isChelsea && b.id === 'chelsea') ||
      (isSam && b.id === 'sam-clutch')
    );
    if (baseMatch?.variants) {
      variants = baseMatch.variants;
    }
  }

  const variationPhotos: Record<string, string> = {};
  if (r.variationPhotos && typeof r.variationPhotos === 'object') {
    Object.entries(r.variationPhotos).forEach(([k, val]) => {
      if (typeof val === 'string' && val) {
        variationPhotos[k] = val;
        variationPhotos[k.toLowerCase()] = val;
      }
    });
  }
  if (variants) {
    variants.forEach(v => {
      if (v.imageUrl) {
        variationPhotos[v.name] = v.imageUrl;
        variationPhotos[v.name.toLowerCase()] = v.imageUrl;
      }
    });
  }

  let gallery = Array.isArray(r.galleryImages) && r.galleryImages.length > 0
    ? [...r.galleryImages]
    : [String(photo)];

  // Ensure structured baseplate angle with rivets is accessible in gallery for Sam Clutch
  if (isSam) {
    const baseRivetsImg = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789697571/IMG_2401.jpg';
    if (!gallery.some(img => img.includes('2401'))) {
      gallery.splice(3, 0, baseRivetsImg);
    }
  }

  return {
    id: r.id,
    name: rName, // Exact name from recipe list (e.g. Chelsea, Sam Clutch)
    badge: r.collection || (rName.toLowerCase().includes('clutch') ? 'Foundational Heirloom' : (rName.toLowerCase().includes('chelsea') ? 'Patron Favorite' : 'Master Silhouette')),
    price: parseFloat(String(r.retailPrice)) || 80,
    specs: r.dimensions || 'Handcrafted • Tension-calibrated cord weave',
    description: r.description || 'Sculpted by hand from premium T-shirt yarn in our Dallas atelier.',
    image: String(photo),
    fallbackImage: FALLBACK_BAG_IMAGE,
    galleryImages: gallery,
    variants,
    variationPhotos
  };
}

function buildSilhouettesFromLiveRecipes(recipes: any[]): BaseSilhouette[] {
  const live = recipes.filter(isLiveBagRecipe);
  const silhouettes = live.map(convertRecipeToSilhouette);

  // Ensure Ella B is always available as a custom style in the commission builder
  const ellaModel = BASE_SILHOUETTES.find(s => s.id === 'ella-b' || s.name.toLowerCase().includes('ella'));
  const hasElla = silhouettes.some(s => s.name.toLowerCase().includes('ella') || s.id.includes('ella'));
  if (!hasElla && ellaModel) {
    silhouettes.push(ellaModel);
  }

  return silhouettes;
}

export default function CommissionBuilder({ initialModelName }: CommissionBuilderProps = {}) {
  const location = useLocation();

  // Initialize availableSilhouettes from cached live recipes if present, otherwise initial baseline
  const [availableSilhouettes, setAvailableSilhouettes] = useState<BaseSilhouette[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("hc_recipes");
        if (cached) {
          const list = JSON.parse(cached);
          if (Array.isArray(list)) {
            const built = buildSilhouettesFromLiveRecipes(list);
            if (built.length > 0) return built;
          }
        }
      } catch (_) {}
    }
    return BASE_SILHOUETTES;
  });

  const [shippingPrice, setShippingPrice] = useState<number>(0);

  // Dynamically synchronize live recipes from the atelier recipe list
  useEffect(() => {
    const handleRecipeList = (recipesList: any[]) => {
      if (!Array.isArray(recipesList)) return;
      const liveSilhouettes = buildSilhouettesFromLiveRecipes(recipesList);
      if (liveSilhouettes.length > 0) {
        setAvailableSilhouettes(liveSilhouettes);
        try {
          localStorage.setItem("hc_recipes", JSON.stringify(recipesList));
        } catch (_) {}

        // Keep selectedModel synchronized with updated recipe names, descriptions, and photos
        setSelectedModel(prev => {
          const fresh = liveSilhouettes.find(m => 
            m.id === prev.id || 
            m.name.toLowerCase() === prev.name.toLowerCase() ||
            m.name.toLowerCase().replace(/^the\s+/, '') === prev.name.toLowerCase().replace(/^the\s+/, '')
          ) || liveSilhouettes[0];
          if (fresh.variants && fresh.variants.length > 0) {
            setSelectedVariant(curV => {
              if (!curV) return fresh.variants!.find(v => v.isDefault) || fresh.variants![0];
              const matchV = fresh.variants!.find(v => 
                v.id === curV.id || 
                v.name.toLowerCase() === curV.name.toLowerCase() ||
                v.name.toLowerCase().replace(/^the\s+/, '') === curV.name.toLowerCase().replace(/^the\s+/, '')
              );
              return matchV || fresh.variants![0];
            });
          } else {
            setSelectedVariant(null);
          }
          return fresh;
        });
      }
    };

    fetch(`/api/public/catalog?_t=${Date.now()}`, { cache: "no-store" })
      .then(res => res.json())
      .then(data => {
        if (data?.data?.shippingFee !== undefined || data?.data?.shippingPrice !== undefined) {
          const fee = Number(data.data.shippingFee ?? data.data.shippingPrice);
          if (!isNaN(fee) && fee >= 0) setShippingPrice(fee);
        }
        const adminPrices = data.data?.pricing || data.data?.startingPricing;
        if (data.success && Array.isArray(data.data?.silhouettes) && data.data.silhouettes.length > 0) {
          handleRecipeList(data.data.silhouettes);
        } else if (data.success && Array.isArray(data.data)) {
          handleRecipeList(data.data);
        }
        if (adminPrices) {
          setAvailableSilhouettes(prev => prev.map(s => {
            const low = s.name.toLowerCase();
            let newPrice = s.price;
            if (low.includes('mini')) newPrice = Number(adminPrices.chelseaMini) || s.price;
            else if (low.includes('double')) newPrice = Number(adminPrices.chelseaDouble) || s.price;
            else if (low.includes('clutch')) newPrice = Number(adminPrices.samClutch) || s.price;
            else if (low.includes('ella')) newPrice = Number(adminPrices.ellaB) || s.price;
            else if (low.includes('chelsea')) newPrice = Number(adminPrices.chelsea) || s.price;

            const updatedVariants = s.variants ? s.variants.map(v => {
              const vLow = v.name.toLowerCase();
              let vp = v.retailPrice;
              if (vLow.includes('mini')) vp = Number(adminPrices.chelseaMini) || v.retailPrice;
              else if (vLow.includes('double')) vp = Number(adminPrices.chelseaDouble) || v.retailPrice;
              else if (vLow.includes('ella') || low.includes('ella')) vp = Number(adminPrices.ellaB) || v.retailPrice;
              else if (vLow.includes('clutch') || vLow === 'standard' || vLow.includes('pouch')) vp = Number(adminPrices.samClutch) || v.retailPrice;
              else if (vLow.includes('chelsea') || vLow === 'regular') vp = Number(adminPrices.chelsea) || v.retailPrice;
              return { ...v, retailPrice: vp };
            }) : s.variants;

            return { ...s, price: newPrice, variants: updatedVariants };
          }));
        }
      })
      .catch(err => console.warn("Could not load dynamic recipes in CommissionBuilder:", err));

    const onStorageOrCustomEvent = (e: any) => {
      if (e?.detail && Array.isArray(e.detail)) {
        handleRecipeList(e.detail);
      } else {
        try {
          const raw = localStorage.getItem("hc_recipes");
          if (raw) handleRecipeList(JSON.parse(raw));
        } catch (_) {}
      }
    };

    const handleSettingsUpdated = (e: any) => {
      if (e?.detail?.standardShippingFee !== undefined) {
        const fee = Number(e.detail.standardShippingFee);
        if (!isNaN(fee) && fee >= 0) setShippingPrice(fee);
      }
    };

    window.addEventListener("hc_recipes_updated", onStorageOrCustomEvent);
    window.addEventListener("storage", onStorageOrCustomEvent);
    window.addEventListener("hc_settings_updated", handleSettingsUpdated);
    return () => {
      window.removeEventListener("hc_recipes_updated", onStorageOrCustomEvent);
      window.removeEventListener("storage", onStorageOrCustomEvent);
      window.removeEventListener("hc_settings_updated", handleSettingsUpdated);
    };
  }, []);

  // Sort base silhouettes ascending so lower price defaults first
  const sortedSilhouettes = useMemo(() => {
    return [...availableSilhouettes].sort((a, b) => a.price - b.price);
  }, [availableSilhouettes]);

  const [selectedModel, setSelectedModel] = useState<BaseSilhouette>(() => {
    const list = availableSilhouettes;
    if (initialModelName) {
      const clean = initialModelName.toLowerCase().trim();
      const found = list.find((m) => {
        const n = m.name.toLowerCase();
        const id = m.id.toLowerCase();
        return n === clean || id === clean ||
          (clean.includes('clutch') && (id.includes('clutch') || n.includes('clutch'))) ||
          (clean.includes('chelsea') && (id.includes('chelsea') || n.includes('chelsea'))) ||
          (clean.includes('ella') && (id.includes('ella') || n.includes('ella')));
      });
      if (found) return found;
    }
    return list[0] || BASE_SILHOUETTES[0];
  });

  const [selectedVariant, setSelectedVariant] = useState<SilhouetteVariant | null>(() => {
    const list = availableSilhouettes;
    const initModel = list[0] || BASE_SILHOUETTES[0];
    if (initModel?.variants && initModel.variants.length > 0) {
      return initModel.variants.find(v => v.isDefault) || initModel.variants[0];
    }
    return null;
  });

  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [dynamicSteps, setDynamicSteps] = useState<DynamicStep[]>([]);
  const [, setIsStepsLoading] = useState<boolean>(true);

  const [stepSelections, setStepSelections] = useState<Record<string, string | string[]>>({});
  const [availableYarns, setAvailableYarns] = useState<YarnMaterial[]>(STUDIO_YARN_CATALOG);
  const [readyMadeCatalogBags, setReadyMadeCatalogBags] = useState<any[]>([]);
  const [selectedColor, setSelectedColor] = useState<string>(() => {
    const beige = STUDIO_YARN_CATALOG.find(y => y.name.toLowerCase().includes('beige'));
    return beige ? beige.name : STUDIO_YARN_CATALOG[0].name;
  });
  const [selectedYarn, setSelectedYarn] = useState<YarnMaterial>(() => {
    const beige = STUDIO_YARN_CATALOG.find(y => y.name.toLowerCase().includes('beige'));
    return beige || STUDIO_YARN_CATALOG[0];
  });
  const [fiberCategoryFilter, setFiberCategoryFilter] = useState<'all' | 'standard' | 'premium'>('all');
  const [activeGalleryAngleIndex, setActiveGalleryAngleIndex] = useState<number>(-1);
  const [variantImageOverride, setVariantImageOverride] = useState<string | null>(null);

  // Structured Bottom state
  const [selectedBottomColor, setSelectedBottomColor] = useState<string>('Crimson Red');

  // Interactive slider track refs for smooth scrolling
  const angleSliderTrackRef = useRef<HTMLDivElement>(null);
  const mobileAngleSliderTrackRef = useRef<HTMLDivElement>(null);
  const variationTrackRef = useRef<HTMLDivElement>(null);

  // Customer Contact State
  const [customerInfo, setCustomerInfo] = useState({
    firstName: '',
    lastName: '',
    email: '',
    notes: ''
  });

  // Variation Waitlist State (keyed by optionId or stepId_optionId)
  const [waitlistEmails, setWaitlistEmails] = useState<Record<string, string>>({});
  const [waitlistSubmitting, setWaitlistSubmitting] = useState<Record<string, boolean>>({});
  const [waitlistSubmitted, setWaitlistSubmitted] = useState<Record<string, boolean>>({});
  const [waitlistError, setWaitlistError] = useState<Record<string, string>>({});

  const handleWaitlistSubmit = async (stepId: string, opt: StepOption) => {
    const key = `${stepId}_${opt.id}`;
    const email = (waitlistEmails[key] || '').trim();
    if (!email || !email.includes('@')) {
      setWaitlistError(prev => ({ ...prev, [key]: 'Please enter a valid email address.' }));
      return;
    }

    setWaitlistSubmitting(prev => ({ ...prev, [key]: true }));
    setWaitlistError(prev => ({ ...prev, [key]: '' }));

    try {
      await addWaitlistEntry({
        variationName: `${opt.name} (${selectedModel.name})`,
        customerEmail: email,
        stepId,
        optionId: opt.id
      });
      setWaitlistSubmitted(prev => ({ ...prev, [key]: true }));
    } catch (err: any) {
      console.error('Waitlist submission failed:', err);
      setWaitlistError(prev => ({ ...prev, [key]: 'Could not join waitlist. Please try again.' }));
    } finally {
      setWaitlistSubmitting(prev => ({ ...prev, [key]: false }));
    }
  };

  // Square live checkout state
  const [isSquareMounted, setIsSquareMounted] = useState<boolean>(false);
  const [squareCardInstance, setSquareCardInstance] = useState<any>(null);
  const [isApplePayAvailable, setIsApplePayAvailable] = useState<boolean>(false);
  const [isGooglePayAvailable, setIsGooglePayAvailable] = useState<boolean>(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState<boolean>(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentSuccessId, setPaymentSuccessId] = useState<string | null>(null);

  // Mobile invoice & preview collapse state
  const [isMobileInvoiceOpen, setIsMobileInvoiceOpen] = useState<boolean>(false);
  const [isMobilePreviewOpen, setIsMobilePreviewOpen] = useState<boolean>(false);
  const [cutoutLoadError, setCutoutLoadError] = useState<boolean>(false);

  // Filter steps relevant to the currently chosen bag model with precise silhouette mapping
  const activeSteps = useMemo(() => {
    const isSamClutch = selectedModel.id.toLowerCase().includes('clutch') || (selectedModel.name || '').toLowerCase().includes('clutch');
    const variantName = (selectedVariant?.name || '').toLowerCase();
    const isTopHandleVariant = variantName.includes('top handle');

    return dynamicSteps
      .filter((step) => {
        // Sam Clutch handle rule: only show handle step if variant is Top Handles
        if (isSamClutch) {
          const isHandleStep = step.id.includes('handle') || step.title.toLowerCase().includes('handle');
          if (isHandleStep && !isTopHandleVariant) {
            return false;
          }
        }

        const targets = step.targetBags || [];
        if (targets.length === 0) return true;
        if (targets.some((t: string) => {
          const low = String(t).toLowerCase();
          return low === 'all' || low === 'universal';
        })) {
          return true;
        }

        const curId = selectedModel.id.toLowerCase();
        const curName = (selectedModel.name || '').toLowerCase();

        return targets.some((target: string) => {
          const t = String(target).toLowerCase();

          // Exact ID or name match
          if (t === curId || t === curName) {
            return true;
          }

          // 1. Sam Clutch matching
          if (curId.includes('clutch') || curName.includes('clutch')) {
            return t.includes('sam') || t.includes('clutch');
          }

          // 2. Chelsea matching with precise variant awareness
          if (curId.includes('chelsea') || curName.includes('chelsea')) {
            const isTargetMini = t.includes('mini');
            const isTargetDouble = t.includes('double');
            const isTargetRegular = t.includes('regular');

            const varName = (selectedVariant?.name || 'regular').toLowerCase();
            const isCurMini = varName.includes('mini');
            const isCurDouble = varName.includes('double');
            const isCurRegular = !isCurMini && !isCurDouble;

            if (isTargetMini) return isCurMini;
            if (isTargetDouble) return isCurDouble;
            if (isTargetRegular) return isCurRegular;

            // Universal Chelsea step target (applies to all Chelsea variations)
            return t === 'chelsea' || t.includes('chelsea');
          }

          // 3. Custom standalone silhouettes (e.g. Ella B)
          if ((curId.length > 3 && t.includes(curId)) || (curName.length > 3 && t.includes(curName))) {
            return true;
          }

          return false;
        });
      })
      .map((step) => {
        // For Sam Clutch Top Handles, filter options to show only top handle styles from the recipe list / step options
        if (isSamClutch && isTopHandleVariant && (step.id.includes('handle') || step.title.toLowerCase().includes('handle'))) {
          const topHandleOptions = step.options.filter((opt) => {
            const optName = opt.name.toLowerCase();
            return !optName.includes('inlayed') && !optName.includes('pouch') && !optName.includes('no handle');
          });
          return {
            ...step,
            options: topHandleOptions.length > 0 ? topHandleOptions : step.options
          };
        }
        return step;
      });
  }, [dynamicSteps, selectedModel.id, selectedModel.name, selectedVariant]);

  // Step indices: Foundation (0) -> [Variation (1) if variants exist] -> Dynamic Steps -> Color -> Checkout
  const hasVariationStep = Boolean(selectedModel.variants && selectedModel.variants.length > 0);
  const variationStepIndex = hasVariationStep ? 1 : -1;
  const dynamicStepStartIndex = hasVariationStep ? 2 : 1;
  const colorStepIndex = dynamicStepStartIndex + activeSteps.length;
  const checkoutStepIndex = colorStepIndex + 1;
  const totalFlowSteps = checkoutStepIndex + 1;

  // Protect index bounds if activeSteps shrink
  useEffect(() => {
    if (currentStepIndex > checkoutStepIndex) {
      setCurrentStepIndex(checkoutStepIndex);
    }
  }, [checkoutStepIndex, currentStepIndex]);

  const activeColorSwatch = useMemo(() => {
    let hex = selectedYarn?.hex;
    const clean = (selectedColor || '').toLowerCase().trim();
    const mapped = YARN_COLOR_MAP[clean] || YARN_COLOR_MAP[clean.replace(/\s*\(p\)/i, '')];
    if (!hex || (hex === '#008080' && !clean.includes('teal'))) {
      hex = mapped?.hex || '#D8C7B5';
    }
    return { name: selectedColor, hex };
  }, [selectedColor, selectedYarn]);

  // Dynamic visual feedback using the true-to-tone calibrated color engine
  const activeColorFilterConfig = useMemo<ColorFilterConfig>(() => {
    return resolveBagColorConfig(selectedColor, selectedYarn?.hex, {
      modelId: selectedModel.id,
      modelName: selectedModel.name,
      variantName: selectedVariant?.name,
      variationPhotos: selectedModel.variationPhotos,
      modelImage: selectedModel.image
    });
  }, [selectedColor, selectedYarn?.hex, selectedModel, selectedVariant]);

  // Curated craftsmanship photos directly from live recipe data, atelier archives, and active selections
  // If a photo exists for selected style + color, show it; otherwise show neutral photo with hasMatchingColorPhoto = false
  const { activeDisplayImage, hasMatchingColorPhoto } = useMemo(() => {
    // 1. If user explicitly clicked an atelier gallery angle (>= 0)
    if (activeGalleryAngleIndex >= 0 && selectedModel.galleryImages && selectedModel.galleryImages[activeGalleryAngleIndex]) {
      return {
        activeDisplayImage: selectedModel.galleryImages[activeGalleryAngleIndex],
        hasMatchingColorPhoto: true
      };
    }

    const cleanColor = (selectedColor || '').toLowerCase().trim();
    const isBeigeSample = cleanColor.includes('beige') || cleanColor.includes('sand') || cleanColor.includes('natural') || cleanColor.includes('alabaster');

    // 2. Specialty Pattern Image Overrides: Leopard (dedicated uploaded bags)
    if (cleanColor.includes('leopard')) {
      const isChelsea = selectedModel.id === 'chelsea' || selectedModel.name.toLowerCase().includes('chelsea');
      const isElla = selectedModel.id.includes('ella') || selectedModel.name.toLowerCase().includes('ella');
      const vLower = (selectedVariant?.name || '').toLowerCase();

      // Check recipe variationPhotos first for any uploaded leopard bag
      if (selectedModel.variationPhotos) {
        for (const [k, url] of Object.entries(selectedModel.variationPhotos)) {
          if (!url || typeof url !== 'string' || url.includes('logo.svg')) continue;
          const kLow = k.toLowerCase();
          if (kLow.includes('leopard') || url.toLowerCase().includes('leopard')) {
            return { activeDisplayImage: url, hasMatchingColorPhoto: true };
          }
        }
      }

      // Check ready-made catalog bags for uploaded leopard bags matching this model
      if (Array.isArray(readyMadeCatalogBags) && readyMadeCatalogBags.length > 0) {
        const isSamModel = selectedModel.id === 'sam-clutch' || selectedModel.name.toLowerCase().includes('clutch') || selectedModel.name.toLowerCase().includes('sam');
        const match = readyMadeCatalogBags.find(b => {
          const bName = String(b.name || '').toLowerCase();
          const matchesModel = (isSamModel && (bName.includes('sam') || bName.includes('clutch'))) ||
                               (isChelsea && bName.includes('chelsea'));
          if (!matchesModel) return false;
          return bName.includes('leopard');
        });
        if (match && (match.imageUrl || (Array.isArray(match.photos) && match.photos[0]))) {
          const photo = match.imageUrl || match.photos[0];
          if (typeof photo === 'string' && photo.startsWith('http') && !photo.includes('logo.svg')) {
            return { activeDisplayImage: photo, hasMatchingColorPhoto: true };
          }
        }
      }

      if (isChelsea) {
        let leopardUrl = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789295753/IMG_2274_1.jpg';
        if (vLower.includes('double')) leopardUrl = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789692017/IMG_2318.jpg';
        else if (vLower.includes('mini') || vLower.includes('purse')) leopardUrl = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg';
        return { activeDisplayImage: leopardUrl, hasMatchingColorPhoto: true };
      }
      if (isElla) {
        let leopardUrl = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2433.jpg';
        if (vLower.includes('fringe')) leopardUrl = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789815160/IMG_2428.jpg';
        return { activeDisplayImage: leopardUrl, hasMatchingColorPhoto: true };
      }
      // For models without a dedicated leopard bag photo uploaded yet (e.g. Sam Clutch)
      const baseNeutral = variantImageOverride || selectedVariant?.imageUrl || SAM_BEIGE_MASTER;
      return { activeDisplayImage: baseNeutral, hasMatchingColorPhoto: false };
    }

    // 3. Variation Photo (Front position: -1 or whenever variation is selected):
    let neutralPhoto = variantImageOverride;
    if (!neutralPhoto && selectedVariant?.imageUrl && !selectedVariant.imageUrl.includes('logo.svg')) {
      neutralPhoto = selectedVariant.imageUrl;
    }
    if (!neutralPhoto && selectedVariant && selectedModel.variationPhotos) {
      const vName = selectedVariant.name.toLowerCase();
      for (const [vK, vUrl] of Object.entries(selectedModel.variationPhotos)) {
        if (!vUrl || typeof vUrl !== 'string' || vUrl.includes('logo.svg')) continue;
        const kLower = vK.toLowerCase();
        if (
          kLower === vName ||
          (vName.includes('mini') && kLower.includes('mini')) ||
          (vName.includes('double') && kLower.includes('double')) ||
          ((vName.includes('regular') || vName === 'chelsea') && (kLower.includes('regular') || kLower === 'chelsea'))
        ) {
          neutralPhoto = vUrl;
          break;
        }
      }
    }

    // 4. If an option choice matches recipe variationPhotos (e.g. for Sam Clutch: Top Handles)
    if (!neutralPhoto && selectedModel.variationPhotos) {
      for (const step of dynamicSteps) {
        const sel = stepSelections[step.id];
        if (!sel) continue;
        const optIds = Array.isArray(sel) ? sel : [sel];
        for (const optId of optIds) {
          const opt = step.options.find(o => o.id === optId);
          if (!opt) continue;
          const optName = opt.name.toLowerCase();
          for (const [vName, vUrl] of Object.entries(selectedModel.variationPhotos)) {
            if (!vUrl || typeof vUrl !== 'string' || vUrl.includes('logo.svg')) continue;
            const vLower = vName.toLowerCase();
            if (vLower === optName || optName.includes(vLower) || vLower.includes(optName)) {
              neutralPhoto = vUrl;
              break;
            }
          }
        }
      }
    }

    // 5. Default to primary recipe image (or fallback)
    if (!neutralPhoto) {
      neutralPhoto = selectedModel.image || selectedModel.fallbackImage;
    }

    return {
      activeDisplayImage: neutralPhoto,
      hasMatchingColorPhoto: isBeigeSample
    };
  }, [activeGalleryAngleIndex, selectedColor, selectedModel, selectedVariant, variantImageOverride, dynamicSteps, stepSelections, readyMadeCatalogBags]);

  // Dynamic bag-only colorway tinting cutout from Cloudinary
  // When active, Layer 2 renders the background-removed tinted bag directly over the authentic studio photo
  const activeTintedCutoutUrl = useMemo(() => {
    const clean = (selectedColor || '').toLowerCase().trim();
    // For Beige or Leopard, no tint cutout overlay is applied
    if (clean.includes('beige') || clean.includes('sand') || clean.includes('alabaster') || clean.includes('natural') || clean.includes('leopard')) {
      return null;
    }
    return getBagTintedCutoutUrl(activeDisplayImage, activeColorSwatch.hex, selectedColor);
  }, [activeDisplayImage, activeColorSwatch.hex, selectedColor]);

  // Reset cutout error whenever model or color changes so newly selected colors load cleanly
  useEffect(() => {
    setCutoutLoadError(false);
  }, [selectedColor, selectedModel.id, selectedVariant?.name]);

  // Unified, synchronized step metadata for progress indicator and adaptive labels
  const stepList = useMemo(() => {
    const list: { stepIndex: number; stepNumber: number; title: string; shortTitle: string }[] = [];
    let num = 1;
    list.push({ stepIndex: 0, stepNumber: num++, title: 'Silhouette Style', shortTitle: '1. Style' });
    if (hasVariationStep) {
      list.push({ stepIndex: variationStepIndex, stepNumber: num++, title: 'Scale & Sizing', shortTitle: '2. Variation' });
    }
    activeSteps.forEach((st, idx) => {
      const stepIdx = dynamicStepStartIndex + idx;
      list.push({
        stepIndex: stepIdx,
        stepNumber: num++,
        title: st.title,
        shortTitle: `${num - 1}. ${st.title.replace(/^Atelier\s+/i, '').replace(/\s+Architecture$/i, '').replace(/\s+Style$/i, '').trim()}`
      });
    });
    list.push({ stepIndex: colorStepIndex, stepNumber: num++, title: 'T-Shirt Yarn Palette', shortTitle: `${num - 1}. Fiber` });
    list.push({ stepIndex: checkoutStepIndex, stepNumber: num++, title: 'Review & Details', shortTitle: `${num - 1}. Review & Details` });
    return list;
  }, [hasVariationStep, variationStepIndex, activeSteps, dynamicStepStartIndex, colorStepIndex, checkoutStepIndex]);

  const hasAutoAdvancedRef = useRef(false);

  // Intercept ?model= or ?bag= URL parameter or initialModelName prop
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const modelParam = params.get('model') || params.get('bag') || params.get('base') || initialModelName;
    const variationParam = params.get('variation') || params.get('var') || params.get('size');
    if (modelParam) {
      const cleanParam = decodeURIComponent(modelParam).toLowerCase().trim();
      const matched = sortedSilhouettes.find((m) => {
        const nameLower = m.name.toLowerCase();
        const idLower = m.id.toLowerCase();
        return (
          nameLower === cleanParam ||
          idLower === cleanParam ||
          (cleanParam.includes('clutch') && (idLower.includes('clutch') || nameLower.includes('clutch'))) ||
          (cleanParam.includes('chelsea') && (idLower.includes('chelsea') || nameLower.includes('chelsea')))
        );
      });
      if (matched) {
        setSelectedModel(matched);
        if (matched.variants && matched.variants.length > 0) {
          const varSearch = (variationParam || cleanParam).toLowerCase();
          if (varSearch.includes('mini')) {
            const vMini = matched.variants.find(v => v.name.toLowerCase().includes('mini'));
            if (vMini) setSelectedVariant(vMini);
          } else if (varSearch.includes('double')) {
            const vDouble = matched.variants.find(v => v.name.toLowerCase().includes('double'));
            if (vDouble) setSelectedVariant(vDouble);
          } else {
            const vReg = matched.variants.find(v => v.name.toLowerCase().includes('regular') || v.isDefault) || matched.variants[0];
            if (vReg) setSelectedVariant(vReg);
          }
        } else {
          setSelectedVariant(null);
        }
        // Parameter-Based Routing (Skip Step 1): Advance user directly to Step 2
        if (!hasAutoAdvancedRef.current) {
          hasAutoAdvancedRef.current = true;
          setCurrentStepIndex(1);
        }
      }
    } else {
      // Direct navigation to /commission without model parameter starts cleanly at Foundation flow
      setCurrentStepIndex(0);
    }
  }, [location.search, initialModelName, sortedSilhouettes]);

  // Dynamic SEO Metadata and JSON-LD Schema for Bespoke Commission Builder
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'Bespoke Custom Crochet Bag Builder | Hook & Chain • Dallas 75219';

    const createdElements: HTMLElement[] = [];
    const originalMetaValues: Record<string, string | null> = {};

    const setMetaTag = (attr: 'name' | 'property', key: string, content: string) => {
      let element = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attr, key);
        document.head.appendChild(element);
        createdElements.push(element);
      } else if (originalMetaValues[`${attr}:${key}`] === undefined) {
        originalMetaValues[`${attr}:${key}`] = element.getAttribute('content');
      }
      element.setAttribute('content', content);
    };

    // Primary Meta Tags with Local Dallas Targeting
    const commissionDesc = `Design your made-to-order handcrafted crochet bag, bespoke clutch, or tote in Dallas, TX 75219. Handcrafted in 5–7 business days with Free shipping or Dallas studio pickup · Ships in 3–5 business days.`;
    setMetaTag('name', 'description', commissionDesc);
    setMetaTag(
      'name',
      'keywords',
      'custom crochet bag builder Dallas, bespoke clutch Dallas 75219, custom slow fashion handbag Dallas TX, recycled t-shirt yarn bags, made to order crochet Dallas, Hook and Chain commission'
    );

    // Geo-Targeting Tags for Dallas, TX Local SEO
    setMetaTag('name', 'geo.region', 'US-TX');
    setMetaTag('name', 'geo.placename', 'Dallas');
    setMetaTag('name', 'geo.position', '32.8125;-96.8087');
    setMetaTag('name', 'ICBM', '32.8125, -96.8087');

    const commissionImage = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789692017/IMG_2318.jpg';

    setMetaTag('property', 'og:type', 'website');
    setMetaTag('property', 'og:title', 'Bespoke Custom Crochet Bag Builder | Hook & Chain • Dallas 75219');
    setMetaTag('property', 'og:description', commissionDesc);
    setMetaTag('property', 'og:url', 'https://hookandchain.co/commission');
    setMetaTag('property', 'og:image', commissionImage);
    setMetaTag('property', 'og:site_name', 'Hook & Chain');

    setMetaTag('name', 'twitter:card', 'summary_large_image');
    setMetaTag('name', 'twitter:title', 'Bespoke Custom Crochet Bag Builder | Hook & Chain • Dallas 75219');
    setMetaTag('name', 'twitter:description', commissionDesc);
    setMetaTag('name', 'twitter:image', commissionImage);

    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    let prevCanonical: string | null = null;
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
      createdElements.push(canonicalEl);
    } else {
      prevCanonical = canonicalEl.getAttribute('href');
    }
    canonicalEl.setAttribute('href', 'https://hookandchain.co/commission');

    // JSON-LD Service Schema for Custom Bag Commissions
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-hc-commission-schema', 'true');
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Service',
      name: 'Bespoke Custom Crochet Bag Commission',
      serviceType: 'Slow Fashion Handcrafted Bag Tailoring',
      provider: {
        '@type': 'LocalBusiness',
        name: 'Hook and Chain',
        url: 'https://hookandchain.co',
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Dallas',
          addressRegion: 'TX',
          postalCode: '75219',
          addressCountry: 'US'
        }
      },
      areaServed: {
        '@type': 'AdministrativeArea',
        name: 'Dallas, TX 75219'
      },
      description: 'Custom made-to-order artisanal crochet bags, clutches, and market totes sculpted by hand from recycled t-shirt yarn with personalized hardware choices.',
      offers: {
        '@type': 'AggregateOffer',
        lowPrice: '50.00',
        highPrice: '200.00',
        priceCurrency: 'USD'
      }
    });
    document.head.appendChild(script);
    createdElements.push(script);

    return () => {
      document.title = prevTitle;
      createdElements.forEach((el) => {
        if (el.parentNode) el.parentNode.removeChild(el);
      });
      Object.entries(originalMetaValues).forEach(([key, val]) => {
        const [attr, attrKey] = key.split(':');
        const element = document.querySelector(`meta[${attr}="${attrKey}"]`);
        if (element && val !== null) {
          element.setAttribute('content', val);
        }
      });
      if (canonicalEl && prevCanonical) {
        canonicalEl.setAttribute('href', prevCanonical);
      }
    };
  }, []);

  // Fetch dynamic commission steps from the live backend and sort by order
  useEffect(() => {
    async function loadSteps() {
      setIsStepsLoading(true);
      try {
        const res = await fetch('/api/commission-steps');
        if (res.ok) {
          const json = await res.json();
          const rawList = Array.isArray(json) ? json : (json && Array.isArray(json.data) ? json.data : []);
          if (rawList.length > 0) {
            // Sort steps cleanly by configured order index
            const sortedRaw = [...rawList].sort((a: any, b: any) => (Number(a.order) || 0) - (Number(b.order) || 0));
            const normalized: DynamicStep[] = sortedRaw.map((st: any) => {
              let options = (st.options || []).filter((opt: any) => opt && opt.name).map((opt: any) => {
                const optLower = String(opt.name || '').toLowerCase();
                const isICord = optLower.includes('i cord') || optLower.includes('i-cord');
                let img = opt.imageUrl || undefined;
                if (!img && (optLower.includes('pu leatherette') || optLower.includes('leatherette'))) {
                  img = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789697571/IMG_2401.jpg';
                }
                return {
                  id: opt.id || opt.name,
                  name: opt.name,
                  surcharge: isICord ? 0 : (Number(opt.surcharge) || 0),
                  description: opt.description || undefined,
                  imageUrl: img,
                  badge: opt.badge || undefined,
                  isActive: opt.isActive !== false
                };
              });

              return {
                id: st.id || 'step_' + Math.random().toString(36).substring(2, 7),
                title: st.title || 'Customization Step',
                subtitle: st.description || st.subtitle || 'Select your preference.',
                type: (st.selectionType === 'multi' || st.type === 'multi') ? 'multi' : 'single',
                isRequired: st.isRequired !== false,
                order: Number(st.order) || 0,
                targetBags: Array.isArray(st.targetBags) ? st.targetBags : (st.targetBag ? [st.targetBag] : ['all']),
                options
              };
            });
            setDynamicSteps(normalized);
            return;
          }
        }
        setDynamicSteps([]);
      } catch (err) {
        console.warn('Using local steps schema:', err);
      } finally {
        setIsStepsLoading(false);
      }
    }
    loadSteps();
  }, []);

  // Fetch live yarn materials from the atelier catalog
  useEffect(() => {
    async function loadYarnMaterials() {
      try {
        const res = await fetch('/api/public/catalog?_t=' + Date.now());
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json?.data?.readyMadeBags)) {
            setReadyMadeCatalogBags(json.data.readyMadeBags);
          }
          if (typeof json?.data?.depositPercent === 'number' && json.data.depositPercent > 0 && json.data.depositPercent <= 100) {
            setDepositPercent(json.data.depositPercent);
          }
          const publicPalette = json?.data?.palette;
          if (Array.isArray(publicPalette) && publicPalette.length > 0) {
            const filtered = publicPalette.filter((y: any) => {
              const n = String(y.name || '').trim().toLowerCase();
              return !n.startsWith('chelsea -') && !n.startsWith('sam -') && !n.includes('ready-made');
            });
            const mapped: YarnMaterial[] = filtered.map((y: any) => {
              let name = String(y.name || '').trim();
              if (name.toLowerCase() === 'golden yellow') name = 'Golden Yellow';
              const clean = name.toLowerCase();
              const hexInfo = YARN_COLOR_MAP[clean] || YARN_COLOR_MAP[clean.replace(/\s*\(p\)/i, '')] || { hex: '#D8C7B5' };
              const resolvedHex = (y.hex && y.hex !== '#008080') ? y.hex : hexInfo.hex;
              const isBeige = clean.includes('beige');
              const surcharge = isBeige ? 0 : Number(y.surcharge || 0);
              const isPremium = isBeige ? false : Boolean(y.isPremium || surcharge > 0);
              return {
                id: y.id,
                name,
                brand: 'Atelier Yarn',
                surcharge,
                isPremium,
                stock: y.inStock ? 5 : 0,
                hex: resolvedHex,
                isAnimalPrint: Boolean(y.isAnimalPrint || hexInfo.isAnimalPrint || name.toLowerCase().includes('leopard')),
                imageUrl: y.imageUrl || undefined,
                unitCost: 7.00
              };
            });
            setAvailableYarns(mapped);
            return;
          }
        }
      } catch (err) {
        console.warn('Error loading live yarn materials from public catalog:', err);
      }
    }
    loadYarnMaterials();
  }, []);

  // Keep selectedYarn synchronized with availableYarns
  useEffect(() => {
    if (availableYarns.length > 0) {
      const match = availableYarns.find(y => y.name.toLowerCase() === selectedColor.toLowerCase()) || availableYarns[0];
      setSelectedYarn(match);
    }
  }, [availableYarns, selectedColor]);

  // Calculate order total with direct variant retail price and yarn surcharge
  const { totalSurcharge, selectedBreakdown } = useMemo(() => {
    let sum = 0;
    const breakdown: { title: string; name: string; price: number }[] = [];

    activeSteps.forEach((step) => {
      const sel = stepSelections[step.id];
      if (!sel) return;

      if (typeof sel === 'string') {
        const opt = step.options.find((o) => o.id === sel);
        if (opt) {
          const val = parseFloat(String(opt.surcharge)) || 0;
          sum += val;
          breakdown.push({ title: step.title, name: opt.name, price: val });
        }
      } else if (Array.isArray(sel)) {
        sel.forEach((subId) => {
          const opt = step.options.find((o) => o.id === subId);
          if (opt) {
            const val = parseFloat(String(opt.surcharge)) || 0;
            sum += val;
            breakdown.push({ title: step.title, name: opt.name, price: val });
          }
        });
      }
    });

    return { totalSurcharge: sum, selectedBreakdown: breakdown };
  }, [activeSteps, stepSelections]);

  const [depositPercent, setDepositPercent] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = Number(localStorage.getItem('hc_commission_deposit_percent'));
      if (Number.isFinite(saved) && saved > 0 && saved <= 100) return saved;
    }
    return 50;
  });
  const [payFull, setPayFull] = useState<boolean>(false);

  useEffect(() => {
    fetch('/api/config/general')
      .then((r) => r.json())
      .then((d) => {
        if (
          d?.success &&
          typeof d?.data?.depositPercent === 'number' &&
          d.data.depositPercent > 0 &&
          d.data.depositPercent <= 100
        ) {
          setDepositPercent(d.data.depositPercent);
        }
      })
      .catch(() => {});

    const onDepositUpdated = (e: Event) => {
      const custom = e as CustomEvent;
      const nextPct = Number(custom.detail);
      if (Number.isFinite(nextPct) && nextPct > 0 && nextPct <= 100) {
        setDepositPercent(nextPct);
      }
    };
    window.addEventListener('hc_deposit_percent_updated', onDepositUpdated);
    return () => window.removeEventListener('hc_deposit_percent_updated', onDepositUpdated);
  }, []);

  const localBasePrice = (selectedModel.variants && selectedModel.variants.length > 0 && selectedVariant)
    ? selectedVariant.retailPrice
    : (parseFloat(String(selectedModel.price)) || 80);

  const localYarnSurcharge = selectedYarn ? selectedYarn.surcharge : 0;
  const localTotalInvestment = localBasePrice + totalSurcharge + localYarnSurcharge;

  const [serverTotals, setServerTotals] = useState<{
    basePrice: number;
    yarnSurcharge: number;
    addonsSurcharge: number;
    totalPieceInvestment: number;
    finalOrderTotal: number;
    depositRequired: number;
    remainingBalance: number;
    depositPercent?: number;
  } | null>(null);

  useEffect(() => {
    let isCancelled = false;
    fetch('/api/commission/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: selectedModel.name,
        baseModel: selectedModel.name,
        variation: selectedVariant?.name || '',
        yarnId: selectedYarn?.id || '',
        selectedColor,
        yarnSurcharge: localYarnSurcharge,
        selectedBreakdown,
        payFull
      })
    })
      .then((res) => res.json())
      .then((json) => {
        if (!isCancelled && json?.success && json?.data) {
          setServerTotals(json.data);
          if (
            typeof json.data.depositPercent === 'number' &&
            json.data.depositPercent > 0 &&
            json.data.depositPercent <= 100
          ) {
            setDepositPercent(json.data.depositPercent);
          }
        }
      })
      .catch(() => {});
    return () => {
      isCancelled = true;
    };
  }, [selectedModel.name, selectedVariant?.name, selectedYarn?.id, selectedColor, localYarnSurcharge, selectedBreakdown, payFull]);

  const effectiveDepositPercent =
    serverTotals?.depositPercent && serverTotals.depositPercent > 0
      ? serverTotals.depositPercent
      : depositPercent;
  const effectiveBasePrice = serverTotals ? serverTotals.basePrice : localBasePrice;
  const yarnSurcharge = serverTotals ? serverTotals.yarnSurcharge : localYarnSurcharge;
  const totalInvestment = serverTotals ? serverTotals.totalPieceInvestment : localTotalInvestment;
  const depositOptionAmount = Math.round(totalInvestment * (effectiveDepositPercent / 100) * 100) / 100;
  const localDepositAmount = payFull ? totalInvestment : depositOptionAmount;
  const depositAmount = payFull
    ? totalInvestment
    : serverTotals
    ? serverTotals.depositRequired
    : localDepositAmount;
  const remainingBalanceAmount = Math.max(
    0,
    Math.round((totalInvestment - depositAmount) * 100) / 100
  );

  // Memoized angle thumbnails gallery to prevent DOM thrashing when selecting options
  const getAngleDescriptor = (index: number) => {
    if (index === -1) {
      return selectedVariant ? `Front (${selectedVariant.name})` : 'Front Master Silhouette';
    }
    const gallery = selectedModel.galleryImages || [];
    const url = gallery[index] || '';
    if (url.includes('2401') || url.includes('2395')) {
      return 'Interior Base Plate & Stud Rivets';
    }
    if (url.includes('2393')) {
      return 'Top Handle Style';
    }
    if (url.includes('2331')) {
      return 'Standard Clutch Silhouette';
    }
    if (url.includes('2287')) {
      return 'Pouch Profile & Texture';
    }
    if (url.includes('2390')) {
      return 'Shoulder Drape & Hand Carriage';
    }
    if (url.includes('2304')) {
      return 'Side Gusset Depth';
    }
    if (url.includes('2309')) {
      return 'Handheld Perspective';
    }
    if (url.includes('2340')) {
      return 'Macro Cord Texture Ridge';
    }
    switch (index) {
      case 0: return 'Front Master';
      case 1: return 'Top Handle / Profile';
      case 2: return 'Pouch / Envelope';
      case 3: return 'Interior Base Plate & Rivets';
      case 4: return 'Shoulder Drape';
      case 5: return 'Interior Lining';
      case 6: return 'Side Gusset Depth';
      case 7: return 'Handheld Scale';
      case 8: return 'Macro Cord Texture';
      default: return `Atelier Angle ${index + 1}`;
    }
  };

  // Memoized angle thumbnails gallery with tactile range slider bar and arrow navigation
  const memoizedAngleThumbnails = useMemo(() => {
    if (!selectedModel.galleryImages || selectedModel.galleryImages.length <= 1) return null;
    const totalAngles = selectedModel.galleryImages.length;
    const totalSteps = totalAngles + 1; // -1 to totalAngles - 1
    const currentStepNum = activeGalleryAngleIndex === -1 ? 0 : activeGalleryAngleIndex + 1;
    const progressPercent = Math.min(100, Math.max(0, (currentStepNum / totalAngles) * 100));

    const frontImage = (activeColorFilterConfig.type === 'image' && activeColorFilterConfig.src)
      ? activeColorFilterConfig.src
      : ((variantImageOverride || selectedVariant?.imageUrl) || selectedModel.image || selectedModel.fallbackImage);

    const handleAngleNav = (direction: 'prev' | 'next') => {
      const nextIdx = direction === 'prev' 
        ? Math.max(activeGalleryAngleIndex - 1, -1)
        : Math.min(activeGalleryAngleIndex + 1, totalAngles - 1);
      setActiveGalleryAngleIndex(nextIdx);
      if (angleSliderTrackRef.current) {
        const children = angleSliderTrackRef.current.children;
        const target = children[nextIdx + 1] as HTMLElement;
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      }
    };

    return (
      <div className="space-y-3 pt-2">
        {/* Header with Active Angle Indicator */}
        <div className="flex items-center justify-between text-[9px] uppercase tracking-wider text-[#1C1917]/60 font-medium pb-1.5 border-b border-[#1C1917]/10">
          <span className="flex items-center gap-1.5 font-medium text-[#1C1917]">
            <Sliders className="w-3.5 h-3.5 text-[#008080]" />
            <span>Craftsmanship Angles & Perspectives</span>
          </span>
          <span className="font-mono text-[#008080] font-semibold bg-[#F0FDF4] px-2.5 py-0.5 rounded-full border border-[#008080]/20 truncate max-w-[240px]">
            {activeGalleryAngleIndex === -1 ? `Front (${selectedVariant?.name || 'Master'})` : `${activeGalleryAngleIndex + 1} of ${totalAngles}`} • {getAngleDescriptor(activeGalleryAngleIndex)}
          </span>
        </div>

        {/* Carousel Thumbnail Strip with Left/Right chevrons */}
        <div className="relative flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleAngleNav('prev')}
            disabled={activeGalleryAngleIndex <= -1}
            title="Previous Angle"
            className="shrink-0 w-7 h-14 rounded-lg border border-[#1C1917]/15 bg-white hover:bg-[#FAF8F5] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center text-[#1C1917] transition-all cursor-pointer shadow-2xs"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div
            ref={angleSliderTrackRef}
            className="flex items-center gap-2 overflow-x-auto py-1 scroll-smooth scrollbar-none flex-1"
          >
            {/* Front Silhouette Thumbnail (dynamically reflects chosen variation!) */}
            <button
              type="button"
              onClick={() => setActiveGalleryAngleIndex(-1)}
              title={`Front Master (${selectedVariant?.name || 'Default'})`}
              className={`relative min-w-[56px] h-14 rounded-lg overflow-hidden shrink-0 border transition-all cursor-pointer ${
                activeGalleryAngleIndex === -1
                  ? "border-[#008080] ring-2 ring-[#008080]/30 shadow-xs scale-105"
                  : "border-[#1C1917]/15 opacity-70 hover:opacity-100 hover:border-[#1C1917]/40"
              }`}
            >
              <img
                src={optimizeCloudinaryUrl(frontImage, 'f_auto,q_auto,w_160')}
                alt="Front Master Silhouette"
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-0 inset-x-0 bg-[#1C1917]/85 text-white text-[7px] font-mono text-center py-0.5 leading-none truncate px-0.5">
                {selectedVariant ? selectedVariant.name.split(' ')[0] : 'Front'}
              </span>
            </button>

            {/* Atelier Craftsmanship Angles */}
            {selectedModel.galleryImages.map((imgUrl, idx) => {
              const isSelected = activeGalleryAngleIndex === idx;
              const isBaseAngle = imgUrl.includes('2401') || imgUrl.includes('2395');
              return (
                <button
                  key={`desktop-angle-${idx}`}
                  type="button"
                  onClick={() => setActiveGalleryAngleIndex(idx)}
                  className={`relative min-w-[56px] h-14 rounded-lg overflow-hidden shrink-0 border transition-all cursor-pointer ${
                    isSelected
                      ? "border-[#008080] ring-2 ring-[#008080]/30 shadow-xs scale-105"
                      : "border-[#1C1917]/15 opacity-70 hover:opacity-100 hover:border-[#1C1917]/40"
                  }`}
                >
                  <img
                    src={optimizeCloudinaryUrl(imgUrl, 'f_auto,q_auto,w_160')}
                    alt={`${selectedModel.name} angle ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover"
                  />
                  {isBaseAngle && (
                    <span className="absolute top-0 right-0 bg-[#008080] text-white text-[7px] font-mono px-1 py-0.2 rounded-bl shadow-2xs font-semibold">
                      Base
                    </span>
                  )}
                  <span className="absolute bottom-0 inset-x-0 bg-[#1C1917]/80 text-white text-[7px] font-mono text-center py-0.2 leading-none">
                    {`0${idx + 2}`}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleAngleNav('next')}
            disabled={activeGalleryAngleIndex >= totalAngles - 1}
            title="Next Angle"
            className="shrink-0 w-7 h-14 rounded-lg border border-[#1C1917]/15 bg-white hover:bg-[#FAF8F5] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center text-[#1C1917] transition-all cursor-pointer shadow-2xs"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }, [selectedModel.galleryImages, activeGalleryAngleIndex, selectedModel.name, variantImageOverride, selectedVariant]);

  // Memoized variation cards matrix with horizontal carousel rail and non-colliding typography
  // Memoized variation cards matrix: full responsive grid showing all variations simultaneously
  const memoizedVariationCards = useMemo(() => {
    if (!selectedModel.variants) return null;
    return (
      <div className="space-y-4 w-full">
        {/* Variations Header */}
        <div className="flex items-center justify-between pb-1.5 border-b border-[#1C1917]/15">
          <span className="text-xs uppercase tracking-[0.2em] font-mono text-[#008080] flex items-center gap-1.5 font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{selectedModel.variants.length} Variations Available</span>
          </span>
          <span className="text-xs uppercase tracking-[0.15em] font-mono text-[#1C1917]/80 font-medium">
            Select Silhouette Proportion
          </span>
        </div>

        {/* All Variations Grid - Fully Visible Simultaneously */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 w-full">
          {selectedModel.variants.map((variant) => {
            const isSelected = selectedVariant?.id === variant.id || selectedVariant?.name === variant.name;
            return (
              <button
                key={variant.id}
                type="button"
                onClick={() => {
                  setSelectedVariant(variant);
                  if (variant.imageUrl) {
                    setVariantImageOverride(variant.imageUrl);
                  }
                  // Return to Front angle (-1) so the hero preview photo immediately shows this variation's photo
                  setActiveGalleryAngleIndex(-1);
                  // If switching away from Top Handles, clear handle step selection
                  if (!variant.name.toLowerCase().includes('top handle')) {
                    setStepSelections((prev) => {
                      const next = { ...prev };
                      delete next['step_handle_strap'];
                      return next;
                    });
                  }
                }}
                className={`text-left p-5 sm:p-6 border rounded-2xl transition-all duration-300 flex flex-col justify-between w-full bg-white cursor-pointer ${
                  isSelected
                    ? 'border-[#1C1917] ring-2 ring-[#1C1917]/80 shadow-md'
                    : 'border-[#1C1917]/15 hover:border-[#1C1917]/40 shadow-xs'
                }`}
              >
                <div className="w-full">
                  {variant.imageUrl && (
                    <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#FAF8F5] mb-3.5 border border-[#1C1917]/10 relative group">
                      <img
                        src={optimizeCloudinaryUrl(variant.imageUrl, 'f_auto,q_auto,w_600')}
                        alt={variant.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        onError={(e) => { (e.target as HTMLImageElement).src = selectedModel.fallbackImage; }}
                      />
                      {isSelected && (
                        <span className="absolute top-2.5 right-2.5 bg-[#1C1917] text-white text-xs uppercase tracking-wider px-2.5 py-1 rounded-full font-mono font-medium shadow-xs">
                          ✓ Active
                        </span>
                      )}
                      {variant.badge && (
                        <span className="absolute bottom-2.5 left-2.5 bg-white/95 backdrop-blur-xs text-[#008080] text-xs uppercase tracking-wider px-2.5 py-0.5 rounded-full font-mono font-semibold border border-[#008080]/30 shadow-xs">
                          {variant.badge}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Non-colliding Title and Price Badge */}
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h3 className="font-serif text-xl sm:text-2xl font-light text-[#1C1917] leading-tight">
                      {variant.name}{typeof variant.retailPrice === 'number' && variant.retailPrice > 0 ? ` ($${variant.retailPrice})` : ''}
                    </h3>
                    {typeof variant.retailPrice === 'number' && variant.retailPrice > 0 ? (
                      <span className="font-mono text-sm font-semibold text-[#1C1917] bg-[#FAF8F5] px-2.5 py-1 rounded-lg border border-[#1C1917]/15 shrink-0 whitespace-nowrap">
                        ${variant.retailPrice.toFixed(2)}
                      </span>
                    ) : (
                      <span className="font-serif italic text-xs text-stone-500 bg-[#FAF8F5] px-2 py-0.5 rounded border border-[#1C1917]/15 shrink-0 whitespace-nowrap">
                        Price coming soon
                      </span>
                    )}
                  </div>

                  {/* Render custom description only if authored in recipe builder */}
                  {variant.description ? (
                    <p className="text-xs sm:text-sm text-[#1C1917]/85 font-normal leading-relaxed mb-3">
                      {variant.description}
                    </p>
                  ) : null}
                </div>

                <div className="pt-3 border-t border-[#1C1917]/15 w-full flex items-center justify-between text-xs font-semibold tracking-[0.2em] uppercase">
                  <span className={isSelected ? 'text-[#008080]' : 'text-[#1C1917]/80'}>
                    {isSelected ? '✓ Selected Variation' : 'Select Variation'}
                  </span>
                  <span className="text-[#1C1917]/70 text-xs">&rarr;</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }, [selectedModel.variants, selectedVariant?.id, selectedVariant?.name, selectedModel.fallbackImage, selectedModel.galleryImages]);

  const displayedYarns = useMemo(() => {
    let list = availableYarns;
    const isChelsea = selectedModel.id === 'chelsea' || selectedModel.name.toLowerCase().includes('chelsea');
    if (!isChelsea) {
      list = list.filter(y => !y.name.toLowerCase().startsWith('chelsea'));
    }
    if (fiberCategoryFilter === 'standard') return list.filter(y => !y.isPremium);
    if (fiberCategoryFilter === 'premium') return list.filter(y => y.isPremium);
    return list;
  }, [availableYarns, fiberCategoryFilter, selectedModel]);

  // Memoized color swatches to optimize T-Shirt Yarn Palette render with standard and premium yarns
  const memoizedColorSwatches = useMemo(() => {
    return displayedYarns.map((yarn) => {
      const isSelected = selectedColor.toLowerCase() === yarn.name.toLowerCase();
      return (
        <button
          key={yarn.id || yarn.name}
          type="button"
          onClick={() => {
            setSelectedColor(yarn.name);
            setSelectedYarn(yarn);
            setActiveGalleryAngleIndex(-1);
            setVariantImageOverride(null);
          }}
          className={`p-3.5 sm:p-4 rounded-xl border transition-all duration-300 flex flex-col items-center justify-between gap-2.5 cursor-pointer min-w-[44px] min-h-[44px] text-center relative ${
            isSelected
              ? 'border-[#1C1917] ring-2 ring-[#1C1917] bg-[#FAF8F5] shadow-xs'
              : 'border-[#1C1917]/10 hover:border-[#1C1917]/30 bg-white'
          }`}
        >
          <div className="relative">
            <span
              style={{
                backgroundColor: yarn.hex,
                backgroundImage: (yarn.isAnimalPrint && yarn.imageUrl) ? `url(${yarn.imageUrl})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center'
              }}
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full border border-[#1C1917]/20 shadow-xs block transition-transform duration-300 ${
                isSelected ? 'scale-110 ring-2 ring-offset-2 ring-[#1C1917]' : ''
              }`}
            />
            {isSelected && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#1C1917] text-[#FAF8F5] rounded-full flex items-center justify-center text-[10px] font-bold">
                ✓
              </span>
            )}
          </div>

          <div className="space-y-1 w-full">
            <p className="text-xs font-semibold text-[#1C1917] truncate">{yarn.name}</p>
            <div className="flex flex-col items-center gap-0.5">
              {yarn.isPremium ? (
                <span className="text-[10px] sm:text-xs uppercase tracking-wider font-semibold text-[#92400E] bg-amber-50 px-2 py-0.5 rounded-full border border-amber-300">
                  +${yarn.surcharge.toFixed(2)} Premium
                </span>
              ) : (
                <span className="text-[10px] sm:text-xs uppercase tracking-wider font-medium text-[#008080] bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-300">
                  Standard Included
                </span>
              )}
              <span className="text-[10px] text-[#1C1917]/75 font-mono font-medium">
                {yarn.yarnType || (yarn.brand ? `${yarn.brand} Cord` : 'Atelier Fiber')}
              </span>
            </div>
          </div>
        </button>
      );
    });
  }, [displayedYarns, selectedColor]);

  // Mount Square Web Payments SDK dynamically on checkout step with strict lifecycle teardown
  const activeCardRef = useRef<any>(null);
  const activeApplePayRef = useRef<any>(null);
  const activeGooglePayRef = useRef<any>(null);

  useEffect(() => {
    // If navigated away from checkout, cleanly destroy active instances and reset state
    if (currentStepIndex !== checkoutStepIndex) {
      if (activeCardRef.current) {
        try {
          activeCardRef.current.destroy();
        } catch (e) {
          console.warn('Square card destroy notice:', e);
        }
        activeCardRef.current = null;
      }
      if (activeGooglePayRef.current) {
        try {
          activeGooglePayRef.current.destroy();
        } catch (e) {}
        activeGooglePayRef.current = null;
      }
      activeApplePayRef.current = null;
      setSquareCardInstance(null);
      setIsSquareMounted(false);
      setIsApplePayAvailable(false);
      setIsGooglePayAvailable(false);
      return;
    }

    let isMounted = true;
    let localCard: any = null;
    let localApplePay: any = null;
    let localGooglePay: any = null;

    async function attachSquare() {
      try {
        const container = document.getElementById('card-container');
        if (!container || !isMounted) return;

        // Clear container to prevent residual DOM elements
        container.innerHTML = '';

        const { payments } = await initializeSquarePayments();
        const resolvedPayments = payments && typeof payments.then === 'function'
          ? await payments
          : payments;

        if (!resolvedPayments) {
          console.warn('Square payments instance is not available.');
          return;
        }

        // 1. Initialize dynamic PaymentRequest for digital wallets
        let paymentRequest: any = null;
        if (typeof resolvedPayments.paymentRequest === 'function') {
          try {
            paymentRequest = resolvedPayments.paymentRequest({
              countryCode: 'US',
              currencyCode: 'USD',
              total: {
                amount: Math.max(1, depositAmount).toFixed(2),
                label: `50% Atelier Deposit: ${selectedModel.name || 'Custom Commission'}`
              }
            });
          } catch (prErr) {
            console.warn('Square paymentRequest initialization notice:', prErr);
          }
        }

        // 2. Initialize Apple Pay if supported by device/browser
        if (paymentRequest && typeof resolvedPayments.applePay === 'function') {
          try {
            const applePay = await resolvedPayments.applePay(paymentRequest);
            if (isMounted) {
              localApplePay = applePay;
              activeApplePayRef.current = applePay;
              setIsApplePayAvailable(true);
            }
          } catch (apErr) {
            console.info('Apple Pay is not available on this client/device:', apErr);
            setIsApplePayAvailable(false);
          }
        }

        // 3. Initialize Google Pay if supported
        if (paymentRequest && typeof resolvedPayments.googlePay === 'function') {
          try {
            const gpayContainer = document.getElementById('google-pay-button');
            const googlePay = await resolvedPayments.googlePay(paymentRequest);
            if (isMounted) {
              localGooglePay = googlePay;
              activeGooglePayRef.current = googlePay;
              setIsGooglePayAvailable(true);

              if (gpayContainer && typeof googlePay.attach === 'function') {
                try {
                  gpayContainer.innerHTML = '';
                  await googlePay.attach('#google-pay-button');
                } catch (attachErr) {
                  console.warn('Google Pay DOM attach notice:', attachErr);
                }
              }
            }
          } catch (gpErr) {
            console.info('Google Pay is not available on this client/device:', gpErr);
            setIsGooglePayAvailable(false);
          }
        }

        // 4. Initialize manual card input element
        if (typeof resolvedPayments.card === 'function') {
          const card = await resolvedPayments.card();
          localCard = card;

          if (container && isMounted) {
            await card.attach('#card-container');
            if (isMounted) {
              activeCardRef.current = card;
              setSquareCardInstance(card);
              setIsSquareMounted(true);
            } else {
              await card.destroy();
            }
          } else {
            await card.destroy();
          }
        }
      } catch (e: any) {
        console.error('Square SDK attachment error:', e);
      }
    }

    const timer = setTimeout(attachSquare, 300);
    return () => {
      isMounted = false;
      clearTimeout(timer);
      if (localGooglePay) {
        try {
          localGooglePay.destroy();
        } catch (e) {}
        localGooglePay = null;
      }
      if (localApplePay) {
        try {
          localApplePay.destroy();
        } catch (e) {}
        localApplePay = null;
      }
      if (localCard) {
        try {
          localCard.destroy();
        } catch (e) {}
        localCard = null;
      }
      if (activeCardRef.current) {
        try {
          activeCardRef.current.destroy();
        } catch (e) {}
        activeCardRef.current = null;
      }
      activeApplePayRef.current = null;
      activeGooglePayRef.current = null;
      setSquareCardInstance(null);
      setIsSquareMounted(false);
      setIsApplePayAvailable(false);
      setIsGooglePayAvailable(false);
    };
  }, [currentStepIndex, checkoutStepIndex, depositAmount, selectedModel.name]);

  const handleModelSelect = (model: BaseSilhouette) => {
    setSelectedModel(model);
    setActiveGalleryAngleIndex(-1);
    setVariantImageOverride(null);
    setStepSelections({});
    if (model.variants && model.variants.length > 0) {
      setSelectedVariant(model.variants.find(v => v.isDefault) || model.variants[0]);
    } else {
      setSelectedVariant(null);
    }
  };

  const handleSelectOption = (stepId: string, optionId: string, isMulti: boolean) => {
    setStepSelections((prev) => {
      if (!isMulti) {
        return { ...prev, [stepId]: optionId };
      }
      const existing = (prev[stepId] as string[]) || [];
      const updated = existing.includes(optionId)
        ? existing.filter((id) => id !== optionId)
        : [...existing, optionId];
      return { ...prev, [stepId]: updated };
    });
  };

  const scrollToActiveStep = () => {
    const targetEl = document.getElementById('builder-step-container') || document.getElementById('step-0');
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNext = () => {
    // If on variation step, ensure variant is selected
    if (hasVariationStep && currentStepIndex === variationStepIndex && !selectedVariant) {
      if (selectedModel.variants && selectedModel.variants.length > 0) {
        setSelectedVariant(selectedModel.variants[0]);
      }
    }
    // If on a dynamic step that is required, ensure an option is chosen
    if (currentStepIndex >= dynamicStepStartIndex && currentStepIndex < colorStepIndex) {
      const activeIdx = currentStepIndex - dynamicStepStartIndex;
      const currentActiveStep = activeSteps[activeIdx];
      if (currentActiveStep && currentActiveStep.isRequired !== false && currentActiveStep.options.length > 0) {
        const sel = stepSelections[currentActiveStep.id];
        const hasSelection = Array.isArray(sel) ? sel.length > 0 : Boolean(sel);
        if (!hasSelection) {
          // Pre-select the first active option gracefully so user is never stranded
          const firstAvailable = currentActiveStep.options.find(o => o.isActive !== false) || currentActiveStep.options[0];
          if (firstAvailable) {
            handleSelectOption(currentActiveStep.id, firstAvailable.id, currentActiveStep.type === 'multi');
          }
        }
      }
    }
    setCurrentStepIndex((prev) => Math.min(prev + 1, checkoutStepIndex));
    // Smooth Step Transitions: screen glides elegantly to the next section
    setTimeout(() => {
      scrollToActiveStep();
    }, 40);
  };

  const handleBack = () => {
    setCurrentStepIndex((prev) => Math.max(prev - 1, 0));
    setTimeout(() => {
      scrollToActiveStep();
    }, 40);
  };

  const handleLivePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentError(null);

    if (!customerInfo.firstName || !customerInfo.lastName || !customerInfo.email) {
      setPaymentError('Patron legal name and email are required for your studio receipt.');
      return;
    }

    setIsProcessingPayment(true);

    try {
      let paymentToken = '';

      if (squareCardInstance) {
        const tokenResult = await squareCardInstance.tokenize();
        if (tokenResult.status === 'OK') {
          paymentToken = tokenResult.token;
        } else {
          throw new Error(tokenResult.errors?.[0]?.message || 'Card authorization failed.');
        }
      }

      if (!paymentToken) {
        throw new Error('Please input complete card details to authorize your commission.');
      }

      // Format custom selections and detailed notes for Atelier production schedule
      const specsSummary = selectedBreakdown.map((b) => `${b.title}: ${b.name}${b.price > 0 ? ` (+$${b.price.toFixed(2)})` : ''}`).join(' • ');
      const detailedNotes = [
        customerInfo.notes ? `Patron Notes: ${customerInfo.notes}` : '',
        `Colorway: ${selectedColor} (${(selectedYarn?.surcharge || 0) > 0 ? 'Premium +$' + selectedYarn.surcharge.toFixed(2) : 'Standard Included'})`,
        specsSummary ? `Specifications: ${specsSummary}` : ''
      ].filter(Boolean).join(' | ');

      const variantTitle = selectedVariant ? selectedVariant.name : '';
      const fullBagName = variantTitle
        ? (variantTitle.toLowerCase().includes(selectedModel.name.toLowerCase().replace(/^the\s+/i, ''))
            ? variantTitle
            : `${selectedModel.name} (${variantTitle})`)
        : selectedModel.name;

      const isClutch = selectedModel.id.toLowerCase().includes('clutch') || selectedModel.name.toLowerCase().includes('clutch');
      const baselineSkeins = isClutch ? 1.8 : 2.8;
      const unitCost = Number(selectedYarn?.unitCost || 7.00);
      const yarnCost = Number((baselineSkeins * unitCost).toFixed(2));
      const hardwareCost = isClutch ? 5.41 : 8.50;
      const totalCOGS = Number((yarnCost + hardwareCost).toFixed(2));
      const grossProfit = Number((totalInvestment - totalCOGS).toFixed(2));
      const marginPct = totalInvestment > 0 ? Number(((grossProfit / totalInvestment) * 100).toFixed(1)) : 0;

      const orderPayload = {
        id: `comm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        customerName: `${customerInfo.firstName} ${customerInfo.lastName}`.trim(),
        customerEmail: customerInfo.email.trim(),
        model: fullBagName,
        baseModel: selectedModel.name,
        variation: variantTitle || null,
        bagName: `Custom Commission: ${fullBagName}`,
        basePrice: selectedVariant?.retailPrice || selectedModel.price,
        totalPrice: totalInvestment,
        total: totalInvestment,
        depositPaid: depositAmount,
        amountPaid: depositAmount,
        remainingBalance: remainingBalanceAmount,
        balanceDue: remainingBalanceAmount,
        depositPercent: effectiveDepositPercent,
        color: selectedColor,
        selectedColor,
        yarnId: selectedYarn?.id || null,
        yarnName: selectedColor,
        yarnTier: (selectedYarn?.surcharge || 0) > 0 ? 'Premium' : 'Standard',
        yarnSurcharge: selectedYarn?.surcharge || 0,
        cogs: {
          yarnCost,
          hardwareCost,
          totalCOGS,
          grossProfit,
          marginPct,
          baselineSkeins,
          yarnUnitCost: unitCost
        },
        customSelections: stepSelections,
        customizations: selectedBreakdown,
        selectedBreakdown,
        customNotes: detailedNotes,
        notes: detailedNotes,
        origin: 'Commission_Builder',
        payFull,
        timestamp: new Date().toISOString()
      };

      // 1. Primary Atomic Checkout Endpoint
      const response = await fetch('/api/commission/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceId: paymentToken,
          amount: depositAmount,
          commissionOrder: orderPayload
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Studio payment authorization failed.');
      }

      setPaymentSuccessId(result.orderId || orderPayload.id);
    } catch (err: any) {
      setPaymentError(err.message || 'Payment system error. Please review your credentials.');
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleWalletPayment = async (paymentToken: string, walletName: string = 'Digital Wallet') => {
    setIsProcessingPayment(true);
    setPaymentError(null);

    try {
      const patronFirst = customerInfo.firstName.trim() || walletName;
      const patronLast = customerInfo.lastName.trim() || 'Patron';
      const patronEmail = customerInfo.email.trim() || 'patron@hookandchain.co';

      const specsSummary = selectedBreakdown.map((b) => `${b.title}: ${b.name}${b.price > 0 ? ` (+$${b.price.toFixed(2)})` : ''}`).join(' • ');
      const detailedNotes = [
        customerInfo.notes ? `Patron Notes: ${customerInfo.notes}` : '',
        `Authorized Via: ${walletName}`,
        `Colorway: ${selectedColor} (${(selectedYarn?.surcharge || 0) > 0 ? 'Premium +$' + selectedYarn.surcharge.toFixed(2) : 'Standard Included'})`,
        specsSummary ? `Specifications: ${specsSummary}` : ''
      ].filter(Boolean).join(' | ');

      const variantTitle = selectedVariant ? selectedVariant.name : '';
      const fullBagName = variantTitle
        ? (variantTitle.toLowerCase().includes(selectedModel.name.toLowerCase().replace(/^the\s+/i, ''))
            ? variantTitle
            : `${selectedModel.name} (${variantTitle})`)
        : selectedModel.name;

      const isClutch = selectedModel.id.toLowerCase().includes('clutch') || selectedModel.name.toLowerCase().includes('clutch');
      const baselineSkeins = isClutch ? 1.8 : 2.8;
      const unitCost = Number(selectedYarn?.unitCost || 7.00);
      const yarnCost = Number((baselineSkeins * unitCost).toFixed(2));
      const hardwareCost = isClutch ? 5.41 : 8.50;
      const totalCOGS = Number((yarnCost + hardwareCost).toFixed(2));
      const grossProfit = Number((totalInvestment - totalCOGS).toFixed(2));
      const marginPct = totalInvestment > 0 ? Number(((grossProfit / totalInvestment) * 100).toFixed(1)) : 0;

      const orderPayload = {
        id: `comm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        customerName: `${patronFirst} ${patronLast}`.trim(),
        customerEmail: patronEmail,
        model: fullBagName,
        baseModel: selectedModel.name,
        variation: variantTitle || null,
        bagName: `Custom Commission: ${fullBagName}`,
        basePrice: selectedVariant?.retailPrice || selectedModel.price,
        totalPrice: totalInvestment,
        total: totalInvestment,
        depositPaid: depositAmount,
        amountPaid: depositAmount,
        remainingBalance: remainingBalanceAmount,
        balanceDue: remainingBalanceAmount,
        depositPercent: effectiveDepositPercent,
        color: selectedColor,
        selectedColor,
        yarnId: selectedYarn?.id || null,
        yarnName: selectedColor,
        yarnTier: (selectedYarn?.surcharge || 0) > 0 ? 'Premium' : 'Standard',
        yarnSurcharge: selectedYarn?.surcharge || 0,
        cogs: {
          yarnCost,
          hardwareCost,
          totalCOGS,
          grossProfit,
          marginPct,
          baselineSkeins,
          yarnUnitCost: unitCost
        },
        customSelections: stepSelections,
        customizations: selectedBreakdown,
        selectedBreakdown,
        customNotes: detailedNotes,
        notes: detailedNotes,
        origin: 'Commission_Builder',
        tenderType: walletName.toLowerCase().replace(/\s+/g, '_'),
        payFull,
        timestamp: new Date().toISOString()
      };

      // Dispatch payment to public customer commission checkout endpoint
      let finalOrderId = orderPayload.id;
      const response = await fetch('/api/commission/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceId: paymentToken,
          amount: depositAmount,
          commissionOrder: orderPayload
        })
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || `${walletName} payment authorization failed.`);
      }
      finalOrderId = result.orderId || orderPayload.id;

      setPaymentSuccessId(finalOrderId);
    } catch (err: any) {
      setPaymentError(err.message || `${walletName} authorization failed. Please try card authorization.`);
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleApplePayClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!activeApplePayRef.current) {
      setPaymentError('Apple Pay is not available on this browser or requires Safari on iOS/macOS. Please use the card authorization below.');
      return;
    }
    try {
      setIsProcessingPayment(true);
      setPaymentError(null);
      const tokenResult = await activeApplePayRef.current.tokenize();
      if (tokenResult.status === 'OK') {
        await handleWalletPayment(tokenResult.token, 'Apple Pay');
      } else {
        throw new Error(tokenResult.errors?.[0]?.message || 'Apple Pay authorization was canceled.');
      }
    } catch (err: any) {
      setPaymentError(err.message || 'Apple Pay authorization failed.');
      setIsProcessingPayment(false);
    }
  };

  const handleGooglePayClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!activeGooglePayRef.current) {
      setPaymentError('Google Pay is not available on this browser. Please use the card authorization below.');
      return;
    }
    try {
      setIsProcessingPayment(true);
      setPaymentError(null);
      const tokenResult = await activeGooglePayRef.current.tokenize();
      if (tokenResult.status === 'OK') {
        await handleWalletPayment(tokenResult.token, 'Google Pay');
      } else {
        throw new Error(tokenResult.errors?.[0]?.message || 'Google Pay authorization was canceled.');
      }
    } catch (err: any) {
      setPaymentError(err.message || 'Google Pay authorization failed.');
      setIsProcessingPayment(false);
    }
  };

  return (
    <div className="bg-[#FAF8F5] text-[#1C1917] min-h-screen flex flex-col font-sans antialiased">
      {/* Studio Global Navigation */}
      <StudioHeader />

      {/* Sticky Mobile Atelier Preview Bar (Only on mobile/tablet < lg) */}
      <div className="sticky top-[60px] sm:top-[65px] z-40 lg:hidden bg-[#FAF8F5]/98 backdrop-blur-md border-b border-[#1C1917]/15 px-4 py-3 shadow-2xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-lg overflow-hidden border border-[#1C1917]/20 bg-white shrink-0 relative">
              <img
                src={optimizeCloudinaryUrl(selectedModel.image, 'f_auto,q_auto,w_120')}
                alt={selectedModel.name}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallback) {
                    img.dataset.fallback = 'true';
                    img.src = selectedModel.fallbackImage;
                  }
                }}
              />
              <span
                style={{ backgroundColor: activeColorSwatch.hex }}
                className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full border border-white shadow-xs"
                title={selectedColor}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-xs font-serif font-medium text-[#1C1917] truncate">
                  {selectedModel.name}{selectedVariant ? ` — ${selectedVariant.name}` : ''}
                </p>
                <span className="text-xs font-mono text-[#1C1917]/75 font-medium whitespace-nowrap">({selectedColor})</span>
              </div>
              <p className="text-xs font-mono text-[#008080] font-bold whitespace-nowrap">
                ${totalInvestment.toFixed(2)} <span className="text-[#1C1917]/70 font-normal">(${depositAmount.toFixed(2)} dep.)</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsMobilePreviewOpen(!isMobilePreviewOpen)}
            className="shrink-0 px-3.5 py-2 rounded-full border border-[#1C1917]/30 bg-white text-xs uppercase tracking-wider font-semibold text-[#1C1917] hover:bg-[#1C1917] hover:text-white transition-colors cursor-pointer whitespace-nowrap min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
          >
            {isMobilePreviewOpen ? 'Hide Photo ▲' : 'View Photo ▼'}
          </button>
        </div>

        {/* Expandable Mobile Photo Drawer */}
        {isMobilePreviewOpen && (
          <div className="mt-3 pt-3 border-t border-[#1C1917]/15 space-y-3">
            <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#FAF8F5] border border-[#1C1917]/15 flex items-center justify-center p-2.5">
              {/* LAYER 1: Base Studio Photography */}
              <img
                src={optimizeCloudinaryUrl(activeDisplayImage, 'f_auto,q_auto,w_800')}
                alt={`${selectedModel.name} - ${selectedColor}`}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-contain rounded-lg transition-all duration-500"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallback) {
                    img.dataset.fallback = 'true';
                    img.src = selectedModel.fallbackImage;
                  }
                }}
              />

              {/* LAYER 2: Isolated Bag-Only Dye Cutout (Studio table, shadows, and environment remain untouched) */}
              {activeTintedCutoutUrl && !cutoutLoadError && (
                <img
                  src={activeTintedCutoutUrl}
                  alt={`${selectedModel.name} - ${selectedColor} dyed layer`}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none transition-opacity duration-300 p-2.5"
                  onError={() => setCutoutLoadError(true)}
                />
              )}

              <span className="absolute top-2.5 right-2.5 bg-white/95 backdrop-blur-md px-2.5 py-1 text-xs font-mono font-semibold text-[#1C1917] rounded-full border border-[#1C1917]/15 whitespace-nowrap shrink-0 shadow-xs">
                ${effectiveBasePrice.toFixed(2)} Base
              </span>
              <span className="absolute bottom-2.5 left-2.5 bg-[#1C1917] text-white px-2.5 py-1 text-xs uppercase tracking-widest font-semibold rounded-full whitespace-nowrap shrink-0 shadow-xs">
                {selectedModel.badge}
              </span>
              {selectedColor.toLowerCase().includes('leopard') && !hasMatchingColorPhoto && (
                <span className="absolute top-2.5 left-2.5 bg-white/95 backdrop-blur-md text-[#1C1917]/80 border border-[#1C1917]/15 px-2.5 py-1 text-[10px] uppercase tracking-wider font-mono font-medium rounded-full whitespace-nowrap shrink-0 shadow-xs">
                  Shown in sample color
                </span>
              )}
              <div className="absolute bottom-2.5 right-2.5 bg-white/95 backdrop-blur-md px-2.5 py-1 rounded-full border border-[#1C1917]/15 flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs">
                <span style={{ backgroundColor: activeColorSwatch.hex }} className="w-3 h-3 rounded-full border border-black/20 shrink-0" />
                <span className="text-xs font-mono font-medium text-[#1C1917]">{selectedColor}</span>
              </div>
            </div>

            {/* Mobile Angle Archive Switcher with Slider Bar */}
            {selectedModel.galleryImages && selectedModel.galleryImages.length > 1 && (
              <div className="space-y-2 pt-1 border-t border-[#1C1917]/15">
                <div className="flex items-center justify-between text-xs uppercase tracking-wider text-[#1C1917]/80 font-medium">
                  <span className="flex items-center gap-1 font-semibold text-[#1C1917]">
                    <Sliders className="w-3.5 h-3.5 text-[#008080]" />
                    <span>Craftsmanship Angles</span>
                  </span>
                  <span className="font-mono text-[#008080] font-semibold bg-[#F0FDF4] px-2.5 py-0.5 rounded-full border border-[#008080]/30 truncate max-w-[200px] text-xs">
                    {activeGalleryAngleIndex === -1 ? `Front (${selectedVariant?.name || 'Master'})` : `${activeGalleryAngleIndex + 1}/${selectedModel.galleryImages.length}`} • {getAngleDescriptor(activeGalleryAngleIndex)}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveGalleryAngleIndex(prev => Math.max(prev - 1, -1))}
                    disabled={activeGalleryAngleIndex <= -1}
                    className="shrink-0 w-7 h-11 rounded-md border border-[#1C1917]/20 bg-white disabled:opacity-30 flex items-center justify-center text-[#1C1917]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div
                    ref={mobileAngleSliderTrackRef}
                    className="flex items-center gap-1.5 overflow-x-auto py-0.5 scroll-smooth scrollbar-none flex-1"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveGalleryAngleIndex(-1)}
                      title="Front Master Silhouette"
                      className={`relative min-w-[52px] h-11 rounded-md overflow-hidden shrink-0 border transition-all cursor-pointer flex items-center justify-center ${
                        activeGalleryAngleIndex === -1
                          ? "border-[#008080] ring-2 ring-[#008080]/40 shadow-xs scale-105"
                          : "border-[#1C1917]/20 opacity-80 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={optimizeCloudinaryUrl(
                          (activeColorFilterConfig.type === 'image' && activeColorFilterConfig.src)
                            ? activeColorFilterConfig.src
                            : ((variantImageOverride || selectedVariant?.imageUrl) || selectedModel.image || selectedModel.fallbackImage),
                          'f_auto,q_auto,w_120'
                        )}
                        alt="Front Master Silhouette"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-0 inset-x-0 bg-[#1C1917]/90 text-white text-[9px] font-mono text-center py-0.5 leading-none truncate px-0.5 font-medium">
                        {selectedVariant ? selectedVariant.name.split(' ')[0] : 'Front'}
                      </span>
                    </button>
                    {selectedModel.galleryImages.map((imgUrl, idx) => (
                      <button
                        key={`m-angle-${idx}`}
                        type="button"
                        onClick={() => setActiveGalleryAngleIndex(idx)}
                        className={`relative min-w-[52px] h-11 rounded-md overflow-hidden shrink-0 border transition-all cursor-pointer flex items-center justify-center ${
                          activeGalleryAngleIndex === idx
                            ? "border-[#008080] ring-2 ring-[#008080]/40 shadow-xs scale-105"
                            : "border-[#1C1917]/20 opacity-80 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={optimizeCloudinaryUrl(imgUrl, 'f_auto,q_auto,w_120')}
                          alt={`Angle ${idx + 1}`}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                        {(imgUrl.includes('2401') || imgUrl.includes('2395')) && (
                          <span className="absolute top-0 right-0 bg-[#008080] text-white text-[8px] font-mono px-1 py-0.5 rounded-bl font-semibold">
                            Base
                          </span>
                        )}
                        <span className="absolute bottom-0 inset-x-0 bg-[#1C1917]/85 text-white text-[9px] font-mono text-center py-0.5 leading-none font-medium">
                          {`0${idx + 2}`}
                        </span>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveGalleryAngleIndex(prev => Math.min(prev + 1, selectedModel.galleryImages!.length - 1))}
                    disabled={activeGalleryAngleIndex >= selectedModel.galleryImages.length - 1}
                    className="shrink-0 w-7 h-11 rounded-md border border-[#1C1917]/20 bg-white disabled:opacity-30 flex items-center justify-center text-[#1C1917]"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Mobile selections quick view */}
            <div className="bg-white p-3.5 rounded-xl border border-[#1C1917]/15 space-y-2 text-xs">
              <div className="flex justify-between items-center font-medium text-[#1C1917]">
                <span className="text-[#1C1917]/80">Silhouette:</span>
                <span className="font-semibold text-right truncate pl-2">
                  {selectedModel.name}{selectedVariant ? ` (${selectedVariant.name})` : ''}
                </span>
              </div>
              <div className="flex justify-between items-center text-[#1C1917]">
                <span className="text-[#1C1917]/80">Colorway:</span>
                <span className="flex items-center gap-1.5 font-medium text-right shrink-0">
                  <span style={{ backgroundColor: activeColorSwatch.hex }} className="w-2.5 h-2.5 rounded-full inline-block border border-black/20 shrink-0" />
                  {selectedColor}
                </span>
              </div>
              {selectedBreakdown.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center text-[#1C1917]">
                  <span className="truncate pr-2 text-[#1C1917]/80">{item.title}:</span>
                  <span className="font-mono text-right shrink-0 font-medium text-[#1C1917]">{item.name} {item.price > 0 ? `(+$${item.price.toFixed(2)})` : ''}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Main Responsive Split Layout:
          - Mobile: Top sticky mini-bar, controls flow naturally below
          - Desktop (lg:): Persistent side-by-side split screen grid where Left Pane is pinned & Right Pane scrolls */}
      <main className="flex-grow max-w-[1400px] 2xl:max-w-[1680px] 3xl:max-w-[1840px] w-full mx-auto px-4 sm:px-8 2xl:px-16 py-12 2xl:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 2xl:gap-16 items-start w-full">
          
          {/* ============================================================ */}
          {/* LEFT PANE (PERSISTENT STICKY SPLIT SCREEN PREVIEW & MANIFESTO LEDGER) */}
          {/* ============================================================ */}
          <aside className="w-full lg:col-span-5 lg:sticky lg:top-28 self-start space-y-8 pr-0 lg:pr-2">
            
            {/* "The Bespoke Commission" Manifesto Section */}
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 text-xs font-semibold tracking-[0.2em] uppercase bg-[#F0FDF4] text-[#008080] border border-[#008080]/30 rounded-full whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-[#008080] animate-pulse shrink-0" />
                <span>Dallas Atelier &bull; 75219</span>
              </div>
              <h1 
                className="text-3xl sm:text-4xl font-serif font-medium leading-tight text-[#1C1917] tracking-tight"
                style={{ color: '#1C1917' }}
              >
                The Bespoke Commission
              </h1>
              <p className="text-xs sm:text-sm text-[#1C1917]/85 leading-relaxed font-normal" style={{ color: '#1C1917' }}>
                An exercise in quiet architectural slow-fashion. Every piece is sculpted by hand from premium T-shirt yarn, requiring 5–7 business days, depending on when our T-shirt yarn is delivered.
              </p>
            </div>

            {/* Active Bag Preview Frame with Hairline Borders */}
            <div className="bg-white border border-[#1C1917]/10 p-5 sm:p-6 rounded-2xl shadow-xs space-y-4">
              <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-[#FAF8F5] border border-[#1C1917]/10 flex items-center justify-center p-3 sm:p-4 group">
                {/* LAYER 1: Base Studio Photography (Background, table, lighting remain 100% authentic) */}
                <img
                  src={optimizeCloudinaryUrl(activeDisplayImage, 'f_auto,q_auto,w_1000')}
                  alt={`${selectedModel.name} - ${selectedColor}`}
                  loading="eager"
                  decoding="async"
                  className="w-full h-full object-contain rounded-lg transition-all duration-500"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallback) {
                      img.dataset.fallback = 'true';
                      img.src = selectedModel.fallbackImage;
                    }
                  }}
                />

                {/* LAYER 2: Isolated Bag-Only Dye Cutout (Studio table, shadows, and environment remain untouched) */}
                {activeTintedCutoutUrl && !cutoutLoadError && (
                  <img
                    src={activeTintedCutoutUrl}
                    alt={`${selectedModel.name} - ${selectedColor} dyed layer`}
                    loading="eager"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none transition-opacity duration-300 p-3 sm:p-4"
                    onError={() => setCutoutLoadError(true)}
                  />
                )}

                <span className="absolute top-3 right-3 bg-white/95 backdrop-blur-md px-2.5 py-1 text-[9px] font-mono font-medium text-[#1C1917] rounded-full border border-[#1C1917]/10 shadow-xs whitespace-nowrap shrink-0">
                  ${effectiveBasePrice.toFixed(2)} Base
                </span>
                <span className="absolute bottom-3 left-3 bg-[#1C1917]/90 text-white backdrop-blur-md px-2.5 py-0.5 text-[8px] uppercase tracking-widest font-medium rounded-full whitespace-nowrap shrink-0">
                  {selectedModel.badge}
                </span>
                {selectedColor.toLowerCase().includes('leopard') && !hasMatchingColorPhoto && (
                  <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-md text-[#1C1917]/80 border border-[#1C1917]/10 px-2.5 py-0.5 text-[8px] uppercase tracking-wider font-mono font-medium rounded-full whitespace-nowrap shrink-0 shadow-xs">
                    Shown in sample color
                  </span>
                )}
                {/* Active Color Swatch Pill on Bag Photo */}
                <div className="absolute bottom-3 right-3 bg-white/95 backdrop-blur-md px-2.5 py-1 rounded-full border border-[#1C1917]/10 flex items-center gap-1.5 shadow-xs whitespace-nowrap shrink-0">
                  <span
                    style={{ backgroundColor: activeColorSwatch.hex }}
                    className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                  />
                  <span className="text-xs font-mono font-semibold text-[#1C1917] uppercase tracking-wider">
                    {selectedColor}
                  </span>
                </div>
              </div>

              {/* Atelier Angle Archive Gallery Switcher */}
              {memoizedAngleThumbnails}

              <div className="space-y-1">
                <div className="flex justify-between items-baseline gap-2">
                  <h2 
                    className="font-serif text-xl sm:text-2xl font-medium text-[#1C1917] truncate"
                    style={{ color: '#1C1917' }}
                  >
                    {selectedModel.name}{selectedVariant ? ` — ${selectedVariant.name}` : ''}
                  </h2>
                  <span className="font-mono text-sm font-semibold text-[#1C1917] shrink-0 whitespace-nowrap" style={{ color: '#1C1917' }}>${totalInvestment.toFixed(2)}</span>
                </div>
                <p className="text-xs sm:text-sm text-[#1C1917]/85 font-normal leading-relaxed">{selectedModel.description}</p>
                <p className="text-xs font-mono text-[#1C1917]/80 font-medium pt-2 border-t border-[#1C1917]/15">
                  {selectedModel.specs}
                </p>
              </div>

              {/* LIVE CUSTOMER SELECTIONS DIGEST */}
              <div className="pt-3 border-t border-[#1C1917]/15 space-y-2.5">
                <div className="flex justify-between items-center gap-2">
                  <h3 className="text-xs font-semibold tracking-[0.2em] uppercase text-[#1C1917]/80 whitespace-nowrap">
                    Live Specification Digest
                  </h3>
                  <span className="text-[10px] font-mono text-[#008080] uppercase tracking-wider bg-[#F0FDF4] px-2.5 py-0.5 rounded-full border border-[#008080]/30 whitespace-nowrap shrink-0 font-medium">
                    Synchronized
                  </span>
                </div>

                <div className="space-y-2 bg-[#FAF8F5] p-3.5 rounded-xl border border-[#1C1917]/15 text-xs">
                  {/* Silhouette */}
                  <div className="flex justify-between items-center text-xs gap-2">
                    <span className="text-[#1C1917]/80 font-medium shrink-0">Style:</span>
                    <span className="font-semibold text-[#1C1917] truncate text-right">
                      {selectedModel.name} {selectedVariant ? `• ${selectedVariant.name} ($${effectiveBasePrice.toFixed(0)})` : ''}
                    </span>
                  </div>

                  {/* Fiber Colorway */}
                  <div className="flex justify-between items-center text-xs gap-2">
                    <span className="text-[#1C1917]/80 font-medium shrink-0">Fiber Palette:</span>
                    <span className="font-semibold text-[#1C1917] flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                      <span
                        style={{ backgroundColor: activeColorSwatch.hex }}
                        className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                      />
                      {selectedColor}
                    </span>
                  </div>

                  {/* Dynamic Specifications */}
                  {activeSteps.map((step) => {
                    const sel = stepSelections[step.id];
                    const chosenNames: string[] = [];
                    if (typeof sel === 'string') {
                      const opt = step.options.find((o) => o.id === sel);
                      if (opt) chosenNames.push(opt.name);
                    } else if (Array.isArray(sel)) {
                      sel.forEach((sId) => {
                        const opt = step.options.find((o) => o.id === sId);
                        if (opt) chosenNames.push(opt.name);
                      });
                    }

                    return (
                      <div key={step.id} className="flex justify-between items-center text-xs gap-2">
                        <span className="text-[#1C1917]/80 font-medium shrink-0 truncate max-w-[120px]">{step.title}:</span>
                        <span className={`truncate font-medium text-right ${chosenNames.length > 0 ? 'text-[#1C1917]' : 'text-[#1C1917]/60 italic'}`}>
                          {chosenNames.length > 0 ? chosenNames.join(', ') : 'Pending selection'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mobile Accordion Toggle for Itemized Ledger */}
              <div className="lg:hidden pt-2 border-t border-[#1C1917]/15">
                <button
                  type="button"
                  onClick={() => setIsMobileInvoiceOpen(!isMobileInvoiceOpen)}
                  className="w-full flex items-center justify-between text-xs uppercase tracking-[0.2em] font-semibold text-[#1C1917] py-1.5"
                >
                  <span className="truncate pr-2">{isMobileInvoiceOpen ? 'Hide Price Summary ▴' : 'View Price Summary & Deposit ▾'}</span>
                  <span className="font-mono text-[#008080] font-bold whitespace-nowrap shrink-0">${depositAmount.toFixed(2)} Due Today</span>
                </button>
              </div>

              {/* Price Summary */}
              <div className={`${isMobileInvoiceOpen ? 'block' : 'hidden'} lg:block pt-3 border-t border-[#1C1917]/15 space-y-3`}>
                <div className="flex justify-between items-baseline gap-2">
                  <h3 className="text-xs font-semibold tracking-[0.2em] uppercase text-[#1C1917]/80 whitespace-nowrap">
                    Price Summary
                  </h3>
                  <span className="text-[10px] font-mono text-[#008080] uppercase tracking-wider whitespace-nowrap shrink-0 font-medium">Live Breakdown</span>
                </div>

                <div className="space-y-2 text-xs font-normal">
                  <div className="flex justify-between items-center text-xs gap-2">
                    <span className="text-[#1C1917] font-medium truncate">
                      {selectedModel.name} {selectedVariant ? `(${selectedVariant.name})` : ''} Base Style
                    </span>
                    <span className="font-mono text-[#1C1917] font-semibold shrink-0 whitespace-nowrap">${effectiveBasePrice.toFixed(2)}</span>
                  </div>

                  {selectedBreakdown.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs text-[#1C1917] gap-2">
                      <span className="truncate font-normal">{item.name}</span>
                      <span className="font-mono text-[#1C1917]/85 font-medium shrink-0 whitespace-nowrap">
                        {item.price > 0 ? `+$${item.price.toFixed(2)}` : 'Included'}
                      </span>
                    </div>
                  ))}

                  <div className="flex justify-between items-center text-xs border-b border-[#1C1917]/15 pb-2 gap-2">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="text-[#1C1917]/80 font-medium shrink-0">Fiber Colorway:</span>
                      <span className="font-mono text-[#1C1917] font-medium truncate">{selectedColor}</span>
                      {selectedYarn?.isPremium ? (
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#92400E] bg-amber-50 px-2 py-0.5 rounded border border-amber-300 font-semibold shrink-0">Premium</span>
                      ) : (
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#008080] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-300 font-medium shrink-0">Included</span>
                      )}
                    </div>
                    <span className="font-mono text-[#1C1917] font-semibold shrink-0 whitespace-nowrap">
                      {yarnSurcharge > 0 ? `+$${yarnSurcharge.toFixed(2)}` : 'Included'}
                    </span>
                  </div>

                  <div className="flex justify-between items-baseline pt-1 gap-2">
                    <span className="font-serif italic text-base text-[#1C1917] shrink-0 font-medium">Total Investment</span>
                    <span className="font-mono text-lg font-bold text-[#1C1917] shrink-0 whitespace-nowrap">${totalInvestment.toFixed(2)}</span>
                  </div>

                  <div className="pt-1 bg-[#F0FDF4] p-3 rounded-xl border border-[#008080]/30 space-y-1">
                    <div className="flex justify-between items-center text-xs text-[#008080] font-semibold gap-2">
                      <span className="truncate">
                        {payFull
                          ? 'Pay in Full Due Today (100%)'
                          : `${effectiveDepositPercent}% Deposit Due Today`}
                      </span>
                      <span className="font-mono text-sm font-bold shrink-0 whitespace-nowrap">${depositAmount.toFixed(2)}</span>
                    </div>
                    {!payFull && remainingBalanceAmount > 0 && (
                      <div className="flex justify-between items-center text-[11px] text-[#1C1917]/80 font-mono">
                        <span>Remaining Balance (due when ready)</span>
                        <span className="font-semibold">${remainingBalanceAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <p className="text-[11px] text-[#1C1917]/75 font-normal leading-snug">
                      {payFull
                        ? 'Paying 100% in full today ($0 balance due upon completion). Free shipping or Dallas studio pickup · Ships in 3–5 business days'
                        : `Pay ${effectiveDepositPercent}% now to start your bag; the rest is due when it's ready. Free shipping or Dallas studio pickup · Ships in 3–5 business days`}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* ============================================================ */}
          {/* RIGHT PANE (INTERACTIVE CUSTOMIZATION STEPS) */}
          {/* ============================================================ */}
          <section id="builder-step-container" className="w-full lg:col-span-7 space-y-6 min-w-0 scroll-mt-28">
            {paymentSuccessId ? (
              <div className="bg-white border border-[#1C1917]/15 p-8 sm:p-12 text-center rounded-2xl my-auto shadow-sm">
                <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#008080] block mb-3">
                  Authorization Confirmed
                </span>
                <h2 className="text-3xl sm:text-4xl font-serif font-light mb-4 text-[#1C1917]">Commission Logged</h2>
                <p className="text-sm text-[#1C1917]/90 leading-relaxed max-w-md mx-auto mb-8 font-normal">
                  Your bespoke creation has entered our Dallas atelier production schedule under manifest registry{' '}
                  <strong className="font-mono text-[#1C1917]">{paymentSuccessId}</strong>. A digital receipt has been
                  dispatched to your email.
                </p>
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    window.location.href = "/";
                  }}
                  className="inline-flex items-center justify-center border border-[#1C1917] bg-[#1C1917] text-white px-8 py-3.5 text-xs uppercase tracking-[0.2em] font-semibold hover:bg-[#1C1917]/90 transition-all duration-300 min-w-[44px] min-h-[44px]"
                >
                  Return to Atelier &rarr;
                </a>
              </div>
            ) : (
              <div className="space-y-6">
                
                {/* Step Progress Tracker: Wraps on mobile so all steps (including Fiber and Review) can be reached on a phone */}
                <nav
                  aria-label="Commission Progress"
                  className="flex flex-wrap items-center gap-2 sm:gap-2.5 pb-3 border-b border-[#1C1917]/15 text-xs uppercase tracking-[0.12em] text-[#1C1917]/75 font-medium"
                >
                  {stepList.map((st, idx) => (
                    <React.Fragment key={st.stepIndex}>
                      {idx > 0 && <span className="hidden md:inline text-[#1C1917]/30 select-none">&bull;</span>}
                      <button
                        type="button"
                        onClick={() => setCurrentStepIndex(st.stepIndex)}
                        className={`inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg sm:rounded-none sm:p-0 sm:pb-0.5 text-xs transition-all cursor-pointer min-h-[40px] sm:min-h-0 ${
                          currentStepIndex === st.stepIndex
                            ? 'bg-[#1C1917] text-white sm:bg-transparent sm:text-[#1C1917] font-bold sm:border-b-2 sm:border-[#1C1917] shadow-2xs sm:shadow-none'
                            : 'bg-stone-100 sm:bg-transparent text-[#1C1917]/80 hover:text-[#1C1917] hover:bg-stone-200 sm:hover:bg-transparent'
                        }`}
                        aria-current={currentStepIndex === st.stepIndex ? 'step' : undefined}
                      >
                        <span>{st.shortTitle}</span>
                      </button>
                    </React.Fragment>
                  ))}
                </nav>

                {/* PHASE 0: Base Model Selection */}
                <div id="step-0" className={currentStepIndex === 0 ? 'block' : 'hidden'}>
                  <div className="flex flex-col space-y-6">
                    <div>
                      <span className="text-xs uppercase tracking-[0.25em] text-[#1C1917]/75 font-semibold block mb-2">
                        Phase 1 &bull; Architectural Foundation
                      </span>
                      <h2 className="text-3xl md:text-4xl font-serif font-light text-[#1C1917] leading-tight">
                        Select Base Silhouette
                      </h2>
                      <p className="text-xs sm:text-sm text-[#1C1917]/80 font-normal leading-relaxed mt-2">
                        Choose the primary silhouette architecture to sculpt and customize.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                      {sortedSilhouettes.map((model) => {
                        const isSelected = selectedModel.id === model.id;
                        const hasPrice = typeof model.price === 'number' && model.price > 0;
                        return (
                          <button
                            key={model.id}
                            type="button"
                            onClick={() => {
                              if (hasPrice) handleModelSelect(model);
                            }}
                            disabled={!hasPrice}
                            className={`text-left p-6 sm:p-8 border rounded-2xl transition-all duration-300 flex flex-col justify-between h-auto min-h-[220px] min-w-[44px] bg-white ${
                              !hasPrice
                                ? 'opacity-60 cursor-not-allowed border-stone-200'
                                : isSelected
                                ? 'border-[#1C1917] ring-1 ring-[#1C1917] shadow-sm cursor-pointer'
                                : 'border-[#1C1917]/15 hover:border-[#1C1917]/50 cursor-pointer'
                            }`}
                          >
                            <div className="w-full">
                              <div className="flex justify-between items-baseline mb-2.5">
                                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#1C1917]/75 font-mono">
                                  {model.badge}
                                </span>
                                {hasPrice ? (
                                  <span className="font-mono text-base font-bold text-[#1C1917]">
                                    ${model.price.toFixed(2)}
                                  </span>
                                ) : (
                                  <span className="font-serif italic text-xs text-stone-500">
                                    Price coming soon
                                  </span>
                                )}
                              </div>
                              <h3 className="font-serif text-xl sm:text-2xl font-light text-[#1C1917] mb-2">
                                {model.name}
                              </h3>
                              <p className="text-xs sm:text-sm text-[#1C1917]/80 font-normal leading-relaxed mb-4">
                                {model.description}
                              </p>
                            </div>
                            <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#1C1917] pt-3 border-t border-[#1C1917]/15 w-full block">
                              {!hasPrice ? 'Price coming soon' : isSelected ? '✓ Selected Style' : 'Choose Silhouette'}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-6 border-t border-[#1C1917]/15 flex justify-end">
                      <button
                        type="button"
                        onClick={handleNext}
                        disabled={!selectedModel || typeof selectedModel.price !== 'number' || selectedModel.price <= 0}
                        className="w-full sm:w-auto border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-10 py-4 text-xs font-semibold uppercase tracking-[0.25em] hover:bg-[#1C1917]/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-300 cursor-pointer shadow-sm min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                      >
                        Confirm Foundation &rarr;
                      </button>
                    </div>
                  </div>
                </div>

                {/* PHASE 1: Variation Selection (for models with variations like Chelsea) */}
                {hasVariationStep && (
                  <div id="step-variation" className={currentStepIndex === variationStepIndex ? 'block' : 'hidden'}>
                    <div className="flex flex-col space-y-6">
                      <div>
                        <span className="text-xs uppercase tracking-[0.25em] text-[#1C1917]/75 font-semibold block mb-2">
                          Phase 2 &bull; Scale & Sizing Style
                        </span>
                        <h2 className="text-3xl md:text-4xl font-serif font-light text-[#1C1917] leading-tight">
                          Select {selectedModel.name} Variation
                        </h2>
                        <p className="text-xs sm:text-sm text-[#1C1917]/80 font-normal leading-relaxed mt-2">
                          Each variation features distinct proportions, cord volume, and base pricing configured directly in our atelier.
                        </p>
                      </div>

                      <div className="w-full">
                        {memoizedVariationCards}
                      </div>

                      <div className="pt-6 border-t border-[#1C1917]/15 flex justify-between">
                        <button
                          type="button"
                          onClick={handleBack}
                          className="border border-[#1C1917]/30 text-[#1C1917] px-8 py-3.5 text-xs font-semibold uppercase tracking-[0.25em] hover:bg-[#1C1917]/5 transition-all duration-300 cursor-pointer min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                        >
                          &larr; Back
                        </button>
                        <button
                          type="button"
                          onClick={handleNext}
                          className="border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-10 py-3.5 text-xs font-semibold uppercase tracking-[0.25em] hover:bg-[#1C1917]/90 transition-all duration-300 cursor-pointer shadow-sm min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                        >
                          Next: Specifications &rarr;
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* DYNAMIC STEPS (Hardware, Handles, Accents, Bottom, etc.) */}
                {activeSteps.map((step, idx) => {
                  const stepOrder = dynamicStepStartIndex + idx;
                  const isMulti = step.type === 'multi';
                  const currentSelection = stepSelections[step.id];
                  const isBottomStep = String(step.id || '').toLowerCase().includes('bottom') || String(step.title || '').toLowerCase().includes('bottom');

                  return (
                    <div id={`step-${stepOrder}`} key={step.id} className={currentStepIndex === stepOrder ? 'block' : 'hidden'}>
                      <div className="flex flex-col space-y-6">
                        <div>
                          <span className="text-xs uppercase tracking-[0.25em] text-[#1C1917]/75 font-semibold block mb-2">
                            Phase {stepOrder + 1} &bull; Specifications
                          </span>
                          <h2 className="text-3xl md:text-4xl font-serif font-light text-[#1C1917] leading-tight">
                            {step.title}
                          </h2>
                          <p className="text-xs sm:text-sm text-[#1C1917]/80 font-normal leading-relaxed mt-2">
                            {step.subtitle}
                          </p>
                        </div>

                        {/* Dedicated Visual Bottom Style Studio Area */}
                        {isBottomStep && (
                          <div className="p-5 sm:p-6 bg-[#FAF8F5] rounded-2xl border border-[#1C1917]/15 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div>
                                <span className="text-xs uppercase tracking-wider font-mono text-[#008080] font-bold block">
                                  Atelier Baseplate Style
                                </span>
                                <h4 className="font-serif text-lg sm:text-xl font-light text-[#1C1917]">
                                  Structured Bottom &amp; Foundation Options
                                </h4>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-mono text-[#008080] bg-[#F0FDF4] px-3 py-1 rounded-full border border-[#008080]/30 font-bold">
                                  {stepSelections[step.id]?.includes('leatherette') || (typeof stepSelections[step.id] === 'string' && (step.options.find(o => o.id === stepSelections[step.id])?.name.toLowerCase().includes('leatherette') || step.options.find(o => o.id === stepSelections[step.id])?.name.toLowerCase().includes('pu')))
                                    ? `PU Leatherette: ${selectedBottomColor}`
                                    : 'Oval Flat: Seamless Cord'}
                                </span>
                              </div>
                            </div>
                            <p className="text-xs sm:text-sm text-[#1C1917]/80 font-normal leading-relaxed">
                              Choose between our rigid vegan PU leatherette baseplate with 4 solid protective studs (engineered for upright tabletop stability and wear protection) or continuous seamless hand-crocheted fiber.
                            </p>

                            {/* Atelier Interior Craftsmanship Reference Card */}
                            <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-3.5 rounded-xl border border-[#1C1917]/10">
                              <div className="w-full sm:w-28 h-20 rounded-lg overflow-hidden shrink-0 border border-[#1C1917]/15 relative group">
                                <img
                                  src="https://res.cloudinary.com/k8ue88kp/image/upload/v1789697571/IMG_2401.jpg"
                                  alt="Interior structured bottom baseplate with rivets"
                                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                                <span className="absolute bottom-0 inset-x-0 bg-[#1C1917]/90 text-white text-[9px] font-mono text-center py-0.5 leading-none font-medium">
                                  Studio Sample
                                </span>
                              </div>
                              <div className="text-xs space-y-1 flex-1">
                                <p className="font-serif font-medium text-[#1C1917]">
                                  Interior Baseplate &amp; Rivet Integration
                                </p>
                                <p className="text-xs text-[#1C1917]/85 leading-relaxed font-normal">
                                  Each structured bottom is anchored with 4 solid jeweler-grade feet, protecting the bottom fibers from surface abrasion and enabling upright tabletop stance.
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const baseAngleIdx = selectedModel.galleryImages?.findIndex(img => img.includes('2401') || img.includes('2395'));
                                  if (baseAngleIdx !== undefined && baseAngleIdx >= 0) {
                                    setActiveGalleryAngleIndex(baseAngleIdx);
                                  }
                                }}
                                className="w-full sm:w-auto px-3.5 py-2 text-xs uppercase tracking-wider font-mono font-semibold text-[#008080] hover:text-[#1C1917] bg-[#F0FDF4] hover:bg-[#FAF8F5] border border-[#008080]/30 rounded-lg transition-colors cursor-pointer shrink-0"
                              >
                                View in Hero Preview ↗
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                          {step.options.map((opt) => {
                            const isSelected = isMulti
                              ? Array.isArray(currentSelection) && currentSelection.includes(opt.id)
                              : currentSelection === opt.id;
                            const isOptActive = opt.isActive !== false;
                            const waitlistKey = `${step.id}_${opt.id}`;
                            const isSubmitted = Boolean(waitlistSubmitted[waitlistKey]);
                            const isSubmitting = Boolean(waitlistSubmitting[waitlistKey]);
                            const currentWaitlistEmail = waitlistEmails[waitlistKey] || '';
                            const errorMsg = waitlistError[waitlistKey];

                            const isLeatherette = opt.name.toLowerCase().includes('leatherette');

                            // Inactive / Disabled Variation Card
                            if (!isOptActive) {
                              return (
                                <div
                                  key={opt.id}
                                  className="text-left p-6 sm:p-8 border border-[#1C1917]/15 rounded-2xl flex flex-col justify-between h-auto min-h-[190px] bg-[#FAF8F5]/80 opacity-60 grayscale hover:grayscale-0 hover:opacity-85 transition-all duration-300"
                                >
                                  <div className="w-full">
                                    <div className="flex justify-between items-baseline mb-2">
                                      <div className="flex items-center gap-2">
                                        <h3 className="font-serif text-lg sm:text-xl font-light text-[#1C1917] pr-2">{opt.name}</h3>
                                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#1C1917]/15 text-[#1C1917] font-semibold">
                                          Unavailable
                                        </span>
                                      </div>
                                      <span className="font-mono text-xs font-semibold text-[#1C1917]/80 shrink-0">
                                        {opt.surcharge > 0 ? `+$${opt.surcharge.toFixed(2)}` : 'Included'}
                                      </span>
                                    </div>
                                    {opt.description && (
                                      <p className="text-xs text-[#1C1917]/85 font-normal leading-relaxed mb-4">
                                        {opt.description}
                                      </p>
                                    )}
                                  </div>

                                  <div className="pt-3 border-t border-[#1C1917]/15 w-full">
                                    {isSubmitted ? (
                                      <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-300">
                                        <span>✓</span>
                                        <span>Added to Waitlist &bull; We will notify you once available.</span>
                                      </div>
                                    ) : (
                                      <div className="space-y-1.5">
                                        <label className="block text-xs uppercase tracking-[0.2em] font-semibold text-[#1C1917]/85">
                                          Join Variation Waitlist
                                        </label>
                                        <div className="flex items-center gap-2">
                                          <input
                                            type="email"
                                            value={currentWaitlistEmail}
                                            onChange={(e) => {
                                              const val = e.target.value;
                                              setWaitlistEmails(prev => ({ ...prev, [waitlistKey]: val }));
                                              if (errorMsg) setWaitlistError(prev => ({ ...prev, [waitlistKey]: '' }));
                                            }}
                                            placeholder="Enter your email"
                                            className="flex-1 bg-white border border-[#1C1917]/25 rounded-lg px-3 py-2 text-xs text-[#1C1917] placeholder:text-[#1C1917]/60 outline-none focus:border-[#1C1917] transition-colors"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => handleWaitlistSubmit(step.id, opt)}
                                            disabled={isSubmitting}
                                            className="px-4 py-2 bg-[#1C1917] text-[#FAF8F5] text-xs font-semibold uppercase tracking-[0.2em] rounded-lg hover:bg-[#1C1917]/85 transition-colors cursor-pointer shrink-0 disabled:opacity-50 min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                                          >
                                            {isSubmitting ? 'Saving...' : 'Notify Me'}
                                          </button>
                                        </div>
                                        {errorMsg && (
                                          <p className="text-xs text-rose-700 font-semibold">{errorMsg}</p>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <div
                                key={opt.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                  handleSelectOption(step.id, opt.id, isMulti);
                                  if (isLeatherette) {
                                    const baseAngleIdx = selectedModel.galleryImages?.findIndex(img => img.includes('2401') || img.includes('2395'));
                                    if (baseAngleIdx !== undefined && baseAngleIdx >= 0) {
                                      setActiveGalleryAngleIndex(baseAngleIdx);
                                    }
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleSelectOption(step.id, opt.id, isMulti);
                                    if (isLeatherette) {
                                      const baseAngleIdx = selectedModel.galleryImages?.findIndex(img => img.includes('2401') || img.includes('2395'));
                                      if (baseAngleIdx !== undefined && baseAngleIdx >= 0) {
                                        setActiveGalleryAngleIndex(baseAngleIdx);
                                      }
                                    }
                                  }
                                }}
                                className={`text-left p-6 sm:p-7 border rounded-2xl transition-all duration-300 flex flex-col justify-between h-auto min-h-[220px] min-w-[44px] bg-white cursor-pointer select-none ${
                                  isSelected
                                    ? 'border-[#1C1917] ring-2 ring-[#1C1917]/80 shadow-md'
                                    : 'border-[#1C1917]/10 hover:border-[#1C1917]/40 shadow-2xs'
                                }`}
                              >
                                <div className="w-full">
                                  {/* Visual Photo Preview if Available */}
                                  {opt.imageUrl && (
                                    <div className="aspect-[16/9] rounded-xl overflow-hidden bg-[#FAF8F5] mb-3.5 border border-[#1C1917]/10 relative group">
                                      <img
                                        src={optimizeCloudinaryUrl(opt.imageUrl, 'f_auto,q_auto,w_600')}
                                        alt={opt.name}
                                        loading="lazy"
                                        decoding="async"
                                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                      />
                                      {isSelected && (
                                        <span className="absolute top-2 right-2 bg-[#1C1917] text-white text-xs uppercase tracking-wider px-2.5 py-0.5 rounded-full font-mono font-medium shadow-xs">
                                          ✓ Selected
                                        </span>
                                      )}
                                      {opt.badge && (
                                        <span className="absolute bottom-2 left-2 bg-white/95 backdrop-blur-xs text-[#008080] text-xs uppercase tracking-wider px-2.5 py-0.5 rounded-full font-mono border border-[#008080]/30 shadow-xs font-semibold">
                                          {opt.badge}
                                        </span>
                                      )}
                                    </div>
                                  )}

                                  <div className="flex justify-between items-baseline mb-2">
                                    <h3 className="font-serif text-lg sm:text-xl font-light text-[#1C1917] pr-2">
                                      {opt.name}
                                    </h3>
                                    <span className="font-mono text-xs font-semibold text-[#1C1917] shrink-0 bg-[#FAF8F5] px-2 py-0.5 rounded border border-[#1C1917]/10">
                                      {opt.surcharge > 0 ? `+$${opt.surcharge.toFixed(2)}` : 'Included'}
                                    </span>
                                  </div>

                                  {opt.description && (
                                    <p className="text-xs sm:text-sm text-[#1C1917]/85 font-normal leading-relaxed mb-3">
                                      {opt.description}
                                    </p>
                                  )}

                                  {/* Visual PU Leatherette Colorway Selector with Swatches */}
                                  {isBottomStep && isLeatherette && isSelected && (
                                    <div className="mt-3 pt-3 border-t border-[#1C1917]/10 space-y-2" onClick={(e) => e.stopPropagation()}>
                                      <div className="flex items-center justify-between text-[10px]">
                                        <span className="uppercase tracking-wider font-mono text-[#1C1917]/70">
                                          Leatherette Color:
                                        </span>
                                        <span className="font-semibold text-[#008080]">
                                          {selectedBottomColor}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2 flex-wrap pt-1">
                                        {[
                                          { name: 'Crimson Red', hex: '#991B1B', border: '#7F1D1D' },
                                          { name: 'Studio Noir', hex: '#1C1917', border: '#000000' },
                                          { name: 'Cognac Saddle Tan', hex: '#9A3412', border: '#7C2D12' },
                                          { name: 'Alabaster Sand', hex: '#EAE6DF', border: '#D6D3D1' },
                                          { name: 'Forest Sage', hex: '#2E4F4F', border: '#1B3B3B' },
                                          { name: 'Warm Almond', hex: '#C2A382', border: '#A68868' }
                                        ].map((c) => {
                                          const isColorActive = selectedBottomColor === c.name;
                                          return (
                                            <button
                                              key={c.name}
                                              type="button"
                                              onClick={() => {
                                                setSelectedBottomColor(c.name);
                                                const baseAngleIdx = selectedModel.galleryImages?.findIndex(img => img.includes('2401') || img.includes('2395'));
                                                if (baseAngleIdx !== undefined && baseAngleIdx >= 0) {
                                                  setActiveGalleryAngleIndex(baseAngleIdx);
                                                }
                                              }}
                                              title={c.name}
                                              className={`w-7 h-7 rounded-full transition-transform cursor-pointer relative ${
                                                isColorActive ? 'ring-2 ring-offset-2 ring-[#1C1917] scale-110 shadow-xs' : 'hover:scale-105 opacity-80 hover:opacity-100'
                                              }`}
                                              style={{ backgroundColor: c.hex, border: `1px solid ${c.border}` }}
                                            >
                                              {isColorActive && (
                                                <span className="absolute inset-0 flex items-center justify-center text-white text-[9px] font-bold">✓</span>
                                              )}
                                            </button>
                                          );
                                        })}
                                      </div>
                                      <p className="text-xs text-[#1C1917]/80 italic pt-1 font-medium">
                                        Secured with 4 solid protective studs to preserve bottom architecture.
                                      </p>
                                    </div>
                                  )}

                                </div>

                                <span className="text-xs font-semibold tracking-[0.2em] uppercase text-[#1C1917] pt-3 border-t border-[#1C1917]/15 w-full block mt-3">
                                  {isSelected ? '✓ Selected' : 'Choose Option'}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        <div className="pt-6 border-t border-[#1C1917]/10 flex items-center justify-between gap-4">
                          <button
                            type="button"
                            onClick={handleBack}
                            className="text-xs font-semibold uppercase tracking-[0.2em] text-[#1C1917]/80 hover:text-[#1C1917] transition-colors duration-300 py-3 cursor-pointer min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                          >
                            &larr; Return
                          </button>
                          <button
                            type="button"
                            onClick={handleNext}
                            className="border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-8 sm:px-10 py-4 text-xs font-semibold uppercase tracking-[0.2em] hover:bg-[#1C1917]/90 transition-all duration-300 cursor-pointer shadow-sm min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                          >
                            Advance Specification &rarr;
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* PHASE: T-Shirt Yarn Colorway */}
                <div id={`step-${colorStepIndex}`} className={currentStepIndex === colorStepIndex ? 'block' : 'hidden'}>
                  <div className="flex flex-col space-y-6">
                    <div>
                      <span className="text-xs uppercase tracking-[0.2em] text-[#1C1917]/80 font-semibold block mb-2">
                        Phase {colorStepIndex + 1} &bull; Fiber Materials
                      </span>
                      <h2 className="text-3xl md:text-4xl font-serif font-light text-[#1C1917] leading-tight">
                        T-Shirt Yarn Palette
                      </h2>
                      <p className="text-xs sm:text-sm text-[#1C1917]/85 font-normal leading-relaxed mt-2">
                        Handcrafted with hand-tensioned premium T-shirt yarn and specialty dye lots. Standard colors are included with your commission foundation. Artisan Premium fibers feature rare dye lots, novelty textures, or limited seasonal runs with an added price.
                      </p>
                    </div>

                    {/* Fiber Tier Selection Filter */}
                    <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#FAF8F5] rounded-xl border border-[#1C1917]/10">
                      <button
                        type="button"
                        onClick={() => setFiberCategoryFilter('all')}
                        className={`px-3.5 sm:px-4 py-2 rounded-lg text-[10px] uppercase tracking-wider font-medium transition-all min-h-[44px] inline-flex items-center justify-center cursor-pointer ${
                          fiberCategoryFilter === 'all'
                            ? 'bg-[#1C1917] text-[#FAF8F5] shadow-xs'
                            : 'text-[#1C1917]/70 hover:text-[#1C1917]'
                        }`}
                      >
                        All Fibers ({availableYarns.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFiberCategoryFilter('standard')}
                        className={`px-3.5 sm:px-4 py-2 rounded-lg text-[10px] uppercase tracking-wider font-medium transition-all min-h-[44px] inline-flex items-center justify-center cursor-pointer ${
                          fiberCategoryFilter === 'standard'
                            ? 'bg-[#008080] text-[#FAF8F5] shadow-xs'
                            : 'text-[#008080] hover:bg-emerald-50'
                        }`}
                      >
                        Standard Included ($0) ({availableYarns.filter(y => !y.isPremium).length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFiberCategoryFilter('premium')}
                        className={`px-3.5 sm:px-4 py-2 rounded-lg text-[10px] uppercase tracking-wider font-medium transition-all min-h-[44px] inline-flex items-center justify-center cursor-pointer ${
                          fiberCategoryFilter === 'premium'
                            ? 'bg-[#92400E] text-[#FAF8F5] shadow-xs'
                            : 'text-[#92400E] hover:bg-amber-50'
                        }`}
                      >
                        Artisan Premium (+$20) ({availableYarns.filter(y => y.isPremium).length})
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4 p-5 sm:p-6 bg-white rounded-2xl border border-[#1C1917]/10 max-h-[520px] overflow-y-auto">
                      {memoizedColorSwatches}
                    </div>

                    <div className="pt-6 border-t border-[#1C1917]/10 flex items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={handleBack}
                        className="text-xs font-semibold uppercase tracking-[0.2em] text-[#1C1917]/80 hover:text-[#1C1917] transition-colors duration-300 py-3 cursor-pointer min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                      >
                        &larr; Return
                      </button>
                      <button
                        type="button"
                        onClick={handleNext}
                        className="border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-8 sm:px-10 py-4 text-xs font-semibold uppercase tracking-[0.2em] hover:bg-[#1C1917]/90 transition-all duration-300 cursor-pointer shadow-sm min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                      >
                        Proceed To Authorization &rarr;
                      </button>
                    </div>
                  </div>
                </div>

                {/* PHASE: Terminal Square Live Review & Details */}
                <div id={`step-${checkoutStepIndex}`} className={currentStepIndex === checkoutStepIndex ? 'block' : 'hidden'}>
                  <div className="flex flex-col space-y-6">
                    <div>
                      <span className="text-xs uppercase tracking-[0.25em] text-[#1C1917]/80 font-semibold block mb-2">
                        Phase {checkoutStepIndex + 1} &bull; Review &amp; Details
                      </span>
                      <h2 className="text-3xl md:text-4xl font-serif font-light text-[#1C1917] leading-tight">
                        Review &amp; Details
                      </h2>
                      <p className="text-xs sm:text-sm text-[#1C1917]/85 font-normal leading-relaxed mt-2">
                        {payFull
                          ? `Paying in full today ($${depositAmount.toFixed(2)}).`
                          : `Pay ${effectiveDepositPercent}% now to start your bag; the rest is due when it's ready. (Initial deposit: $${depositAmount.toFixed(2)})`}{' '}
                        &bull; Free shipping or Dallas studio pickup · Ships in 3–5 business days
                      </p>
                    </div>

                    {/* Deposit vs. Pay in Full Selector */}
                    <div className="bg-white border border-[#1C1917]/15 p-4 sm:p-5 rounded-2xl shadow-2xs space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#1C1917]/80">
                          Payment Option
                        </span>
                        <span className="text-[11px] font-mono text-[#008080] font-semibold">
                          Square Live Checkout
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setPayFull(false)}
                          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                            !payFull
                              ? 'border-[#008080] bg-[#F0FDF4] ring-1 ring-[#008080]'
                              : 'border-[#1C1917]/15 bg-[#FAF8F5] hover:border-[#1C1917]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono text-xs font-bold text-[#1C1917]">
                            <span>Pay {effectiveDepositPercent}% Deposit</span>
                            <span className="text-[#008080]">${depositOptionAmount.toFixed(2)}</span>
                          </div>
                          <p className="text-[11px] text-[#1C1917]/75 mt-1">
                            Balance of ${Math.max(0, totalInvestment - depositOptionAmount).toFixed(2)} due upon completion
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPayFull(true)}
                          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                            payFull
                              ? 'border-[#008080] bg-[#F0FDF4] ring-1 ring-[#008080]'
                              : 'border-[#1C1917]/15 bg-[#FAF8F5] hover:border-[#1C1917]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono text-xs font-bold text-[#1C1917]">
                            <span>Pay in Full (100%)</span>
                            <span className="text-[#008080]">${totalInvestment.toFixed(2)}</span>
                          </div>
                          <p className="text-[11px] text-[#1C1917]/75 mt-1">
                            Settle entire commission today ($0.00 balance due)
                          </p>
                        </button>
                      </div>
                    </div>

                    {/* Order Summary on Checkout Step */}
                    <div className="bg-white border border-[#1C1917]/15 p-5 sm:p-6 rounded-2xl shadow-2xs space-y-3 text-xs">
                      <div className="flex items-center justify-between pb-2 border-b border-[#1C1917]/15">
                        <span className="font-semibold uppercase tracking-[0.2em] text-[#1C1917]/80">Order Summary</span>
                        <span className="font-mono text-[#008080] font-semibold">Server-Verified Total</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-[#1C1917]">
                          {selectedModel.name}{selectedVariant ? ` — ${selectedVariant.name}` : ''}
                        </span>
                        <span className="font-mono font-semibold text-[#1C1917]">${effectiveBasePrice.toFixed(2)}</span>
                      </div>
                      {selectedBreakdown.map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center text-[#1C1917]/85">
                          <span>{item.title}: {item.name}</span>
                          <span className="font-mono font-medium">{item.price > 0 ? `+$${item.price.toFixed(2)}` : 'Included'}</span>
                        </div>
                      ))}
                      <div className="flex justify-between items-center text-[#1C1917]/85">
                        <span>Fiber Colorway: {selectedColor}</span>
                        <span className="font-mono font-medium">{yarnSurcharge > 0 ? `+$${yarnSurcharge.toFixed(2)}` : 'Included'}</span>
                      </div>
                      <div className="pt-2 border-t border-[#1C1917]/15 flex justify-between items-baseline">
                        <span className="font-serif italic text-base text-[#1C1917] font-medium">Checkout Total</span>
                        <span className="font-mono text-lg font-bold text-[#1C1917]">${totalInvestment.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-[#008080] font-semibold">
                        <span>
                          {payFull
                            ? 'Pay in Full Due Today (100%)'
                            : `${effectiveDepositPercent}% Deposit Due Today`}
                        </span>
                        <span className="font-mono text-sm font-bold">${depositAmount.toFixed(2)}</span>
                      </div>
                      {!payFull && remainingBalanceAmount > 0 && (
                        <div className="flex justify-between items-center text-[#1C1917]/80 font-mono text-[11px]">
                          <span>Remaining Balance Due Upon Completion</span>
                          <span className="font-semibold">${remainingBalanceAmount.toFixed(2)}</span>
                        </div>
                      )}
                    </div>

                    <form onSubmit={handleLivePayment} className="space-y-6 bg-white border border-[#1C1917]/15 p-6 sm:p-8 rounded-2xl shadow-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="flex flex-col space-y-1.5">
                          <label className="text-xs uppercase tracking-[0.2em] font-semibold text-[#1C1917]/80">
                            Patron First Name
                          </label>
                          <input
                            type="text"
                            value={customerInfo.firstName}
                            onChange={(e) => setCustomerInfo({ ...customerInfo, firstName: e.target.value })}
                            required
                            placeholder="e.g. Eleanor"
                            className="w-full p-3.5 border border-[#1C1917]/25 rounded-xl bg-transparent text-sm font-normal focus:outline-none focus:border-[#1C1917]"
                          />
                        </div>
                        <div className="flex flex-col space-y-1.5">
                          <label className="text-xs uppercase tracking-[0.2em] font-semibold text-[#1C1917]/80">
                            Patron Last Name
                          </label>
                          <input
                            type="text"
                            value={customerInfo.lastName}
                            onChange={(e) => setCustomerInfo({ ...customerInfo, lastName: e.target.value })}
                            required
                            placeholder="e.g. Vance"
                            className="w-full p-3.5 border border-[#1C1917]/25 rounded-xl bg-transparent text-sm font-normal focus:outline-none focus:border-[#1C1917]"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col space-y-1.5">
                        <label className="text-xs uppercase tracking-[0.2em] font-semibold text-[#1C1917]/80">
                          Email Address for Studio Receipt & Tracking
                        </label>
                        <input
                          type="email"
                          value={customerInfo.email}
                          onChange={(e) => setCustomerInfo({ ...customerInfo, email: e.target.value })}
                          required
                          placeholder="patron@domain.com"
                          className="w-full p-3.5 border border-[#1C1917]/25 rounded-xl bg-transparent text-sm font-normal focus:outline-none focus:border-[#1C1917]"
                        />
                      </div>

                      <div className="flex flex-col space-y-1.5">
                        <label className="text-xs uppercase tracking-[0.2em] font-semibold text-[#1C1917]/80">
                          Special Atelier Notes (Dimensions, Hardware Preference)
                        </label>
                        <textarea
                          value={customerInfo.notes}
                          onChange={(e) => setCustomerInfo({ ...customerInfo, notes: e.target.value })}
                          rows={3}
                          placeholder="Custom strap drop length, monogram request, or styling note..."
                          className="w-full p-3.5 border border-[#1C1917]/25 rounded-xl bg-transparent text-sm font-normal focus:outline-none focus:border-[#1C1917] resize-none"
                        />
                      </div>

                      {/* Express Digital Wallets: Apple Pay & Google Pay */}
                      {(isApplePayAvailable || isGooglePayAvailable) && (
                        <div className="pt-2 flex flex-col space-y-2.5">
                          <div className="flex items-center justify-between">
                            <label className="text-xs uppercase tracking-[0.2em] font-semibold text-[#1C1917]/80">
                              Express Digital Wallet
                            </label>
                            <span className="text-xs uppercase tracking-[0.15em] text-[#008080] font-bold">
                              Instant 50% Deposit
                            </span>
                          </div>

                          <div className={`grid ${isApplePayAvailable && isGooglePayAvailable ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'} gap-3`}>
                            {/* Apple Pay Container */}
                            {isApplePayAvailable && (
                              <div id="apple-pay-button" className="min-h-[48px] flex items-center justify-center">
                                <button
                                  type="button"
                                  onClick={handleApplePayClick}
                                  disabled={isProcessingPayment}
                                  className="w-full h-12 rounded-xl bg-black text-white flex items-center justify-center gap-2 hover:bg-black/90 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer shadow-xs"
                                  title="Authorize 50% Deposit with Apple Pay"
                                >
                                  <span className="text-xs font-light">Pay with</span>
                                  <svg className="h-4 w-4 fill-current mb-0.5" viewBox="0 0 170 170" aria-label="Apple">
                                    <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.7-3.04-7.58-7.7-11.64-13.99-5.99-9.35-10.74-20.17-14.25-32.48-3.51-12.31-5.27-23.75-5.27-34.33 0-14.46 3.65-26.47 10.96-36.03 7.31-9.57 16.59-14.42 27.84-14.56 5.86 0 12.01 1.63 18.45 4.89 6.44 3.26 10.74 4.96 12.91 5.12 1.63-.16 6.16-1.93 13.59-5.31 7.43-3.38 13.78-4.89 19.06-4.53 14.56 1.09 25.86 6.78 33.91 17.07-12.18 7.39-18.17 17.39-17.96 30 0 9.78 3.73 17.93 11.19 24.45 7.46 6.52 16.3 10.32 26.52 11.41-2.17 6.74-4.78 13.48-7.83 20.21zm-28.81-118.82c0 7.83-2.93 15.32-8.8 22.49-6.95 8.37-15.32 13.15-25.1 14.34-.33-1.09-.49-2.18-.49-3.26 0-7.39 3.04-14.99 9.13-22.82 3.26-4.13 7.28-7.49 12.06-10.1 4.78-2.61 9.13-4.02 13.04-4.24.11 1.2.16 2.4.16 3.59z"/>
                                  </svg>
                                  <span className="font-semibold text-xs">Pay</span>
                                </button>
                              </div>
                            )}

                            {/* Google Pay Container */}
                            {isGooglePayAvailable && (
                              <div id="google-pay-button" className="min-h-[48px] flex items-center justify-center w-full">
                                <button
                                  type="button"
                                  onClick={handleGooglePayClick}
                                  disabled={isProcessingPayment}
                                  className="w-full h-12 rounded-xl bg-white border border-[#1C1917]/20 text-[#1C1917] flex items-center justify-center gap-2 hover:bg-stone-50 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer shadow-xs"
                                  title="Authorize 50% Deposit with Google Pay"
                                >
                                  <span className="text-xs font-light">Pay with</span>
                                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-label="Google">
                                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
                                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z"/>
                                    <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"/>
                                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
                                  </svg>
                                  <span className="font-semibold text-xs">Pay</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Clean Minimal OR Divider */}
                      {(isApplePayAvailable || isGooglePayAvailable) && (
                        <div className="text-xs uppercase tracking-widest text-[#1C1917]/70 font-semibold text-center my-4 border-b border-[#1C1917]/15 leading-[0.1em]">
                          <span className="bg-white px-3">Or Pay With Card</span>
                        </div>
                      )}

                      {/* Square Card Container */}
                      <div className="pt-2 flex flex-col space-y-2">
                        <label className="text-xs uppercase tracking-[0.2em] font-semibold text-[#1C1917]/80">
                          Encrypted Card Authorization (Square SDK)
                        </label>
                        <div className="p-4 bg-[#FAF8F5] border border-[#1C1917]/20 rounded-xl">
                          <div id="card-container" className="min-h-[90px]" />
                        </div>
                      </div>

                      {paymentError && (
                        <div className="text-red-900 text-xs sm:text-sm font-normal bg-red-50 p-4 border border-red-300 rounded-xl">
                          {paymentError}
                        </div>
                      )}

                      <div className="pt-6 border-t border-[#1C1917]/15 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <button
                          type="button"
                          onClick={handleBack}
                          className="w-full sm:w-auto text-xs font-semibold uppercase tracking-[0.2em] text-[#1C1917]/80 hover:text-[#1C1917] transition-colors duration-300 py-3 cursor-pointer min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                        >
                          &larr; Amend Selections
                        </button>
                        {totalInvestment > 0 && depositAmount > 0 ? (
                          <button
                            type="submit"
                            disabled={isProcessingPayment}
                            className="w-full sm:w-auto border border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] px-10 py-4 text-xs font-semibold uppercase tracking-[0.25em] hover:bg-[#1C1917]/90 disabled:opacity-50 transition-all duration-300 cursor-pointer shadow-sm min-w-[44px] min-h-[44px] inline-flex items-center justify-center"
                          >
                            {isProcessingPayment
                              ? 'Authorizing Payment...'
                              : payFull
                              ? `Authorize Full Payment ($${depositAmount.toFixed(2)})`
                              : `Authorize ${effectiveDepositPercent}% Deposit ($${depositAmount.toFixed(2)})`}
                          </button>
                        ) : (
                          <div className="px-6 py-3.5 bg-stone-100 rounded-xl text-xs font-mono uppercase tracking-wider text-stone-500 font-semibold border border-stone-200">
                            Price coming soon &bull; Checkout Unavailable
                          </div>
                        )}
                      </div>
                    </form>
                  </div>
                </div>

              </div>
            )}
          </section>

        </div>
      </main>

      {/* Studio Global Footer */}
      <StudioFooter />
    </div>
  );
}

// Global mounting helper for vanilla JS / window integrations
if (typeof window !== "undefined") {
  (window as any).renderCommissionPage = function(containerId: string, initialModel?: string) {
    const container = document.getElementById(containerId);
    if (!container) return;
    try {
      let root = (container as any)._reactRoot;
      if (!root) {
        root = ReactDOM.createRoot(container);
        (container as any)._reactRoot = root;
      }
      root.render(
        <React.StrictMode>
          <BrowserRouter>
            <CommissionBuilder initialModelName={initialModel} />
          </BrowserRouter>
        </React.StrictMode>
      );
      return root;
    } catch (e) {
      console.error("Failed to render CommissionPage:", e);
    }
  };
}

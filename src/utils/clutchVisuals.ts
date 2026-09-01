/**
 * Authentic Studio Product Visuals for Hook&Chain bags:
 * - Chelsea (Beige)
 * - Chelsea MINI (Beige)
 * - Chelsea Double (Beige)
 * - Sam Clutch with Top Handle (Beige)
 * - Sam Clutch with Top Handle & Sequins (Beige)
 * - Sam Clutch No Handle / Clasp Pouch (Beige)
 * - Sam Clutch No Handle & Sequins (Beige)
 * - Fringe variants
 */

import { getBagPhotoUrl } from './bagPhotoRegistry';

// Dynamic getters to ensure newly synced photos are always returned
export function getChelseaPhoto(variant: 'standard' | 'mini' | 'double' = 'standard'): string {
  if (variant === 'mini') return getBagPhotoUrl('chelsea-mini-beige') || '';
  if (variant === 'double') return getBagPhotoUrl('chelsea-double-beige') || '';
  return getBagPhotoUrl('chelsea-beige') || '';
}

export function getSamClutchPhoto(opts: { handle?: boolean; sequins?: boolean; fringe?: boolean } = {}): string {
  const hasHandle = opts.handle !== false;
  const hasSeq = Boolean(opts.sequins);
  const hasFringe = Boolean(opts.fringe);

  if (hasHandle && hasSeq && hasFringe) return getBagPhotoUrl('sam-handle-seq-fringe-beige') || '';
  if (!hasHandle && hasSeq && hasFringe) return getBagPhotoUrl('sam-no-handle-seq-fringe-beige') || '';
  if (hasHandle && hasFringe) return getBagPhotoUrl('sam-handle-fringe-beige') || '';
  if (!hasHandle && hasFringe) return getBagPhotoUrl('sam-no-handle-fringe-beige') || '';
  if (hasHandle && hasSeq) return getBagPhotoUrl('sam-handle-seq-beige') || '';
  if (!hasHandle && hasSeq) return getBagPhotoUrl('sam-no-handle-seq-beige') || '';
  if (!hasHandle) return getBagPhotoUrl('sam-no-handle-beige') || '';
  return getBagPhotoUrl('sam-handle-beige') || '';
}

// 1. CHELSEA (BEIGE) - Full Size Shoulder / Handbag
export const CHELSEA_PHOTO_BEIGE = getBagPhotoUrl('chelsea-beige') || '';

// 2. CHELSEA MINI (BEIGE) - Petite Knit Handbag
export const CHELSEA_MINI_PHOTO_BEIGE = getBagPhotoUrl('chelsea-mini-beige') || '';
// 2.5 CHELSEA DOUBLE (BEIGE) - Double Strand
export const CHELSEA_DOUBLE_PHOTO_BEIGE = getBagPhotoUrl('chelsea-double-beige') || '';

// 3. SAM CLUTCH - WITH TOP HANDLE (BEIGE)
export const SAM_CLUTCH_PHOTO_HANDLE_BEIGE = getBagPhotoUrl('sam-handle-beige') || '';

// 4. SAM CLUTCH - WITH TOP HANDLE & SEQUINS (BEIGE)
export const SAM_CLUTCH_PHOTO_SEQUINS_BEIGE = getBagPhotoUrl('sam-handle-seq-beige') || '';

// 5. SAM CLUTCH - NO HANDLE / METAL CLASP POUCH (BEIGE)
export const SAM_CLUTCH_PHOTO_NO_HANDLE_BEIGE = getBagPhotoUrl('sam-no-handle-beige') || '';

// 6. SAM CLUTCH - NO HANDLE & SEQUINS (BEIGE)
export const SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE = getBagPhotoUrl('sam-no-handle-seq-beige') || '';
export const SAM_CLUTCH_PHOTO_HANDLE_FRINGE_BEIGE = getBagPhotoUrl('sam-handle-fringe-beige') || '';
export const SAM_CLUTCH_PHOTO_NO_HANDLE_FRINGE_BEIGE = getBagPhotoUrl('sam-no-handle-fringe-beige') || '';
export const SAM_CLUTCH_PHOTO_HANDLE_SEQ_FRINGE_BEIGE = getBagPhotoUrl('sam-handle-seq-fringe-beige') || '';
export const SAM_CLUTCH_PHOTO_NO_HANDLE_SEQ_FRINGE_BEIGE = getBagPhotoUrl('sam-no-handle-seq-fringe-beige') || '';

// Backwards compatibility & Aliases
export const CLUTCH_PHOTO_HANDLE = SAM_CLUTCH_PHOTO_HANDLE_BEIGE;
export const CLUTCH_PHOTO_NO_HANDLE = SAM_CLUTCH_PHOTO_NO_HANDLE_BEIGE;
export const CLUTCH_PHOTO_SEQUINS = SAM_CLUTCH_PHOTO_SEQUINS_BEIGE;
export const CLUTCH_PHOTO_NO_HANDLE_SEQUINS = SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE;
export const CLUTCH_PHOTO_FRINGE = SAM_CLUTCH_PHOTO_HANDLE_FRINGE_BEIGE;

// Catalog of All Authentic Bag Visuals (dynamically evaluated via getter)
export function getAllBagPhotos() {
  return [
    { id: 'chelsea-beige', name: 'Chelsea (Beige)', label: 'Chelsea Standard (Beige)', icon: '👜', url: getBagPhotoUrl('chelsea-beige'), filename: 'Chelsea_beige.jpg', category: 'Chelsea', desc: 'Standard shoulder bag with loop handle & tassel' },
    { id: 'chelsea-mini-beige', name: 'Chelsea MINI (Beige)', label: 'Chelsea MINI (Beige)', icon: '🛍️', url: getBagPhotoUrl('chelsea-mini-beige'), filename: 'Chelsea MINI_beige.jpg', category: 'Chelsea', desc: 'Petite mini knit bag with round handle & tassel' },
    { id: 'chelsea-double-beige', name: 'Chelsea Double (Beige)', label: 'Chelsea Double (Beige)', icon: '👜', url: getBagPhotoUrl('chelsea-double-beige'), filename: 'Chelsea Double_beige.jpg', category: 'Chelsea', desc: 'Oversized double-strand shoulder bag' },
    { id: 'sam-handle-beige', name: 'Sam Clutch - Top Handle (Beige)', label: 'Top Handle (Beige)', icon: '🧶', url: getBagPhotoUrl('sam-handle-beige'), filename: 'Sam Clutch_beige.jpg', category: 'Sam Clutch', desc: 'Classic top handle cutout with Hook&Chain logo plate' },
    { id: 'sam-handle-seq-beige', name: 'Sam Clutch - Top Handle & Sequins (Beige)', label: 'Top Handle + Sequins', icon: '✨', url: getBagPhotoUrl('sam-handle-seq-beige'), filename: 'Sam Clutch with Sequins_beige.jpg', category: 'Sam Clutch', desc: 'Top handle with shimmering gold disc sequins' },
    { id: 'sam-no-handle-beige', name: 'Sam Clutch - No Handle (Beige)', label: 'No Handle Pouch', icon: '👛', url: getBagPhotoUrl('sam-no-handle-beige'), filename: 'Sam Cluth No Handle_beige.jpg', category: 'Sam Clutch', desc: 'Sleek metal clasp frame pouch in beige' },
    { id: 'sam-no-handle-seq-beige', name: 'Sam Clutch - No Handle & Sequins (Beige)', label: 'No Handle + Sequins', icon: '🌟', url: getBagPhotoUrl('sam-no-handle-seq-beige'), filename: 'Same Clutch no handle with sequins_beige.jpg', category: 'Sam Clutch', desc: 'Metal clasp pouch with shimmering gold disc sequins' },
    { id: 'sam-handle-fringe-beige', name: 'Sam Clutch - Handle & Fringe (Beige)', label: 'Top Handle + Fringe', icon: '🧶', url: getBagPhotoUrl('sam-handle-fringe-beige'), filename: 'Sam Clutch with Fringe_beige.jpg', category: 'Sam Clutch', desc: 'Top handle with cascading fringe' },
    { id: 'sam-no-handle-fringe-beige', name: 'Sam Clutch - No Handle & Fringe (Beige)', label: 'No Handle + Fringe', icon: '👛', url: getBagPhotoUrl('sam-no-handle-fringe-beige'), filename: 'Sam Clutch no handle with fringe_beige.jpg', category: 'Sam Clutch', desc: 'Metal clasp pouch with cascading fringe' },
    { id: 'sam-handle-seq-fringe-beige', name: 'Sam Clutch - Handle, Sequins & Fringe (Beige)', label: 'Handle + Sequins + Fringe', icon: '✨', url: getBagPhotoUrl('sam-handle-seq-fringe-beige'), filename: 'Sam Clutch with Sequins and Fringe_beige.jpg', category: 'Sam Clutch', desc: 'Top handle with sequins and fringe' },
    { id: 'sam-no-handle-seq-fringe-beige', name: 'Sam Clutch - No Handle, Sequins & Fringe (Beige)', label: 'No Handle + Sequins + Fringe', icon: '🌟', url: getBagPhotoUrl('sam-no-handle-seq-fringe-beige'), filename: 'Sam Clutch no handle with Sequins and Fringe_beige.jpg', category: 'Sam Clutch', desc: 'Metal clasp pouch with sequins and fringe' },
  ];
}

export const ALL_BAG_PHOTOS = getAllBagPhotos();
export const ALL_CLUTCH_PHOTOS = ALL_BAG_PHOTOS.filter(b => b.category === 'Sam Clutch');

// Dynamic lookup for option images
export function getClutchOptionImage(optionKey: string): string {
  const k = optionKey.toLowerCase();
  if (k.includes('fringe') && (k.includes('sequin') || k.includes('sparkle'))) {
    return (k.includes('no handle') || k.includes('pouch'))
      ? getBagPhotoUrl('sam-no-handle-seq-fringe-beige')
      : getBagPhotoUrl('sam-handle-seq-fringe-beige');
  }
  if (k.includes('fringe')) {
    return (k.includes('no handle') || k.includes('pouch'))
      ? getBagPhotoUrl('sam-no-handle-fringe-beige')
      : getBagPhotoUrl('sam-handle-fringe-beige');
  }
  if (k.includes('sequin') || k.includes('sparkle')) {
    return (k.includes('no handle') || k.includes('pouch'))
      ? getBagPhotoUrl('sam-no-handle-seq-beige')
      : getBagPhotoUrl('sam-handle-seq-beige');
  }
  if (k.includes('no handle') || k.includes('pouch') || k.includes('clasp')) {
    return getBagPhotoUrl('sam-no-handle-beige');
  }
  return getBagPhotoUrl('sam-handle-beige');
}

export function getChelseaOptionImage(optionKey: string): string {
  const k = optionKey.toLowerCase();
  if (k.includes('double')) return getBagPhotoUrl('chelsea-double-beige');
  if (k.includes('mini')) return getBagPhotoUrl('chelsea-mini-beige');
  return getBagPhotoUrl('chelsea-beige');
}

export const CLUTCH_OPTION_IMAGES: Record<string, string> = {
  'Beige': SAM_CLUTCH_PHOTO_HANDLE_BEIGE,
  'Top Handle': SAM_CLUTCH_PHOTO_HANDLE_BEIGE,
  'Standard Top Handle': SAM_CLUTCH_PHOTO_HANDLE_BEIGE,
  'With Handle': SAM_CLUTCH_PHOTO_HANDLE_BEIGE,
  'Handle': SAM_CLUTCH_PHOTO_HANDLE_BEIGE,
  'Top Handle & Sequins': SAM_CLUTCH_PHOTO_SEQUINS_BEIGE,
  'With Handle & Sequins': SAM_CLUTCH_PHOTO_SEQUINS_BEIGE,
  'Sequins Top Handle': SAM_CLUTCH_PHOTO_SEQUINS_BEIGE,
  'Sequins': SAM_CLUTCH_PHOTO_SEQUINS_BEIGE,
  'With Sequins': SAM_CLUTCH_PHOTO_SEQUINS_BEIGE,
  'No Handle': SAM_CLUTCH_PHOTO_NO_HANDLE_BEIGE,
  'No Handle (Pouch)': SAM_CLUTCH_PHOTO_NO_HANDLE_BEIGE,
  'Pouch': SAM_CLUTCH_PHOTO_NO_HANDLE_BEIGE,
  'Minimalist': SAM_CLUTCH_PHOTO_NO_HANDLE_BEIGE,
  'No Handle & Sequins': SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE,
  'No Handle + Sequins': SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE,
  'No Handle with Sequins': SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE,
  'Sequins No Handle': SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE,
  'Sequin No Handle': SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE,
};

export const CHELSEA_OPTION_IMAGES: Record<string, string> = {
  'Beige': CHELSEA_PHOTO_BEIGE,
  'Standard': CHELSEA_PHOTO_BEIGE,
  'Chelsea (Beige)': CHELSEA_PHOTO_BEIGE,
  'Chelsea MINI (Beige)': CHELSEA_MINI_PHOTO_BEIGE,
  'Mini': CHELSEA_MINI_PHOTO_BEIGE,
  'MINI': CHELSEA_MINI_PHOTO_BEIGE,
  'Chelsea Double (Beige)': CHELSEA_DOUBLE_PHOTO_BEIGE,
  'Double': CHELSEA_DOUBLE_PHOTO_BEIGE,
  'DOUBLE': CHELSEA_DOUBLE_PHOTO_BEIGE,
};

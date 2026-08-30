/**
 * Authentic Studio Product Visuals for Hook&Chain bags:
 * - Chelsea (Beige)
 * - Chelsea MINI (Beige)
 * - Sam Clutch with Top Handle (Beige)
 * - Sam Clutch with Top Handle & Sequins (Beige)
 * - Sam Clutch No Handle / Clasp Pouch (Beige)
 * - Sam Clutch No Handle & Sequins (Beige)
 */

import { getBagPhotoUrl } from './bagPhotoRegistry';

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

// Catalog of All 6 Authentic Bag Visuals
export const ALL_BAG_PHOTOS = [
  { id: 'chelsea-beige', name: 'Chelsea (Beige)', label: 'Chelsea Standard (Beige)', icon: '👜', url: CHELSEA_PHOTO_BEIGE, filename: 'Chelsea_beige.jpg', category: 'Chelsea', desc: 'Standard shoulder bag with loop handle & tassel' },
  { id: 'chelsea-mini-beige', name: 'Chelsea MINI (Beige)', label: 'Chelsea MINI (Beige)', icon: '🛍️', url: CHELSEA_MINI_PHOTO_BEIGE, filename: 'Chelsea MINI_beige.jpg', category: 'Chelsea', desc: 'Petite mini knit bag with round handle & tassel' },
  { id: 'chelsea-double-beige', name: 'Chelsea Double (Beige)', label: 'Chelsea Double (Beige)', icon: '👜', url: CHELSEA_DOUBLE_PHOTO_BEIGE, filename: 'Chelsea Double_beige.jpg', category: 'Chelsea', desc: 'Oversized double-strand shoulder bag' },
  { id: 'sam-handle-beige', name: 'Sam Clutch - Top Handle (Beige)', label: 'Top Handle (Beige)', icon: '🧶', url: SAM_CLUTCH_PHOTO_HANDLE_BEIGE, filename: 'Sam Clutch_beige.jpg', category: 'Sam Clutch', desc: 'Classic top handle cutout with Hook&Chain logo plate' },
  { id: 'sam-handle-seq-beige', name: 'Sam Clutch - Top Handle & Sequins (Beige)', label: 'Top Handle + Sequins', icon: '✨', url: SAM_CLUTCH_PHOTO_SEQUINS_BEIGE, filename: 'Sam Clutch with Sequins_beige.jpg', category: 'Sam Clutch', desc: 'Top handle with shimmering gold disc sequins' },
  { id: 'sam-no-handle-beige', name: 'Sam Clutch - No Handle (Beige)', label: 'No Handle Pouch', icon: '👛', url: SAM_CLUTCH_PHOTO_NO_HANDLE_BEIGE, filename: 'Sam Cluth No Handle_beige.jpg', category: 'Sam Clutch', desc: 'Sleek metal clasp frame pouch in beige' },
  { id: 'sam-no-handle-seq-beige', name: 'Sam Clutch - No Handle & Sequins (Beige)', label: 'No Handle + Sequins', icon: '🌟', url: SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE, filename: 'Same Clutch no handle with sequins_beige.jpg', category: 'Sam Clutch', desc: 'Metal clasp pouch with shimmering gold disc sequins' },
];

export const ALL_CLUTCH_PHOTOS = ALL_BAG_PHOTOS.filter(b => b.category === 'Sam Clutch');

// Clean mapping of option names to exact photo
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

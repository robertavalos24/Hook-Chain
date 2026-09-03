import React from 'react';
import { compressAndReadImage } from './imageUtils';
import { saveBagPhotosToFirebase, fetchBagPhotosFromFirebase, isQuotaExhausted } from '../services/firebaseSync';

export interface BagPhotoDefinition {
  id: string;
  name: string;
  label: string;
  filename: string;
  aliases: string[];
  category: 'Chelsea' | 'Sam Clutch';
  desc: string;
  defaultPath: string;
  colorway?: string;
  angle?: 'front' | 'side' | 'open' | 'interior' | 'back' | 'detail';
}

export interface BagGalleryItem {
  id: string;
  url: string;
  label: string;
  angle: 'front' | 'side' | 'open' | 'interior' | 'back' | 'detail' | string;
  isCustom?: boolean;
  colorway?: string;
}

export const BAG_PHOTO_DEFINITIONS: BagPhotoDefinition[] = [
  // 1. CHELSEA BASE (BEIGE) & ANGLES
  {
    id: 'chelsea-beige',
    name: 'Chelsea (Beige) - Front',
    label: 'Chelsea Standard (Front)',
    filename: 'Chelsea_beige.jpg',
    aliases: ['chelsea_beige.jpg', 'chelsea.jpg', 'chelsea beige', 'chelsea standard', 'chelsea front', 'chelsea-beige-front'],
    category: 'Chelsea',
    colorway: 'Beige',
    angle: 'front',
    desc: 'Standard size shoulder bag with rounded loop handle & corner tassel (Front View)',
    defaultPath: ''
  },
  {
    id: 'chelsea-beige-side',
    name: 'Chelsea (Beige) - Side Profile',
    label: 'Chelsea Standard (Side)',
    filename: 'Chelsea_beige_side.jpg',
    aliases: ['chelsea side', 'chelsea beige side', 'chelsea_beige_side.jpg', 'chelsea-side'],
    category: 'Chelsea',
    colorway: 'Beige',
    angle: 'side',
    desc: 'Standard size shoulder bag side silhouette showcasing depth and texture',
    defaultPath: ''
  },
  {
    id: 'chelsea-beige-open',
    name: 'Chelsea (Beige) - Open / Interior',
    label: 'Chelsea Standard (Interior)',
    filename: 'Chelsea_beige_open.jpg',
    aliases: ['chelsea open', 'chelsea beige open', 'chelsea interior', 'chelsea inside'],
    category: 'Chelsea',
    colorway: 'Beige',
    angle: 'open',
    desc: 'Interior view showing spacious chamber and premium satin lining',
    defaultPath: ''
  },

  // 2. CHELSEA MINI (BEIGE) & ANGLES
  {
    id: 'chelsea-mini-beige',
    name: 'Chelsea MINI (Beige) - Front',
    label: 'Chelsea MINI (Front)',
    filename: 'Chelsea MINI_beige.jpg',
    aliases: ['chelsea mini_beige.jpg', 'chelsea_mini_beige.jpg', 'chelsea mini.jpg', 'chelsea mini', 'mini beige'],
    category: 'Chelsea',
    colorway: 'Beige',
    angle: 'front',
    desc: 'Petite mini knit silhouette with round handle & corner tassel',
    defaultPath: ''
  },
  {
    id: 'chelsea-mini-beige-side',
    name: 'Chelsea MINI (Beige) - Side',
    label: 'Chelsea MINI (Side)',
    filename: 'Chelsea_mini_beige_side.jpg',
    aliases: ['chelsea mini side', 'mini side', 'mini beige side'],
    category: 'Chelsea',
    colorway: 'Beige',
    angle: 'side',
    desc: 'Petite mini silhouette side profile view',
    defaultPath: ''
  },
  {
    id: 'chelsea-mini-beige-open',
    name: 'Chelsea MINI (Beige) - Open',
    label: 'Chelsea MINI (Interior)',
    filename: 'Chelsea_mini_beige_open.jpg',
    aliases: ['chelsea mini open', 'mini open', 'mini interior'],
    category: 'Chelsea',
    colorway: 'Beige',
    angle: 'open',
    desc: 'Interior view of petite mini bag chamber',
    defaultPath: ''
  },

  // 3. CHELSEA DOUBLE (BEIGE) & ANGLES
  {
    id: 'chelsea-double-beige',
    name: 'Chelsea Double (Beige) - Front',
    label: 'Chelsea Double (Front)',
    filename: 'Chelsea Double_beige.jpg',
    aliases: ['chelsea double_beige.jpg', 'chelsea double.jpg', 'chelsea double'],
    category: 'Chelsea',
    colorway: 'Beige',
    angle: 'front',
    desc: 'Oversized double-strand shoulder bag with rounded loop handle & corner tassel',
    defaultPath: ''
  },
  {
    id: 'chelsea-double-beige-side',
    name: 'Chelsea Double (Beige) - Side',
    label: 'Chelsea Double (Side)',
    filename: 'Chelsea_double_beige_side.jpg',
    aliases: ['chelsea double side', 'double side'],
    category: 'Chelsea',
    colorway: 'Beige',
    angle: 'side',
    desc: 'Oversized double-strand shoulder bag side profile',
    defaultPath: ''
  },
  {
    id: 'chelsea-double-beige-open',
    name: 'Chelsea Double (Beige) - Open',
    label: 'Chelsea Double (Interior)',
    filename: 'Chelsea_double_beige_open.jpg',
    aliases: ['chelsea double open', 'double open', 'double interior'],
    category: 'Chelsea',
    colorway: 'Beige',
    angle: 'open',
    desc: 'Interior chamber of double-strand bag',
    defaultPath: ''
  },

  // 4. SAM CLUTCH WITH TOP HANDLE - BEIGE (FRONT, SIDE, OPEN)
  {
    id: 'sam-handle-beige',
    name: 'Sam Clutch - Top Handle (Beige - Front)',
    label: 'Beige (Front View)',
    filename: 'Sam Clutch_beige.jpg',
    aliases: ['sam clutch_beige.jpg', 'sam clutch.jpg', 'sam clutch', 'top handle beige', 'handle beige', 'sam beige front', 'sam-handle-beige-front', 'photo 1', 'beige front'],
    category: 'Sam Clutch',
    colorway: 'Beige',
    angle: 'front',
    desc: 'Classic clutch with integrated oval top handle cutout & brass logo plate (Front Angle)',
    defaultPath: ''
  },
  {
    id: 'sam-handle-beige-side',
    name: 'Sam Clutch - Top Handle (Beige - Side)',
    label: 'Beige (Side Profile)',
    filename: 'Sam Clutch_beige_side.jpg',
    aliases: ['sam beige side', 'beige side', 'sam clutch beige side', 'photo 5', '5', 'beige side view', 'beige_side'],
    category: 'Sam Clutch',
    colorway: 'Beige',
    angle: 'side',
    desc: 'Classic top handle clutch side profile showcasing structure and clean edging',
    defaultPath: ''
  },
  {
    id: 'sam-handle-beige-open',
    name: 'Sam Clutch - Top Handle (Beige - Open / Interior)',
    label: 'Beige (Open Interior)',
    filename: 'Sam Clutch_beige_open.jpg',
    aliases: ['sam beige open', 'beige open', 'sam clutch beige open', 'photo 6', '6', 'beige interior', 'beige inside', 'beige_open'],
    category: 'Sam Clutch',
    colorway: 'Beige',
    angle: 'open',
    desc: 'Interior view of top handle clutch revealing spacious compartment and luxury lining',
    defaultPath: ''
  },

  // 5. SAM CLUTCH WITH TOP HANDLE - DARK GREEN (FRONT, SIDE, OPEN)
  {
    id: 'sam-handle-dark-green-front',
    name: 'Sam Clutch - Top Handle (Dark Green - Front)',
    label: 'Dark Green (Front View)',
    filename: 'Sam Clutch_dark_green_front.jpg',
    aliases: ['dark green front', 'sam dark green front', 'photo 2', '2', 'green front', 'sam clutch dark green', 'dark green', 'dark_green_front'],
    category: 'Sam Clutch',
    colorway: 'Dark Green',
    angle: 'front',
    desc: 'Rich forest emerald dark green artisan clutch with top handle & brass plaque (Front View)',
    defaultPath: ''
  },
  {
    id: 'sam-handle-dark-green-side',
    name: 'Sam Clutch - Top Handle (Dark Green - Side)',
    label: 'Dark Green (Side Profile)',
    filename: 'Sam Clutch_dark_green_side.jpg',
    aliases: ['dark green side', 'sam dark green side', 'photo 3', '3', 'green side', 'dark green side view', 'dark_green_side'],
    category: 'Sam Clutch',
    colorway: 'Dark Green',
    angle: 'side',
    desc: 'Dark green top handle clutch side silhouette showing sculpted stitches',
    defaultPath: ''
  },
  {
    id: 'sam-handle-dark-green-open',
    name: 'Sam Clutch - Top Handle (Dark Green - Open / Interior)',
    label: 'Dark Green (Open Interior)',
    filename: 'Sam Clutch_dark_green_open.jpg',
    aliases: ['dark green open', 'sam dark green open', 'photo 4', '4', 'green open', 'dark green interior', 'dark green inside', 'dark_green_open'],
    category: 'Sam Clutch',
    colorway: 'Dark Green',
    angle: 'open',
    desc: 'Dark green clutch open view showcasing interior storage and craftsmanship',
    defaultPath: ''
  },

  // 6. SAM CLUTCH WITH TOP HANDLE - BURGUNDY (FRONT & SIDE)
  {
    id: 'sam-handle-burgundy-front',
    name: 'Sam Clutch - Top Handle (Burgundy - Front)',
    label: 'Burgundy (Front View)',
    filename: 'Sam Clutch_burgundy_front.jpg',
    aliases: ['burgundy front', 'sam burgundy front', 'burgundy', 'wine front', 'maroon front'],
    category: 'Sam Clutch',
    colorway: 'Burgundy',
    angle: 'front',
    desc: 'Deep bordeaux burgundy wine top handle clutch (Front View)',
    defaultPath: ''
  },
  {
    id: 'sam-handle-burgundy-side',
    name: 'Sam Clutch - Top Handle (Burgundy - Side)',
    label: 'Burgundy (Side Profile)',
    filename: 'Sam Clutch_burgundy_side.jpg',
    aliases: ['burgundy side', 'sam burgundy side', 'photo 7', '7', 'burgundy side view', 'wine side', 'burgundy_side'],
    category: 'Sam Clutch',
    colorway: 'Burgundy',
    angle: 'side',
    desc: 'Burgundy top handle clutch side profile showcasing textured stitches and thickness',
    defaultPath: ''
  },

  // 7. SAM CLUTCH WITH TOP HANDLE - DENIM BLUE (FRONT & SIDE)
  {
    id: 'sam-handle-denim-blue-front',
    name: 'Sam Clutch - Top Handle (Denim Blue - Front)',
    label: 'Denim Blue (Front View)',
    filename: 'Sam Clutch_denim_blue_front.jpg',
    aliases: ['denim blue front', 'sam denim blue front', 'denim front', 'denim blue', 'slate blue front'],
    category: 'Sam Clutch',
    colorway: 'Denim Blue',
    angle: 'front',
    desc: 'Chic artisan denim blue top handle clutch (Front View)',
    defaultPath: ''
  },
  {
    id: 'sam-handle-denim-blue-side',
    name: 'Sam Clutch - Top Handle (Denim Blue - Side)',
    label: 'Denim Blue (Side Profile)',
    filename: 'Sam Clutch_denim_blue_side.jpg',
    aliases: ['denim blue side', 'sam denim blue side', 'photo 8', '8', 'denim side', 'denim blue side view', 'denim_blue_side'],
    category: 'Sam Clutch',
    colorway: 'Denim Blue',
    angle: 'side',
    desc: 'Denim blue top handle clutch side profile highlighting clean construction',
    defaultPath: ''
  },

  // 8. SAM CLUTCH WITH TOP HANDLE - NAVY BLUE (FRONT & SIDE)
  {
    id: 'sam-handle-navy-blue-front',
    name: 'Sam Clutch - Top Handle (Navy Blue - Front)',
    label: 'Navy Blue (Front View)',
    filename: 'Sam Clutch_navy_blue_front.jpg',
    aliases: ['navy blue front', 'sam navy blue front', 'navy front', 'navy blue', 'navy'],
    category: 'Sam Clutch',
    colorway: 'Navy Blue',
    angle: 'front',
    desc: 'Deep midnight navy blue top handle clutch (Front View)',
    defaultPath: ''
  },
  {
    id: 'sam-handle-navy-blue-side',
    name: 'Sam Clutch - Top Handle (Navy Blue - Side)',
    label: 'Navy Blue (Side Profile)',
    filename: 'Sam Clutch_navy_blue_side.jpg',
    aliases: ['navy blue side', 'sam navy blue side', 'photo 9', '9', 'navy side', 'navy blue side view', 'navy_blue_side'],
    category: 'Sam Clutch',
    colorway: 'Navy Blue',
    angle: 'side',
    desc: 'Navy blue top handle clutch side profile displaying profile lines',
    defaultPath: ''
  },

  // 9. VARIATIONS (SEQUINS, NO HANDLE, FRINGE)
  {
    id: 'sam-handle-seq-beige',
    name: 'Sam Clutch with Sequins (Beige)',
    label: 'Top Handle + Sequins',
    filename: 'Sam Clutch with Sequins_beige.jpg',
    aliases: ['sam clutch with sequins_beige.jpg', 'sam clutch with sequins.jpg', 'handle sequins', 'sequins top handle'],
    category: 'Sam Clutch',
    colorway: 'Beige',
    angle: 'front',
    desc: 'Top handle clutch embellished with cascading shimmering gold disc sequins',
    defaultPath: ''
  },
  {
    id: 'sam-no-handle-beige',
    name: 'Sam Clutch No Handle (Beige)',
    label: 'No Handle Pouch',
    filename: 'Sam Cluth No Handle_beige.jpg',
    aliases: ['sam cluth no handle_beige.jpg', 'sam clutch no handle_beige.jpg', 'sam clutch no handle.jpg', 'no handle beige', 'clasp pouch'],
    category: 'Sam Clutch',
    colorway: 'Beige',
    angle: 'front',
    desc: 'Sleek clutch pouch with gold metal clasp frame & brass logo plate',
    defaultPath: ''
  },
  {
    id: 'sam-no-handle-seq-beige',
    name: 'Same Clutch no handle with sequins (Beige)',
    label: 'No Handle + Sequins',
    filename: 'Same Clutch no handle with sequins_beige.jpg',
    aliases: ['same clutch no handle with sequins_beige.jpg', 'sam clutch no handle with sequins_beige.jpg', 'no handle sequins', 'pouch sequins'],
    category: 'Sam Clutch',
    colorway: 'Beige',
    angle: 'front',
    desc: 'Metal clasp pouch embellished with cascading shimmering gold disc sequins',
    defaultPath: ''
  },
  {
    id: 'sam-handle-fringe-beige',
    name: 'Sam Clutch with Fringe (Beige)',
    label: 'Top Handle + Fringe',
    filename: 'Sam Clutch with Fringe_beige.jpg',
    aliases: ['fringe top handle', 'handle fringe'],
    category: 'Sam Clutch',
    colorway: 'Beige',
    angle: 'front',
    desc: 'Top handle clutch featuring dramatic cascading fringe detailing',
    defaultPath: ''
  },
  {
    id: 'sam-no-handle-fringe-beige',
    name: 'Sam Clutch no handle with Fringe (Beige)',
    label: 'No Handle + Fringe',
    filename: 'Sam Clutch no handle with fringe_beige.jpg',
    aliases: ['no handle fringe', 'pouch fringe'],
    category: 'Sam Clutch',
    colorway: 'Beige',
    angle: 'front',
    desc: 'Metal clasp pouch featuring dramatic cascading fringe detailing',
    defaultPath: ''
  },
  {
    id: 'sam-handle-seq-fringe-beige',
    name: 'Sam Clutch with Sequins and Fringe (Beige)',
    label: 'Top Handle + Sequins + Fringe',
    filename: 'Sam Clutch with Sequins and Fringe_beige.jpg',
    aliases: ['handle sequins fringe', 'top handle sequins fringe'],
    category: 'Sam Clutch',
    colorway: 'Beige',
    angle: 'front',
    desc: 'Top handle clutch embellished with cascading shimmering gold disc sequins and dramatic fringe',
    defaultPath: ''
  },
  {
    id: 'sam-no-handle-seq-fringe-beige',
    name: 'Sam Clutch no handle with Sequins and Fringe (Beige)',
    label: 'No Handle + Sequins + Fringe',
    filename: 'Sam Clutch no handle with Sequins and Fringe_beige.jpg',
    aliases: ['no handle sequins fringe', 'pouch sequins fringe'],
    category: 'Sam Clutch',
    colorway: 'Beige',
    angle: 'front',
    desc: 'Metal clasp pouch featuring both sparkling sequins and cascading fringe detailing',
    defaultPath: ''
  }
];

const STORAGE_KEY = 'hc_custom_real_bag_photos';
const READY_MADE_STORAGE_KEY = 'hc_ready_made_uploaded_photos';

function isStorageAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function safeGetItem(key: string): string | null {
  try {
    if (isStorageAvailable()) {
      return window.localStorage.getItem(key);
    }
  } catch (err) {}
  return null;
}

function safeSetItem(key: string, value: string): void {
  try {
    if (isStorageAvailable()) {
      window.localStorage.setItem(key, value);
    }
  } catch (err) {}
}

function safeDispatchEvent(name: string, detail: any): void {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(name, { detail }));
    }
  } catch (err) {}
}

// In-memory cache + localStorage persistence
let cachedPhotos: Record<string, string> = {};
let cachedReadyMadePhotos: Record<string, string> = {};
let isFirebaseSyncInitialized = false;

export function loadStoredBagPhotos(): Record<string, string> {
  try {
    const raw = safeGetItem(STORAGE_KEY);
    if (raw) {
      cachedPhotos = JSON.parse(raw);
    }
  } catch (err) {
    console.warn('Failed to load stored bag photos', err);
  }
  return cachedPhotos;
}

export function loadStoredReadyMadePhotos(): Record<string, string> {
  try {
    const raw = safeGetItem(READY_MADE_STORAGE_KEY);
    if (raw) {
      cachedReadyMadePhotos = JSON.parse(raw);
    }
  } catch (err) {
    console.warn('Failed to load stored ready-made photos', err);
  }
  return cachedReadyMadePhotos;
}

/**
 * Merge remote photos from Firestore into local cache
 */
export function syncBagPhotosFromRemote(remote: {
  customPhotos?: Record<string, string>;
  readyMadePhotos?: Record<string, string>;
}) {
  if (!remote) return;
  let customChanged = false;
  let readyMadeChanged = false;

  loadStoredBagPhotos();
  loadStoredReadyMadePhotos();

  if (remote.customPhotos && typeof remote.customPhotos === 'object') {
    Object.entries(remote.customPhotos).forEach(([k, v]) => {
      if (v && (!cachedPhotos[k] || cachedPhotos[k] !== v)) {
        cachedPhotos[k] = v;
        customChanged = true;
      }
    });
  }

  if (remote.readyMadePhotos && typeof remote.readyMadePhotos === 'object') {
    Object.entries(remote.readyMadePhotos).forEach(([k, v]) => {
      if (v && (!cachedReadyMadePhotos[k] || cachedReadyMadePhotos[k] !== v)) {
        cachedReadyMadePhotos[k] = v;
        readyMadeChanged = true;
      }
    });
  }

  if (customChanged) {
    safeSetItem(STORAGE_KEY, JSON.stringify(cachedPhotos));
    safeDispatchEvent('hc-bag-photos-updated', cachedPhotos);
  }

  if (readyMadeChanged) {
    safeSetItem(READY_MADE_STORAGE_KEY, JSON.stringify(cachedReadyMadePhotos));
    safeDispatchEvent('hc-ready-made-photos-updated', cachedReadyMadePhotos);
  }
}

let persistCloudTimer: any = null;

/**
 * Persist current in-memory / local storage bag photos to Firestore
 */
export function persistBagPhotosToCloud() {
  if (isQuotaExhausted()) return;
  if (persistCloudTimer) clearTimeout(persistCloudTimer);
  persistCloudTimer = setTimeout(() => {
    if (isQuotaExhausted()) return;
    loadStoredBagPhotos();
    loadStoredReadyMadePhotos();
    saveBagPhotosToFirebase({
      customPhotos: cachedPhotos,
      readyMadePhotos: cachedReadyMadePhotos
    });
  }, 1000);
}

/**
 * Initializes automatic background sync with Firestore for photos
 */
export async function initBagPhotoFirebaseSync() {
  if (isFirebaseSyncInitialized || isQuotaExhausted()) return;
  isFirebaseSyncInitialized = true;

  try {
    loadStoredBagPhotos();
    loadStoredReadyMadePhotos();

    // 1. Fetch latest from Firestore on boot
    const remote = await fetchBagPhotosFromFirebase();
    if (remote) {
      syncBagPhotosFromRemote(remote);
    }
  } catch (err) {
    console.warn('[BagPhotos] Initial cloud fetch error:', err);
  }
}

// Auto-run on module load if in browser
if (typeof window !== 'undefined') {
  setTimeout(() => {
    initBagPhotoFirebaseSync();
  }, 100);
}

export function saveStoredBagPhoto(id: string, dataUrl: string) {
  loadStoredBagPhotos();
  if (cachedPhotos[id] === dataUrl) return;
  cachedPhotos[id] = dataUrl;
  try {
    safeSetItem(STORAGE_KEY, JSON.stringify(cachedPhotos));
    safeDispatchEvent('hc-bag-photos-updated', { id, dataUrl });
    persistBagPhotosToCloud();
  } catch (err) {
    console.warn('Failed to persist bag photo to storage', err);
  }
}

export function removeStoredBagPhoto(id: string) {
  loadStoredBagPhotos();
  if (!cachedPhotos[id]) return;
  delete cachedPhotos[id];
  try {
    safeSetItem(STORAGE_KEY, JSON.stringify(cachedPhotos));
    safeDispatchEvent('hc-bag-photos-updated', { id, dataUrl: null });
    persistBagPhotosToCloud();
  } catch (err) {
    console.warn('Failed to remove bag photo from storage', err);
  }
}

export function saveMultipleBagPhotos(photos: Record<string, string>) {
  loadStoredBagPhotos();
  let hasChange = false;
  Object.entries(photos).forEach(([k, v]) => {
    if (cachedPhotos[k] !== v) {
      cachedPhotos[k] = v;
      hasChange = true;
    }
  });
  if (!hasChange) return;

  try {
    safeSetItem(STORAGE_KEY, JSON.stringify(cachedPhotos));
    safeDispatchEvent('hc-bag-photos-updated', cachedPhotos);
    persistBagPhotosToCloud();
  } catch (err) {
    console.warn('Failed to persist bag photos to storage', err);
  }
}

export function normalizeReadyMadeKey(nameOrId?: string): string {
  if (!nameOrId) return '';
  return nameOrId.toLowerCase().trim().replace(/[^a-z0-9]/g, '_');
}

/**
 * Permanently stores a user-uploaded photo for a ready-made bag so it overwrites any non-uploaded photo
 */
export function saveReadyMadeBagPhoto(id: string, name: string, dataUrl: string) {
  loadStoredReadyMadePhotos();
  let changed = false;
  if (id) {
    if (cachedReadyMadePhotos[id] !== dataUrl) {
      cachedReadyMadePhotos[id] = dataUrl;
      changed = true;
    }
    if (cachedReadyMadePhotos[`id_${id}`] !== dataUrl) {
      cachedReadyMadePhotos[`id_${id}`] = dataUrl;
      changed = true;
    }
  }
  if (name) {
    const norm = normalizeReadyMadeKey(name);
    if (norm && cachedReadyMadePhotos[`name_${norm}`] !== dataUrl) {
      cachedReadyMadePhotos[`name_${norm}`] = dataUrl;
      changed = true;
    }
  }

  if (!changed) return;

  try {
    safeSetItem(READY_MADE_STORAGE_KEY, JSON.stringify(cachedReadyMadePhotos));
    safeDispatchEvent('hc-ready-made-photos-updated', { id, name, dataUrl });
    persistBagPhotosToCloud();
  } catch (err) {
    console.warn('Failed to persist ready-made photo to storage', err);
  }
}

/**
 * Retrieves a user-uploaded photo for a ready-made bag by ID or bag name
 */
export function getReadyMadeBagPhoto(id?: string, name?: string): string | null {
  loadStoredReadyMadePhotos();
  if (id) {
    if (cachedReadyMadePhotos[id]) return cachedReadyMadePhotos[id];
    if (cachedReadyMadePhotos[`id_${id}`]) return cachedReadyMadePhotos[`id_${id}`];
  }
  if (name) {
    const norm = normalizeReadyMadeKey(name);
    if (norm && cachedReadyMadePhotos[`name_${norm}`]) {
      return cachedReadyMadePhotos[`name_${norm}`];
    }
  }
  return null;
}

/**
 * Removes a user-uploaded photo from storage
 */
export function removeReadyMadeBagPhoto(id?: string, name?: string) {
  loadStoredReadyMadePhotos();
  let urlsToDelete: string[] = [];
  
  if (id) {
    if (cachedReadyMadePhotos[id]) urlsToDelete.push(cachedReadyMadePhotos[id]);
    if (cachedReadyMadePhotos[`id_${id}`]) urlsToDelete.push(cachedReadyMadePhotos[`id_${id}`]);
    delete cachedReadyMadePhotos[id];
    delete cachedReadyMadePhotos[`id_${id}`];
    
    // Also check gallery key
    const galleryKey = `gallery_${id}`;
    delete cachedReadyMadePhotos[galleryKey];
  }
  if (name) {
    const norm = normalizeReadyMadeKey(name);
    if (norm) {
      if (cachedReadyMadePhotos[`name_${norm}`]) urlsToDelete.push(cachedReadyMadePhotos[`name_${norm}`]);
      delete cachedReadyMadePhotos[`name_${norm}`];
    }
  }

  urlsToDelete = urlsToDelete.filter(Boolean);
  
  if (urlsToDelete.length > 0) {
    urlsToDelete.forEach(url => {
      const cleanDelete = cleanImageUrl(url);
      Object.entries(cachedReadyMadePhotos).forEach(([k, v]) => {
        if (typeof v === 'string') {
          const cleanV = cleanImageUrl(v);
          if (v === url || cleanV === cleanDelete) {
            delete cachedReadyMadePhotos[k];
          } else {
            // Remove from any galleries
            try {
              if (v.startsWith('[') && v.endsWith(']')) {
                const parsed = JSON.parse(v);
                if (Array.isArray(parsed)) {
                  const filtered = parsed.filter((p: any) => cleanImageUrl(p) !== cleanDelete && p !== url);
                  if (filtered.length !== parsed.length) {
                    cachedReadyMadePhotos[k] = JSON.stringify(filtered);
                  }
                }
              }
            } catch (e) {}
          }
        }
      });
    });
  }

  try {
    safeSetItem(READY_MADE_STORAGE_KEY, JSON.stringify(cachedReadyMadePhotos));
    safeDispatchEvent('hc-ready-made-photos-updated', { id, name, dataUrl: null });
    persistBagPhotosToCloud();
  } catch (err) {}
}

export function removeReadyMadeBagPhotoByKey(key: string) {
  loadStoredReadyMadePhotos();
  const urlToDelete = cachedReadyMadePhotos[key];
  
  delete cachedReadyMadePhotos[key];
  
  if (urlToDelete && typeof urlToDelete === 'string') {
    const cleanDelete = cleanImageUrl(urlToDelete);
    
    Object.entries(cachedReadyMadePhotos).forEach(([k, v]) => {
      if (typeof v === 'string') {
        const cleanV = cleanImageUrl(v);
        if (v === urlToDelete || cleanV === cleanDelete) {
          delete cachedReadyMadePhotos[k];
        } else {
          try {
            if (v.startsWith('[') && v.endsWith(']')) {
              const parsed = JSON.parse(v);
              if (Array.isArray(parsed)) {
                const filtered = parsed.filter((p: any) => cleanImageUrl(p) !== cleanDelete && p !== urlToDelete);
                if (filtered.length !== parsed.length) {
                  cachedReadyMadePhotos[k] = JSON.stringify(filtered);
                }
              }
            }
          } catch (e) {}
        }
      }
    });
  }

  try {
    safeSetItem(READY_MADE_STORAGE_KEY, JSON.stringify(cachedReadyMadePhotos));
    safeDispatchEvent('hc-ready-made-photos-updated', { id: key, dataUrl: null });
    persistBagPhotosToCloud();
  } catch (err) {}
}

export function cleanImageUrl(url?: string): string {
  if (!url || typeof url !== 'string') return '';
  let trimmed = url.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null' || trimmed === '[]' || trimmed === '{}' || trimmed === '""') return '';

  // 1. If base64 or blob, return as is (these are uploads from iPad or local)
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }
  
  // Remove local file links from home computer
  if (trimmed.startsWith('C:\\') || trimmed.startsWith('file://')) {
    return '';
  }

  // Strip wrapping quotes, brackets, or markdown image syntax ![alt](url)
  trimmed = trimmed.replace(/^["'`<(\[]+|["'`>)\]]+$/g, '').trim();
  const mdMatch = trimmed.match(/!\[.*?\]\((.*?)\)/);
  if (mdMatch && mdMatch[1]) {
    trimmed = mdMatch[1].trim();
  }

  // If already routed through our proxy CDN, return as is
  if (trimmed.startsWith('https://wsrv.nl/?url=') || trimmed.startsWith('https://images.weserv.nl/?url=') || trimmed.startsWith('https://i0.wp.com/')) {
    return trimmed;
  }

  // 2. Imgur parsing (force through wsrv.nl proxy to bypass Imgur's 403 Forbidden hotlink blocks)
  if (trimmed.includes('imgur.com') || trimmed.includes('imgur.io')) {
    // Check if there is a hash which represents the actual image ID in gallery links
    const hashMatch = trimmed.match(/#([a-zA-Z0-9]+)$/);
    if (hashMatch && hashMatch[1]) {
      return `https://wsrv.nl/?url=i.imgur.com/${hashMatch[1]}.jpg&default=1&w=800&q=80`;
    }

    // Remove query params and trailing slashes
    const cleanUrl = trimmed.split('?')[0].split('#')[0].replace(/\/+$/, '');
    
    // Pattern A: Direct link with extension (e.g. i.imgur.com/abc1234.png, imgur.com/abc1234.jpg)
    const directExtMatch = cleanUrl.match(/(?:i\.|m\.)?imgur\.(?:com|io)\/(?:a\/|gallery\/|t\/[^\/]+\/)?([a-zA-Z0-9]+)\.(jpg|jpeg|png|gif|webp)/i);
    if (directExtMatch && directExtMatch[1]) {
      const id = directExtMatch[1];
      const ext = directExtMatch[2].toLowerCase();
      return `https://wsrv.nl/?url=i.imgur.com/${id}.${ext}&default=1&w=800&q=80`;
    }

    // Pattern B: Album, gallery, or bare page link (e.g. imgur.com/a/abc1234, imgur.com/abc1234, i.imgur.com/abc1234)
    const pageMatch = cleanUrl.match(/(?:i\.|m\.)?imgur\.(?:com|io)\/(?:a\/|gallery\/|t\/[^\/]+\/)?([a-zA-Z0-9]+)$/i);
    if (pageMatch && pageMatch[1]) {
      const id = pageMatch[1];
      const reserved = ['a', 'gallery', 'upload', 'signin', 'register', 'user', 'about', 't', 'delete', 'download', 'tools'];
      if (!reserved.includes(id.toLowerCase())) {
        return `https://wsrv.nl/?url=i.imgur.com/${id}.jpg&default=1&w=800&q=80`;
      }
    }
  }

  // 3. Google Drive parsing
  if (trimmed.includes('drive.google.com')) {
    const fileIdMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/) || trimmed.match(/id=([a-zA-Z0-9_-]+)/);
    if (fileIdMatch && fileIdMatch[1]) {
      return `https://lh3.googleusercontent.com/d/${fileIdMatch[1]}`;
    }
  }

  // 4. Dropbox parsing
  if (trimmed.includes('dropbox.com')) {
    let dbx = trimmed.replace('www.dropbox.com', 'dl.dropboxusercontent.com');
    dbx = dbx.replace(/[?&]dl=0/, '?dl=1');
    if (!dbx.includes('?dl=1') && !dbx.includes('raw=1')) {
      dbx += dbx.includes('?') ? '&raw=1' : '?raw=1';
    }
    return dbx;
  }

  // 5. ImgBB parsing (ibb.co)
  if (trimmed.includes('ibb.co') && !trimmed.includes('i.ibb.co')) {
    return `https://wsrv.nl/?url=${encodeURIComponent(trimmed)}&default=1&w=800&q=80`;
  }

  // 6. Protocol sanitation
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    trimmed = 'https://' + trimmed;
  }
  if (trimmed.startsWith('http://')) {
    trimmed = trimmed.replace('http://', 'https://');
  }

  return trimmed;
}

export function isUserUploadedPhoto(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed === 'undefined' || trimmed === 'null' || trimmed === '[]' || trimmed === '{}') return false;
  if (trimmed.includes('placehold.co') || trimmed.includes('via.placeholder.com')) return false;
  
  const cleaned = cleanImageUrl(trimmed);
  if (!cleaned) return false;
  
  return true;
}

/**
 * Universal image error fallback handler
 * If an image fails to load (e.g. Imgur .jpg vs .png, or host hotlink blocking),
 * it seamlessly switches to an alternative format or resilient CDN proxy
 */
export function handleImageErrorFallback(e: React.SyntheticEvent<HTMLImageElement, Event>) {
  const img = e.currentTarget;
  const currentSrc = img.src || '';
  const attempts = Number(img.getAttribute('data-error-attempts') || '0');

  // Attempt 1: If it's a proxied Imgur URL ending in .jpg, try with .png (or vice versa)
  if (attempts === 0) {
    img.setAttribute('data-error-attempts', '1');
    if (currentSrc.includes('i.imgur.com') && currentSrc.includes('.jpg')) {
      img.src = currentSrc.replace(/\.jpg/g, '.png');
      return;
    } else if (currentSrc.includes('i.imgur.com') && currentSrc.includes('.png')) {
      img.src = currentSrc.replace(/\.png/g, '.jpeg');
      return;
    }
  }

  // Attempt 2: Try WordPress Photon proxy (i0.wp.com)
  if (attempts <= 1) {
    img.setAttribute('data-error-attempts', '2');
    const imgurMatch = currentSrc.match(/i\.imgur\.com\/([a-zA-Z0-9]+)\.(jpg|jpeg|png|gif|webp)/i);
    if (imgurMatch) {
      img.src = `https://i0.wp.com/i.imgur.com/${imgurMatch[1]}.${imgurMatch[2]}`;
      return;
    }
  }

  // Attempt 3: Try images.weserv.nl direct query with default fallback
  if (attempts <= 2) {
    img.setAttribute('data-error-attempts', '3');
    const imgurMatch = currentSrc.match(/i\.imgur\.com\/([a-zA-Z0-9]+)\.(jpg|jpeg|png|gif|webp)/i);
    if (imgurMatch) {
      img.src = `https://images.weserv.nl/?url=https://i.imgur.com/${imgurMatch[1]}.${imgurMatch[2]}&default=1&w=800&q=80`;
      return;
    }
    if (currentSrc.startsWith('http://') || currentSrc.startsWith('https://')) {
      const cleanHost = currentSrc.replace(/^https?:\/\//, '');
      img.src = `https://images.weserv.nl/?url=${encodeURIComponent(cleanHost)}&default=1&w=800&q=80`;
      return;
    }
  }

  // Attempt 4: Try unproxied direct Imgur with referrerpolicy="no-referrer"
  if (attempts <= 3) {
    img.setAttribute('data-error-attempts', '4');
    const imgurMatch = currentSrc.match(/i\.imgur\.com\/([a-zA-Z0-9]+)\.(jpg|jpeg|png|gif|webp)/i);
    if (imgurMatch) {
      img.src = `https://i.imgur.com/${imgurMatch[1]}.${imgurMatch[2]}`;
      return;
    }
  }

  // If all attempts failed, hide the broken image element gracefully
  img.style.display = 'none';
}

export function getBagPhotoUrl(id: string): string {
  // Check user uploaded custom image in storage
  if (!cachedPhotos || Object.keys(cachedPhotos).length === 0) {
    loadStoredBagPhotos();
  }
  if (cachedPhotos[id] && isUserUploadedPhoto(cachedPhotos[id])) {
    return cachedPhotos[id];
  }

  return '';
}

/**
 * Returns a list of all photo angles (Front, Side, Open, Detail) available for a specific bag model and colorway.
 * If user hasn't uploaded a specific angle yet, falls back cleanly to the main photo.
 */
export function getBagGalleryPhotos(
  bagModelOrRecipeName: string,
  colorway: string = 'Beige',
  options: { handle?: boolean; sequins?: boolean; fringe?: boolean } = {}
): BagGalleryItem[] {
  loadStoredBagPhotos();
  const modelLower = (bagModelOrRecipeName || '').toLowerCase();
  const cleanColor = (colorway || 'Beige').trim().toLowerCase();
  const gallery: BagGalleryItem[] = [];

  // Helper to test if a key exists in cached photos
  const hasPhoto = (id: string): boolean => {
    return Boolean(cachedPhotos[id] && isUserUploadedPhoto(cachedPhotos[id]));
  };

  // Helper to retrieve photo URL
  const getUrl = (id: string): string => {
    return getBagPhotoUrl(id);
  };

  // 1. CHELSEA FAMILY
  if (modelLower.includes('chelsea')) {
    let prefix = 'chelsea-beige';
    let baseLabel = 'Chelsea Standard';

    if (modelLower.includes('mini')) {
      prefix = 'chelsea-mini-beige';
      baseLabel = 'Chelsea MINI';
    } else if (modelLower.includes('double')) {
      prefix = 'chelsea-double-beige';
      baseLabel = 'Chelsea Double';
    }

    const frontUrl = getUrl(prefix);
    const sideUrl = getUrl(`${prefix}-side`);
    const openUrl = getUrl(`${prefix}-open`);

    if (frontUrl) {
      gallery.push({ id: prefix, url: frontUrl, label: 'Front View', angle: 'front', isCustom: true, colorway: 'Beige' });
    }
    if (sideUrl) {
      gallery.push({ id: `${prefix}-side`, url: sideUrl, label: 'Side Profile', angle: 'side', isCustom: true, colorway: 'Beige' });
    }
    if (openUrl) {
      gallery.push({ id: `${prefix}-open`, url: openUrl, label: 'Open / Interior', angle: 'open', isCustom: true, colorway: 'Beige' });
    }

    if (gallery.length === 0 && frontUrl) {
      gallery.push({ id: prefix, url: frontUrl, label: 'Main View', angle: 'front', isCustom: true, colorway: 'Beige' });
    }

    return gallery;
  }

  // 2. SAM CLUTCH FAMILY
  const isNoHandle = options.handle === false || modelLower.includes('no handle') || modelLower.includes('pouch');
  const isSequins = options.sequins || modelLower.includes('sequin') || modelLower.includes('sparkle');
  const isFringe = options.fringe || modelLower.includes('fringe');

  // Variations (Sequins / Fringe / No Handle)
  if (isNoHandle && isSequins && isFringe) {
    const u = getUrl('sam-no-handle-seq-fringe-beige');
    if (u) gallery.push({ id: 'sam-no-handle-seq-fringe-beige', url: u, label: 'No Handle + Sequins + Fringe', angle: 'front', isCustom: true });
    return gallery;
  }
  if (!isNoHandle && isSequins && isFringe) {
    const u = getUrl('sam-handle-seq-fringe-beige');
    if (u) gallery.push({ id: 'sam-handle-seq-fringe-beige', url: u, label: 'Top Handle + Sequins + Fringe', angle: 'front', isCustom: true });
    return gallery;
  }
  if (isNoHandle && isFringe) {
    const u = getUrl('sam-no-handle-fringe-beige');
    if (u) gallery.push({ id: 'sam-no-handle-fringe-beige', url: u, label: 'No Handle + Fringe', angle: 'front', isCustom: true });
    return gallery;
  }
  if (!isNoHandle && isFringe) {
    const u = getUrl('sam-handle-fringe-beige');
    if (u) gallery.push({ id: 'sam-handle-fringe-beige', url: u, label: 'Top Handle + Fringe', angle: 'front', isCustom: true });
    return gallery;
  }
  if (isNoHandle && isSequins) {
    const u = getUrl('sam-no-handle-seq-beige');
    if (u) gallery.push({ id: 'sam-no-handle-seq-beige', url: u, label: 'No Handle + Sequins', angle: 'front', isCustom: true });
    return gallery;
  }
  if (!isNoHandle && isSequins) {
    const u = getUrl('sam-handle-seq-beige');
    if (u) gallery.push({ id: 'sam-handle-seq-beige', url: u, label: 'Top Handle + Sequins', angle: 'front', isCustom: true });
    return gallery;
  }
  if (isNoHandle) {
    const u = getUrl('sam-no-handle-beige');
    if (u) gallery.push({ id: 'sam-no-handle-beige', url: u, label: 'No Handle Pouch', angle: 'front', isCustom: true });
    return gallery;
  }

  // Standard Sam Clutch with Top Handle in specific colorways:
  // Colorway A: Dark Green
  if (cleanColor.includes('dark green') || cleanColor.includes('green') || cleanColor.includes('forest') || cleanColor.includes('emerald')) {
    const frontUrl = getUrl('sam-handle-dark-green-front') || getUrl('sam-handle-dark-green');
    const sideUrl = getUrl('sam-handle-dark-green-side');
    const openUrl = getUrl('sam-handle-dark-green-open');

    if (frontUrl) gallery.push({ id: 'sam-handle-dark-green-front', url: frontUrl, label: 'Front View', angle: 'front', isCustom: true, colorway: 'Dark Green' });
    if (sideUrl) gallery.push({ id: 'sam-handle-dark-green-side', url: sideUrl, label: 'Side Profile', angle: 'side', isCustom: true, colorway: 'Dark Green' });
    if (openUrl) gallery.push({ id: 'sam-handle-dark-green-open', url: openUrl, label: 'Open / Interior', angle: 'open', isCustom: true, colorway: 'Dark Green' });

    if (gallery.length > 0) return gallery;
  }

  // Colorway B: Burgundy
  if (cleanColor.includes('burgundy') || cleanColor.includes('wine') || cleanColor.includes('maroon') || cleanColor.includes('cherry')) {
    const frontUrl = getUrl('sam-handle-burgundy-front');
    const sideUrl = getUrl('sam-handle-burgundy-side') || getUrl('sam-handle-burgundy');

    if (frontUrl) gallery.push({ id: 'sam-handle-burgundy-front', url: frontUrl, label: 'Front View', angle: 'front', isCustom: true, colorway: 'Burgundy' });
    if (sideUrl) gallery.push({ id: 'sam-handle-burgundy-side', url: sideUrl, label: 'Side Profile', angle: 'side', isCustom: true, colorway: 'Burgundy' });

    if (gallery.length > 0) return gallery;
  }

  // Colorway C: Denim Blue
  if (cleanColor.includes('denim') || cleanColor.includes('slate blue')) {
    const frontUrl = getUrl('sam-handle-denim-blue-front');
    const sideUrl = getUrl('sam-handle-denim-blue-side') || getUrl('sam-handle-denim-blue');

    if (frontUrl) gallery.push({ id: 'sam-handle-denim-blue-front', url: frontUrl, label: 'Front View', angle: 'front', isCustom: true, colorway: 'Denim Blue' });
    if (sideUrl) gallery.push({ id: 'sam-handle-denim-blue-side', url: sideUrl, label: 'Side Profile', angle: 'side', isCustom: true, colorway: 'Denim Blue' });

    if (gallery.length > 0) return gallery;
  }

  // Colorway D: Navy Blue
  if (cleanColor.includes('navy') || cleanColor.includes('midnight blue')) {
    const frontUrl = getUrl('sam-handle-navy-blue-front');
    const sideUrl = getUrl('sam-handle-navy-blue-side') || getUrl('sam-handle-navy-blue');

    if (frontUrl) gallery.push({ id: 'sam-handle-navy-blue-front', url: frontUrl, label: 'Front View', angle: 'front', isCustom: true, colorway: 'Navy Blue' });
    if (sideUrl) gallery.push({ id: 'sam-handle-navy-blue-side', url: sideUrl, label: 'Side Profile', angle: 'side', isCustom: true, colorway: 'Navy Blue' });

    if (gallery.length > 0) return gallery;
  }

  // Colorway E: Beige / Default / All other colors fallback
  const frontBeige = getUrl('sam-handle-beige');
  const sideBeige = getUrl('sam-handle-beige-side');
  const openBeige = getUrl('sam-handle-beige-open');

  if (frontBeige) gallery.push({ id: 'sam-handle-beige', url: frontBeige, label: 'Front View', angle: 'front', isCustom: true, colorway: 'Beige' });
  if (sideBeige) gallery.push({ id: 'sam-handle-beige-side', url: sideBeige, label: 'Side Profile', angle: 'side', isCustom: true, colorway: 'Beige' });
  if (openBeige) gallery.push({ id: 'sam-handle-beige-open', url: openBeige, label: 'Open / Interior', angle: 'open', isCustom: true, colorway: 'Beige' });

  // If still empty, return any available uploaded photos
  return gallery;
}

/**
 * Stores multiple gallery photos for a ready-made bag (e.g. front, side, inside)
 */
export function saveReadyMadeMultiPhotos(bagId: string, photos: string[]) {
  if (!bagId) return;
  loadStoredReadyMadePhotos();
  const cleanPhotos = photos.map(p => cleanImageUrl(p)).filter(Boolean);
  const key = `gallery_${bagId}`;
  cachedReadyMadePhotos[key] = JSON.stringify(cleanPhotos);

  // If there is at least 1 photo, also update primary photo
  if (cleanPhotos[0]) {
    saveReadyMadeBagPhoto(bagId, '', cleanPhotos[0]);
  }

  try {
    safeSetItem(READY_MADE_STORAGE_KEY, JSON.stringify(cachedReadyMadePhotos));
    safeDispatchEvent('hc-ready-made-photos-updated', { id: bagId, gallery: cleanPhotos });
    persistBagPhotosToCloud();
  } catch (err) {}
}

/**
 * Retrieves all stored gallery photos for a ready-made bag
 */
export function getReadyMadeMultiPhotos(bagId: string): string[] {
  if (!bagId) return [];
  loadStoredReadyMadePhotos();
  const key = `gallery_${bagId}`;
  const raw = cachedReadyMadePhotos[key];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(p => isUserUploadedPhoto(p));
      }
    } catch (e) {}
  }
  return [];
}

/**
 * Automatically detects which bag model & angle an uploaded image file belongs to based on filename or number
 */
export function matchUploadedFileToBagId(fileName: string): string | null {
  const lower = fileName.toLowerCase().trim();

  // 1. Check exact number prefixes or mentions as specified by user:
  // "1 is beige front, 2 is dark green front, 3 is dark green side, 4 is dark green open,
  //  5 is beige side, 6 is beige open, 7 is burgundy side, 8 is denim blue side, 9 is Navy Blue side"
  const numberMatch = lower.match(/(?:photo\s*|image\s*|img\s*|file\s*|^|_)(\d+)(?:[._\s-]|$)/i);
  if (numberMatch && numberMatch[1]) {
    const num = parseInt(numberMatch[1], 10);
    if (num === 1) return 'sam-handle-beige';
    if (num === 2) return 'sam-handle-dark-green-front';
    if (num === 3) return 'sam-handle-dark-green-side';
    if (num === 4) return 'sam-handle-dark-green-open';
    if (num === 5) return 'sam-handle-beige-side';
    if (num === 6) return 'sam-handle-beige-open';
    if (num === 7) return 'sam-handle-burgundy-side';
    if (num === 8) return 'sam-handle-denim-blue-side';
    if (num === 9) return 'sam-handle-navy-blue-side';
  }

  // 2. Direct match against catalog photo definitions (ID, filename, aliases, label)
  for (const def of BAG_PHOTO_DEFINITIONS) {
    if (lower === def.id.toLowerCase() || lower.includes(def.id.toLowerCase())) return def.id;
    if (lower === def.filename.toLowerCase() || lower.includes(def.filename.toLowerCase())) return def.id;
    if (def.aliases && def.aliases.some(a => lower === a.toLowerCase() || lower.includes(a.toLowerCase()))) {
      return def.id;
    }
  }

  // 3. Exact Color & Angle keywords:
  // Dark Green angles
  if (lower.includes('dark green') || lower.includes('dark_green') || (lower.includes('green') && (lower.includes('sam') || lower.includes('clutch')))) {
    if (lower.includes('open') || lower.includes('interior') || lower.includes('inside')) return 'sam-handle-dark-green-open';
    if (lower.includes('side')) return 'sam-handle-dark-green-side';
    if (lower.includes('front') || lower.includes('main')) return 'sam-handle-dark-green-front';
    return 'sam-handle-dark-green-front';
  }

  // Burgundy angles
  if (lower.includes('burgundy') || lower.includes('wine') || lower.includes('maroon')) {
    if (lower.includes('side')) return 'sam-handle-burgundy-side';
    if (lower.includes('open') || lower.includes('interior')) return 'sam-handle-burgundy-front';
    return 'sam-handle-burgundy-front';
  }

  // Denim Blue angles
  if (lower.includes('denim') || lower.includes('slate blue')) {
    if (lower.includes('side')) return 'sam-handle-denim-blue-side';
    if (lower.includes('open') || lower.includes('interior')) return 'sam-handle-denim-blue-front';
    return 'sam-handle-denim-blue-front';
  }

  // Navy Blue angles
  if (lower.includes('navy')) {
    if (lower.includes('side')) return 'sam-handle-navy-blue-side';
    if (lower.includes('open') || lower.includes('interior')) return 'sam-handle-navy-blue-front';
    return 'sam-handle-navy-blue-front';
  }

  // Chelsea Double angles
  if (lower.includes('double') && lower.includes('chelsea')) {
    if (lower.includes('side')) return 'chelsea-double-beige-side';
    if (lower.includes('open') || lower.includes('interior')) return 'chelsea-double-beige-open';
    return 'chelsea-double-beige';
  }

  // Chelsea Mini angles
  if (lower.includes('mini') && lower.includes('chelsea')) {
    if (lower.includes('side')) return 'chelsea-mini-beige-side';
    if (lower.includes('open') || lower.includes('interior')) return 'chelsea-mini-beige-open';
    return 'chelsea-mini-beige';
  }

  // Chelsea Standard angles
  if (lower.includes('chelsea')) {
    if (lower.includes('side')) return 'chelsea-beige-side';
    if (lower.includes('open') || lower.includes('interior')) return 'chelsea-beige-open';
    return 'chelsea-beige';
  }

  // Variations (Sequins / Fringe / No Handle)
  if ((lower.includes('no handle') || lower.includes('no_handle') || lower.includes('pouch')) && (lower.includes('sequin') || lower.includes('sparkle')) && lower.includes('fringe')) {
    return 'sam-no-handle-seq-fringe-beige';
  }

  if ((lower.includes('no handle') || lower.includes('no_handle') || lower.includes('pouch')) && (lower.includes('sequin') || lower.includes('sparkle'))) {
    return 'sam-no-handle-seq-beige';
  }

  if ((lower.includes('no handle') || lower.includes('no_handle') || lower.includes('pouch')) && lower.includes('fringe')) {
    return 'sam-no-handle-fringe-beige';
  }

  if (lower.includes('no handle') || lower.includes('no_handle') || lower.includes('cluth no handle') || lower.includes('pouch')) {
    return 'sam-no-handle-beige';
  }

  if ((lower.includes('sequin') || lower.includes('sparkle')) && lower.includes('fringe')) {
    return 'sam-handle-seq-fringe-beige';
  }

  if (lower.includes('sequin') || lower.includes('sparkle')) {
    return 'sam-handle-seq-beige';
  }

  if (lower.includes('fringe')) {
    return 'sam-handle-fringe-beige';
  }

  // Beige Sam Clutch angles
  if (lower.includes('beige') || lower.includes('clutch') || lower.includes('sam')) {
    if (lower.includes('open') || lower.includes('interior') || lower.includes('inside')) return 'sam-handle-beige-open';
    if (lower.includes('side')) return 'sam-handle-beige-side';
    if (lower.includes('front') || lower.includes('main')) return 'sam-handle-beige';
    return 'sam-handle-beige';
  }

  return null;
}

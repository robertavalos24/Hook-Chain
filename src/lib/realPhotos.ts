/**
 * The store shows only real photos of real bags. These images were made or
 * altered with AI, so they never reach the shop: each is swapped for a real
 * photo of the same bag where one exists, or dropped.
 */

const SAM_CLUTCH_POUCH_REAL = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789265013/IMG_2331.jpg';
// The real beige Sam Clutch with handle (the archived "Sam Clutch w/ Handle - Beige"), at 1024px.
const SAM_CLUTCH_HANDLE_REAL = 'https://i.imgur.com/4QbITW8h.jpg';
const CHELSEA_REAL = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1789295753/IMG_2274_1.jpg';

/** File names (as they appear in the image URL) of AI-made or AI-altered photos. */
const AI_PHOTOS: Record<string, string> = {
  // "© Meta AI" sparkle edit of the blue Chelsea
  '37F0E3E2-8858-4B8E-81E4-611BFCCE5FCA': '',
  // Rendered studio shots of the Sam Clutch, replaced by real photos
  Clutch_nohandle_beige: SAM_CLUTCH_POUCH_REAL,
  Clutch_handle_beige: SAM_CLUTCH_HANDLE_REAL,
  // Rendered white-backdrop studio shot of the Chelsea
  Chelsea_Beige: CHELSEA_REAL,
  // Home cover with an AI-extended background
  cover_sam_clutch_black_wide: '',
  cover_sam_clutch_black_tall: '',
};

export function isAiPhoto(url: unknown): boolean {
  const u = String(url || '');
  return u !== '' && Object.keys(AI_PHOTOS).some((id) => u.includes(id));
}

/** The real photo to show instead ('' when there is none). Non-AI URLs come back unchanged. */
export function realPhoto(url: unknown): string {
  const u = String(url ?? '');
  const id = Object.keys(AI_PHOTOS).find((k) => u.includes(k));
  return id === undefined ? u : AI_PHOTOS[id];
}

/**
 * Deep copy of a catalog payload with AI photos replaced by real ones,
 * or removed from photo lists when there is no real replacement.
 */
export function withRealPhotos<T>(value: T): T {
  const walk = (v: any): any => {
    if (typeof v === 'string') return isAiPhoto(v) ? realPhoto(v) : v;
    if (Array.isArray(v)) {
      return v.filter((item) => !(typeof item === 'string' && isAiPhoto(item) && realPhoto(item) === '')).map(walk);
    }
    if (v && typeof v === 'object') {
      const out: Record<string, any> = {};
      for (const [k, val] of Object.entries(v)) out[k] = walk(val);
      return out;
    }
    return v;
  };
  return walk(value);
}

/** True when a bag still has at least one real photo to show. */
export function hasRealPhoto(bag: any): boolean {
  const candidates = [bag?.photoUrl, bag?.imageUrl, bag?.image, ...(Array.isArray(bag?.photos) ? bag.photos : []), ...(Array.isArray(bag?.galleryImages) ? bag.galleryImages : [])];
  return candidates.some((u) => typeof u === 'string' && /^https?:\/\//.test(u) && !isAiPhoto(u));
}

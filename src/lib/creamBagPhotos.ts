/**
 * Ready-made crochet bags: studio photos with the stand and background removed, on the
 * same warm cream as the leather bags. Each one replaces a bag's main photo once, and only
 * while that bag still uses the original photo named by `key`. The original photo stays
 * on the bag as its second photo (the shop shows it on hover and in the bag page gallery).
 */
export const CREAM_PHOTO_BASE = 'https://res.cloudinary.com/k8ue88kp/image/upload/';

export const CREAM_BAG_PHOTOS: Array<{ key: string; photo: string }> = [
  { key: 'IMG_2396', photo: `${CREAM_PHOTO_BASE}v1797799214/ReadyMade/sam-clutch-black-cream.jpg` },
  { key: 'IMG_2350', photo: `${CREAM_PHOTO_BASE}v1797799215/ReadyMade/sam-clutch-purple-cream.jpg` },
  { key: 'IMG_2393', photo: `${CREAM_PHOTO_BASE}v1797799216/ReadyMade/sam-clutch-light-pink-cream.jpg` },
  { key: 'IMG_2508', photo: `${CREAM_PHOTO_BASE}v1797799218/ReadyMade/ella-b-floral-cream.jpg` },
  { key: 'UdNgHgt', photo: `${CREAM_PHOTO_BASE}v1797799218/ReadyMade/sam-clutch-denim-blue-cream.jpg` },
  { key: 'IMG_2421', photo: `${CREAM_PHOTO_BASE}v1797799217/ReadyMade/sam-clutch-gray-cream.jpg` },
];

const fileOf = (url: string) => {
  const last = String(url || '').split('?')[0].split('/').pop() || '';
  return last.replace(/\.[a-z0-9]+$/i, '');
};

/** The photo a bag record shows first, the same order the shop uses. */
export function mainBagPhoto(doc: any): string {
  const photos = Array.isArray(doc?.photos) ? doc.photos.filter((p: unknown) => typeof p === 'string' && p) : [];
  return String(doc?.photoUrl || doc?.imageUrl || photos[0] || doc?.photo || doc?.image || '');
}

/**
 * The fields to change on one bag record, or null when it needs no change: its main photo
 * is not one of the originals (so a photo changed in the studio is never replaced), or it
 * already has its cream photo.
 */
export function creamPhotoUpdate(doc: any): Record<string, unknown> | null {
  const main = mainBagPhoto(doc);
  if (!main) return null;
  const match = CREAM_BAG_PHOTOS.find((c) => fileOf(main) === c.key);
  if (!match) return null;
  const photos: string[] = Array.isArray(doc?.photos) && doc.photos.length > 0
    ? doc.photos.filter((p: unknown) => typeof p === 'string' && p)
    : [main];
  if (photos.includes(match.photo)) return null;
  const update: Record<string, unknown> = {
    photos: [match.photo, ...photos],
    photoUrl: match.photo,
  };
  if (doc?.imageUrl) update.imageUrl = match.photo;
  return update;
}

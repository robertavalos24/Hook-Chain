import assert from 'node:assert/strict';
import { CREAM_BAG_PHOTOS, creamPhotoUpdate, mainBagPhoto } from '../src/lib/creamBagPhotos';

const purple = 'https://res.cloudinary.com/k8ue88kp/image/upload/v1788986011/IMG_2350.jpg';
const cream = CREAM_BAG_PHOTOS.find((c) => c.key === 'IMG_2350')!.photo;

// Original photo in photos only: cream goes first, original kept second.
let u = creamPhotoUpdate({ photos: [purple] });
assert.deepEqual(u, { photos: [cream, purple], photoUrl: cream });

// Original in photoUrl and imageUrl, more photos after it.
u = creamPhotoUpdate({ photoUrl: purple, imageUrl: purple, photos: [purple, 'https://x/y/IMG_9999.jpg'] });
assert.deepEqual(u, { photos: [cream, purple, 'https://x/y/IMG_9999.jpg'], photoUrl: cream, imageUrl: cream });

// Transformed delivery URL of the same photo still matches.
u = creamPhotoUpdate({ photos: ['https://res.cloudinary.com/k8ue88kp/image/upload/f_auto,q_auto/IMG_2508.jpg'] });
assert.ok(u && String(u.photoUrl).endsWith('ella-b-floral-cream.jpg'));

// Imgur original (Denim Blue).
u = creamPhotoUpdate({ imageUrl: 'https://i.imgur.com/UdNgHgt.jpg' });
assert.ok(u && String(u.photoUrl).endsWith('sam-clutch-denim-blue-cream.jpg'));

// A photo changed in the studio is left alone.
assert.equal(creamPhotoUpdate({ photos: ['https://res.cloudinary.com/k8ue88kp/image/upload/v1/new-shot.jpg', purple] }), null);
// Already done: no change, so running twice is safe.
assert.equal(creamPhotoUpdate({ photoUrl: cream, photos: [cream, purple] }), null);
// No photo at all.
assert.equal(creamPhotoUpdate({ name: 'x' }), null);
assert.equal(mainBagPhoto({ photos: ['', purple] }), purple);

// Every entry has a unique key and a cream photo in the ReadyMade folder.
assert.equal(new Set(CREAM_BAG_PHOTOS.map((c) => c.key)).size, CREAM_BAG_PHOTOS.length);
for (const c of CREAM_BAG_PHOTOS) assert.match(c.photo, /^https:\/\/res\.cloudinary\.com\/k8ue88kp\/image\/upload\/v\d+\/ReadyMade\/[a-z0-9-]+-cream\.jpg$/);


// Bags whose photos could not be cleaned keep their current photo.
for (const key of ['IMG_2512', 'IMG_2274_1', 'IMG_2318', 'IMG_2515']) {
  assert.equal(creamPhotoUpdate({ photoUrl: `https://res.cloudinary.com/k8ue88kp/image/upload/${key}.jpg` }), null);
}

// Denim Blue: the same Imgur photo stored behind an image proxy, or without https.
for (const stored of ['https://images.weserv.nl/?url=i.imgur.com/UdNgHgt.jpg', 'http://i.imgur.com/UdNgHgt.jpg', 'i.imgur.com/UdNgHgt.jpg']) {
  u = creamPhotoUpdate({ photoUrl: stored });
  assert.ok(u && String(u.photoUrl).endsWith('sam-clutch-denim-blue-cream.jpg'), stored);
  assert.deepEqual((u as any).photos.slice(1), [stored]);
}

// Older records keep their photos in galleryImages, which the shop also reads.
u = creamPhotoUpdate({ galleryImages: ['https://i.imgur.com/UdNgHgt.jpg', 'https://i.imgur.com/other.jpg'] });
assert.ok(u && String(u.photoUrl).endsWith('sam-clutch-denim-blue-cream.jpg'));
assert.deepEqual((u as any).photos.slice(1), ['https://i.imgur.com/UdNgHgt.jpg', 'https://i.imgur.com/other.jpg']);

console.log('cream bag photo checks passed');

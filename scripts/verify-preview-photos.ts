import assert from 'node:assert/strict';
import { buildPhotoLibrary, featuresIn, pickPreviewPhoto, type PreviewPhoto } from '../src/lib/previewPhotos';

const lib: PreviewPhoto[] = buildPhotoLibrary([], [
  { url: 'https://x/beige-plain.jpg', model: 'sam', colour: 'beige', features: [] },
  { url: 'https://x/burgundy-pouch.jpg', model: 'sam', colour: 'burgundy', features: ['pouch'] },
  { url: 'https://x/red-pouch.jpg', model: 'sam', colour: 'red', features: ['pouch'] },
  { url: 'https://x/red-top.jpg', model: 'sam', colour: 'red', features: ['top-handle', 'braided'] },
  { url: 'https://x/purple-top.jpg', model: 'sam', colour: 'purple', features: ['top-handle'] },
  { url: 'https://x/denim-inlayed.jpg', model: 'sam', colour: 'denim blue', features: ['inlayed'] },
  { url: 'https://x/black-fringe.jpg', model: 'sam', colour: 'black', features: ['fringe'] },
]);
const pick = (colour: string, styleText: string) => pickPreviewPhoto(lib, { model: 'sam', colour, features: featuresIn(styleText) })!.photo.url.split('/').pop();

// The Sam Clutch styles, as the custom order page names and describes them.
const POUCH = 'Pouch (No Handle) Commission a traditional clutch style, no handle just pouch.';
const TOP = 'Top Handles';
const STANDARD = 'Standard Base model has a built in inlayed handle for everyday use.';

// Each style shows its own photo, even while the colour is still the default Beige.
assert.equal(pick('beige', POUCH), 'burgundy-pouch.jpg');
assert.equal(pick('beige', TOP), 'red-top.jpg');
assert.equal(pick('beige', STANDARD), 'denim-inlayed.jpg');

// Within a style, the chosen colour wins.
assert.equal(pick('red', POUCH), 'red-pouch.jpg');
assert.equal(pick('purple', TOP), 'purple-top.jpg');

// With no handle style chosen, the colour decides; fringe is never shown unless chosen.
assert.equal(pick('beige', ''), 'beige-plain.jpg');
assert.notEqual(pick('black', TOP), 'black-fringe.jpg');
assert.equal(pick('black', 'Fringe'), 'black-fringe.jpg');

console.log('preview photo checks passed');

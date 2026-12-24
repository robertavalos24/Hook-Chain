import assert from 'node:assert/strict';
import { bagChanges, bagForm } from '../src/lib/bagEdit';
import { buildPhotoLibrary, featuresIn, photosFromCatalog, pickPreviewPhoto, type PreviewPhoto } from '../src/lib/previewPhotos';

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

// A shop bag's photo counts as the colour saved for the bag, or else the one in its description, or else in its name.
const shopBag = {
  name: 'Chelsea Double - Greenish-Blue', color: '', photoUrl: 'https://x/lime.jpg',
  description: 'Base Item: Chelsea Double\nColor/Yarn: Greenish-Blue\nAdditions: Gunmetal Hardware'
};
const colourOf = (bag: any) => photosFromCatalog([bag])[0].colour;
assert.equal(colourOf(shopBag), 'greenish-blue');
assert.equal(colourOf({ ...shopBag, name: 'Chelsea Double - Teal' }), 'greenish-blue');
assert.equal(colourOf({ ...shopBag, name: 'Chelsea Double - Teal', description: 'Soft yarn' }), 'teal');

// So a colour that is corrected under "Edit bag" is corrected here too: nobody who picks Greenish-Blue is shown the lime bag as one.
const corrected = { ...shopBag, ...bagChanges(shopBag, { ...bagForm(shopBag), name: 'Chelsea Double - Lime Green', colorway: 'Lime Green' }) };
assert.equal(colourOf(corrected), 'lime green');
const forGreenishBlue = pickPreviewPhoto(photosFromCatalog([corrected]), { model: 'chelsea', variant: 'double', colour: 'Greenish-Blue', features: [] });
assert.equal(forGreenishBlue!.colourMatches, false, 'it may still show the shape, but says that the colour is another one');

console.log('preview photo checks passed');

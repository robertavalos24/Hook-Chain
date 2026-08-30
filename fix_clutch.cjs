const fs = require('fs');
let text = fs.readFileSync('src/utils/clutchVisuals.ts', 'utf8');

text = text.replace(/export const CHELSEA_PHOTO_LEOPARD = getBagPhotoUrl\('chelsea-leopard'\) \|\| '';\n/, '');
text = text.replace(/export const SAM_CLUTCH_PHOTO_HANDLE_BLUEGREEN = getBagPhotoUrl\('sam-handle-bluegreen'\) \|\| '';\n/, '');
text = text.replace(/export const SAM_CLUTCH_PHOTO_NO_HANDLE_RED = getBagPhotoUrl\('sam-no-handle-red'\) \|\| '';\n/, '');

fs.writeFileSync('src/utils/clutchVisuals.ts', text);

const fs = require('fs');
let content = fs.readFileSync('src/utils/clutchVisuals.ts', 'utf8');

// Add new fringe constants
const target = `export const SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE = getBagPhotoUrl('sam-no-handle-seq-beige') || '';`;
const injected = `export const SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE = getBagPhotoUrl('sam-no-handle-seq-beige') || '';
export const SAM_CLUTCH_PHOTO_HANDLE_FRINGE_BEIGE = getBagPhotoUrl('sam-handle-fringe-beige') || '';
export const SAM_CLUTCH_PHOTO_NO_HANDLE_FRINGE_BEIGE = getBagPhotoUrl('sam-no-handle-fringe-beige') || '';
export const SAM_CLUTCH_PHOTO_HANDLE_SEQ_FRINGE_BEIGE = getBagPhotoUrl('sam-handle-seq-fringe-beige') || '';
export const SAM_CLUTCH_PHOTO_NO_HANDLE_SEQ_FRINGE_BEIGE = getBagPhotoUrl('sam-no-handle-seq-fringe-beige') || '';
export const CHELSEA_PHOTO_LEOPARD = getBagPhotoUrl('chelsea-leopard') || '';
export const SAM_CLUTCH_PHOTO_HANDLE_BLUEGREEN = getBagPhotoUrl('sam-handle-bluegreen') || '';
export const SAM_CLUTCH_PHOTO_NO_HANDLE_RED = getBagPhotoUrl('sam-no-handle-red') || '';
`;
content = content.replace(target, injected);

// Update backwards compatibility
content = content.replace("export const CLUTCH_PHOTO_FRINGE = SAM_CLUTCH_PHOTO_HANDLE_BEIGE;", "export const CLUTCH_PHOTO_FRINGE = SAM_CLUTCH_PHOTO_HANDLE_FRINGE_BEIGE;");

fs.writeFileSync('src/utils/clutchVisuals.ts', content);
console.log('patched clutchVisuals');

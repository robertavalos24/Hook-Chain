const fs = require('fs');
let content = fs.readFileSync('src/store.tsx', 'utf8');

const target = `      // Auto-injections removed to start fresh`;
const injected = `      if (isSamClutch) {
        mergedColorwayImgs = {
          ...CLUTCH_OPTION_IMAGES,
          ...mergedColorwayImgs
        };
        if (!finalCoverImg) {
          finalCoverImg = SAM_CLUTCH_PHOTO_HANDLE_BEIGE;
        }
        if (!finalGalleryImgs || finalGalleryImgs.length === 0) {
          finalGalleryImgs = [
            SAM_CLUTCH_PHOTO_HANDLE_BEIGE,
            SAM_CLUTCH_PHOTO_SEQUINS_BEIGE,
            SAM_CLUTCH_PHOTO_NO_HANDLE_BEIGE,
            SAM_CLUTCH_PHOTO_NO_HANDLE_SEQUINS_BEIGE
          ];
        }
      } else if (isChelsea) {
        mergedColorwayImgs = {
          ...CHELSEA_OPTION_IMAGES,
          ...mergedColorwayImgs
        };
        const isMini = lower.includes('mini');
        const isDouble = lower.includes('double');
        if (!finalCoverImg) {
          finalCoverImg = isDouble ? CHELSEA_DOUBLE_PHOTO_BEIGE : (isMini ? CHELSEA_MINI_PHOTO_BEIGE : CHELSEA_PHOTO_BEIGE);
        }
        if (!finalGalleryImgs || finalGalleryImgs.length === 0) {
          finalGalleryImgs = [
            CHELSEA_PHOTO_BEIGE,
            CHELSEA_MINI_PHOTO_BEIGE,
            CHELSEA_DOUBLE_PHOTO_BEIGE
          ];
        }
      }`;

content = content.replace(target, injected);
fs.writeFileSync('src/store.tsx', content);
console.log('patched store');

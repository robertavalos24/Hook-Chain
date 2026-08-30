const fs = require('fs');
let content = fs.readFileSync('src/store.tsx', 'utf8');

// Import CHELSEA_DOUBLE_PHOTO_BEIGE
content = content.replace("CHELSEA_MINI_PHOTO_BEIGE,\n  CHELSEA_OPTION_IMAGES,", "CHELSEA_MINI_PHOTO_BEIGE,\n  CHELSEA_DOUBLE_PHOTO_BEIGE,\n  CHELSEA_OPTION_IMAGES,");

// Update isDouble
const isMiniLine = "const isMini = lower.includes('mini');";
const isDoubleLine = "const isMini = lower.includes('mini');\n        const isDouble = lower.includes('double');";
content = content.replace(isMiniLine, isDoubleLine);

// Update finalCoverImg for Chelsea
const oldCover = "finalCoverImg = isMini ? CHELSEA_MINI_PHOTO_BEIGE : CHELSEA_PHOTO_BEIGE;";
const newCover = "finalCoverImg = isDouble ? CHELSEA_DOUBLE_PHOTO_BEIGE : (isMini ? CHELSEA_MINI_PHOTO_BEIGE : CHELSEA_PHOTO_BEIGE);";
content = content.replace(oldCover, newCover);

// Update finalGalleryImgs for Chelsea
const oldGallery = `finalGalleryImgs = [
            CHELSEA_PHOTO_BEIGE,
            CHELSEA_MINI_PHOTO_BEIGE
          ];`;
const newGallery = `finalGalleryImgs = [
            CHELSEA_PHOTO_BEIGE,
            CHELSEA_MINI_PHOTO_BEIGE,
            CHELSEA_DOUBLE_PHOTO_BEIGE
          ];`;
content = content.replace(oldGallery, newGallery);

fs.writeFileSync('src/store.tsx', content);
console.log('Done store');

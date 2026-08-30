const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const importTarget = "import { getYarnColorSwatch, cleanCustomerColorName } from '../utils/imageUtils';";
const newImportTarget = "import { getYarnColorSwatch, cleanCustomerColorName } from '../utils/imageUtils';\nimport { getBagPhotoUrl, matchUploadedFileToBagId } from '../utils/bagPhotoRegistry';";
content = content.replace(importTarget, newImportTarget);

const target = "const finalSrc = recipe.imageUrl || (recipe.name.toLowerCase().includes('chelsea') ? (recipe.name.toLowerCase().includes('mini') ? CHELSEA_MINI_PHOTO_BEIGE : CHELSEA_PHOTO_BEIGE) : '');";
const newTarget = `let finalSrc = recipe.imageUrl || (recipe.name.toLowerCase().includes('chelsea') ? (recipe.name.toLowerCase().includes('double') ? CHELSEA_DOUBLE_PHOTO_BEIGE : (recipe.name.toLowerCase().includes('mini') ? CHELSEA_MINI_PHOTO_BEIGE : CHELSEA_PHOTO_BEIGE)) : '');
                        // Fix for old statically saved broken images in localstorage
                        if (finalSrc && finalSrc.startsWith('/') && finalSrc.includes('.jpg')) {
                          const bagId = matchUploadedFileToBagId(finalSrc) || matchUploadedFileToBagId(recipe.name);
                          if (bagId) finalSrc = getBagPhotoUrl(bagId);
                        }`;
content = content.replace(target, newTarget);

// Add CHELSEA_DOUBLE_PHOTO_BEIGE to import in CustomerOrderPortal
const importClutchTarget = "CHELSEA_MINI_PHOTO_BEIGE\n} from '../utils/clutchVisuals';";
const newImportClutchTarget = "CHELSEA_MINI_PHOTO_BEIGE,\n  CHELSEA_DOUBLE_PHOTO_BEIGE\n} from '../utils/clutchVisuals';";
content = content.replace(importClutchTarget, newImportClutchTarget);


fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);
console.log('Done portal');

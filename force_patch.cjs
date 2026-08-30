const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const startStr = "  // Compute Active Display Photo";
const endStr = "  }, [selectedRecipe, isClutchFamily, clutchSequins, clutchFringe, clutchHandleStyle, colorMode, selectedYarnId, availableYarns, materials]);";

const startIndex = content.indexOf(startStr);
const endIndex = content.indexOf(endStr, startIndex);

if (startIndex === -1 || endIndex === -1) {
  console.log("Failed to find boundaries");
  process.exit(1);
}

const injected = `  // Compute Active Display Photo
  const activeDisplayPhoto = useMemo(() => {
    if (!selectedRecipe) return '';

    let colorwayPhoto = '';
    let isBeigeOrStandard = false;

    if (colorMode === 'preset' && selectedYarnId) {
      const yarn = availableYarns.find(y => y.id === selectedYarnId);
      if (yarn) {
        const lowerYarn = yarn.name.toLowerCase();
        isBeigeOrStandard = lowerYarn.includes('beige') || lowerYarn.includes('standard') || lowerYarn.includes('cream');
        
        const rName = selectedRecipe.name.toLowerCase();
        const isClutch = rName.includes('sam') || rName.includes('clutch');
        
        // --- INSTANT COLOR SWAP HARDCODES ---
        if (isClutch && (lowerYarn.includes('red') || lowerYarn.includes('burgundy'))) {
           return getBagPhotoUrl('sam-no-handle-red') || 'https://i.imgur.com/8oi1Q75.jpg';
        }
        if (isClutch && (lowerYarn.includes('blue') || lowerYarn.includes('green') || lowerYarn.includes('teal'))) {
           return getBagPhotoUrl('sam-handle-bluegreen') || 'https://i.imgur.com/Sj6lzS1.jpg';
        }
        if (rName.includes('chelsea') && (lowerYarn.includes('cheetah') || lowerYarn.includes('leopard'))) {
           return getBagPhotoUrl('chelsea-leopard') || 'https://i.imgur.com/ud05u6m.jpg';
        }

        colorwayPhoto = getBagColorwayPhoto(selectedRecipe, yarn.name, materials) || '';
      }
    }

    // Clutch specific photos when selecting features
    if (isClutchFamily) {
      if (colorwayPhoto && !isBeigeOrStandard) {
        return colorwayPhoto;
      }
    
      if (clutchHandleStyle === 'no-handle') {
        if (clutchSequins && clutchFringe) {
          return getBagPhotoUrl('sam-no-handle-seq-fringe-beige') || getBagPhotoUrl('sam-no-handle-seq-beige') || CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
        }
        if (clutchSequins) {
          return getBagPhotoUrl('sam-no-handle-seq-beige') || CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
        }
        if (clutchFringe) {
          return getBagPhotoUrl('sam-no-handle-fringe-beige') || CLUTCH_PHOTO_FRINGE;
        }
        return getBagPhotoUrl('sam-no-handle-beige') || CLUTCH_PHOTO_NO_HANDLE;
      } else {
        // Top Handle
        if (clutchSequins && clutchFringe) {
          return getBagPhotoUrl('sam-handle-seq-fringe-beige') || getBagPhotoUrl('sam-handle-seq-beige') || CLUTCH_PHOTO_SEQUINS;
        }
        if (clutchSequins) {
          return getBagPhotoUrl('sam-handle-seq-beige') || CLUTCH_PHOTO_SEQUINS;
        }
        if (clutchFringe) {
          return getBagPhotoUrl('sam-handle-fringe-beige') || CLUTCH_PHOTO_FRINGE;
        }
        return getBagPhotoUrl('sam-handle-beige') || CLUTCH_PHOTO_HANDLE;
      }
    }

    const recipeNameLower = selectedRecipe.name.toLowerCase();
    if (recipeNameLower.includes('chelsea')) {
      if (colorwayPhoto && !isBeigeOrStandard) {
        return colorwayPhoto;
      }
      if (recipeNameLower.includes('mini')) {
        return getBagPhotoUrl('chelsea-mini-beige') || CHELSEA_MINI_PHOTO_BEIGE;
      }
      if (recipeNameLower.includes('double')) {
        return getBagPhotoUrl('chelsea-double-beige') || CHELSEA_DOUBLE_PHOTO_BEIGE; // NOTE: NEED TO IMPORT THIS IF MISSING
      }
      return getBagPhotoUrl('chelsea-beige') || CHELSEA_PHOTO_BEIGE;
    }

    if (colorwayPhoto) return colorwayPhoto;

    return selectedRecipe.imageUrl || '';`;

content = content.substring(0, startIndex) + injected + content.substring(endIndex);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);
console.log('Force patched customer order portal');

const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const target = `  // Compute Active Display Photo
  const activeDisplayPhoto = useMemo(() => {
    if (!selectedRecipe) return '';

    // Clutch specific photos when selecting features
    if (isClutchFamily) {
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
      if (recipeNameLower.includes('mini')) {
        return getBagPhotoUrl('chelsea-mini-beige') || CHELSEA_MINI_PHOTO_BEIGE;
      }
      return getBagPhotoUrl('chelsea-beige') || CHELSEA_PHOTO_BEIGE;
    }

    if (colorMode === 'preset' && selectedYarnId) {
      const yarn = availableYarns.find(y => y.id === selectedYarnId);
      if (yarn) {
        const photo = getBagColorwayPhoto(selectedRecipe, yarn.name, materials);
        if (photo) return photo;
      }
    }

    return selectedRecipe.imageUrl || '';
  }, [selectedRecipe, isClutchFamily, clutchSequins, clutchFringe, clutchHandleStyle, colorMode, selectedYarnId, availableYarns, materials]);`;

const injected = `  // Compute Active Display Photo
  const activeDisplayPhoto = useMemo(() => {
    if (!selectedRecipe) return '';
    
    // 1. Try to find a colorway-specific photo FIRST
    let colorwayPhoto = '';
    let isBeigeOrStandard = false;
    
    if (colorMode === 'preset' && selectedYarnId) {
      const yarn = availableYarns.find(y => y.id === selectedYarnId);
      if (yarn) {
        const lowerYarn = yarn.name.toLowerCase();
        isBeigeOrStandard = lowerYarn.includes('beige') || lowerYarn.includes('standard') || lowerYarn.includes('cream');
        
        colorwayPhoto = getBagColorwayPhoto(selectedRecipe, yarn.name, materials) || '';
      }
    }

    // 2. If it's a clutch, and the user chose Beige (or we have no specific color photo), use the combinatorics
    if (isClutchFamily) {
      // If we found a color photo, and it's NOT beige, show the specific color photo (since we only have 1 photo per color)
      if (colorwayPhoto && !isBeigeOrStandard && colorwayPhoto !== CLUTCH_PHOTO_HANDLE && colorwayPhoto !== CLUTCH_PHOTO_NO_HANDLE) {
        return colorwayPhoto;
      }
      
      // Otherwise, use the beige combinatorics
      if (clutchHandleStyle === 'no-handle') {
        if (clutchSequins && clutchFringe) {
          return getBagPhotoUrl('sam-no-handle-seq-fringe-beige') || getBagPhotoUrl('sam-no-handle-seq-beige') || CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
        }
        if (clutchSequins) {
          return getBagPhotoUrl('sam-no-handle-seq-beige') || CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
        }
        if (clutchFringe) {
          return getBagPhotoUrl('sam-no-handle-fringe-beige') || CLUTCH_PHOTO_NO_HANDLE_FRINGE_BEIGE || CLUTCH_PHOTO_FRINGE;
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
          return getBagPhotoUrl('sam-handle-fringe-beige') || CLUTCH_PHOTO_HANDLE_FRINGE_BEIGE || CLUTCH_PHOTO_FRINGE;
        }
        return getBagPhotoUrl('sam-handle-beige') || CLUTCH_PHOTO_HANDLE;
      }
    }

    const recipeNameLower = selectedRecipe.name.toLowerCase();
    if (recipeNameLower.includes('chelsea')) {
      if (colorwayPhoto && !isBeigeOrStandard && colorwayPhoto !== CHELSEA_PHOTO_BEIGE) {
        return colorwayPhoto;
      }
      if (recipeNameLower.includes('mini')) {
        return getBagPhotoUrl('chelsea-mini-beige') || CHELSEA_MINI_PHOTO_BEIGE;
      }
      if (recipeNameLower.includes('double')) {
        return getBagPhotoUrl('chelsea-double-beige') || CHELSEA_DOUBLE_PHOTO_BEIGE;
      }
      return getBagPhotoUrl('chelsea-beige') || CHELSEA_PHOTO_BEIGE;
    }

    if (colorwayPhoto) return colorwayPhoto;

    return selectedRecipe.imageUrl || '';
  }, [selectedRecipe, isClutchFamily, clutchSequins, clutchFringe, clutchHandleStyle, colorMode, selectedYarnId, availableYarns, materials]);`;

content = content.replace(target, injected);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);
console.log('patched active display photo');

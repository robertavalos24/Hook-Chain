const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const target = `  // Compute Active Display Photo
  const activeDisplayPhoto = useMemo(() => {
    if (!selectedRecipe) return '';

    // If the recipe has an authentic photo or Imgur link, ALWAYS prioritize and use it
    if (selectedRecipe.imageUrl && selectedRecipe.imageUrl.trim() !== '') {
      const clean = cleanImageUrl(selectedRecipe.imageUrl);
      if (clean) return clean;
    }

    // Clutch specific photos when selecting features if recipe has no custom photo
    if (isClutchFamily) {
      // 1. First try to find an exact matching recipe variant among the activeRecipes
      const wantNoHandle = clutchHandleStyle === 'no-handle';
      const clutchVariant = activeRecipes.find(r => {
        const lower = r.name.toLowerCase();
        if (!lower.includes('clutch') && !lower.includes('sam')) return false;
        
        const nameHasNoHandle = lower.includes('no handle') || lower.includes('pouch');
        const nameHasSequins = lower.includes('sequin');
        const nameHasFringe = lower.includes('fringe');
        
        if (nameHasNoHandle !== wantNoHandle) return false;
        if (nameHasSequins !== clutchSequins) return false;
        if (nameHasFringe !== clutchFringe) return false;
        
        return true;
      });

      if (clutchVariant && clutchVariant.imageUrl && clutchVariant.imageUrl.trim() !== '') {
        const cleanVariantImg = cleanImageUrl(clutchVariant.imageUrl);
        if (cleanVariantImg) return cleanVariantImg;
      }

      // 2. Fall back to the default hardcoded constants
      if (clutchHandleStyle === 'no-handle') {
        if (clutchSequins && clutchFringe) return CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
        if (clutchSequins) return CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
        if (clutchFringe) return CLUTCH_PHOTO_FRINGE;
        return CLUTCH_PHOTO_NO_HANDLE;
      } else {
        if (clutchSequins && clutchFringe) return CLUTCH_PHOTO_SEQUINS;
        if (clutchSequins) return CLUTCH_PHOTO_SEQUINS;
        if (clutchFringe) return CLUTCH_PHOTO_FRINGE;
        return CLUTCH_PHOTO_HANDLE;
      }
    }

    const recipeNameLower = selectedRecipe.name.toLowerCase();
    if (recipeNameLower.includes('chelsea')) {
      if (recipeNameLower.includes('mini')) return CHELSEA_MINI_PHOTO_BEIGE;
      if (recipeNameLower.includes('double')) return CHELSEA_DOUBLE_PHOTO_BEIGE;
      return CHELSEA_PHOTO_BEIGE;
    }

    return cleanImageUrl(selectedRecipe.imageUrl) || '';
  }, [selectedRecipe, isClutchFamily, clutchSequins, clutchFringe, clutchHandleStyle]);`;

const replacement = `  // Compute Active Display Photo
  const activeDisplayPhoto = useMemo(() => {
    if (!selectedRecipe) return '';

    if (isClutchFamily) {
      // 1. First try to find an exact matching recipe variant among the activeRecipes
      const wantNoHandle = clutchHandleStyle === 'no-handle';
      const clutchVariant = activeRecipes.find(r => {
        const lower = r.name.toLowerCase();
        if (!lower.includes('clutch') && !lower.includes('sam')) return false;
        
        const nameHasNoHandle = lower.includes('no handle') || lower.includes('pouch');
        const nameHasSequins = lower.includes('sequin');
        const nameHasFringe = lower.includes('fringe');
        
        if (nameHasNoHandle !== wantNoHandle) return false;
        if (nameHasSequins !== clutchSequins) return false;
        if (nameHasFringe !== clutchFringe) return false;
        
        return true;
      });

      if (clutchVariant && clutchVariant.imageUrl && clutchVariant.imageUrl.trim() !== '') {
        const cleanVariantImg = cleanImageUrl(clutchVariant.imageUrl);
        if (cleanVariantImg) return cleanVariantImg;
      }
      
      // If we couldn't find a variant with an image, check if the base recipe has an image
      if (selectedRecipe.imageUrl && selectedRecipe.imageUrl.trim() !== '') {
        const clean = cleanImageUrl(selectedRecipe.imageUrl);
        if (clean) return clean;
      }

      // 2. Fall back to the default hardcoded constants
      if (clutchHandleStyle === 'no-handle') {
        if (clutchSequins && clutchFringe) return CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
        if (clutchSequins) return CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
        if (clutchFringe) return CLUTCH_PHOTO_FRINGE;
        return CLUTCH_PHOTO_NO_HANDLE;
      } else {
        if (clutchSequins && clutchFringe) return CLUTCH_PHOTO_SEQUINS;
        if (clutchSequins) return CLUTCH_PHOTO_SEQUINS;
        if (clutchFringe) return CLUTCH_PHOTO_FRINGE;
        return CLUTCH_PHOTO_HANDLE;
      }
    }

    // If the recipe has an authentic photo or Imgur link, ALWAYS prioritize and use it
    if (selectedRecipe.imageUrl && selectedRecipe.imageUrl.trim() !== '') {
      const clean = cleanImageUrl(selectedRecipe.imageUrl);
      if (clean) return clean;
    }

    const recipeNameLower = selectedRecipe.name.toLowerCase();
    if (recipeNameLower.includes('chelsea')) {
      if (recipeNameLower.includes('mini')) return CHELSEA_MINI_PHOTO_BEIGE;
      if (recipeNameLower.includes('double')) return CHELSEA_DOUBLE_PHOTO_BEIGE;
      return CHELSEA_PHOTO_BEIGE;
    }

    return cleanImageUrl(selectedRecipe.imageUrl) || '';
  }, [selectedRecipe, activeRecipes, isClutchFamily, clutchSequins, clutchFringe, clutchHandleStyle]);`;

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code, 'utf8');
    console.log("Success fully patching activeDisplayPhoto");
} else {
    console.log("Target not found for activeDisplayPhoto FULL patch");
}

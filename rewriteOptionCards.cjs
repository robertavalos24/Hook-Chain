const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const helperStr = `  const getClutchVariantPhoto = (wantNoHandle, wantSequins, wantFringe) => {
    const clutchVariant = activeRecipes.find(r => {
      const lower = r.name.toLowerCase();
      if (!lower.includes('clutch') && !lower.includes('sam')) return false;
      
      const nameHasNoHandle = lower.includes('no handle') || lower.includes('pouch');
      const nameHasSequins = lower.includes('sequin');
      const nameHasFringe = lower.includes('fringe');
      
      if (nameHasNoHandle !== wantNoHandle) return false;
      if (nameHasSequins !== wantSequins) return false;
      if (nameHasFringe !== wantFringe) return false;
      
      return true;
    });

    if (clutchVariant && clutchVariant.imageUrl && clutchVariant.imageUrl.trim() !== '') {
      const cleanVariantImg = cleanImageUrl(clutchVariant.imageUrl);
      if (cleanVariantImg) return cleanVariantImg;
    }
    
    // Fall back to the default hardcoded constants
    if (wantNoHandle) {
      if (wantSequins && wantFringe) return CLUTCH_PHOTO_NO_HANDLE_SEQUINS; // Assuming no fringe combo image in constants
      if (wantSequins) return CLUTCH_PHOTO_NO_HANDLE_SEQUINS;
      if (wantFringe) return CLUTCH_PHOTO_FRINGE; // Needs no handle fringe?
      return CLUTCH_PHOTO_NO_HANDLE;
    } else {
      if (wantSequins && wantFringe) return CLUTCH_PHOTO_SEQUINS;
      if (wantSequins) return CLUTCH_PHOTO_SEQUINS;
      if (wantFringe) return CLUTCH_PHOTO_FRINGE;
      return CLUTCH_PHOTO_HANDLE;
    }
  };`;

// We'll inject this helper inside the component.
const injectTarget = `const isClutchFamily = useMemo(() => {`;
if(code.includes(injectTarget) && !code.includes('getClutchVariantPhoto')) {
    code = code.replace(injectTarget, helperStr + '\n\n  ' + injectTarget);
    fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code, 'utf8');
    console.log("Success adding helper");
} else {
    console.log("Failed adding helper");
}

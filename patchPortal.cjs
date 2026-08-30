const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const target = `    // Clutch specific photos when selecting features if recipe has no custom photo
    if (isClutchFamily) {
      if (clutchHandleStyle === 'no-handle') {`;

const replacement = `    // Clutch specific photos when selecting features if recipe has no custom photo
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
      if (clutchHandleStyle === 'no-handle') {`;

if (code.includes(target)) {
    code = code.replace(target, replacement);
    fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code, 'utf8');
    console.log("Success patching activeDisplayPhoto");
} else {
    console.log("Target not found for activeDisplayPhoto");
}

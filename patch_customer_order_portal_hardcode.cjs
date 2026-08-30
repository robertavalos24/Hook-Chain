const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const target = `    if (colorMode === 'preset' && selectedYarnId) {
      const yarn = availableYarns.find(y => y.id === selectedYarnId);
      if (yarn) {
        const lowerYarn = yarn.name.toLowerCase();
        isBeigeOrStandard = lowerYarn.includes('beige') || lowerYarn.includes('standard') || lowerYarn.includes('cream');
        
        colorwayPhoto = getBagColorwayPhoto(selectedRecipe, yarn.name, materials) || '';
      }
    }`;

const injected = `    if (colorMode === 'preset' && selectedYarnId) {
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
    }`;

content = content.replace(target, injected);
fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);
console.log('Patched customer order portal with direct hardcodes');

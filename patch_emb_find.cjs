const fs = require('fs');
let code = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

// Replace in both getEmbellishmentCost and getEmbellishmentCostUI

const replaceHelper = (funcName) => {
  const regex = new RegExp(`const ${funcName} = \\(keyword, fallback\\) => \\{[\\s\\S]*?return fallback;\\s*\\};`);
  const replacement = `const ${funcName} = (keyword, fallback) => {
    if (!materials || !Array.isArray(materials)) return fallback;
    // Exclude Ready-Made Items so we don't accidentally grab a finished bag named "Clutch with Fringe"
    const mat = materials.find(m => 
      m.name && 
      m.name.toLowerCase().includes(keyword.toLowerCase()) && 
      m.category !== "Ready-Made Items" &&
      m.retailType !== "ready-made"
    );
    if (mat) {
      return Number(mat.cost || mat.unitCost || 0) + Number(mat.retailSurcharge || mat.premiumSurcharge || mat.priceDelta || 0);
    }
    return fallback;
  };`;
  if (code.match(regex)) {
    code = code.replace(regex, replacement);
  }
};

replaceHelper('getEmbellishmentCost');
replaceHelper('getEmbellishmentCostUI');

fs.writeFileSync('src/CommissionBuilderModal.tsx', code);
console.log("Patched embellishment find logic to exclude Ready-Made items.");

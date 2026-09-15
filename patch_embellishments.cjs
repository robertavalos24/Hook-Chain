const fs = require('fs');
let code = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

const regex = /let embellishmentDelta = 0;\s*if \(selectedBase === "clutch"\) \{\s*if \(clutchFringe\) embellishmentDelta \+= 29;\s*if \(clutchSequins\) embellishmentDelta \+= 20;\s*\}\s*if \(accessoryRedSparkle\) \{\s*embellishmentDelta \+= 10;\s*\}/;

if (code.match(regex)) {
  const replacement = `let embellishmentDelta = 0;
    
    // Helper to calculate dynamic material cost
    const getEmbellishmentCost = (keyword, fallback) => {
      if (!materials || !Array.isArray(materials)) return fallback;
      const mat = materials.find(m => m.name && m.name.toLowerCase().includes(keyword.toLowerCase()));
      if (mat) {
        return Number(mat.cost || mat.unitCost || 0) + Number(mat.retailSurcharge || mat.premiumSurcharge || mat.priceDelta || 0);
      }
      return fallback;
    };

    if (selectedBase === "clutch") {
      if (clutchFringe) embellishmentDelta += getEmbellishmentCost("fringe", 40);
      if (clutchSequins) embellishmentDelta += getEmbellishmentCost("sequins", 20);
    }
    if (accessoryRedSparkle) {
      embellishmentDelta += getEmbellishmentCost("red sparkle", 10);
    }`;

  code = code.replace(regex, replacement);
  fs.writeFileSync('src/CommissionBuilderModal.tsx', code);
  console.log("Patched embellishment calculation.");
} else {
  console.log("Could not find the embellishment delta block.");
}

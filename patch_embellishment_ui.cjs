const fs = require('fs');
let code = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

const helperStr = `  // Helper to calculate dynamic material cost for UI display
  const getEmbellishmentCost = (keyword, fallback) => {
    if (!materials || !Array.isArray(materials)) return fallback;
    const mat = materials.find(m => m.name && m.name.toLowerCase().includes(keyword.toLowerCase()));
    if (mat) {
      return Number(mat.cost || mat.unitCost || 0) + Number(mat.retailSurcharge || mat.premiumSurcharge || mat.priceDelta || 0);
    }
    return fallback;
  };`;

// Insert the helper at the top level of the component if we need it in the render, 
// but wait, `pricing` useMemo already has its own helper. Let's just create one for the component render body.

if (!code.includes('const getEmbellishmentCostUI =')) {
  code = code.replace(
    'const [priceChanged, setPriceChanged] = useState<boolean>(false);',
    `const [priceChanged, setPriceChanged] = useState<boolean>(false);
  const getEmbellishmentCostUI = (keyword, fallback) => {
    if (!materials || !Array.isArray(materials)) return fallback;
    const mat = materials.find(m => m.name && m.name.toLowerCase().includes(keyword.toLowerCase()));
    if (mat) return Number(mat.cost || mat.unitCost || 0) + Number(mat.retailSurcharge || mat.premiumSurcharge || mat.priceDelta || 0);
    return fallback;
  };`
  );
}

// Replace +$29 in fringe UI
code = code.replace(
  /<span className="text-amber-800 font-bold text-xs bg-amber-100 px-2 py-1 rounded-md">\+\$29<\/span>/g,
  '{/* Dynamic Fringe Price */}\n                                <span className="text-amber-800 font-bold text-xs bg-amber-100 px-2 py-1 rounded-md">+${getEmbellishmentCostUI("fringe", 40)}</span>'
);

// Replace +$20 in sequins UI
code = code.replace(
  /<span className="text-amber-800 font-bold text-xs bg-amber-100 px-2 py-1 rounded-md">\+\$20<\/span>/g,
  '{/* Dynamic Sequins Price */}\n                                <span className="text-amber-800 font-bold text-xs bg-amber-100 px-2 py-1 rounded-md">+${getEmbellishmentCostUI("sequins", 20)}</span>'
);

fs.writeFileSync('src/CommissionBuilderModal.tsx', code);
console.log("Patched UI for embellishments.");

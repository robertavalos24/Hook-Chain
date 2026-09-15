const fs = require('fs');
let code = fs.readFileSync('src/CommissionBuilderModal.tsx', 'utf8');

// Find the pricing delta block
const regex = /let embellishmentDelta = 0;\s*if \(selectedBase === "clutch"\) \{\s*if \(clutchFringe\) embellishmentDelta \+= 15;\s*if \(clutchSequins\) embellishmentDelta \+= 20;\s*\}/;

if (code.match(regex)) {
  const replacement = `let embellishmentDelta = 0;
    if (selectedBase === "clutch") {
      if (clutchFringe) embellishmentDelta += 29;
      if (clutchSequins) embellishmentDelta += 20;
    }`;
  code = code.replace(regex, replacement);
  
  // also fix UI
  code = code.replace(/<span className="text-amber-800 font-bold text-xs bg-amber-100 px-2 py-1 rounded-md">\+\$15<\/span>/, '<span className="text-amber-800 font-bold text-xs bg-amber-100 px-2 py-1 rounded-md">+$29</span>');
  
  fs.writeFileSync('src/CommissionBuilderModal.tsx', code);
  console.log("Fringe price patched to 29 in CommissionBuilderModal.");
} else {
  console.log("Regex not found.");
}

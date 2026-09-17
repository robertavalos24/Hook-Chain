const fs = require('fs');
let code = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

code = code.replace(
  '<label className="block text-xs font-bold text-stone-700 mb-1">Base Retail Price ($)</label>',
  '<label className="block text-xs font-bold text-stone-700 mb-1">{editCategory === "Handle" || editCategory === "Accessories" ? "Standalone Retail Price ($)" : "Base Retail Price ($)"}</label>'
);

code = code.replace(
  '<label className="block text-xs font-bold text-stone-700 mb-1">Retail Surcharge ($)</label>',
  '<label className="block text-xs font-bold text-stone-700 mb-1">{editCategory === "Handle" || editCategory === "Accessories" ? "Commission Add-on Surcharge ($)" : "Retail Surcharge ($)"}</label>'
);

fs.writeFileSync('src/RecipeBuilderMatrix.tsx', code);
console.log("Patched RecipeBuilderMatrix.tsx");

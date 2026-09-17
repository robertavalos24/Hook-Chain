const fs = require('fs');
let code = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

// Fix handleEditRecipe primaryMat and nonYarnMats
code = code.replace(
  'const primaryMat = recipe.materials?.find(m => m.materialId.includes("yarn") || m.notes?.toLowerCase().includes("cord"));',
  'const primaryMat = recipe.materials?.find(m => m.materialId.includes("yarn") || m.notes?.toLowerCase().includes("cord") || m.notes?.toLowerCase().includes("skein") || materialsMap.get(m.materialId)?.category === "Yarn");'
);

code = code.replace(
  'const nonYarnMats = (recipe.materials || []).filter(\n        (m) => !m.materialId.includes("yarn") && !m.notes?.toLowerCase().includes("cord")\n      )',
  'const nonYarnMats = (recipe.materials || []).filter(\n        (m) => !(m.materialId.includes("yarn") || m.notes?.toLowerCase().includes("cord") || m.notes?.toLowerCase().includes("skein") || materialsMap.get(m.materialId)?.category === "Yarn")\n      )'
);

// Fix pricing matrix
code = code.replace(
  'const unitCost = matObj\n          ? (typeof matObj.cost === "number" ? matObj.cost : parseFloat(String(matObj.cost || matObj.unitPrice || 0)) || 0)\n          : (m.materialId.includes("yarn") ? 7.50 : 3.50);',
  'const unitCost = matObj\n          ? (typeof matObj.cost === "number" ? matObj.cost : parseFloat(String(matObj.cost || matObj.unitCost || matObj.unitPrice || 0)) || 0)\n          : (m.materialId.includes("yarn") || m.notes?.toLowerCase().includes("skein") ? 7.50 : 3.50);'
);

code = code.replace(
  'if (m.materialId.includes("yarn") || m.notes?.toLowerCase().includes("cord") || m.notes?.toLowerCase().includes("skein")) {',
  'if (m.materialId.includes("yarn") || m.notes?.toLowerCase().includes("cord") || m.notes?.toLowerCase().includes("skein") || matObj?.category === "Yarn") {'
);

// Fix UI unitCost for display in hardware list
code = code.replace(
  'const unitCost = matObj\n                        ? (typeof matObj.cost === "number" ? matObj.cost : parseFloat(String(matObj.cost || matObj.unitPrice || 0)) || 0)\n                        : 3.50;',
  'const unitCost = matObj\n                        ? (typeof matObj.cost === "number" ? matObj.cost : parseFloat(String(matObj.cost || matObj.unitCost || matObj.unitPrice || 0)) || 0)\n                        : 3.50;'
);

fs.writeFileSync('src/RecipeBuilderMatrix.tsx', code);
console.log("Patched RecipeBuilderMatrix.tsx");

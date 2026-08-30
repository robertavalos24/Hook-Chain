const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const targetStr = `  const handleEdit = (recipe: Recipe) => {`;

const replacement = `  const handleDuplicate = (recipe: Recipe) => {
    setEditingId(null);
    setName(recipe.name + ' (Copy)');
    setImageUrl(recipe.imageUrl || '');
    setRecipeMaterials([...recipe.materials]);
    setRetailPrice(recipe.retailPrice !== undefined && recipe.retailPrice !== null ? String(recipe.retailPrice) : '0');
    setNotes(recipe.notes || '');
    setIsHidden(Boolean(recipe.isHidden));
    setIsLocked(false);
    setIsAdding(true);
    setShowAdvancedPricing(false);
  };

  const handleEdit = (recipe: Recipe) => {`;

if(code.includes(targetStr)) {
  code = code.replace(targetStr, replacement);
  fs.writeFileSync('src/components/Recipes.tsx', code);
  console.log("Patched handleDuplicate logic.");
} else {
  console.log("Could not find target string.");
}

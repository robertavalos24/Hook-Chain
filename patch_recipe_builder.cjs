const fs = require('fs');
let code = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

// Add editSurcharge state
code = code.replace(
  'const [editRetail, setEditRetail] = useState<number>(95);',
  'const [editRetail, setEditRetail] = useState<number>(95);\n  const [editSurcharge, setEditSurcharge] = useState<number>(0);'
);

// Also need to set editSurcharge when editing a recipe
code = code.replace(
  'setEditRetail(recipe.retailPrice || 0);',
  'setEditRetail(recipe.retailPrice || 0);\n    setEditSurcharge(recipe.surcharge || 0);'
);

fs.writeFileSync('src/RecipeBuilderMatrix.tsx', code);
console.log("Patched editSurcharge in RecipeBuilderMatrix");

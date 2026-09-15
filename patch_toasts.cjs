const fs = require('fs');
let code = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

code = code.replace(
  /\} catch \(e\) \{\n      console\.error\(e\);\n    \}/g,
  `} catch (e) {\n      console.error(e);\n      showToast("Storage quota exceeded! Please clear cache.");\n    }`
);

fs.writeFileSync('src/RecipeBuilderMatrix.tsx', code);
console.log("Patched toasts");

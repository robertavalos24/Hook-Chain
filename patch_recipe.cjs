const fs = require('fs');
let code = fs.readFileSync('src/RecipeBuilderMatrix.tsx', 'utf8');

code = code.replace('title="Create a new base bag silhouette recipe"', 'title="Create a new master recipe"');
code = code.replace('<span>New Base Bag Recipe</span>', '<span>New Master Recipe</span>');
code = code.replace('Create New Master Bag Recipe:', 'Create New Master Recipe:');
code = code.replace('// Create a brand new Master Bag Silhouette Recipe', '// Create a brand new Master Recipe');
code = code.replace('name: "New Bag Silhouette"', 'name: "New Master Recipe"');
code = code.replace('Configure the master silhouette, baseline skein consumption, and photos for each variation.', 'Configure the master design, baseline skein consumption, and photos.');

fs.writeFileSync('src/RecipeBuilderMatrix.tsx', code);
console.log("Patched RecipeBuilderMatrix.tsx");

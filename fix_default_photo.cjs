const fs = require('fs');
let content = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

content = content.replace(
  "const cover = recipe.imageUrl || stdMap['Beige'];",
  "const cover = recipe.imageUrl || 'https://i.imgur.com/ipCqIro.jpg';"
);

content = content.replace(
  "setImageUrl(stdMap['Beige'] || '');",
  "setImageUrl('https://i.imgur.com/ipCqIro.jpg');"
);

fs.writeFileSync('src/components/Recipes.tsx', content);
console.log('Fixed default recipe photo');

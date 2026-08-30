const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

content = content.replace(
  "return selectedRecipe.imageUrl || '';",
  "return selectedRecipe.imageUrl || 'https://i.imgur.com/ipCqIro.jpg';"
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);
console.log('Fixed portal default photo');

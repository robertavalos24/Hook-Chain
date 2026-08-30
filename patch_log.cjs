const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const target = `colorwayPhoto = getBagColorwayPhoto(selectedRecipe, yarn.name, materials) || '';
      }`;
      
const injected = `colorwayPhoto = getBagColorwayPhoto(selectedRecipe, yarn.name, materials) || '';
        console.log("CustomerOrderPortal calculated colorwayPhoto:", colorwayPhoto, "for yarn:", yarn.name);
      }`;

content = content.replace(target, injected);
fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);

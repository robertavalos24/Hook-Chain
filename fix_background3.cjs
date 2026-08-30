const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

code = code.replace(/bg-\[length:150px\]/g, "");
code = code.replace(/\$\{!yarn\.imageUrl && swatch\.isPattern \? 'bg-cover' : ''\}/g, "");
code = code.replace(/\$\{colorMode === 'preset' && activeColorSwatch\.isPattern \? 'bg-cover' : ''\}/g, "");

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Cleaned up tailwind classes.");

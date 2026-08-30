const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

code = code.replace(/backgroundColor: activeColorSwatch\.bg/g, "background: activeColorSwatch.bg");

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Patched background property.");

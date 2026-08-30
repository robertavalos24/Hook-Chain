const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Replace mix-blend-multiply with mix-blend-overlay for patterns
code = code.replace(/mix-blend-multiply opacity-70 pointer-events-none transition-colors duration-500 bg-repeat/g, 'mix-blend-overlay opacity-90 pointer-events-none transition-colors duration-500 bg-repeat');

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Patched blend mode.");

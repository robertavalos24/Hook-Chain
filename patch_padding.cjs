const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

// Increase main padding
code = code.replace(/max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6/g, 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-10');

// Flatten shadows on main elements
code = code.replace(/shadow-lg/g, 'shadow-md');
code = code.replace(/shadow-xl/g, 'shadow-md');

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);
console.log("Patched padding");

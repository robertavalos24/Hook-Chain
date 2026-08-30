const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');
code = code.replace(/mix-blend-overlay opacity-90/g, 'mix-blend-multiply opacity-70');
fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);

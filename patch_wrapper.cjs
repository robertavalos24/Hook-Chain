const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

code += `\nwindow.__MarketsWrapper = MarketsRegisterManager;\n`;

fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
console.log("Patched window.__MarketsWrapper");

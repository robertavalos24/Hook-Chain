const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

const target = `const readyMade = stored.filter(m => m.retailType === "ready-made" || m.category === "Ready-Made Items" || m.category === "Ready-Made");`;
const replacement = `const readyMade = stored.filter(m => m.retailType === "ready-made" || m.retailType === "bag" || m.category === "Ready-Made Items" || m.category === "Ready-Made" || m.category === "Ready-Made Bags");`;

code = code.split(target).join(replacement);
fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
console.log("Patched MarketsRegisterManager.tsx");

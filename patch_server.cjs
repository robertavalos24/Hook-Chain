const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const target = `const bags = materials.filter(m => m.retailType === "ready-made" || m.category === "Ready-Made Items" || m.category === "Ready-Made");`;
const replacement = `const bags = materials.filter(m => m.retailType === "ready-made" || m.retailType === "bag" || m.category === "Ready-Made Items" || m.category === "Ready-Made" || m.category === "Ready-Made Bags");`;

code = code.split(target).join(replacement);
fs.writeFileSync('server.ts', code);
console.log("Patched server.ts");

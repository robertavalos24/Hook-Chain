const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

const regex = /retailPrice:\s*b\.retailPrice\s*\|\|\s*0,/g;
const replacement = `retailPrice: typeof b.retailPrice === 'number' ? b.retailPrice : (parseFloat(String(b.retailPrice).replace(/[^0-9.]/g, '')) || 0),`;

code = code.replace(regex, replacement);
fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
console.log("Patched prices in MarketsRegisterManager");

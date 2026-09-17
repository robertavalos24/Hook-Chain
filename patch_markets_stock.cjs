const fs = require('fs');
let code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');

const regexStock = /stock:\s*typeof\s*b\.stock\s*===\s*'number'\s*\?\s*b\.stock\s*:\s*parseInt\(b\.stock\)\s*\|\|\s*1/g;
const replacementStock = `stock: typeof b.stock === 'number' ? b.stock : (b.quantity !== undefined ? parseInt(b.quantity) : (!isNaN(parseInt(b.stock)) ? parseInt(b.stock) : 1))`;

code = code.replace(regexStock, replacementStock);
fs.writeFileSync('src/MarketsRegisterManager.tsx', code);
console.log("Patched stock parsing");

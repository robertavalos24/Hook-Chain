const fs = require('fs');
let code = fs.readFileSync('src/utils/imageUtils.ts', 'utf8');

const oldUrl = 'url("https://www.transparenttextures.com/patterns/leopard-pattern.png")';
const newUrl = 'url("data:image/svg+xml;base64,PHN2ZyB4bWwg... replaced manually below")';

const b64 = "data:image/svg+xml;base64,PHN2ZyB4bWwgZ..." // wait I'll just use string replace without reading from file in node

code = code.replace(oldUrl, 'url("' + fs.readFileSync('svg_out.txt', 'utf8') + '")');

fs.writeFileSync('src/utils/imageUtils.ts', code);
console.log("Patched hardcoded leopard print to valid SVG base64.");

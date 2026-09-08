const fs = require('fs');
let code = fs.readFileSync('J9_component.js', 'utf8');
const mapCalls = code.match(/\.map\([a-zA-Z0-9_]+\=\>(?:\{return\s+)?t\.jsxDEV\([^,]+,\{[^}]+\}/g);
console.log(mapCalls ? mapCalls.length : 0);
if(mapCalls) {
  mapCalls.forEach(call => console.log(call.slice(0, 100)));
}

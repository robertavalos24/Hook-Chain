const fs = require('fs');
const content = fs.readFileSync('dist/assets/index-Ck8Tcgcf.js', 'utf8');
const idx = content.indexOf('function Vs(');
if (idx !== -1) {
  console.log(content.substring(idx, idx + 500));
}

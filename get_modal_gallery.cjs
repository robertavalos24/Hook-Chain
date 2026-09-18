const fs = require('fs');
const content = fs.readFileSync('dist/assets/index-Ck8Tcgcf.js', 'utf8');
const search = 'Gallery';
const idx = content.indexOf('function b6(');
if (idx !== -1) {
  console.log(content.substring(idx, idx + 8000));
}

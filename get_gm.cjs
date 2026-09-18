const fs = require('fs');
const content = fs.readFileSync('dist/assets/index-Ck8Tcgcf.js', 'utf8');
const search = 'function GM(';
const idx = content.indexOf(search);
if (idx !== -1) {
  console.log(content.substring(idx, idx + 500));
}

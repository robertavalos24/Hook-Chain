const fs = require('fs');
const content = fs.readFileSync('dist/assets/index-Ck8Tcgcf.js', 'utf8');
const search = 'function oa(';
const idx = content.indexOf(search);
if (idx !== -1) {
  console.log(content.substring(idx - 200, idx + 1000));
}

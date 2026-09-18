const fs = require('fs');
const content = fs.readFileSync('dist/assets/index-Ck8Tcgcf.js', 'utf8');
const search = 'ReadyMadeBagModal.tsx';
const idx = content.indexOf(search);
if (idx !== -1) {
  const funcStart = content.lastIndexOf('function', idx);
  console.log(content.substring(funcStart, funcStart + 1000));
}

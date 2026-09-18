const fs = require('fs');
const content = fs.readFileSync('dist/assets/index-Ck8Tcgcf.js', 'utf8');
const search = 'function b6({isOpen:s,onClose:e,onSaveSuccess:r,editingMaterial:a})';
const idx = content.indexOf(search);
if (idx !== -1) {
  console.log(content.substring(idx, idx + 4000));
}

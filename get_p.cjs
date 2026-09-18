const fs = require('fs');
const content = fs.readFileSync('dist/assets/index-Ck8Tcgcf.js', 'utf8');
const search = 'updateMaterial:';
const idx = content.indexOf(search);
if (idx !== -1) {
  // we want the definition in the provider
  const defStart = content.lastIndexOf('updateMaterial=', idx > 1000 ? idx - 1000 : 0);
  if (defStart !== -1) console.log(content.substring(defStart, defStart + 1000));
}
const defStart2 = content.indexOf('updateMaterial=');
if (defStart2 !== -1) {
  console.log("Found definition:");
  console.log(content.substring(defStart2, defStart2 + 1000));
}

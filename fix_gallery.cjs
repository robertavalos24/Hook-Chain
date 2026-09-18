const fs = require('fs');
let code = fs.readFileSync('dist/assets/index-Ck8Tcgcf.js', 'utf8');

// Fix 1: Remove auto-overwrite of primary photo when saving gallery images
const gmSearch = 'dr[a]=JSON.stringify(r),r[0]&&ef(s,"",r[0]);try{';
const gmReplace = 'dr[a]=JSON.stringify(r);try{';
if (code.includes(gmSearch)) {
  code = code.replace(gmSearch, gmReplace);
  console.log("Fixed GM function");
} else {
  console.log("Could not find GM function");
}

// Fix 2: Load existing galleryImages in ReadyMadeBagModal
const loadSearch = 'const k=bO(a.id);L(k||[]);';
const loadReplace = 'const k=bO(a.id);L(k&&k.length>0?k:(a.galleryImages||[]));';
if (code.includes(loadSearch)) {
  code = code.replace(loadSearch, loadReplace);
  console.log("Fixed gallery images loading in b6");
} else {
  console.log("Could not find gallery images loading in b6");
}

fs.writeFileSync('dist/assets/index-Ck8Tcgcf.js', code);

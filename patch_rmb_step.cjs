const fs = require('fs');

let rmb = fs.readFileSync('src/ReadyMadeBuilderModal.tsx', 'utf8');
rmb = rmb.replace(
  /<input type="number" value=\{salePrice\} onChange=\{\(e\) => setSalePrice\(Number\(e\.target\.value\)\)\}/g,
  '<input type="number" step="any" value={salePrice} onChange={(e) => setSalePrice(e.target.value === "" ? "" : Number(e.target.value))}'
);
fs.writeFileSync('src/ReadyMadeBuilderModal.tsx', rmb);

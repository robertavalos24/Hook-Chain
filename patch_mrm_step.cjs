const fs = require('fs');

let mrm = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');
mrm = mrm.replace(
  /<input\s+type="number"\s+min="0"\s+max=\{cartSubtotal\}/g,
  '<input type="number" step="any" min="0" max={cartSubtotal}'
);
fs.writeFileSync('src/MarketsRegisterManager.tsx', mrm);

import fs from 'fs';
let content = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');
content = content.replace(
  'if ((tenderType === "CARD" || tenderType === "STRIPE") && navigator.onLine) {&& navigator.onLine) {',
  'if ((tenderType === "CARD" || tenderType === "STRIPE") && navigator.onLine) {'
);
fs.writeFileSync('src/MarketsRegisterManager.tsx', content);

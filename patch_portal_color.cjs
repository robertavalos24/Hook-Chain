const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf-8');

content = content.replace(/getYarnColorSwatch\(currentYarnColorSummary\)\.bg/g, '(selectedYarn?.colorHex || getYarnColorSwatch(currentYarnColorSummary).bg)');

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);

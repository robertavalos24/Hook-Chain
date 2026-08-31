const fs = require('fs');
let lines = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf-8').split('\n');
lines[686] = '    const finalPrice = (checkoutBag.retailSurcharge && checkoutBag.retailSurcharge > 0) ? checkoutBag.retailSurcharge : (checkoutBag.unitCost || 0);';
fs.writeFileSync('src/components/CustomerOrderPortal.tsx', lines.join('\n'));

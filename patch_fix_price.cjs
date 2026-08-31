const fs = require('fs');
let content = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf-8');

// The mangled text:
content = content.replace(/const finalPrice = \(\(checkoutBag\.retailSurcharge[^\)]+\)\);/g, 
  'const finalPrice = (checkoutBag.retailSurcharge && checkoutBag.retailSurcharge > 0) ? checkoutBag.retailSurcharge : (checkoutBag.unitCost || 0);');

content = content.replace(/\${.*? \+ shippingFee\)\.toFixed\(2\)}<\/span>/g,
  '${(((checkoutBag.retailSurcharge && checkoutBag.retailSurcharge > 0) ? checkoutBag.retailSurcharge : (checkoutBag.unitCost || 0)) + shippingFee).toFixed(2)}</span>');

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', content);

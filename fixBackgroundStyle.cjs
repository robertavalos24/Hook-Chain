const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

code = code.replace(
  /style={{ backgroundImage: activeColorSwatch\.bg, backgroundSize: '150px' }}/g,
  `style={{ background: activeColorSwatch.bg, backgroundSize: '150px' }}`
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code, 'utf8');
console.log("Fixed style attr");

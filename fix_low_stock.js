import fs from 'fs';
let code = fs.readFileSync('src/components/Dashboard.tsx', 'utf8');

code = code.replace(
  /return onOrder > 0 && m\.stock <= onOrder;/,
  'return onOrder > 0 && m.stock < onOrder;'
);

code = code.replace(
  /No materials are currently below their low stock threshold\./,
  'You have sufficient materials in stock for all active orders.'
);

fs.writeFileSync('src/components/Dashboard.tsx', code);

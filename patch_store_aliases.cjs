const fs = require('fs');
let code = fs.readFileSync('src/store.tsx', 'utf8');

code = code.replace(
  /if \(\(action === 'addOrder' \|\| action === 'updateOrder'\) && Array\.isArray\(payload\.actualMaterials\)\) \{/g,
  `if (action === 'addOrder' || action === 'updateOrder') {
        payload['Customer Contact'] = payload.customerContact || '';
        payload['Contact'] = payload.customerContact || '';
        if (Array.isArray(payload.actualMaterials)) {`
);

// We need to also close the bracket.
// Let's do it manually with sed or string replacement.

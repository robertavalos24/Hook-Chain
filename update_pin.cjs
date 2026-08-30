const fs = require('fs');
let code = fs.readFileSync('src/components/AdminAuthModal.tsx', 'utf8');

code = code.replace(/pinInput === '1234' \|\| /g, '');
code = code.replace(/pinInput === '1234' \|\|/g, '');
code = code.replace(/ \|\| pinInput === '1234'/g, '');

fs.writeFileSync('src/components/AdminAuthModal.tsx', code);

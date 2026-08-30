const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');

const target = /\}\)\(\)\}\n\s+\);\n\s+\}\)\(\)\}/g;
code = code.replace(target, '})()}');

fs.writeFileSync('src/components/Recipes.tsx', code);

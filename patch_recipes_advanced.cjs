const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');
const target = /\{\/\* Advanced Pricing Block \*\/\}[\s\S]*?\{\(\(\) => \{[\s\S]*?return \([\s\S]*?\}\)\(\)\}/;
code = code.replace(target, '');
fs.writeFileSync('src/components/Recipes.tsx', code);

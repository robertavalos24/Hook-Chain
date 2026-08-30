const fs = require('fs');
let code = fs.readFileSync('src/components/Recipes.tsx', 'utf8');
const target = /return \(\n\s+<div className="mb-6 rounded-xl border transition-all duration-200 bg-stone-50\/90 border-stone-200 overflow-hidden">[\s\S]*?\}\)\(\)\}/;
code = code.replace(target, `return null;
              })()}`);
fs.writeFileSync('src/components/Recipes.tsx', code);

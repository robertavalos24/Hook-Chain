const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

code = code.replace(
"                               : 'bg-stone-50 hover:bg-white text-stone-900 border-stone-200 focus:ring-stone-400'\n                          `}",
"                               : 'bg-stone-50 hover:bg-white text-stone-900 border-stone-200 focus:ring-stone-400'\n                          }`}"
);

fs.writeFileSync('src/components/Materials.tsx', code);

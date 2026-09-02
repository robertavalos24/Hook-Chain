const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf-8');

// 1. Families Grid (Step 1)
code = code.replace(
  '<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">\n              {families.map(family => (',
  '<div className="flex sm:grid sm:grid-cols-2 overflow-x-auto sm:overflow-x-visible snap-x snap-mandatory gap-4 pb-4 sm:pb-0 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">\n              {families.map(family => ('
);

code = code.replace(
  /className={\`relative p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between overflow-hidden \$\{/g,
  'className={`relative p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between overflow-hidden shrink-0 w-[85vw] sm:w-auto snap-center ${'
);

// 2. Recipes Grid (Step 2 - General)
code = code.replace(
  '<div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">\n                      {filteredRecipes.map(recipe => (',
  '<div className="flex sm:grid sm:grid-cols-2 overflow-x-auto sm:overflow-x-visible snap-x snap-mandatory gap-4 pb-4 sm:pb-0 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">\n                      {filteredRecipes.map(recipe => ('
);

// Note: there are multiple places where button has similar classes. 
// We can use a regex to inject shrink-0 w-[85vw] sm:w-auto snap-center.

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);

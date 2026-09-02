const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf-8');

// We want to transform the grid containers that list options to use a horizontal flex layout on mobile.
// For: className="grid grid-cols-1 sm:grid-cols-2 gap-4" or similar
code = code.replace(
  /<div className="grid grid-cols-1 sm:grid-cols-2 gap-(3\.5|4)">/g,
  '<div className="flex sm:grid sm:grid-cols-2 overflow-x-auto sm:overflow-x-visible snap-x snap-mandatory gap-$1 pb-4 sm:pb-0 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">'
);

// For yarn: className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1" -> we can keep grid-cols-2 on mobile or do horizontal scroll for yarn as well.
// Actually, yarn grid is already compact (cols-2). Maybe horizontal scroll is even better?
// Let's do a horizontal scroll for yarns:
code = code.replace(
  /<div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">/g,
  '<div className="flex sm:grid sm:grid-cols-4 overflow-x-auto sm:overflow-x-visible snap-x snap-mandatory gap-3 pt-1 pb-4 sm:pb-0 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">'
);

// Now update the button classes inside these to add `shrink-0 w-[85vw] sm:w-auto snap-center` or for yarn `w-[40vw] sm:w-auto`.
// 1. Families
code = code.replace(
  /className={\`relative p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between overflow-hidden \$\{/g,
  'className={`relative p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between overflow-hidden shrink-0 w-[85vw] sm:w-auto snap-center ${'
);
// 2. Recipes
code = code.replace(
  /className={\`p-3\.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between relative group \$\{/g,
  'className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between relative group shrink-0 w-[85vw] sm:w-auto snap-center ${'
);
// 3. Clutch Addons (Step 2 Variations for Clutch)
code = code.replace(
  /className={\`p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between \$\{/g,
  'className={`p-4 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between shrink-0 w-[85vw] sm:w-auto snap-center ${'
);
// 4. Yarn buttons
code = code.replace(
  /className={\`relative p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between group \$\{/g,
  'className={`relative p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between group shrink-0 w-[42vw] sm:w-auto snap-center ${'
);
code = code.replace(
  /className={\`relative p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between \$\{/g,
  'className={`relative p-3 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between shrink-0 w-[42vw] sm:w-auto snap-center ${'
);

// Reduce visualizer height on mobile:
code = code.replace(
  /className="relative w-full h-64 sm:h-72 lg:h-64/g,
  'className="relative w-full h-48 sm:h-72 lg:h-64'
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);

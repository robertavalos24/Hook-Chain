const fs = require('fs');
let code = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf-8');

// 1. Restore Grids
code = code.replace(
  /<div className="flex sm:grid sm:grid-cols-2 overflow-x-auto sm:overflow-x-visible snap-x snap-mandatory gap-(3\.5|4) pb-4 sm:pb-0 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">/g,
  '<div className="grid grid-cols-1 sm:grid-cols-2 gap-$1">'
);

code = code.replace(
  /<div className="flex sm:grid sm:grid-cols-4 overflow-x-auto sm:overflow-x-visible snap-x snap-mandatory gap-3 pt-1 pb-4 sm:pb-0 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">/g,
  '<div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">'
);

// 2. Remove flex constraints from buttons
code = code.replace(/shrink-0 w-\[85vw\] sm:w-auto snap-center /g, '');
code = code.replace(/shrink-0 w-\[42vw\] sm:w-auto snap-center /g, '');

// 3. Update Sticky Tab Banner
code = code.replace(
  'overflow-x-auto no-scrollbar shrink-0 shadow-sm sticky top-[72px] z-30',
  'overflow-x-auto no-scrollbar shrink-0 shadow-sm relative'
);

// 4. Hide InteractiveBagVisualizer on mobile unless activeStep === 4
const visualizerRegex = /({\/\* Interactive 3D & Color Preview Visualizer \*\/}\s*)(<InteractiveBagVisualizer[\s\S]*?onImageError={handleImageErrorFallback}\s*\/>)/g;
code = code.replace(
  visualizerRegex,
  `$1<div className={activeStep === 4 ? 'block' : 'hidden lg:block'}>\n                $2\n              </div>`
);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', code);

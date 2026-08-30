const fs = require('fs');

function patchFile(filepath) {
  let code = fs.readFileSync(filepath, 'utf8');

  // Replace oversized shadows with subtle ones or remove them
  code = code.replace(/shadow-2xl/g, 'shadow-md');
  code = code.replace(/shadow-xl/g, 'shadow-sm');
  
  // Refine corner radii (less bubbly, more structural)
  code = code.replace(/rounded-3xl/g, 'rounded-2xl');
  code = code.replace(/rounded-2xl/g, 'rounded-xl');
  
  // Refine Headings
  code = code.replace(/text-3xl font-serif font-bold/g, 'text-3xl font-serif tracking-tight');
  code = code.replace(/text-2xl font-serif font-bold/g, 'text-2xl font-serif tracking-tight');
  
  // Refine Buttons
  code = code.replace(/bg-stone-900 text-white font-bold/g, 'bg-stone-900 text-white font-semibold tracking-wide');
  code = code.replace(/bg-stone-900 hover:bg-stone-800 text-white font-bold/g, 'bg-stone-900 hover:bg-stone-800 text-white font-medium tracking-wide');
  code = code.replace(/bg-stone-100 text-stone-600/g, 'bg-stone-100 text-stone-500 border border-stone-200');
  
  // Refine Accents
  code = code.replace(/bg-purple-900 text-white/g, 'bg-purple-900 text-stone-50 tracking-wide');
  code = code.replace(/bg-emerald-600 hover:bg-emerald-500/g, 'bg-stone-900 hover:bg-stone-800'); // make purchase buttons sleek black
  code = code.replace(/bg-emerald-100 text-emerald-700/g, 'bg-emerald-50 text-emerald-800 border border-emerald-200/50');
  
  // Flatten main containers
  code = code.replace(/bg-white rounded-2xl shadow-sm border border-stone-200/g, 'bg-white rounded-xl shadow-sm border border-stone-200/60');
  code = code.replace(/bg-white rounded-xl shadow-sm border border-stone-200/g, 'bg-white rounded-lg shadow-sm border border-stone-200/60');
  
  fs.writeFileSync(filepath, code);
  console.log(`Patched ${filepath}`);
}

patchFile('src/components/CustomerOrderPortal.tsx');
patchFile('src/components/Sidebar.tsx');
patchFile('src/components/Dashboard.tsx');
patchFile('src/components/Orders.tsx');
patchFile('src/components/Recipes.tsx');

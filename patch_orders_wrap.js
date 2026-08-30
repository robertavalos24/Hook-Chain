import fs from 'fs';
let code = fs.readFileSync('src/components/Orders.tsx', 'utf8');

// Bag model name wrap
code = code.replace(/<span className="truncate max-w-\[140px\]">\{recipe\?\.name \|\| 'Custom Bag'\}<\/span>/, '<span className="leading-tight">{recipe?.name || \'Custom Bag\'}</span>');

// Date column wrap
code = code.replace(/<td className="px-3 py-3 whitespace-nowrap text-xs sm:text-sm text-stone-600 font-medium font-mono">/, '<td className="px-3 py-3 text-xs sm:text-sm text-stone-600 font-medium font-mono">');

// Retail value column wrap
code = code.replace(/<td className="px-3 py-3 whitespace-nowrap text-sm">/, '<td className="px-3 py-3 text-sm">');
code = code.replace(/<td className="px-3 py-3 whitespace-nowrap text-sm">/, '<td className="px-3 py-3 text-sm">'); // in case it appears twice

// Status wrap
code = code.replace(/<td className="px-3 py-3 whitespace-nowrap text-sm">/, '<td className="px-3 py-3 text-sm">');

// Actions wrap
code = code.replace(/<td className="px-3 py-3 whitespace-nowrap text-right text-sm font-medium">/, '<td className="px-3 py-3 text-right text-sm font-medium">');

// Change min-widths to be smaller or remove them
code = code.replace(/min-w-\[80px\]/g, 'min-w-[60px]');
code = code.replace(/min-w-\[120px\]/g, 'min-w-[90px]');
code = code.replace(/min-w-\[110px\]/g, 'min-w-[80px]');
code = code.replace(/min-w-\[100px\]/g, 'min-w-[80px]');
code = code.replace(/min-w-\[70px\]/g, 'min-w-[60px]');

// Allow whitespace wrapping in TH
code = code.replace(/whitespace-nowrap min-w-/g, 'min-w-');

fs.writeFileSync('src/components/Orders.tsx', code);

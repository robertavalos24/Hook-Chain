import fs from 'fs';

let code = fs.readFileSync('src/components/Orders.tsx', 'utf8');

// Update TH for actions to be sticky
code = code.replace(
  `<th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap min-w-[120px]">
                  Actions
                </th>`,
  `<th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap min-w-[120px] sticky right-0 bg-stone-50/90 shadow-[-4px_0_15px_-3px_rgba(0,0,0,0.05)] z-10 border-l border-stone-200">
                  Actions
                </th>`
);

// Update TD for actions to be sticky
code = code.replace(
  `<td className="px-5 py-4 whitespace-nowrap text-right text-sm font-medium">`,
  `<td className="px-5 py-4 whitespace-nowrap text-right text-sm font-medium sticky right-0 bg-white shadow-[-4px_0_15px_-3px_rgba(0,0,0,0.05)] z-10 border-l border-stone-200 group-hover:bg-stone-50 transition-colors">`
);

fs.writeFileSync('src/components/Orders.tsx', code);

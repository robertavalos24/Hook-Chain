import fs from 'fs';

let code = fs.readFileSync('src/components/Orders.tsx', 'utf8');

// Update TH min-widths
code = code.replace(/min-w-\[110px\]/g, 'min-w-[80px]');
code = code.replace(/min-w-\[200px\]/g, 'min-w-[120px]');
code = code.replace(/min-w-\[160px\]/g, 'min-w-[120px]');
code = code.replace(/min-w-\[170px\]/g, 'min-w-[110px]');
code = code.replace(/min-w-\[130px\]/g, 'min-w-[100px]');
code = code.replace(/min-w-\[120px\]/g, 'min-w-[70px]');

// Also let's ensure padding is a bit tighter on th/td to save horizontal space
code = code.replace(/px-5 py-3\.5/g, 'px-3 py-3');
code = code.replace(/px-5 py-4/g, 'px-3 py-3');

fs.writeFileSync('src/components/Orders.tsx', code);

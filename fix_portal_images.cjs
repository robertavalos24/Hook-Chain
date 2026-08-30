const fs = require('fs');
let text = fs.readFileSync('src/components/CustomerOrderPortal.tsx', 'utf8');

const target1 = `className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"`;
const replacement1 = `className={\`absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105 \${getColorFilterClass(configuredColorName)}\`}`;

text = text.replace(target1, replacement1);

const target2 = `className="w-16 h-16 rounded-lg object-cover shadow-sm border border-stone-200"`;
const replacement2 = `className={\`w-16 h-16 rounded-lg object-cover shadow-sm border border-stone-200 \${getColorFilterClass(configuredColorName)}\`}`;

text = text.replace(target2, replacement2);

fs.writeFileSync('src/components/CustomerOrderPortal.tsx', text);

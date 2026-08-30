const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

// We know that `className={` has to end with `}`.
// If a line ends with `                          \`} ` or similar, we should replace it with `}`} `.
code = code.replace(/                          `}\n/g, '                          }`}\n');

fs.writeFileSync('src/components/Materials.tsx', code);

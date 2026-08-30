const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

code = code.replace("if (e.key === 'Enter') (e.target as HTMLInputElement).blur();                          }", "if (e.key === 'Enter') (e.target as HTMLInputElement).blur();                          }}");

fs.writeFileSync('src/components/Materials.tsx', code);

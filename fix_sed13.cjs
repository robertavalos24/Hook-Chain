const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

code = code.replace(/onKeyDown=\{e => \{\s*if \(e\.key === 'Enter'\) \(e\.target as HTMLInputElement\)\.blur\(\);\s*\}/, "onKeyDown={e => {\n                            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();\n                          }}");

fs.writeFileSync('src/components/Materials.tsx', code);

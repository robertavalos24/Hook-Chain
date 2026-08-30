const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

code = code.replace(/                              \);\s+else if/g, '                              );\n                            }\n                          } else if');

fs.writeFileSync('src/components/Materials.tsx', code);

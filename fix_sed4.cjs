const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

code = code.replace("                            );\n                            \n                             else if (material.link &&", "                            );\n                          }\n                          } else if (material.link &&");

fs.writeFileSync('src/components/Materials.tsx', code);

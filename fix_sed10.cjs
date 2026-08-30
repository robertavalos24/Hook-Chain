const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

code = code.replace("                          );)()}                        <div>", "                          );\n                        })()}                        <div>");

fs.writeFileSync('src/components/Materials.tsx', code);

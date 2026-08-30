const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

let parts = code.split("else if (material.link && (material.link.includes('amazon')");
if (parts.length > 1) {
  parts[0] = parts[0].trimEnd() + '\n                            }\n                          } ';
  code = parts.join("else if (material.link && (material.link.includes('amazon')");
}

fs.writeFileSync('src/components/Materials.tsx', code);

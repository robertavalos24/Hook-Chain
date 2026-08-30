const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

code = code.replace(/handleAmazonImport\(\);\n\s*, 50\);/g, "handleAmazonImport();\n                            }, 50);");

fs.writeFileSync('src/components/Materials.tsx', code);

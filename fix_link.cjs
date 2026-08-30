const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

code = code.replace(/<Link size=\{14\}/g, '<LinkIcon size={14}');

fs.writeFileSync('src/components/Materials.tsx', code);

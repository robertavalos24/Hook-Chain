const fs = require('fs');
let code = fs.readFileSync('src/utils/imageUtils.ts', 'utf8');

code = code.replace(/if \(dataUrl\.length > 45000\) \{/g, 'if (dataUrl.length > 25000) {');
fs.writeFileSync('src/utils/imageUtils.ts', code);
console.log("Patched imageUtils length limit");

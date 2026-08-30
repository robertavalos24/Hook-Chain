const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(/let retries = 3;/g, "let retries = 1;");

fs.writeFileSync('server.ts', code);
console.log('Fixed retries to 1 to avoid massive hang');

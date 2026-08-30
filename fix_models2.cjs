const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(/gemini-3\.7-flash-lite/g, 'gemini-3.6-flash');
code = code.replace(/gemini-3\.7-flash/g, 'gemini-3.6-flash');

fs.writeFileSync('server.ts', code);

const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(/gemini-3\.7-flash/g, 'gemini-2.5-flash');
code = code.replace(/gemini-3\.6-flash/g, 'gemini-2.0-flash');
code = code.replace(/gemini-3\.1-flash-lite/g, 'gemini-2.5-flash-lite');

fs.writeFileSync('server.ts', code);
console.log('Fixed model names');

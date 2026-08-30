const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(/console\.log\(/g, "fs.appendFileSync('server_log.txt', '\\n[LOG] ' + Array.from(arguments).map(a => typeof a === 'object' ? JSON.stringify(a) : a).join(' ')); console.log(");
code = code.replace(/console\.warn\(/g, "fs.appendFileSync('server_log.txt', '\\n[WARN] ' + Array.from(arguments).map(a => typeof a === 'object' ? JSON.stringify(a) : a).join(' ')); console.warn(");
code = code.replace(/console\.error\(/g, "fs.appendFileSync('server_log.txt', '\\n[ERR] ' + Array.from(arguments).map(a => typeof a === 'object' ? JSON.stringify(a) : a).join(' ')); console.error(");
code = "const fs = require('fs');\n" + code;
fs.writeFileSync('server.ts', code);

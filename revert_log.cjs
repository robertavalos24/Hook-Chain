const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace("const fs = require('fs');\\n", "");
code = code.replace(/fs\.appendFileSync\('server_log\.txt', '\\\\n\\[LOG\\] ' \+ Array\.from\(arguments\)\.map\(a => typeof a === 'object' \? JSON\.stringify\(a\) : a\)\.join\(' '\)\); /g, "");
code = code.replace(/fs\.appendFileSync\('server_log\.txt', '\\\\n\\[WARN\\] ' \+ Array\.from\(arguments\)\.map\(a => typeof a === 'object' \? JSON\.stringify\(a\) : a\)\.join\(' '\)\); /g, "");
code = code.replace(/fs\.appendFileSync\('server_log\.txt', '\\\\n\\[ERR\\] ' \+ Array\.from\(arguments\)\.map\(a => typeof a === 'object' \? JSON\.stringify\(a\) : a\)\.join\(' '\)\); /g, "");
fs.writeFileSync('server.ts', code);

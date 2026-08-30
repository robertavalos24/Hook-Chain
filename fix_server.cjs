const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(/let retries = 1;/g, "let retries = 3;");

// Update wait time parsing
code = code.replace(/const waitTime = errStr.includes\('429'\) \|\| errStr.includes\('RESOURCE_EXHAUSTED'\) \? 15000 : 4000;/g, `
          let waitTime = errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED') ? 30000 : 4000;
          const retryMatch = errStr.match(/Please retry in (\\d+)s/i) || errStr.match(/retryDelay":"(\\d+)s"/i);
          if (retryMatch && parseInt(retryMatch[1]) > 0) {
            waitTime = (parseInt(retryMatch[1]) + 2) * 1000;
          }
          if (waitTime > 45000) waitTime = 45000; // cap wait time
`);

fs.writeFileSync('server.ts', code);

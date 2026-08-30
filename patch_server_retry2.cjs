const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

// Also make sure 503 is caught even if e.message is undefined
code = code.replace(
  /if \(retries === 0 \|\| \(\!e\.message\.includes\('503'\) && \!e\.message\.includes\('429'\)\)\) throw e;/g,
  `const errStr = e.message || JSON.stringify(e) || '';
          if (retries === 0 || (!errStr.includes('503') && !errStr.includes('429') && !errStr.includes('UNAVAILABLE'))) throw e;`
);

fs.writeFileSync('server.ts', code);

const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(
  /pass: process\.env\.GMAIL_APP_PASSWORD,/g,
  "pass: process.env.GMAIL_APP_PASSWORD?.replace(/\\s+/g, ''),"
);

fs.writeFileSync('server.ts', code);

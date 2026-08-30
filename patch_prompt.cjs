const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

code = code.replace(
  /"name": "Clean product title of the yarn \(e\.g\. 'T-Shirt Yarn' or 'Chunky T-Shirt Yarn'\)",/g,
  `"name": "CRITICAL: Ultra-short item name. If yarn, just the Color (e.g., 'Wine Red'). If sequins, 'Sequin - [Color]'. If hardware, just the object (e.g., 'Purse Frame', 'Gold Chain'). Do NOT include 'Pack', 'Yarn', or SEO keywords.",`
);

code = code.replace(
  /"name": "Clean product title \(e\.g\. 'T-Shirt Yarn'\)",/g,
  `"name": "CRITICAL: Ultra-short item name. If yarn, just the Color. If accessories, just the object name.",`
);

fs.writeFileSync('server.ts', code);

const fs = require('fs');
const bundle = fs.readFileSync('assets/index-DvHwwmCa.js', 'utf8');

const qpMatch = bundle.match(/function QP\(n,e\)\{.*?return\{recipe:s.*?\}\}\)/);
console.log(qpMatch ? qpMatch[0] : "Not found");

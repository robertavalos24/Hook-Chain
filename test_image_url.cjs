const fs = require('fs');
const content = fs.readFileSync('src/components/Materials.tsx', 'utf8');
console.log(content.includes('amzImg'));

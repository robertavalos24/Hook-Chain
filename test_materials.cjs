const fs = require('fs');
let code = fs.readFileSync('src/components/Materials.tsx', 'utf8');

console.log(code.match(/const handleBulkAmazonSync = async \(\) => \{[\s\S]*?setIsBulkSyncing\(false\);\n  \};/)?.[0]);

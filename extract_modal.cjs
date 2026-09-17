const fs = require('fs');
const code = fs.readFileSync('src/MarketsRegisterManager.tsx', 'utf8');
const match = code.match(/isPaymentModalOpen[\s\S]*?\}/);
console.log(match ? match[0].substring(0, 500) : "Not found");

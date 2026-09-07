const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const target = `    const newSale: RecentSquareSale = {
      id: \`sale_\${Date.now()}\`,
      transactionId,`;

const replacement = `    // Prevent duplicates from multiple webhook events for the same transaction
    const existingSale = recentSquareSales.find(s => s.transactionId === transactionId);
    if (existingSale) {
      console.log(\`[Square Webhook] Duplicate transaction \${transactionId} ignored.\`);
      return res.json({ success: true, processed: false, message: 'Duplicate transaction ignored' });
    }

    const newSale: RecentSquareSale = {
      id: \`sale_\${Date.now()}\`,
      transactionId,`;

if (code.includes(target)) {
  code = code.replace(target, replacement);
  fs.writeFileSync('server.ts', code);
  console.log('Successfully patched server.ts deduplication.');
} else {
  console.log('Target not found in server.ts');
}

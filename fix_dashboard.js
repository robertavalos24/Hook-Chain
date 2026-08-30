const fs = require('fs');
let text = fs.readFileSync('src/components/Dashboard.tsx', 'utf8');
text = text.replace(/'Completed': 3,/g, '');
text = text.replace(/o\.status === 'Completed' \|\| /g, '');
text = text.replace(/order\.status === 'Completed' \|\| /g, '');
text = text.replace(/Completed at bottom/g, 'Complete at bottom');
fs.writeFileSync('src/components/Dashboard.tsx', text);

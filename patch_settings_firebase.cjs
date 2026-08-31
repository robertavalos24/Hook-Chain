const fs = require('fs');
let content = fs.readFileSync('src/components/Settings.tsx', 'utf8');

content = content.replace(
  'Google Sheets Live Database',
  'Firebase Cloud Database'
);

content = content.replace(
  'Automatically saves Materials, Recipes, Orders, Mailing List, and Social Feed into Google Sheets.',
  'Automatically saves Materials, Recipes, Orders, Mailing List, and Social Feed securely into Firebase Cloud.'
);

content = content.replace(
  'Google Apps Script Webhook (Optional Webhook Sync)',
  'Legacy Google Sheets Webhook (Deprecated)'
);

fs.writeFileSync('src/components/Settings.tsx', content);

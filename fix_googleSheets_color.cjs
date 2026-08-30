const fs = require('fs');
let content = fs.readFileSync('src/services/googleSheets.ts', 'utf8');

// Replace m.lengthMeters || '' with m.lengthMeters || '', m.colorHex || ''
content = content.replace(
  'm.lengthMeters || \'\'\n  ];',
  'm.lengthMeters || \'\',\n    m.colorHex || \'\'\n  ];'
);

fs.writeFileSync('src/services/googleSheets.ts', content);

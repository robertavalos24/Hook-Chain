const fs = require('fs');
let content = fs.readFileSync('src/services/googleSheets.ts', 'utf8');

content = content.replace(
  'm.lengthMeters || \'\',\n    m.colorHex || \'\'\n  ];',
  'm.lengthMeters || \'\'\n  ];'
);

fs.writeFileSync('src/services/googleSheets.ts', content);

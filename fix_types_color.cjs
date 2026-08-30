const fs = require('fs');
let content = fs.readFileSync('src/types.ts', 'utf8');

content = content.replace(
  'imageUrl?: string;',
  'imageUrl?: string;\n  colorHex?: string; // Hex color for yarn swatches'
);

fs.writeFileSync('src/types.ts', content);
